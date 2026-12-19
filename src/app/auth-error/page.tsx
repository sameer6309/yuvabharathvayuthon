import React from "react";
import Link from "next/link";
import { AlertCircle, ArrowLeft, Compass } from "lucide-react";

const ERROR_MESSAGES: Record<string, { title: string; detail: string }> = {
  invalid_token: {
    title: "Invalid Verification Token",
    detail: "The authentication or verification token is malformed or could not be verified.",
  },
  forbidden: {
    title: "Authorisation Required",
    detail: "Your account lacks permission for the requested action.",
  },
  expired: {
    title: "Authentication Window Expired",
    detail: "Your authentication session timed out. Please sign in again.",
  },
  generic: {
    title: "Authentication Error",
    detail: "We could not verify your authentication request. Please try signing in again.",
  },
};

export default async function AuthErrorPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string }>;
}) {
  const params = await searchParams;
  const info = ERROR_MESSAGES[params.code || "generic"] || ERROR_MESSAGES.generic;

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#10283F] px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-lg">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-red-100 text-red-600">
          <AlertCircle className="h-6 w-6" aria-hidden="true" />
        </div>
        <div className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
          <Compass className="h-3.5 w-3.5 text-[#00796B]" /> YUVA BHARATH
        </div>
        <h1 className="mt-2 text-xl font-bold text-[#10283F]">{info.title}</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">{info.detail}</p>
        <div className="mt-6 flex flex-col gap-2.5">
          <Link
            href="/login"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#215ABD] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1a499b]"
          >
            <ArrowLeft className="h-4 w-4" /> Return to Login
          </Link>
        </div>
      </div>
    </div>
  );
}
