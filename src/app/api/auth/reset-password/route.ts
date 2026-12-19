import { NextResponse } from "next/server";
import { z } from "zod";
import {
  hashPasswordWithSalt,
  resetAccountPasswordWithToken,
  verifyActionToken,
} from "@/lib/server-auth";
import { execute } from "@/lib/db";
import { getSupabaseServerClient, isProductionServerless } from "@/lib/supabase";
import {
  handleApiError,
  NotFoundError,
  ServiceUnavailableError,
  UnauthorizedError,
  ValidationError,
} from "@/lib/services/errors";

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

    const normalizedEmail = check.email.trim().toLowerCase();
    const sbAdmin = getSupabaseServerClient();

    if (sbAdmin) {
      const { salt, hash } = hashPasswordWithSalt(parsed.password);
      const { data: updatedRow, error: sbErr } = await sbAdmin
        .from("profiles")
        .update({
          password_salt: salt,
          password_hash: hash,
          updated_at: new Date().toISOString(),
        })
        .eq("email", normalizedEmail)
        .select("id, auth_user_id")
        .maybeSingle();

      if (sbErr) {
        console.error("[Auth Reset] Failed updating Supabase profile password hash.", {
          code: sbErr.code,
          message: sbErr.message,
        });
        throw new ServiceUnavailableError(
          "Unable to update your password in the production database."
        );
      }

      if (!updatedRow && isProductionServerless()) {
        throw new NotFoundError("No matching active account was found for that password reset.");
      }

      if (updatedRow?.auth_user_id) {
        const { error: authErr } = await sbAdmin.auth.admin.updateUserById(
          String(updatedRow.auth_user_id),
          { password: parsed.password }
        );
        if (authErr) {
          console.warn("[Auth Reset] Supabase Auth password sync warning.", {
            message: authErr.message,
          });
        }
      }

      if (!isProductionServerless()) {
        resetAccountPasswordWithToken({ email: normalizedEmail, newPassword: parsed.password });
        try {
          await execute(
            `UPDATE profiles SET password_salt = ?, password_hash = ?, updated_at = datetime('now') WHERE LOWER(email) = LOWER(?)`,
            [salt, hash, normalizedEmail]
          );
        } catch {
          // Non-fatal local sync
        }
      }

      return NextResponse.json({
        ok: true,
        message: "Password updated successfully. You may now sign in with your new password.",
      });
    }

    if (isProductionServerless()) {
      throw new ServiceUnavailableError(
        "Password reset is temporarily unavailable because the production database (Supabase) is not configured."
      );
    }

    const updated = resetAccountPasswordWithToken({
      email: normalizedEmail,
      newPassword: parsed.password,
    });
    if (!updated.ok) {
      throw new NotFoundError(updated.error);
    }

    await execute(
      `UPDATE profiles SET password_salt = ?, password_hash = ?, updated_at = datetime('now') WHERE LOWER(email) = LOWER(?)`,
      [updated.salt, updated.hash, normalizedEmail]
    );

    return NextResponse.json({
      ok: true,
      message: "Password updated successfully. You may now sign in with your new password.",
    });
  } catch (err) {
    return handleApiError(err);
  }
}
