import { NextResponse, type NextRequest } from "next/server";
import {
  buildClearSessionCookieOptions,
  ROLE_PORTAL_MAP,
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from "@/lib/server-auth";
import type { UserRole } from "@/types/yuva";

const PORTAL_PREFIX_ROLE: Array<{ prefix: string; role: UserRole }> = [
  { prefix: "/portal/student", role: "student" },
  { prefix: "/portal/recruiter", role: "recruiter" },
  { prefix: "/portal/organiser", role: "organiser" },
  { prefix: "/portal/college", role: "college" },
  { prefix: "/portal/mentor", role: "mentor" },
  { prefix: "/portal/government", role: "government" },
  { prefix: "/portal/admin", role: "admin" },
];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const verification = verifySessionToken(token);

  // 1. Keep "/" as the public entry landing page (authenticated users see quick portal link in navbar/hero)
  // 2. Redirect already-authenticated users away from /login* and /register to their authorised portal
  if ((pathname === "/login" || pathname.startsWith("/login/") || pathname === "/register") && verification.valid) {
    const target = ROLE_PORTAL_MAP[verification.payload.role] || "/portal/student";
    return NextResponse.redirect(new URL(target, request.url));
  }

  // 3. Protect all /portal/* routes strictly on the server
  if (pathname.startsWith("/portal")) {
    if (!verification.valid) {
      if (verification.reason === "expired") {
        const expUrl = new URL("/session-expired", request.url);
        expUrl.searchParams.set("next", pathname);
        const res = NextResponse.redirect(expUrl);
        res.cookies.set(SESSION_COOKIE_NAME, "", buildClearSessionCookieOptions(request));
        return res;
      }
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("next", pathname);
      const res = NextResponse.redirect(loginUrl);
      if (token) {
        res.cookies.set(SESSION_COOKIE_NAME, "", buildClearSessionCookieOptions(request));
      }
      return res;
    }

    const matched = PORTAL_PREFIX_ROLE.find((p) => pathname.startsWith(p.prefix));
    if (matched && matched.role !== verification.payload.role) {
      const deniedUrl = new URL("/access-denied", request.url);
      deniedUrl.searchParams.set("attempted", pathname);
      return NextResponse.redirect(deniedUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/login", "/login/:path*", "/register", "/portal/:path*"],
};
