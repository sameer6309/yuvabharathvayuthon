import crypto from "node:crypto";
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
} from "@/lib/services/errors";
import { enforceRateLimit } from "@/lib/services/rate-limit";
import { RegisterInputSchema } from "@/lib/services/validation";
import { recordAuditLog } from "@/lib/services/audit-service";
import type { AuthUser, UserRole } from "@/types/yuva";

function extractMissingColumn(errMessage: string | undefined): string | null {
  if (!errMessage) return null;
  const match = errMessage.match(/Could not find the '([a-zA-Z0-9_]+)' column/);
  return match ? match[1] : null;
}

async function insertOrUpdateNewProfile(
  dbClient: NonNullable<ReturnType<typeof getSupabaseServerClient>>,
  authUserId: string | null,
  payload: Record<string, unknown>,
  role: UserRole
) {
  // Strip unknown columns automatically (supports both legacy full_name/phone/education and 0001 name/mobile schemas)
  const workingPayload: Record<string, unknown> = { ...payload };
  const targetId = String(workingPayload.id);

  // If a Supabase Auth trigger (e.g. on_auth_user_created) already created a skeleton row
  // for this BRAND-NEW authUserId, update that exact row instead of failing with 23505.
  let existingTriggerRow = false;
  if (authUserId) {
    const { data: byId } = await dbClient
      .from("profiles")
      .select("id")
      .eq("id", authUserId)
      .maybeSingle();
    if (byId) {
      existingTriggerRow = true;
    }
  }

  for (let attempt = 0; attempt < 8; attempt++) {
    const res = existingTriggerRow
      ? await dbClient
          .from("profiles")
          .update(workingPayload)
          .eq("id", targetId)
      : await dbClient.from("profiles").insert(workingPayload);

    if (!res.error) {
      return { error: null };
    }

    const missingCol = extractMissingColumn(res.error.message);
    if (res.error.code === "PGRST204" && missingCol && missingCol in workingPayload) {
      logAuthRegister("warn", "Retrying profiles write without absent column.", {
        column: missingCol,
        role,
      });
      delete workingPayload[missingCol];
      continue;
    }

    return { error: res.error };
  }

  return { error: { code: "SCHEMA_RETRY_EXHAUSTED", message: "Could not align profile columns." } };
}

function logAuthRegister(level: "info" | "warn" | "error", msg: string, meta?: Record<string, unknown>) {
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

    let createdUser: AuthUser | null = null;
    let passwordSalt = "";
    let passwordHash = "";
    let requiresEmailVerification = false;

    if (storageMode === "supabase") {
      const sbAdmin = getSupabaseServerClient();
      const sbServer = await createSupabaseServerClientOrNull();
      const dbClient = sbAdmin ?? sbServer;

      if (!dbClient) {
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

      // 1. Check existing account before creating anything (never overwrite or reset existing users)
      if (sbAdmin) {
        const { data: existingProfile, error: existingErr } = await sbAdmin
          .from("profiles")
          .select("id")
          .eq("email", normalizedEmail)
          .maybeSingle();

        if (existingErr) {
          logAuthRegister("error", "Failed checking existing profile in Supabase.", {
            code: existingErr.code,
            message: existingErr.message,
          });
          throw new ServiceUnavailableError(
            "Unable to verify account availability in the production database. Please try again shortly."
          );
        }

        if (existingProfile) {
          throw new ConflictError("An account with this email address already exists.");
        }
      }

      // 2. Hash password once using existing scrypt scheme
      const hashed = hashPasswordWithSalt(parsed.password);
      passwordSalt = hashed.salt;
      passwordHash = hashed.hash;

      // 3. Create Supabase Auth user (respects Supabase email confirmation setting)
      let authUserId: string | null = null;
      if (sbServer) {
        const origin = getRequestOrigin(request);
        const signUpResult = await Promise.race([
          sbServer.auth.signUp({
            email: normalizedEmail,
            password: parsed.password,
            options: {
              emailRedirectTo: `${origin}/verify-email`,
              data: {
                name: parsed.name.trim(),
                full_name: parsed.name.trim(),
                role,
                organisation: resolvedOrganisation,
                state: resolvedState,
                district: resolvedDistrict || "",
                college_id: parsed.collegeId || null,
                college_name: parsed.collegeName || null,
              },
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
          const msg = (signUpResult.error.message || "").toLowerCase();
          logAuthRegister("error", "Supabase Auth signUp failed.", {
            code: signUpResult.error.code || signUpResult.error.status || "SIGNUP_ERROR",
            message: signUpResult.error.message,
          });
          if (msg.includes("already registered") || msg.includes("already exists")) {
            throw new ConflictError("An account with this email address already exists.");
          }
          if (msg.includes("rate limit")) {
            throw new ServiceUnavailableError(
              "Email verification rate limit reached. Please wait a few minutes and try again."
            );
          }
          if (isProductionServerless()) {
            throw new ServiceUnavailableError(
              "Unable to create your account in the authentication service right now. Please try again shortly."
            );
          }
        } else if (signUpResult.data?.user) {
          authUserId = signUpResult.data.user.id;
          // Supabase returns empty identities when email already exists with confirmation enabled
          if (
            Array.isArray(signUpResult.data.user.identities) &&
            signUpResult.data.user.identities.length === 0
          ) {
            throw new ConflictError("An account with this email address already exists.");
          }
          requiresEmailVerification = !signUpResult.data.session;
        }
      }

      // Reuse authUserId (valid UUID) as profiles.id so BOTH `UUID REFERENCES auth.users(id)` and `TEXT` schemas work
      const profileId = authUserId || crypto.randomUUID();
      const educationSummary =
        [parsed.course, parsed.department, parsed.collegeName].filter(Boolean).join(" • ") ||
        resolvedOrganisation;

      // 4. Insert (or update skeleton trigger row for this brand-new authUserId) with exact scrypt hash
      const { error: profileErr } = await insertOrUpdateNewProfile(
        dbClient,
        authUserId,
        {
          id: profileId,
          auth_user_id: authUserId,
          email: normalizedEmail,
          name: parsed.name.trim(),
          full_name: parsed.name.trim(),
          mobile: parsed.mobile.trim(),
          phone: parsed.mobile.trim(),
          education: educationSummary,
          password_salt: passwordSalt,
          password_hash: passwordHash,
          bio: resolvedBio,
          location: resolvedLocation,
          institution: resolvedOrganisation,
          district: resolvedDistrict,
          state: resolvedState,
          role,
          approved: true,
          email_verified: !requiresEmailVerification,
        },
        role
      );

      if (profileErr) {
        logAuthRegister("error", "Supabase profiles insert failed.", {
          code: profileErr.code,
          message: profileErr.message,
          role,
        });
        if (profileErr.code === "23505") {
          throw new ConflictError("An account with this email address already exists.");
        }
        throw new ServiceUnavailableError(
          "Account could not be saved to the production database. Please contact support if this persists."
        );
      }

      // 5. Insert role row (strictly verified so Mentor/Organiser/College/Recruiter never downgrade to student)
      const { error: roleErr } = await dbClient.from("user_roles").insert({
        id: `ur-${profileId}-${role}`,
        profile_id: profileId,
        role,
        assigned_by: "public-register",
      });

      if (roleErr) {
        logAuthRegister("error", "Supabase user_roles insert failed.", {
          code: roleErr.code,
          message: roleErr.message,
          profileId,
          role,
        });
        if (roleErr.code !== "23505") {
          throw new ServiceUnavailableError(
            "Account role could not be saved to the production database. Please try again or contact support."
          );
        }
      }

      // 6. Best-effort role starter rows in Supabase (non-fatal)
      if (sbAdmin) {
        try {
          if (role === "student") {
            await sbAdmin.from("career_goals").insert({
              id: newId("cg"),
              student_id: profileId,
              goal_title: parsed.careerInterest || "Full-Stack Product Engineer",
              interest_area: parsed.department || "Civic & Public Digital Systems",
              is_active: true,
            });
            await sbAdmin.from("evidence_shares").insert({
              id: newId("es"),
              student_id: profileId,
            });
            await sbAdmin.from("resumes").insert({
              id: newId("res"),
              student_id: profileId,
              full_name: parsed.name.trim(),
              headline: [parsed.course, parsed.department, parsed.collegeName]
                .filter(Boolean)
                .join(" • "),
              email: normalizedEmail,
              phone: parsed.mobile.trim(),
              location: resolvedLocation,
              summary: parsed.careerInterest
                ? `Student pursuing ${parsed.course || "studies"} focused on ${parsed.careerInterest}.`
                : "",
              education_json: [
                {
                  id: newId("edu"),
                  institution: parsed.collegeName || resolvedOrganisation,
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
              ],
              skills_json: [],
              projects_json: [],
              experience_json: [],
              certifications_json: [],
              privacy_json: {
                showEmail: true,
                showPhone: false,
                showGrades: true,
                allowRecruiterDownload: true,
              },
            });
          } else if (["recruiter", "organiser", "college"].includes(role)) {
            const orgTypeMap: Record<string, string> = {
              recruiter: parsed.industry || "Employer / Business",
              organiser: parsed.orgType || "Event / Competition Organiser",
              college: "Higher Education Institution",
            };
            await sbAdmin.from("organisations").upsert(
              {
                id: newId("org"),
                name: resolvedOrganisation,
                org_type: orgTypeMap[role] || "Organisation",
                domain: parsed.website || "",
                district: resolvedDistrict,
                state: resolvedState,
                verification_status: "Pending",
              },
              { onConflict: "name", ignoreDuplicates: true }
            );
          }
        } catch (starterErr) {
          logAuthRegister("warn", "Optional starter row creation failed in Supabase.", {
            role,
            message: starterErr instanceof Error ? starterErr.message : String(starterErr),
          });
        }
      }

      createdUser = {
        id: profileId,
        name: parsed.name.trim(),
        email: normalizedEmail,
        role,
        organisation: resolvedOrganisation,
        district: resolvedDistrict || undefined,
        state: resolvedState,
        isDemo: false,
      };

      logAuthRegister("info", "Account created in Supabase.", {
        profileId,
        role,
        requiresEmailVerification,
        hasAuthUser: Boolean(authUserId),
      });

      // Mirror into local dev cache ONLY outside serverless production
      if (!isProductionServerless()) {
        cacheAuthenticatedAccount({
          id: profileId,
          name: createdUser.name,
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
        name: parsed.name,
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
