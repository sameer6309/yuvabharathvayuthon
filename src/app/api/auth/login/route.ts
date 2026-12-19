import { NextResponse } from "next/server";
import {
  authenticateCredentials,
  buildSessionCookieConfig,
  ROLE_PORTAL_MAP,
} from "@/lib/server-auth";
import { execute } from "@/lib/db";
import { handleApiError, UnauthorizedError } from "@/lib/services/errors";
import { enforceRateLimit } from "@/lib/services/rate-limit";
import { LoginInputSchema } from "@/lib/services/validation";
import { recordAuditLog } from "@/lib/services/audit-service";

export async function POST(request: Request) {
  try {
    const ip = request.headers.get("x-forwarded-for") || "local";
    enforceRateLimit(`auth:login:${ip}`, 25, 60_000);

    const json = await request.json();
    const { email, password, rememberMe } = LoginInputSchema.parse(json);

    const auth = authenticateCredentials(email, password);
    if (!auth.ok) {
      await recordAuditLog({
        actorId: email.toLowerCase(),
        actorRole: "guest",
        action: "LOGIN_FAILED",
        resource: "/api/auth/login",
        outcome: "Blocked",
      });
      throw new UnauthorizedError(auth.error);
    }

    // Ensure profile exists in SQLite (preserving existing accounts)
    await execute(
      `UPDATE profiles SET updated_at = datetime('now') WHERE id = ?`,
      [auth.user.id]
    );

    await recordAuditLog({
      actorId: auth.user.id,
      actorRole: auth.user.role,
      action: "LOGIN_SUCCESS",
      resource: ROLE_PORTAL_MAP[auth.user.role],
      outcome: "Allowed",
    });

    const cookieCfg = buildSessionCookieConfig(auth.user, rememberMe, request);
    const response = NextResponse.json({
      ok: true,
      user: auth.user,
      redirectTo: ROLE_PORTAL_MAP[auth.user.role],
    });
    response.cookies.set(cookieCfg.name, cookieCfg.value, cookieCfg.options);
    return response;
  } catch (err) {
    return handleApiError(err);
  }
}
