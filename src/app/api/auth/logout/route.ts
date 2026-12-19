import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  getServerSession,
  isSecureCookieRequest,
  revokeSessionToken,
  SESSION_COOKIE_NAME,
} from "@/lib/server-auth";
import { execute } from "@/lib/db";
import { recordAuditLog } from "@/lib/services/audit-service";

export async function POST(request: Request) {
  const session = await getServerSession();
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  revokeSessionToken(token);

  if (session.authenticated) {
    try {
      await execute(
        `INSERT OR IGNORE INTO revoked_tokens (jti, exp) VALUES (?, ?)`,
        [session.payload.jti, session.payload.exp]
      );
      await recordAuditLog({
        actorId: session.user.id,
        actorRole: session.user.role,
        action: "LOGOUT",
        resource: "/api/auth/logout",
        outcome: "Allowed",
      });
    } catch {
      // Non-fatal in serverless environments
    }
  }

  const response = NextResponse.json({ ok: true, message: "Signed out successfully." });
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: isSecureCookieRequest(request),
    maxAge: 0,
  });
  return response;
}
