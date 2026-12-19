import { NextResponse } from "next/server";
import { getServerSession, verifyActionToken } from "@/lib/server-auth";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const token = searchParams.get("token");

  if (token) {
    const check = verifyActionToken(token, "verify");
    if (!check.valid) {
      return NextResponse.json(
        { verified: false, message: check.error },
        { status: 400 }
      );
    }
    return NextResponse.json({
      verified: true,
      email: check.email,
      message: "Email verification token confirmed.",
    });
  }

  const session = await getServerSession();
  if (!session.authenticated) {
    return NextResponse.json(
      { verified: false, authenticated: false, message: "Sign in to view email verification status." },
      { status: 401 }
    );
  }

  return NextResponse.json({
    verified: true,
    authenticated: true,
    email: session.user.email,
    method: "Server session account verification",
  });
}
