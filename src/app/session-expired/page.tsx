import React from "react";
import Link from "next/link";
import { Clock, Compass, LogIn } from "lucide-react";

export default async function SessionExpiredPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const params = await searchParams;
  const loginHref = params.next
    ? `/login?reason=expired&next=${encodeURIComponent(params.next)}`
    : "/login?reason=expired";

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#10283F] px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-lg">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
          <Clock className="h-6 w-6" aria-hidden="true" />
        </div>
        <div className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
          <Compass className="h-3.5 w-3.5 text-[#00796B]" /> YUVA BHARATH
        </div>
        <h1 className="mt-2 text-xl font-bold text-[#10283F]">Session Expired</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          For your security, your Yuva Bharath session has expired. Please sign in again to resume
          your workspace.
        </p>
        <div className="mt-6 flex flex-col gap-2.5">
          <Link
            href={loginHref}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00796B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#006357]"
          >
            <LogIn className="h-4 w-4" /> Sign in again
          </Link>
          <Link
            href="/forgot-password"
            className="text-xs font-semibold text-[#215ABD] hover:underline"
          >
            Need help signing in?
          </Link>
        </div>
      </div>
    </div>
  );
}
