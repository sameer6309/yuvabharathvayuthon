import { NextResponse } from "next/server";
import { getServerSession, verifyActionToken } from "@/lib/server-auth";
import { getSupabaseServerClient, isSupabaseConfigured } from "@/lib/supabase";
import { createSupabaseServerClientOrNull } from "@/lib/supabase/server";

function isMissingColumnError(err: { code?: string | null; message?: string | null } | null): boolean {
  if (!err) return false;
  const code = String(err.code || "").toUpperCase();
  const msg = String(err.message || "").toLowerCase();
  return code === "42703" || code === "PGRST204" || msg.includes("could not find the");
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const token = searchParams.get("token");

  // 1. Handle Supabase Auth PKCE email confirmation callback (?code=...)
  if (code && isSupabaseConfigured()) {
    try {
      const supabase = await createSupabaseServerClientOrNull();
      if (!supabase) {
        return NextResponse.json(
          { verified: false, message: "Supabase Auth client is not configured." },
          { status: 503 }
        );
      }
      const { data, error } = await supabase.auth.exchangeCodeForSession(code);
      if (error || !data?.user) {
        return NextResponse.json(
          {
            verified: false,
            message: error?.message || "Email verification link is invalid or expired.",
          },
          { status: 400 }
        );
      }

      const authUserId = data.user.id;
      const email = (data.user.email || "").toLowerCase();
      const sbAdmin = getSupabaseServerClient();
      if (sbAdmin && authUserId) {
        // Target existing profile by UUID (id === auth.users.id); skip cleanly if email_verified column is absent
        const { error: updErr } = await sbAdmin
          .from("profiles")
          .update({ email_verified: true })
          .eq("id", authUserId);

        if (updErr && !isMissingColumnError(updErr)) {
          console.warn("[Auth Verify] Failed updating profiles.email_verified.", {
            code: updErr.code || undefined,
            message: updErr.message,
          });
        }
      }

      return NextResponse.json({
        verified: true,
        email,
        message: "Email verified successfully! You can now sign in to your portal.",
      });
    } catch (err) {
      console.error("[Auth Verify] Supabase code exchange failed.", {
        message: err instanceof Error ? err.message : String(err),
      });
      return NextResponse.json(
        { verified: false, message: "Unable to complete email verification." },
        { status: 500 }
      );
    }
  }

  // 2. Handle signed app-level verification token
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

  // 3. Fallback: inspect current server session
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
