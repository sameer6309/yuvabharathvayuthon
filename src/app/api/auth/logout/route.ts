import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  buildClearSessionCookieOptions,
  getServerSession,
  revokeSessionToken,
  SESSION_COOKIE_NAME,
} from "@/lib/server-auth";
import { execute } from "@/lib/db";
import { isProductionServerless } from "@/lib/supabase";
import { recordAuditLog } from "@/lib/services/audit-service";

export async function POST(request: Request) {
  const session = await getServerSession();
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  revokeSessionToken(token);

  if (session.authenticated && !isProductionServerless()) {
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
  response.cookies.set(SESSION_COOKIE_NAME, "", buildClearSessionCookieOptions(request));
  return response;
}
