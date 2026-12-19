import React from "react";
import type { LucideIcon } from "lucide-react";

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  accent = "blue",
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon: LucideIcon;
  accent?: "navy" | "teal" | "blue" | "amber";
}) {
  const accentClasses = {
    navy: "bg-[#10283F]/10 text-[#10283F]",
    teal: "bg-[#00796B]/10 text-[#00796B]",
    blue: "bg-[#215ABD]/10 text-[#215ABD]",
    amber: "bg-amber-100 text-amber-700",
  }[accent];

  return (
    <div className="enterprise-card enterprise-card-hover p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</p>
          <p className="mt-2 text-2xl font-bold text-[#10283F]">{value}</p>
          {hint && <p className="mt-1 text-xs text-slate-600">{hint}</p>}
        </div>
        <div className={`rounded-xl p-2.5 ${accentClasses}`}>
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>
      </div>
    </div>
  );
}
