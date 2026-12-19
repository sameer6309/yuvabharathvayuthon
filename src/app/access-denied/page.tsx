import React from "react";
import Link from "next/link";
import { ShieldAlert, ArrowRight } from "lucide-react";
import { getServerSession, ROLE_PORTAL_MAP } from "@/lib/server-auth";
import { BrandLogo } from "@/components/layout/BrandLogo";

export const dynamic = "force-dynamic";

export default async function AccessDeniedPage({
  searchParams,
}: {
  searchParams: Promise<{ attempted?: string }>;
}) {
  const params = await searchParams;
  const session = await getServerSession();
  const safeDestination = session.authenticated
    ? ROLE_PORTAL_MAP[session.user.role]
    : "/login";

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F5F8FC] px-4 py-12">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <Link href="/" className="inline-block mb-5">
          <BrandLogo variant="light" size="sm" />
        </Link>
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
          <ShieldAlert className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="mt-4 text-xl font-bold text-[#10283F]">Access Denied</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          {session.authenticated
            ? `Your verified account (${session.user.email}, role: ${session.user.role}) does not have permission to access ${
                params.attempted || "that portal"
              }.`
            : "You must sign in with an authorised role account to view that portal."}
        </p>
        <p className="mt-3 rounded-lg bg-[#F5F8FC] p-3 text-xs text-slate-600">
          Role permissions are enforced on the server. Users cannot escalate or switch roles via
          frontend controls.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href={safeDestination}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#215ABD] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1a499b]"
          >
            {session.authenticated ? "Go to My Authorised Portal" : "Sign In"}
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
