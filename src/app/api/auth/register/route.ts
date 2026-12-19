import { NextResponse } from "next/server";
import {
  buildSessionCookieConfig,
  cacheAuthenticatedAccount,
  hashPasswordWithSalt,
  PUBLIC_REGISTER_ROLES,
  registerPublicAccount,
  ROLE_PORTAL_MAP,
} from "@/lib/server-auth";
import { execute, newId } from "@/lib/db";
import {
  getAuthStorageMode,
  getMissingSupabaseEnvNames,
  getRequestOrigin,
  getSupabaseServerClient,
  isProductionServerless,
} from "@/lib/supabase";
import { createSupabaseServerClientOrNull } from "@/lib/supabase/server";
import {
  ConflictError,
  ForbiddenError,
  handleApiError,
  ServiceUnavailableError,
  ValidationError,
} from "@/lib/services/errors";
import { enforceRateLimit } from "@/lib/services/rate-limit";
import { RegisterInputSchema } from "@/lib/services/validation";
import { recordAuditLog } from "@/lib/services/audit-service";
import type { AuthUser, UserRole } from "@/types/yuva";

function isMissingTableError(err: { code?: string | null; message?: string | null } | null): boolean {
  if (!err) return false;
  const code = String(err.code || "").toUpperCase();
  const msg = String(err.message || "").toLowerCase();
  return (
    code === "42P01" ||
    code === "PGRST205" ||
    msg.includes("does not exist") ||
    msg.includes("could not find the table")
  );
}

function escapeLikePattern(value: string): string {
  return value.replace(/[%_\\]/g, "\\$&");
}

function classifySupabaseError(err: {
  code?: string | null;
  message?: string | null;
  details?: string | null;
  hint?: string | null;
}): {
  category: "DNS_OR_NETWORK" | "MISSING_TABLE" | "AUTH_OR_PERMISSION" | "UNKNOWN";
  publicMessage: string;
} {
  const code = String(err.code || "").toUpperCase();
  const msg = String(err.message || "").toLowerCase();
  const details = String(err.details || "").toLowerCase();

  if (
    msg.includes("fetch failed") ||
    msg.includes("enotfound") ||
    msg.includes("econnrefused") ||
    msg.includes("etimedout") ||
    msg.includes("timeout") ||
    details.includes("enotfound") ||
    details.includes("dns")
  ) {
    return {
      category: "DNS_OR_NETWORK",
      publicMessage:
        "Unable to connect to the production database right now. Please try again shortly.",
    };
  }

  if (isMissingTableError(err)) {
    return {
      category: "MISSING_TABLE",
      publicMessage:
        "The registration database is not initialized yet. Please contact the administrator.",
    };
  }

  if (
    code === "42501" ||
    code === "PGRST301" ||
    msg.includes("invalid api key") ||
    msg.includes("jwt") ||
    msg.includes("permission denied")
  ) {
    return {
      category: "AUTH_OR_PERMISSION",
      publicMessage:
        "Unable to verify account availability due to a database configuration issue. Please contact the administrator.",
    };
  }

  return {
    category: "UNKNOWN",
    publicMessage:
      "Unable to verify account availability in the production database. Please try again shortly.",
  };
}

function getSafeSupabaseHost(): string {
  const raw = (process.env["SUPABASE_URL"] || process.env["NEXT_PUBLIC_SUPABASE_URL"])?.trim();
  if (!raw) return "unset";
  try {
    return new URL(raw).host;
  } catch {
    return "invalid-url";
  }
}

function logAuthRegister(
  level: "info" | "warn" | "error",
  msg: string,
  meta?: Record<string, unknown>
) {
  const safeMeta = meta ? ` ${JSON.stringify(meta)}` : "";
  if (level === "error") console.error(`[Auth Register] ${msg}${safeMeta}`);
  else if (level === "warn") console.warn(`[Auth Register] ${msg}${safeMeta}`);
  else console.info(`[Auth Register] ${msg}${safeMeta}`);
}

export async function POST(request: Request) {
  try {
    const ip = request.headers.get("x-forwarded-for") || "local";
    enforceRateLimit(`auth:register:${ip}`, 15, 60_000);

    const storageMode = getAuthStorageMode();
    if (storageMode === "unconfigured") {
      const missing = getMissingSupabaseEnvNames();
      logAuthRegister("error", "Persistent auth database is not configured in serverless runtime.", {
        missingEnv: missing,
      });
      throw new ServiceUnavailableError(
        "Registration is temporarily unavailable because the production database (Supabase) is not configured on the server."
      );
    }

    const json = await request.json();
    const parsed = RegisterInputSchema.parse(json);

    // Strictly block public self-registration for privileged roles
    if (!PUBLIC_REGISTER_ROLES.includes(parsed.accountType)) {
      await recordAuditLog({
        actorId: parsed.email.toLowerCase(),
        actorRole: "guest",
        action: "PRIVILEGED_REGISTER_ATTEMPT",
        resource: parsed.accountType,
        outcome: "Blocked",
      }).catch(() => {});
      throw new ForbiddenError(
        "Government Official and Administrator accounts cannot be created via public registration and require authorised approval."
      );
    }

    const normalizedEmail = parsed.email.trim().toLowerCase();
    const fullName = parsed.name.trim();
    const role = parsed.accountType as UserRole;
    const resolvedOrganisation =
      parsed.collegeName?.trim() ||
      parsed.organisation?.trim() ||
      (role === "student"
        ? "Registered Student Learner"
        : `${role.charAt(0).toUpperCase() + role.slice(1)} Organisation`);
    const resolvedDistrict = parsed.district?.trim() || parsed.city?.trim() || null;
    const resolvedState = parsed.state?.trim() || "Maharashtra";
    const resolvedLocation = [resolvedDistrict, resolvedState].filter(Boolean).join(", ");
    const resolvedBio =
      role === "student" && parsed.careerInterest
        ? `${parsed.course || "Student"} learner (${parsed.department || "General"}) exploring ${parsed.careerInterest}.`
        : "";
    const educationSummary =
      [parsed.course, parsed.department, parsed.collegeName].filter(Boolean).join(" • ") ||
      resolvedOrganisation;

    let createdUser: AuthUser | null = null;
    let passwordSalt = "";
    let passwordHash = "";
    let requiresEmailVerification = false;

    if (storageMode === "supabase") {
      const sbAdmin = getSupabaseServerClient();
      const sbServer = await createSupabaseServerClientOrNull();
      const dbClient = sbAdmin ?? sbServer;

      if (!dbClient || !sbServer) {
        logAuthRegister("error", "Supabase client could not be initialized despite configured env.");
        throw new ServiceUnavailableError(
          "Registration is temporarily unavailable because the database client could not be initialized."
        );
      }

      if (!sbAdmin && isProductionServerless()) {
        logAuthRegister(
          "warn",
          "SUPABASE_SERVICE_ROLE_KEY is missing on serverless runtime; profile/role writes may be blocked by RLS."
        );
      }

      const supabaseHost = getSafeSupabaseHost();

      // 1. Check account availability against existing live columns (`email` and `phone`)
      if (sbAdmin) {
        const { data: existingByEmail, error: emailErr } = await sbAdmin
          .from("profiles")
          .select("id")
          .ilike("email", escapeLikePattern(normalizedEmail))
          .limit(1);

        if (emailErr) {
          const classified = classifySupabaseError(emailErr);
          logAuthRegister("error", "Failed checking email availability in Supabase profiles.", {
            category: classified.category,
            supabaseHost,
            code: emailErr.code || undefined,
            message: emailErr.message,
            details: emailErr.details || undefined,
            hint: emailErr.hint || undefined,
          });
          throw new ServiceUnavailableError(classified.publicMessage);
        }

        if (Array.isArray(existingByEmail) && existingByEmail.length > 0) {
          throw new ConflictError("An account with this email address already exists.");
        }

        const cleanDigits = parsed.mobile.replace(/^\+91/, "").trim();
        const phoneCandidates = Array.from(
          new Set([parsed.mobile.trim(), cleanDigits, `+91${cleanDigits}`].filter(Boolean))
        );

        const { data: existingByPhone, error: phoneErr } = await sbAdmin
          .from("profiles")
          .select("id")
          .in("phone", phoneCandidates)
          .limit(1);

        if (phoneErr) {
          const classified = classifySupabaseError(phoneErr);
          logAuthRegister("error", "Failed checking phone availability in Supabase profiles.", {
            category: classified.category,
            supabaseHost,
            code: phoneErr.code || undefined,
            message: phoneErr.message,
            details: phoneErr.details || undefined,
            hint: phoneErr.hint || undefined,
          });
          throw new ServiceUnavailableError(classified.publicMessage);
        }

        if (Array.isArray(existingByPhone) && existingByPhone.length > 0) {
          throw new ConflictError("An account with this mobile number already exists.");
        }
      }

      // 2. Create Supabase Auth user.
      //    - When SUPABASE_REQUIRE_EMAIL_VERIFIED=true, use signUp() so Supabase sends a confirmation email.
      //    - Otherwise, when sbAdmin is available, use admin.createUser({ email_confirm: true }) to avoid
      //      Supabase free-tier SMTP rate limits (HTTP 429 over_email_send_rate_limit) while still creating
      //      a real bcrypt-hashed user inside Supabase Auth (auth.users).
      const requireEmailVerified = process.env.SUPABASE_REQUIRE_EMAIL_VERIFIED === "true";
      const userMetadata = {
        full_name: fullName,
        name: fullName,
        phone: parsed.mobile.trim(),
        education: educationSummary,
        role,
        organisation: resolvedOrganisation,
        state: resolvedState,
        district: resolvedDistrict || "",
        college_id: parsed.collegeId || null,
        college_name: parsed.collegeName || null,
      };

      let authUser: {
        id: string;
        app_metadata?: Record<string, unknown>;
        identities?: Array<unknown>;
      } | null = null;

      if (!requireEmailVerified && sbAdmin) {
        const adminCreateRes = await Promise.race([
          sbAdmin.auth.admin.createUser({
            email: normalizedEmail,
            password: parsed.password,
            email_confirm: true,
            user_metadata: userMetadata,
            app_metadata: { role },
          }),
          new Promise<{ data: null; error: { message: string; code?: string; status?: number } }>(
            (resolve) =>
              setTimeout(
                () => resolve({ data: null, error: { message: "timeout", code: "ETIMEDOUT" } }),
                8000
              )
          ),
        ]);

        if (adminCreateRes.error) {
          const code = String(adminCreateRes.error.code || "").toLowerCase();
          const msg = String(adminCreateRes.error.message || "").toLowerCase();
          logAuthRegister("error", "Supabase admin.createUser failed.", {
            supabaseHost,
            code: adminCreateRes.error.code || adminCreateRes.error.status || "CREATE_USER_ERROR",
            message: adminCreateRes.error.message,
          });
          if (
            code === "email_exists" ||
            code === "user_already_exists" ||
            msg.includes("already been registered") ||
            msg.includes("already registered") ||
            msg.includes("already exists")
          ) {
            throw new ConflictError("An account with this email address already exists.");
          }
          if (code === "email_address_invalid" || msg.includes("invalid email")) {
            throw new ValidationError("Please enter a valid email address.");
          }
          if (code === "weak_password" || msg.includes("password")) {
            throw new ValidationError(
              adminCreateRes.error.message || "Please choose a stronger password."
            );
          }
          throw new ServiceUnavailableError(
            "Unable to create your account in the authentication service right now. Please try again shortly."
          );
        }

        if (!adminCreateRes.data?.user?.id) {
          logAuthRegister("error", "Supabase admin.createUser returned no user UUID.");
          throw new ServiceUnavailableError(
            "Unable to create your account in the authentication service right now. Please try again shortly."
          );
        }

        authUser = adminCreateRes.data.user;
        requiresEmailVerification = false;
      } else {
        const origin = getRequestOrigin(request);
        const signUpResult = await Promise.race([
          sbServer.auth.signUp({
            email: normalizedEmail,
            password: parsed.password,
            options: {
              emailRedirectTo: `${origin}/verify-email`,
              data: userMetadata,
            },
          }),
          new Promise<{ data: null; error: { message: string; code?: string; status?: number } }>(
            (resolve) =>
              setTimeout(
                () => resolve({ data: null, error: { message: "timeout", code: "ETIMEDOUT" } }),
                8000
              )
          ),
        ]);

        if (signUpResult.error) {
          const code = String(signUpResult.error.code || "").toLowerCase();
          const msg = String(signUpResult.error.message || "").toLowerCase();
          logAuthRegister("error", "Supabase Auth signUp failed.", {
            supabaseHost,
            code: signUpResult.error.code || signUpResult.error.status || "SIGNUP_ERROR",
            status: signUpResult.error.status || undefined,
            message: signUpResult.error.message,
          });
          if (
            code === "user_already_exists" ||
            code === "email_exists" ||
            msg.includes("already registered") ||
            msg.includes("already exists")
          ) {
            throw new ConflictError("An account with this email address already exists.");
          }
          if (code === "email_address_invalid" || msg.includes("invalid email")) {
            throw new ValidationError("Please enter a valid email address.");
          }
          if (code === "weak_password") {
            throw new ValidationError(
              signUpResult.error.message || "Please choose a stronger password."
            );
          }
          if (
            code === "over_email_send_rate_limit" ||
            signUpResult.error.status === 429 ||
            msg.includes("rate limit")
          ) {
            throw new ServiceUnavailableError(
              "Email verification rate limit reached. Please wait a few minutes and try again."
            );
          }
          throw new ServiceUnavailableError(
            "Unable to create your account in the authentication service right now. Please try again shortly."
          );
        }

        const suUser = signUpResult.data?.user;
        if (!suUser?.id) {
          logAuthRegister("error", "Supabase Auth signUp returned no user UUID.");
          throw new ServiceUnavailableError(
            "Unable to create your account in the authentication service right now. Please try again shortly."
          );
        }

        // Supabase returns empty identities when the email already exists with confirmation enabled
        if (Array.isArray(suUser.identities) && suUser.identities.length === 0) {
          throw new ConflictError("An account with this email address already exists.");
        }

        authUser = suUser;
        requiresEmailVerification = !signUpResult.data?.session;
      }

      const authUserId = authUser.id;

      // 3. Persist ONLY the live public.profiles columns using the exact Supabase Auth UUID as id.
      //    If an Auth trigger created a skeleton row for this brand-new authUserId, update that row (omitting id).
      const { data: existingTriggerRows, error: triggerCheckErr } = await dbClient
        .from("profiles")
        .select("id")
        .eq("id", authUserId)
        .limit(1);

      if (triggerCheckErr) {
        const classified = classifySupabaseError(triggerCheckErr);
        logAuthRegister("error", "Failed checking profile row after Auth signUp.", {
          category: classified.category,
          supabaseHost,
          code: triggerCheckErr.code || undefined,
          message: triggerCheckErr.message,
        });
        throw new ServiceUnavailableError(
          "Account could not be initialized in the production database. Please try again shortly."
        );
      }

      const profileFields = {
        full_name: fullName,
        email: normalizedEmail,
        phone: parsed.mobile.trim(),
        education: educationSummary,
      };

      const hasTriggerRow = Array.isArray(existingTriggerRows) && existingTriggerRows.length > 0;
      const profileRes = hasTriggerRow
        ? await dbClient.from("profiles").update(profileFields).eq("id", authUserId)
        : await dbClient.from("profiles").insert({ id: authUserId, ...profileFields });

      if (profileRes.error) {
        logAuthRegister("error", "Supabase profiles write failed.", {
          supabaseHost,
          operation: hasTriggerRow ? "update" : "insert",
          code: profileRes.error.code || undefined,
          message: profileRes.error.message,
          details: profileRes.error.details || undefined,
          hint: profileRes.error.hint || undefined,
          role,
        });
        if (profileRes.error.code === "23505") {
          throw new ConflictError("An account with this email address already exists.");
        }
        throw new ServiceUnavailableError(
          "Account could not be saved to the production database. Please contact support if this persists."
        );
      }

      // 4. Write authoritative role to public.user_roles; if Migration 0006 has not been run yet
      //    (42P01 / PGRST205), fall back temporarily to server-only app_metadata.role (public roles only).
      let roleStorage: "user_roles" | "app_metadata_fallback" = "user_roles";
      const { error: roleErr } = await dbClient.from("user_roles").insert({
        id: `ur-${authUserId}-${role}`,
        profile_id: authUserId,
        role,
        assigned_by: "public-register",
      });

      if (roleErr) {
        if (isMissingTableError(roleErr)) {
          logAuthRegister(
            "warn",
            "public.user_roles table not found; applying temporary app_metadata.role fallback until Migration 0006 is executed.",
            { code: roleErr.code || undefined, role }
          );

          if (!PUBLIC_REGISTER_ROLES.includes(role)) {
            throw new ForbiddenError("Role cannot be assigned via public registration.");
          }

          if (!sbAdmin) {
            logAuthRegister(
              "error",
              "Cannot store temporary app_metadata.role fallback without SUPABASE_SERVICE_ROLE_KEY."
            );
            throw new ServiceUnavailableError(
              "Account role could not be saved because the database migration has not been applied yet."
            );
          }

          const { error: metaErr } = await sbAdmin.auth.admin.updateUserById(authUserId, {
            app_metadata: {
              ...(authUser.app_metadata || {}),
              role,
            },
          });

          if (metaErr) {
            logAuthRegister("error", "Failed writing temporary app_metadata.role fallback.", {
              message: metaErr.message,
              role,
            });
            throw new ServiceUnavailableError(
              "Account role could not be saved right now. Please try again shortly."
            );
          }
          roleStorage = "app_metadata_fallback";
        } else if (roleErr.code !== "23505") {
          logAuthRegister("error", "Supabase user_roles insert failed.", {
            code: roleErr.code || undefined,
            message: roleErr.message,
            details: roleErr.details || undefined,
            profileId: authUserId,
            role,
          });
          throw new ServiceUnavailableError(
            "Account role could not be saved to the production database. Please try again or contact support."
          );
        }
      }

      // Compute local-only scrypt hash strictly for offline local dev mirror (never sent to live profiles table)
      if (!isProductionServerless()) {
        const hashed = hashPasswordWithSalt(parsed.password);
        passwordSalt = hashed.salt;
        passwordHash = hashed.hash;
      }

      createdUser = {
        id: authUserId,
        name: fullName,
        email: normalizedEmail,
        role,
        organisation: resolvedOrganisation,
        district: resolvedDistrict || undefined,
        state: resolvedState,
        isDemo: false,
      };

      logAuthRegister("info", "Account created in Supabase.", {
        profileId: authUserId,
        role,
        roleStorage,
        requiresEmailVerification,
      });

      // Mirror into local dev cache ONLY outside serverless production
      if (!isProductionServerless()) {
        cacheAuthenticatedAccount({
          id: authUserId,
          name: fullName,
          email: normalizedEmail,
          mobile: parsed.mobile.trim(),
          role,
          organisation: resolvedOrganisation,
          district: resolvedDistrict || undefined,
          state: resolvedState,
          passwordSalt,
          passwordHash,
          approved: true,
        });
      }
    } else {
      // Local development / explicit ALLOW_EPHEMERAL_AUTH=true mode
      const localCreated = registerPublicAccount({
        name: fullName,
        email: normalizedEmail,
        mobile: parsed.mobile,
        password: parsed.password,
        role,
        organisation: resolvedOrganisation,
        state: resolvedState,
        district: resolvedDistrict || undefined,
      });

      if (!localCreated.ok) {
        if (localCreated.status === 409) throw new ConflictError(localCreated.error);
        if (localCreated.status === 403) throw new ForbiddenError(localCreated.error);
        throw new Error(localCreated.error);
      }

      createdUser = localCreated.user;
      passwordSalt = localCreated.passwordSalt;
      passwordHash = localCreated.passwordHash;
    }

    // Sync into local SQLite relational schema ONLY outside serverless production
    if (!isProductionServerless() && createdUser) {
      try {
        const metadataJson = JSON.stringify({
          collegeId: parsed.collegeId || null,
          collegeName: parsed.collegeName || null,
          collegeLocation: parsed.collegeLocation || null,
          collegeType: parsed.collegeType || null,
          collegeAffiliation: parsed.collegeAffiliation || null,
          collegeVerificationStatus: parsed.collegeVerificationStatus || null,
          course: parsed.course || null,
          department: parsed.department || null,
          yearOfStudy: parsed.yearOfStudy || null,
          graduationYear: parsed.graduationYear || null,
          careerInterest: parsed.careerInterest || null,
          qualification: parsed.qualification || null,
          expertise: parsed.expertise || null,
          experienceYears: parsed.experienceYears || null,
          mentoringAreas: parsed.mentoringAreas || null,
          orgType: parsed.orgType || null,
          eventInterests: parsed.eventInterests || null,
          designation: parsed.designation || null,
          website: parsed.website || null,
          industry: parsed.industry || null,
          city: parsed.city || null,
        });

        await execute(
          `INSERT OR IGNORE INTO profiles
           (id, email, name, mobile, password_salt, password_hash, bio, location, institution, district, state, approved, email_verified, registration_metadata_json)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
          [
            createdUser.id,
            createdUser.email,
            createdUser.name,
            parsed.mobile.trim(),
            passwordSalt,
            passwordHash,
            resolvedBio,
            resolvedLocation,
            createdUser.organisation || "",
            resolvedDistrict,
            resolvedState,
            requiresEmailVerification ? 0 : 1,
            metadataJson,
          ]
        );

        await execute(
          `INSERT OR IGNORE INTO user_roles (id, profile_id, role, assigned_by)
           VALUES (?, ?, ?, 'public-register')`,
          [newId("ur"), createdUser.id, createdUser.role]
        );

        if (createdUser.role === "student") {
          await execute(
            `INSERT OR IGNORE INTO career_goals (id, student_id, goal_title, interest_area, is_active)
             VALUES (?, ?, ?, ?, 1)`,
            [
              newId("cg"),
              createdUser.id,
              parsed.careerInterest || "Full-Stack Product Engineer",
              parsed.department || "Civic & Public Digital Systems",
            ]
          );
          await execute(
            `INSERT OR IGNORE INTO evidence_shares (id, student_id) VALUES (?, ?)`,
            [newId("es"), createdUser.id]
          );
          const educationSeed = [
            {
              id: newId("edu"),
              institution: parsed.collegeName || createdUser.organisation || "",
              degree:
                [parsed.course, parsed.department].filter(Boolean).join(" — ") ||
                "Undergraduate Programme",
              year: parsed.graduationYear
                ? `Expected ${parsed.graduationYear}`
                : parsed.yearOfStudy || "",
              grade: "",
              location: parsed.collegeLocation || resolvedLocation,
              affiliation: parsed.collegeAffiliation || "",
            },
          ];
          await execute(
            `INSERT OR IGNORE INTO resumes
             (id, student_id, full_name, headline, email, phone, location, summary, education_json, skills_json, projects_json, experience_json, certifications_json, privacy_json)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '[]', '[]', '[]', '[]', ?)`,
            [
              newId("res"),
              createdUser.id,
              createdUser.name,
              [parsed.course, parsed.department, parsed.collegeName].filter(Boolean).join(" • "),
              createdUser.email,
              parsed.mobile.trim(),
              resolvedLocation,
              parsed.careerInterest
                ? `Student pursuing ${parsed.course || "studies"} focused on ${parsed.careerInterest}.`
                : "",
              JSON.stringify(educationSeed),
              JSON.stringify({
                showEmail: true,
                showPhone: false,
                showGrades: true,
                allowRecruiterDownload: true,
              }),
            ]
          );
        } else if (createdUser.role === "mentor") {
          await execute(
            `INSERT OR IGNORE INTO mentors (id, profile_id, expertise, organisation)
             VALUES (?, ?, ?, ?)`,
            [
              newId("men"),
              createdUser.id,
              parsed.expertise || parsed.mentoringAreas || "General Career Guidance",
              createdUser.organisation || "Mentor Guild",
            ]
          );
        } else if (["recruiter", "organiser", "college"].includes(createdUser.role)) {
          const orgTypeMap: Record<string, string> = {
            recruiter: parsed.industry || "Employer / Business",
            organiser: parsed.orgType || "Event / Competition Organiser",
            college: "Higher Education Institution",
          };
          await execute(
            `INSERT OR IGNORE INTO organisations
             (id, name, org_type, domain, district, state, verification_status)
             VALUES (?, ?, ?, ?, ?, ?, 'Pending')`,
            [
              newId("org"),
              createdUser.organisation || `${createdUser.name} Organisation`,
              orgTypeMap[createdUser.role] || "Organisation",
              parsed.website || "",
              resolvedDistrict,
              resolvedState,
            ]
          );
        }
      } catch (sqliteErr) {
        logAuthRegister("warn", "Local SQLite sync failed (non-fatal).", {
          message: sqliteErr instanceof Error ? sqliteErr.message : String(sqliteErr),
        });
      }
    }

    if (createdUser) {
      await recordAuditLog({
        actorId: createdUser.id,
        actorRole: createdUser.role,
        action: "ACCOUNT_REGISTERED",
        resource: createdUser.email,
        outcome: "Allowed",
      }).catch(() => {});
    }

    if (!createdUser) {
      throw new ServiceUnavailableError("Registration could not be completed.");
    }

    if (requiresEmailVerification) {
      return NextResponse.json(
        {
          ok: true,
          user: createdUser,
          requiresEmailVerification: true,
          redirectTo: "/verify-email",
          message:
            "Account created! Please check your email inbox and click the verification link before signing in.",
        },
        { status: 201 }
      );
    }

    const cookieCfg = buildSessionCookieConfig(createdUser, false, request);
    const response = NextResponse.json(
      {
        ok: true,
        user: createdUser,
        requiresEmailVerification: false,
        redirectTo: ROLE_PORTAL_MAP[createdUser.role],
        message: "Registration verified. Redirecting to your portal.",
      },
      { status: 201 }
    );
    response.cookies.set(cookieCfg.name, cookieCfg.value, cookieCfg.options);
    return response;
  } catch (err) {
    return handleApiError(err);
  }
}
