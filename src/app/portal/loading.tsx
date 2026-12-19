import React from "react";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { DashboardSkeleton } from "@/components/ui/Skeleton";

export default function PortalLoading() {
  return (
    <div className="min-h-screen bg-[#F5F8FC] p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-5 py-3 shadow-xs">
          <BrandLogo variant="light" subtitle="Loading authorised workspace..." />
          <span className="text-xs font-medium text-slate-500">Verifying session</span>
        </div>
        <DashboardSkeleton />
      </div>
    </div>
  );
}
