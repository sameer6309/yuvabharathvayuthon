"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, CheckCircle2, Eye, EyeOff, Lock } from "lucide-react";
import { resetPasswordRequest } from "@/lib/api-client";
import { BrandLogo } from "@/components/layout/BrandLogo";

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (password.length < 8) {
      setError("New password must be at least 8 characters long.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    const res = await resetPasswordRequest({ token, password, confirmPassword });
    setLoading(false);

    if (!res.ok) {
      setError(res.error || "Unable to reset password.");
      return;
    }

    setSuccess(res.data?.message || "Password reset completed.");
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#10283F] px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 shadow-lg sm:p-9">
        <Link href="/" className="inline-block">
          <BrandLogo variant="light" subtitle="Password Reset" />
        </Link>

        <h1 className="mt-5 text-xl font-bold text-[#10283F]">Set New Password</h1>
        <p className="mt-1 text-sm text-slate-600">
          Choose a strong password (minimum 8 characters) to update your account.
        </p>

        {!token && (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            No signed reset token detected in the URL. Email delivery integration is required to
            issue reset links in production.
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-800"
          >
            {error}
          </div>
        )}

        {success && (
          <div
            role="status"
            className="mt-4 flex items-start gap-2 rounded-xl border border-[#00796B]/30 bg-[#00796B]/10 p-3 text-xs text-[#10283F]"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#00796B]" />
            <span>{success}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
          <div>
            <label htmlFor="rp-pw" className="block text-sm font-semibold text-[#10283F]">
              New Password
            </label>
            <div className="relative mt-1.5">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="rp-pw"
                type={showPw ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min. 8 characters"
                className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-10 text-sm text-[#10283F]"
              />
              <button
                type="button"
                onClick={() => setShowPw((v) => !v)}
                aria-label={showPw ? "Hide password" : "Show password"}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500"
              >
                {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="rp-cpw" className="block text-sm font-semibold text-[#10283F]">
              Confirm New Password
            </label>
            <input
              id="rp-cpw"
              type={showPw ? "text" : "password"}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter password"
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm text-[#10283F]"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-[#00796B] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#006357] disabled:opacity-60"
          >
            {loading ? "Updating Password..." : "Update Password"}
          </button>
        </form>

        <div className="mt-6 border-t border-slate-100 pt-4">
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#215ABD] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Login
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#10283F]" />}>
      <ResetPasswordForm />
    </Suspense>
  );
}
