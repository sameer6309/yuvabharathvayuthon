import { NextResponse } from "next/server";
import {
  authenticateCredentials,
  buildSessionCookieConfig,
  cacheAuthenticatedAccount,
  ROLE_PORTAL_MAP,
  verifyPasswordHash,
} from "@/lib/server-auth";
import { execute, queryOne } from "@/lib/db";
import {
  getAuthStorageMode,
  getMissingSupabaseEnvNames,
  getSupabaseServerClient,
  isProductionServerless,
} from "@/lib/supabase";
import { createSupabaseServerClientOrNull } from "@/lib/supabase/server";
import {
  ForbiddenError,
  handleApiError,
  ServiceUnavailableError,
  UnauthorizedError,
} from "@/lib/services/errors";
import { enforceRateLimit } from "@/lib/services/rate-limit";
import { LoginInputSchema } from "@/lib/services/validation";
import { recordAuditLog } from "@/lib/services/audit-service";
import type { AuthUser, UserRole } from "@/types/yuva";

const VALID_ROLES = new Set<UserRole>([
  "student",
  "recruiter",
  "organiser",
  "college",
  "mentor",
  "government",
  "admin",
]);

const ROLE_PRIORITY: UserRole[] = [
  "admin",
  "government",
  "college",
  "recruiter",
  "organiser",
  "mentor",
  "student",
];

const AUTH_SB_BACKOFF_MS = 5_000;
let authSbBackoffUntil = 0;

function logAuthLogin(level: "info" | "warn" | "error", msg: string, meta?: Record<string, unknown>) {
  const safeMeta = meta ? ` ${JSON.stringify(meta)}` : "";
  if (level === "error") console.error(`[Auth Login] ${msg}${safeMeta}`);
  else if (level === "warn") console.warn(`[Auth Login] ${msg}${safeMeta}`);
  else console.info(`[Auth Login] ${msg}${safeMeta}`);
}

function pickRoleFromRows(
  rows: Array<{ role?: string | null }> | null | undefined,
  preferredMetaRole?: string | null
): UserRole {
  const found = (rows || [])
    .map((r) => String(r?.role || "").toLowerCase() as UserRole)
    .filter((r) => VALID_ROLES.has(r));

  if (found.length === 1) return found[0];
  if (found.length > 1) {
    if (preferredMetaRole && found.includes(preferredMetaRole as UserRole)) {
      return preferredMetaRole as UserRole;
    }
    for (const r of ROLE_PRIORITY) {
      if (found.includes(r)) return r;
    }
  }

  const meta = String(preferredMetaRole || "student").toLowerCase() as UserRole;
  return VALID_ROLES.has(meta) ? meta : "student";
}

async function trySupabaseAuthSignIn(
  email: string,
  password: string
): Promise<
  | { status: "success"; user: AuthUser }
  | { status: "unverified" }
  | { status: "not_approved" }
  | { status: "invalid_credentials" }
  | { status: "unavailable" }
> {
  if (Date.now() < authSbBackoffUntil) {
    return { status: "unavailable" };
  }

  try {
    const supabase = await createSupabaseServerClientOrNull();
    if (!supabase) return { status: "unavailable" };

    const result = await Promise.race([
      supabase.auth.signInWithPassword({ email, password }),
      new Promise<{ data: null; error: { message: string; name: string; status?: number } }>(
        (resolve) =>
          setTimeout(
            () => resolve({ data: null, error: { message: "timeout", name: "TimeoutError" } }),
            8000
          )
      ),
    ]);

    if (result.error) {
      const msg = (result.error.message || "").toLowerCase();
      if (msg.includes("email not confirmed") || msg.includes("unverified")) {
        logAuthLogin("info", "Supabase Auth rejected unverified email.");
        return { status: "unverified" };
      }
      if (msg.includes("invalid login credentials") || msg.includes("invalid credentials")) {
        authSbBackoffUntil = 0;
        return { status: "invalid_credentials" };
      }
      logAuthLogin("warn", "Supabase Auth signInWithPassword unavailable.", {
        name: result.error.name,
        message: result.error.message,
      });
      authSbBackoffUntil = Date.now() + AUTH_SB_BACKOFF_MS;
      return { status: "unavailable" };
    }

    const sbUser = result.data?.user;
    if (!sbUser) return { status: "invalid_credentials" };

    if (!sbUser.email_confirmed_at && process.env.SUPABASE_REQUIRE_EMAIL_VERIFIED === "true") {
      return { status: "unverified" };
    }

    authSbBackoffUntil = 0;

    // Query profile & roles safely without string-interpolated .or() filters
    const adminClient = getSupabaseServerClient() ?? supabase;
    let role: UserRole = pickRoleFromRows([], sbUser.user_metadata?.role as string | undefined);
    let name =
      (sbUser.user_metadata?.name as string | undefined) ||
      (sbUser.user_metadata?.full_name as string | undefined) ||
      email.split("@")[0];
    let organisation = (sbUser.user_metadata?.organisation as string | undefined) || "";
    let state = (sbUser.user_metadata?.state as string | undefined) || undefined;
    let district = (sbUser.user_metadata?.district as string | undefined) || undefined;
    let profileId = sbUser.id;

    try {
      let { data: profile, error: profErr } = await adminClient
        .from("profiles")
        .select("*")
        .eq("auth_user_id", sbUser.id)
        .maybeSingle();

      if (!profile) {
        const byId = await adminClient
          .from("profiles")
          .select("*")
          .eq("id", sbUser.id)
          .maybeSingle();
        if (!byId.error) {
          profile = byId.data;
          profErr = null;
        }
      }

      if (!profile) {
        const byEmail = await adminClient
          .from("profiles")
          .select("*")
          .eq("email", email)
          .maybeSingle();
        profile = byEmail.data;
        profErr = byEmail.error;
      }

      if (profErr) {
        logAuthLogin("warn", "Supabase profile lookup error after Auth sign-in.", {
          code: profErr.code,
          message: profErr.message,
        });
      }

      if (profile) {
        if (profile.approved === false) {
          return { status: "not_approved" };
        }
        profileId = String(profile.id || sbUser.id);
        name = String(profile.name || profile.full_name || name);
        organisation = String(profile.institution || profile.education || organisation);
        district = profile.district ? String(profile.district) : district;
        state = profile.state ? String(profile.state) : state;

        const { data: roleRows, error: roleErr } = await adminClient
          .from("user_roles")
          .select("role")
          .eq("profile_id", profileId)
          .limit(10);

        if (roleErr) {
          logAuthLogin("warn", "Supabase user_roles lookup error after Auth sign-in.", {
            code: roleErr.code,
            message: roleErr.message,
          });
        }
        role = pickRoleFromRows(
          roleRows,
          (profile.role as string | undefined) || (sbUser.user_metadata?.role as string | undefined)
        );
      }
    } catch (lookupErr) {
      logAuthLogin("warn", "Unexpected error loading profile/role from Supabase.", {
        message: lookupErr instanceof Error ? lookupErr.message : String(lookupErr),
      });
    }

    return {
      status: "success",
      user: {
        id: profileId,
        name,
        email: (sbUser.email || email).toLowerCase(),
        role,
        organisation,
        district,
        state,
        isDemo: false,
      },
    };
  } catch (err) {
    logAuthLogin("warn", "Supabase Auth request threw an exception.", {
      message: err instanceof Error ? err.message : String(err),
    });
    authSbBackoffUntil = Date.now() + AUTH_SB_BACKOFF_MS;
    return { status: "unavailable" };
  }
}

async function trySupabaseProfilePasswordLogin(
  email: string,
  password: string
): Promise<
  | { status: "success"; user: AuthUser }
  | { status: "unverified" }
  | { status: "not_approved" }
  | { status: "not_found_or_mismatch" }
  | { status: "unavailable" }
> {
  const sbAdmin = getSupabaseServerClient();
  if (!sbAdmin) return { status: "unavailable" };

  try {
    const { data: row, error } = await sbAdmin
      .from("profiles")
      .select("*")
      .eq("email", email)
      .maybeSingle();

    if (error) {
      logAuthLogin("error", "Supabase profiles password lookup failed.", {
        code: error.code,
        message: error.message,
      });
      return { status: "unavailable" };
    }

    if (!row) return { status: "not_found_or_mismatch" };
    if (row.approved === false) return { status: "not_approved" };

    if (!row.password_salt || !row.password_hash) {
      return { status: "not_found_or_mismatch" };
    }

    const ok = verifyPasswordHash(password, String(row.password_salt), String(row.password_hash));
    if (!ok) return { status: "not_found_or_mismatch" };

    if (row.email_verified === false && process.env.SUPABASE_REQUIRE_EMAIL_VERIFIED === "true") {
      return { status: "unverified" };
    }

    const { data: roleRows, error: roleErr } = await sbAdmin
      .from("user_roles")
      .select("role")
      .eq("profile_id", row.id)
      .limit(10);

    if (roleErr) {
      logAuthLogin("warn", "Supabase user_roles lookup failed during profile hash login.", {
        code: roleErr.code,
        message: roleErr.message,
      });
    }

    const role = pickRoleFromRows(roleRows, (row.role as string | undefined) || null);

    return {
      status: "success",
      user: {
        id: String(row.id),
        name: String(row.name || row.full_name || email.split("@")[0]),
        email: String(row.email || email).toLowerCase(),
        role,
        organisation: String(row.institution || row.education || ""),
        district: row.district ? String(row.district) : undefined,
        state: row.state ? String(row.state) : undefined,
        isDemo: false,
      },
    };
  } catch (err) {
    logAuthLogin("error", "Supabase profile hash login threw an exception.", {
      message: err instanceof Error ? err.message : String(err),
    });
    return { status: "unavailable" };
  }
}

export async function POST(request: Request) {
  try {
    const ip = request.headers.get("x-forwarded-for") || "local";
    enforceRateLimit(`auth:login:${ip}`, 25, 60_000);

    const storageMode = getAuthStorageMode();
    if (storageMode === "unconfigured") {
      const missing = getMissingSupabaseEnvNames();
      logAuthLogin("error", "Persistent auth database is not configured in serverless runtime.", {
        missingEnv: missing,
      });
      throw new ServiceUnavailableError(
        "Sign in is temporarily unavailable because the production database (Supabase) is not configured on the server."
      );
    }

    const json = await request.json();
    const { email, password, rememberMe } = LoginInputSchema.parse(json);
    const normalizedEmail = email.trim().toLowerCase();

    let resolvedUser: AuthUser | null = null;
    let authSource = "none";

    if (storageMode === "supabase") {
      // 1. Primary: Supabase Auth signInWithPassword
      const sbAuth = await trySupabaseAuthSignIn(normalizedEmail, password);
      if (sbAuth.status === "unverified") {
        throw new ForbiddenError(
          "Your email address has not been verified yet. Please check your inbox and verify your email before signing in."
        );
      }
      if (sbAuth.status === "not_approved") {
        throw new ForbiddenError(
          "This account is awaiting institutional verification and approval."
        );
      }
      if (sbAuth.status === "success") {
        resolvedUser = sbAuth.user;
        authSource = "supabase-auth";
      }

      // 2. Fallback: Supabase PostgreSQL public.profiles scrypt password hash verification
      if (!resolvedUser) {
        const sbProfileAuth = await trySupabaseProfilePasswordLogin(normalizedEmail, password);
        if (sbProfileAuth.status === "unverified") {
          throw new ForbiddenError(
            "Your email address has not been verified yet. Please check your inbox and verify your email before signing in."
          );
        }
        if (sbProfileAuth.status === "not_approved") {
          throw new ForbiddenError(
            "This account is awaiting institutional verification and approval."
          );
        }
        if (sbProfileAuth.status === "success") {
          resolvedUser = sbProfileAuth.user;
          authSource = "supabase-profile-hash";
        } else if (
          sbAuth.status === "unavailable" &&
          sbProfileAuth.status === "unavailable" &&
          isProductionServerless() &&
          process.env.ALLOW_EPHEMERAL_AUTH !== "true"
        ) {
          throw new ServiceUnavailableError(
            "Unable to reach the production authentication database right now. Please try again shortly."
          );
        }
      }
    }

    // 3. Local dev store + SQLite fallback (never used as production user DB on Vercel serverless)
    const allowLocalFallback =
      !isProductionServerless() || process.env.ALLOW_EPHEMERAL_AUTH === "true";

    if (!resolvedUser && allowLocalFallback) {
      const localAuth = authenticateCredentials(normalizedEmail, password);
      if (localAuth.ok) {
        resolvedUser = localAuth.user;
        authSource = "local-auth-store";
      } else {
        let dbError: string | null = null;
        try {
          const row = await queryOne<{
            id: string;
            email: string;
            name: string;
            mobile: string;
            password_salt: string;
            password_hash: string;
            institution: string;
            district: string | null;
            state: string | null;
            approved: number;
            email_verified: number;
            role: UserRole | null;
          }>(
            `SELECT p.id, p.email, p.name, p.mobile, p.password_salt, p.password_hash,
                    p.institution, p.district, p.state, p.approved, p.email_verified, r.role
             FROM profiles p
             LEFT JOIN user_roles r ON r.profile_id = p.id
             WHERE LOWER(p.email) = LOWER(?)
             LIMIT 1`,
            [normalizedEmail]
          );

          if (row) {
            if (row.approved === 0) {
              dbError = "This account is awaiting institutional verification and approval.";
            } else if (verifyPasswordHash(password, row.password_salt, row.password_hash)) {
              const role: UserRole = row.role && VALID_ROLES.has(row.role) ? row.role : "student";
              resolvedUser = {
                id: row.id,
                name: row.name,
                email: row.email.toLowerCase(),
                role,
                organisation: row.institution || "",
                district: row.district || undefined,
                state: row.state || undefined,
                isDemo: false,
              };
              authSource = "local-sqlite";
              cacheAuthenticatedAccount({
                id: row.id,
                name: row.name,
                email: row.email.toLowerCase(),
                mobile: row.mobile || "",
                role,
                organisation: row.institution || "",
                district: row.district || undefined,
                state: row.state || undefined,
                passwordSalt: row.password_salt,
                passwordHash: row.password_hash,
                approved: true,
              });
            }
          }
        } catch (sqliteErr) {
          logAuthLogin("warn", "Local SQLite lookup failed.", {
            message: sqliteErr instanceof Error ? sqliteErr.message : String(sqliteErr),
          });
        }

        if (!resolvedUser && dbError) {
          throw new ForbiddenError(dbError);
        }
      }
    }

    if (!resolvedUser) {
      logAuthLogin("info", "Login rejected: invalid credentials.", { storageMode });
      await recordAuditLog({
        actorId: normalizedEmail,
        actorRole: "guest",
        action: "LOGIN_FAILED",
        resource: "/api/auth/login",
        outcome: "Blocked",
      }).catch(() => {});
      throw new UnauthorizedError("Invalid email address or password.");
    }

    logAuthLogin("info", "Login succeeded.", {
      userId: resolvedUser.id,
      role: resolvedUser.role,
      authSource,
    });

    // Best-effort timestamp update & audit log
    if (storageMode === "supabase") {
      const sbAdmin = getSupabaseServerClient();
      if (sbAdmin) {
        try {
          await sbAdmin
            .from("profiles")
            .update({ updated_at: new Date().toISOString() })
            .eq("id", resolvedUser.id);
        } catch {
          // Non-fatal timestamp update
        }
      }
    }

    if (!isProductionServerless()) {
      try {
        await execute(`UPDATE profiles SET updated_at = datetime('now') WHERE id = ?`, [
          resolvedUser.id,
        ]);
      } catch {
        // Non-fatal local timestamp update
      }
    }

    await recordAuditLog({
      actorId: resolvedUser.id,
      actorRole: resolvedUser.role,
      action: "LOGIN_SUCCESS",
      resource: ROLE_PORTAL_MAP[resolvedUser.role],
      outcome: "Allowed",
    }).catch(() => {});

    const cookieCfg = buildSessionCookieConfig(resolvedUser, rememberMe, request);
    const redirectTo = ROLE_PORTAL_MAP[resolvedUser.role] || "/portal/student";
    const response = NextResponse.json({
      ok: true,
      user: resolvedUser,
      redirectTo,
    });
    response.cookies.set(cookieCfg.name, cookieCfg.value, cookieCfg.options);
    return response;
  } catch (err) {
    return handleApiError(err);
  }
}
