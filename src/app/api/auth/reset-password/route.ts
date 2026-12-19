import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { resetAccountPasswordWithToken, verifyActionToken } from "@/lib/server-auth";
import { execute } from "@/lib/db";
import { handleApiError, NotFoundError, UnauthorizedError, ValidationError } from "@/lib/services/errors";

const ResetSchema = z
  .object({
    token: z.string().optional(),
    password: z.string().min(8, "New password must be at least 8 characters long.").max(128),
    confirmPassword: z.string().min(1),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export async function POST(request: Request) {
  try {
    const json = await request.json();
    const parsed = ResetSchema.parse(json);

    if (!parsed.token) {
      throw new ValidationError(
        "A signed password reset token is required. Use Forgot Password to request a reset link from an email delivery integration."
      );
    }

    const check = verifyActionToken(parsed.token, "reset");
    if (!check.valid) {
      throw new UnauthorizedError(check.error);
    }

    const updated = resetAccountPasswordWithToken({
      email: check.email,
      newPassword: parsed.password,
    });
    if (!updated.ok) {
      throw new NotFoundError(updated.error);
    }

    const salt = crypto.randomBytes(16).toString("hex");
    const hash = crypto.scryptSync(parsed.password, salt, 64).toString("hex");
    await execute(
      `UPDATE profiles SET password_salt = ?, password_hash = ?, updated_at = datetime('now') WHERE LOWER(email) = LOWER(?)`,
      [salt, hash, check.email]
    );

    return NextResponse.json({
      ok: true,
      message: "Password updated successfully. You may now sign in with your new password.",
    });
  } catch (err) {
    return handleApiError(err);
  }
}
