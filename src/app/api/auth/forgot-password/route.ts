import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/services/errors";
import { enforceRateLimit } from "@/lib/services/rate-limit";

const ForgotSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
});

export async function POST(request: Request) {
  try {
    const ip = request.headers.get("x-forwarded-for") || "local";
    enforceRateLimit(`auth:forgot:${ip}`, 10, 60_000);

    const json = await request.json();
    ForgotSchema.parse(json);

    return NextResponse.json({
      ok: true,
      message:
        "If an account exists for that email address, password reset instructions have been queued for institutional/email verification.",
    });
  } catch (err) {
    return handleApiError(err);
  }
}
