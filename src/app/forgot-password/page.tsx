"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Mail } from "lucide-react";
import { forgotPasswordRequest } from "@/lib/api-client";
import { BrandLogo } from "@/components/layout/BrandLogo";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Please enter a valid email address.");
      return;
    }

    setLoading(true);
    const res = await forgotPasswordRequest(email.trim());
    setLoading(false);

    if (!res.ok) {
      setError(res.error || "Unable to process password reset request.");
      return;
    }
    setMessage(
      res.data?.message ||
        "If an account matches this email, recovery steps have been initiated."
    );
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#10283F] px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 shadow-lg sm:p-9">
        <Link href="/" className="inline-block">
          <BrandLogo variant="light" subtitle="Account Recovery" />
        </Link>

        <h1 className="mt-5 text-xl font-bold text-[#10283F]">Forgot Password</h1>
        <p className="mt-1 text-sm text-slate-600">
          Enter your registered email address to request a verified password reset.
        </p>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-800"
          >
            {error}
          </div>
        )}

        {message && (
          <div
            role="status"
            className="mt-4 flex items-start gap-2 rounded-xl border border-[#00796B]/30 bg-[#00796B]/10 p-3 text-xs text-[#10283F]"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#00796B]" />
            <span>{message}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
          <div>
            <label htmlFor="fp-email" className="block text-sm font-semibold text-[#10283F]">
              Registered Email Address
            </label>
            <div className="relative mt-1.5">
              <Mail
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="fp-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@institution.edu.in"
                className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-3 text-sm text-[#10283F]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-[#215ABD] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1a499b] disabled:opacity-60"
          >
            {loading ? "Submitting..." : "Request Reset Instructions"}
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
