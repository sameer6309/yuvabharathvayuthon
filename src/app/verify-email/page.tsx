"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, MailCheck, ShieldAlert } from "lucide-react";
import { checkEmailVerification } from "@/lib/api-client";
import { BrandLogo } from "@/components/layout/BrandLogo";

function VerifyEmailStatusContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || undefined;
  const code = searchParams.get("code") || undefined;
  const pendingEmail = searchParams.get("email") || undefined;

  const [loading, setLoading] = useState(true);
  const [verified, setVerified] = useState(false);
  const [email, setEmail] = useState<string | undefined>(pendingEmail);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    void checkEmailVerification(token, code).then((res) => {
      if (!active) return;
      setVerified(Boolean(res.data?.verified));
      setEmail(res.data?.email || pendingEmail);
      setMessage(res.data?.message || res.error || "Verification status unavailable.");
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [token, code, pendingEmail]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F5F8FC] px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <div className="mb-4 flex justify-center">
          <Link href="/" className="inline-block">
            <BrandLogo variant="light" size="sm" />
          </Link>
        </div>
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#00796B]/10 text-[#00796B]">
          {verified ? (
            <MailCheck className="h-6 w-6" aria-hidden="true" />
          ) : (
            <ShieldAlert className="h-6 w-6 text-amber-600" aria-hidden="true" />
          )}
        </div>
        <h1 className="mt-4 text-xl font-bold text-[#10283F]">Email Verification Status</h1>

        {loading ? (
          <p className="mt-3 text-sm text-slate-600">Checking verification status...</p>
        ) : (
          <div className="mt-3 space-y-3">
            <div
              className={`rounded-xl border p-3.5 text-xs ${
                verified
                  ? "border-[#00796B]/30 bg-[#00796B]/10 text-[#10283F]"
                  : "border-amber-200 bg-amber-50 text-amber-900"
              }`}
            >
              <div className="flex items-center justify-center gap-1.5 font-semibold">
                {verified && <CheckCircle2 className="h-4 w-4 text-[#00796B]" />}
                <span>{verified ? "Verified" : "Verification Pending / Sign-In Required"}</span>
              </div>
              {email && <p className="mt-1 font-medium">{email}</p>}
              <p className="mt-1">{message}</p>
            </div>

            <div className="pt-2">
              <Link
                href="/login"
                className="inline-block rounded-xl bg-[#215ABD] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1a499b]"
              >
                Continue to Login / Portal
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F5F8FC]" />}>
      <VerifyEmailStatusContent />
    </Suspense>
  );
}
