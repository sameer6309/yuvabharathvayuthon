"use client";

import React from "react";

export function BrandLogo({
  variant = "light",
  compact = false,
  showTagline = false,
  subtitle,
  size = "md",
}: {
  variant?: "light" | "dark";
  compact?: boolean;
  showTagline?: boolean;
  subtitle?: string;
  size?: "sm" | "md" | "lg";
}) {
  const iconSizes = {
    sm: 32,
    md: 36,
    lg: 44,
  };
  const px = iconSizes[size];
  const isDark = variant === "dark";

  return (
    <span className="inline-flex items-center gap-2.5 min-w-0">
      <span
        className={`inline-flex shrink-0 items-center justify-center rounded-lg overflow-hidden ${
          isDark ? "ring-1 ring-white/15 bg-[#10283F]" : "ring-1 ring-slate-200/80 bg-[#10283F]"
        }`}
        style={{ width: px, height: px }}
      >
        {/* Preserves the existing workspace icon.svg mark with object-contain */}
        <img
          src="/yuva-bharath-mark.svg"
          alt="Yuva Bharath"
          width={px}
          height={px}
          className="h-full w-full object-contain"
        />
      </span>

      {!compact && (
        <span className="min-w-0 text-left">
          <span
            className={`block truncate font-bold tracking-tight ${
              size === "lg" ? "text-lg" : size === "sm" ? "text-sm" : "text-base"
            } ${isDark ? "text-white" : "text-[#10283F]"}`}
          >
            Yuva Bharath
          </span>
          {subtitle ? (
            <span
              className={`block truncate text-[11px] font-medium ${
                isDark ? "text-slate-300" : "text-slate-500"
              }`}
            >
              {subtitle}
            </span>
          ) : showTagline ? (
            <span
              className={`block truncate text-[11px] font-medium ${
                isDark ? "text-slate-300" : "text-slate-500"
              }`}
            >
              From Student Potential to Real Opportunities
            </span>
          ) : null}
        </span>
      )}
    </span>
  );
}
