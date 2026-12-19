import React from "react";

type BadgeVariant = "navy" | "teal" | "blue" | "amber" | "slate" | "red";

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  navy: "bg-[#10283F]/10 text-[#10283F] border-[#10283F]/20",
  teal: "bg-[#00796B]/10 text-[#00796B] border-[#00796B]/20",
  blue: "bg-[#215ABD]/10 text-[#215ABD] border-[#215ABD]/20",
  amber: "bg-amber-50 text-amber-800 border-amber-200",
  slate: "bg-slate-100 text-slate-700 border-slate-200",
  red: "bg-red-50 text-red-700 border-red-200",
};

export function Badge({
  children,
  variant = "slate",
  className = "",
}: {
  children: React.ReactNode;
  variant?: BadgeVariant;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${VARIANT_CLASSES[variant]} ${className}`}
    >
      {children}
    </span>
  );
}
