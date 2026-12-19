import { NextResponse } from "next/server";
import {
  authenticateCredentials,
  buildSessionCookieConfig,
  cacheAuthenticatedAccount,
  PUBLIC_REGISTER_ROLES,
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

const PUBLIC_ROLES_SET = new Set<UserRole>(PUBLIC_REGISTER_ROLES);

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

function isMissingColumnError(err: { code?: string | null; message?: string | null } | null): boolean {
  if (!err) return false;
  const code = String(err.code || "").toUpperCase();
  const msg = String(err.message || "").toLowerCase();
  return code === "42703" || code === "PGRST204" || msg.includes("could not find the");
}

function escapeLikePattern(value: string): string {
  return value.replace(/[%_\\]/g, "\\$&");
}

function logAuthLogin(
  level: "info" | "warn" | "error",
  msg: string,
  meta?: Record<string, unknown>
) {
  const safeMeta = meta ? ` ${JSON.stringify(meta)}` : "";
  if (level === "error") console.error(`[Auth Login] ${msg}${safeMeta}`);
  else if (level === "warn") console.warn(`[Auth Login] ${msg}${safeMeta}`);
  else console.info(`[Auth Login] ${msg}${safeMeta}`);
}

/**
 * Resolves role with strict privilege safety:
 * 1. Authoritative public.user_roles rows (when table exists and has rows)
 * 2. Server-only app_metadata.role (cannot be edited by clients)
 * 3. user_metadata.role ONLY if it is one of the 5 public roles (NEVER admin/government)
 * 4. Default: 'student'
 */
function resolveSafeRole(
  roleRows: Array<{ role?: string | null }> | null | undefined,
  appMetaRole?: string | null,
  userMetaRole?: string | null
): UserRole {
  const found = (roleRows || [])
    .map((r) => String(r?.role || "").toLowerCase() as UserRole)
    .filter((r) => VALID_ROLES.has(r));

  if (found.length === 1) return found[0];
  if (found.length > 1) {
    const normalizedApp = String(appMetaRole || "").toLowerCase() as UserRole;
    if (normalizedApp && found.includes(normalizedApp)) {
      return normalizedApp;
    }
    for (const r of ROLE_PRIORITY) {
      if (found.includes(r)) return r;
    }
  }

  const normalizedApp = String(appMetaRole || "").toLowerCase() as UserRole;
  if (VALID_ROLES.has(normalizedApp)) {
    return normalizedApp;
  }

  const normalizedUserMeta = String(userMetaRole || "").toLowerCase() as UserRole;
  if (PUBLIC_ROLES_SET.has(normalizedUserMeta)) {
    return normalizedUserMeta;
  }

  return "student";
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

    const adminClient = getSupabaseServerClient() ?? supabase;
    const appMetaRole = (sbUser.app_metadata?.role as string | undefined) || null;
    const userMetaRole = (sbUser.user_metadata?.role as string | undefined) || null;

    let role: UserRole = resolveSafeRole([], appMetaRole, userMetaRole);
    let name =
      (sbUser.user_metadata?.full_name as string | undefined) ||
      (sbUser.user_metadata?.name as string | undefined) ||
      email.split("@")[0];
    let organisation =
      (sbUser.user_metadata?.organisation as string | undefined) ||
      (sbUser.user_metadata?.education as string | undefined) ||
      "";
    let state = (sbUser.user_metadata?.state as string | undefined) || undefined;
    let district = (sbUser.user_metadata?.district as string | undefined) || undefined;
    let profileId = sbUser.id;

    try {
      // Primary lookup: profiles.id === auth.users.id (UUID)
      let profile: Record<string, unknown> | null = null;
      const byIdRes = await adminClient
        .from("profiles")
        .select("*")
        .eq("id", sbUser.id)
        .limit(1);

      if (byIdRes.error) {
        logAuthLogin("warn", "Supabase profile lookup by UUID failed.", {
          code: byIdRes.error.code || undefined,
          message: byIdRes.error.message,
        });
      } else if (Array.isArray(byIdRes.data) && byIdRes.data.length > 0) {
        profile = byIdRes.data[0] as Record<string, unknown>;
      }

      // Fallback lookup: case-insensitive email (duplicate-safe with .limit(1))
      if (!profile) {
        const byEmailRes = await adminClient
          .from("profiles")
          .select("*")
          .ilike("email", escapeLikePattern(email))
          .limit(1);

        if (byEmailRes.error) {
          logAuthLogin("warn", "Supabase profile lookup by email failed.", {
            code: byEmailRes.error.code || undefined,
            message: byEmailRes.error.message,
          });
        } else if (Array.isArray(byEmailRes.data) && byEmailRes.data.length > 0) {
          profile = byEmailRes.data[0] as Record<string, unknown>;
        }
      }

      if (profile) {
        if (profile.approved === false) {
          return { status: "not_approved" };
        }
        profileId = String(profile.id || sbUser.id);
        name = String(profile.full_name || profile.name || name);
        organisation = String(profile.education || profile.institution || organisation);
        district = profile.district ? String(profile.district) : district;
        state = profile.state ? String(profile.state) : state;

        const { data: roleRows, error: roleErr } = await adminClient
          .from("user_roles")
          .select("role")
          .eq("profile_id", profileId)
          .limit(10);

        if (roleErr) {
          if (isMissingTableError(roleErr)) {
            logAuthLogin(
              "warn",
              "public.user_roles table not found; using temporary app_metadata.role fallback until Migration 0006 is executed.",
              { code: roleErr.code || undefined }
            );
          } else {
            logAuthLogin("warn", "Supabase user_roles lookup error after Auth sign-in.", {
              code: roleErr.code || undefined,
              message: roleErr.message,
            });
          }
          role = resolveSafeRole([], appMetaRole, userMetaRole);
        } else {
          role = resolveSafeRole(roleRows, appMetaRole, userMetaRole);
        }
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
    const { data: rows, error } = await sbAdmin
      .from("profiles")
      .select("*")
      .ilike("email", escapeLikePattern(email))
      .limit(1);

    if (error) {
      if (isMissingColumnError(error)) {
        return { status: "not_found_or_mismatch" };
      }
      logAuthLogin("error", "Supabase profiles lookup failed during fallback check.", {
        code: error.code || undefined,
        message: error.message,
      });
      return { status: "unavailable" };
    }

    const row = Array.isArray(rows) ? (rows[0] as Record<string, unknown> | undefined) : undefined;
    if (!row) return { status: "not_found_or_mismatch" };
    if (row.approved === false) return { status: "not_approved" };

    // On live schema without password_salt/password_hash columns, Supabase Auth is authoritative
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
      .eq("profile_id", String(row.id))
      .limit(10);

    if (roleErr && !isMissingTableError(roleErr)) {
      logAuthLogin("warn", "Supabase user_roles lookup failed during profile hash login.", {
        code: roleErr.code || undefined,
        message: roleErr.message,
      });
    }

    const role = resolveSafeRole(roleRows, null, null);

    return {
      status: "success",
      user: {
        id: String(row.id),
        name: String(row.full_name || row.name || email.split("@")[0]),
        email: String(row.email || email).toLowerCase(),
        role,
        organisation: String(row.education || row.institution || ""),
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

      // 2. Fallback: Supabase PostgreSQL scrypt password hash verification (only if columns exist)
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

    // Best-effort local SQLite timestamp update (skip Supabase updated_at if column is absent)
    if (storageMode === "supabase") {
      const sbAdmin = getSupabaseServerClient();
      if (sbAdmin) {
        const { error: updErr } = await sbAdmin
          .from("profiles")
          .update({ updated_at: new Date().toISOString() })
          .eq("id", resolvedUser.id);
        if (updErr && !isMissingColumnError(updErr)) {
          logAuthLogin("warn", "Optional profiles.updated_at update failed.", {
            code: updErr.code || undefined,
            message: updErr.message,
          });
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
