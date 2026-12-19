import { NextResponse } from "next/server";
import { getServerSession, ROLE_PORTAL_MAP, SESSION_COOKIE_NAME } from "@/lib/server-auth";

export async function GET() {
  const session = await getServerSession();
  if (!session.authenticated) {
    const res = NextResponse.json(
      {
        authenticated: false,
        reason: session.reason,
        message:
          session.reason === "expired"
            ? "Your session has expired. Please sign in again."
            : "Not signed in.",
      },
      { status: 200 }
    );
    if (session.reason === "expired" || session.reason === "invalid") {
      res.cookies.delete(SESSION_COOKIE_NAME);
    }
    return res;
  }

  return NextResponse.json({
    authenticated: true,
    user: session.user,
    portalPath: ROLE_PORTAL_MAP[session.user.role],
  });
}
