"use client";

import React, { useEffect, useRef, useState } from "react";

const ORIGINAL_LOGO_PATH = "/yuva-bharath-logo.png";
const FALLBACK_MARK_PATH = "/yuva-bharath-mark.svg";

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
  const [originalFailed, setOriginalFailed] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const usingOriginalLogo = !compact && !originalFailed;

  useEffect(() => {
    if (compact || originalFailed) return;
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth === 0) {
      setOriginalFailed(true);
    }
  }, [compact, originalFailed]);

  const heights = {
    sm: 32,
    md: 40,
    lg: 48,
  };
  const h = heights[size];
  const isDark = variant === "dark";

  if (usingOriginalLogo) {
    return (
      <span className="inline-flex items-center gap-2.5 min-w-0 max-w-full">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          ref={imgRef}
          src={ORIGINAL_LOGO_PATH}
          alt="Yuva Bharath"
          onError={() => setOriginalFailed(true)}
          style={{ height: h, width: "auto", maxWidth: subtitle ? "140px" : "220px" }}
          className={`shrink-0 object-contain ${
            isDark ? "rounded-md bg-white/95 px-2 py-1" : ""
          }`}
        />
        {subtitle && (
          <span
            className={`hidden sm:block truncate text-[11px] font-medium border-l pl-2.5 ${
              isDark ? "border-white/20 text-slate-300" : "border-slate-200 text-slate-500"
            }`}
          >
            {subtitle}
          </span>
        )}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-2.5 min-w-0">
      <span
        className={`inline-flex shrink-0 items-center justify-center rounded-lg overflow-hidden ${
          isDark ? "ring-1 ring-white/15 bg-[#10283F]" : "ring-1 ring-slate-200/80 bg-[#10283F]"
        }`}
        style={{ width: h, height: h }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={FALLBACK_MARK_PATH}
          alt="Yuva Bharath"
          width={h}
          height={h}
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
            Yuva <span className={isDark ? "text-[#FB923C]" : "text-[#EA580C]"}>Bharath</span>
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
