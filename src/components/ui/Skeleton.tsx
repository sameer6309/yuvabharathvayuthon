import React from "react";

export function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-lg bg-slate-200/80 ${className}`}
    />
  );
}

export function ChartSkeleton() {
  return (
    <div
      aria-label="Loading chart"
      className="flex h-56 w-full flex-col justify-end gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-4"
    >
      <div className="flex h-full items-end gap-3">
        <Skeleton className="h-[45%] flex-1" />
        <Skeleton className="h-[72%] flex-1" />
        <Skeleton className="h-[58%] flex-1" />
        <Skeleton className="h-[85%] flex-1" />
      </div>
      <Skeleton className="h-3 w-1/3" />
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading workspace">
      <div className="enterprise-card p-6">
        <Skeleton className="h-7 w-64" />
        <Skeleton className="mt-2 h-4 w-96 max-w-full" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((n) => (
          <div key={n} className="enterprise-card p-5 space-y-2">
            <Skeleton className="h-3 w-28" />
            <Skeleton className="h-7 w-20" />
            <Skeleton className="h-3 w-36" />
          </div>
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="enterprise-card p-6 lg:col-span-7 space-y-3">
          <Skeleton className="h-5 w-48" />
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
        <div className="enterprise-card p-6 lg:col-span-5 space-y-3">
          <Skeleton className="h-5 w-44" />
          <Skeleton className="h-40 w-full" />
        </div>
      </div>
    </div>
  );
}
