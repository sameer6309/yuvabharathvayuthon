import { NextResponse } from "next/server";
import {
  authenticateCredentials,
  buildSessionCookieConfig,
  cacheAuthenticatedAccount,
  ROLE_PORTAL_MAP,
  verifyPasswordHash,
} from "@/lib/server-auth";
import { execute, queryOne } from "@/lib/db";
import { getSupabaseServerClient, isSupabaseConfigured } from "@/lib/supabase";
import { createSupabaseServerClientOrNull } from "@/lib/supabase/server";
import { ForbiddenError, handleApiError, UnauthorizedError } from "@/lib/services/errors";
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

const AUTH_SB_BACKOFF_MS = 60_000;
let authSbBackoffUntil = 0;

async function trySupabaseSignIn(
  email: string,
  password: string
): Promise<
  | { status: "success"; user: AuthUser }
  | { status: "unverified" }
  | { status: "invalid_credentials" }
  | { status: "unavailable" }
> {
  if (!isSupabaseConfigured() || Date.now() < authSbBackoffUntil) {
    return { status: "unavailable" };
  }

  try {
    const supabase = await createSupabaseServerClientOrNull();
    if (!supabase) return { status: "unavailable" };

    const result = await Promise.race([
      supabase.auth.signInWithPassword({ email, password }),
      new Promise<{ data: null; error: { message: string; name: string } }>((resolve) =>
        setTimeout(() => resolve({ data: null, error: { message: "timeout", name: "TimeoutError" } }), 3500)
      ),
    ]);

    if (result.error) {
      const msg = (result.error.message || "").toLowerCase();
      if (msg.includes("email not confirmed") || msg.includes("unverified")) {
        return { status: "unverified" };
      }
      if (msg.includes("invalid login credentials") || msg.includes("invalid credentials")) {
        authSbBackoffUntil = 0;
        return { status: "invalid_credentials" };
      }
      authSbBackoffUntil = Date.now() + AUTH_SB_BACKOFF_MS;
      return { status: "unavailable" };
    }

    const sbUser = result.data?.user;
    if (!sbUser) return { status: "invalid_credentials" };

    if (!sbUser.email_confirmed_at && process.env.SUPABASE_REQUIRE_EMAIL_VERIFIED === "true") {
      return { status: "unverified" };
    }

    authSbBackoffUntil = 0;

    // Fetch role & profile from existing Supabase tables (using server-only client when available)
    const adminClient = getSupabaseServerClient() ?? supabase;
    let role: UserRole = "student";
    let name =
      (sbUser.user_metadata?.name as string | undefined) ||
      (sbUser.user_metadata?.full_name as string | undefined) ||
      email.split("@")[0];
    let organisation = (sbUser.user_metadata?.organisation as string | undefined) || "";
    let state = (sbUser.user_metadata?.state as string | undefined) || undefined;
    let district = (sbUser.user_metadata?.district as string | undefined) || undefined;
    let profileId = sbUser.id;

    try {
      const { data: profile } = await adminClient
        .from("profiles")
        .select("id, name, institution, district, state, approved")
        .or(`auth_user_id.eq.${sbUser.id},email.eq.${email.toLowerCase()}`)
        .maybeSingle();

      if (profile) {
        profileId = String(profile.id || sbUser.id);
        name = String(profile.name || name);
        organisation = String(profile.institution || organisation);
        district = profile.district ? String(profile.district) : district;
        state = profile.state ? String(profile.state) : state;

        const { data: roleRow } = await adminClient
          .from("user_roles")
          .select("role")
          .eq("profile_id", profileId)
          .maybeSingle();

        const rawRole = String(roleRow?.role || sbUser.user_metadata?.role || "student") as UserRole;
        if (VALID_ROLES.has(rawRole)) role = rawRole;
      } else {
        const metaRole = String(sbUser.user_metadata?.role || "student") as UserRole;
        if (VALID_ROLES.has(metaRole)) role = metaRole;
      }
    } catch {
      const metaRole = String(sbUser.user_metadata?.role || "student") as UserRole;
      if (VALID_ROLES.has(metaRole)) role = metaRole;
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
  } catch {
    authSbBackoffUntil = Date.now() + AUTH_SB_BACKOFF_MS;
    return { status: "unavailable" };
  }
}

export async function POST(request: Request) {
  try {
    const ip = request.headers.get("x-forwarded-for") || "local";
    enforceRateLimit(`auth:login:${ip}`, 25, 60_000);

    const json = await request.json();
    const { email, password, rememberMe } = LoginInputSchema.parse(json);

    let resolvedUser: AuthUser | null = null;

    // 1. Try Supabase Auth when configured & reachable
    const sbAuth = await trySupabaseSignIn(email, password);
    if (sbAuth.status === "unverified") {
      throw new ForbiddenError(
        "Your email address has not been verified yet. Please check your inbox and verify your email before signing in."
      );
    }
    if (sbAuth.status === "success") {
      resolvedUser = sbAuth.user;
    }

    // 2. Fallback to local auth store (supports pre-seeded pilot accounts & offline/local mode)
    if (!resolvedUser) {
      const localAuth = authenticateCredentials(email, password);
      if (localAuth.ok) {
        resolvedUser = localAuth.user;
      } else {
        // 3. Fallback to SQLite profiles + user_roles (fixes accounts missing from gitignored auth-store.json)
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
            [email.trim()]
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
        } catch {
          // Non-fatal if SQLite unavailable
        }

        if (!resolvedUser) {
          try {
            await recordAuditLog({
              actorId: email.toLowerCase(),
              actorRole: "guest",
              action: "LOGIN_FAILED",
              resource: "/api/auth/login",
              outcome: "Blocked",
            });
          } catch {
            // Non-fatal in read-only serverless environments
          }
          throw new UnauthorizedError(dbError || localAuth.error);
        }
      }
    }

    // 3. Best-effort SQLite timestamp update & audit log (never block valid login on disk errors)
    try {
      await execute(`UPDATE profiles SET updated_at = datetime('now') WHERE id = ?`, [
        resolvedUser.id,
      ]);
      await recordAuditLog({
        actorId: resolvedUser.id,
        actorRole: resolvedUser.role,
        action: "LOGIN_SUCCESS",
        resource: ROLE_PORTAL_MAP[resolvedUser.role],
        outcome: "Allowed",
      });
    } catch {
      // Non-fatal in serverless deployments
    }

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
