"use client";

import React from "react";
import Link from "next/link";
import {
  Bookmark,
  Building2,
  Calendar,
  CheckCircle2,
  ExternalLink,
  MapPin,
} from "lucide-react";
import { validateOfficialApplicationUrl } from "@/lib/opportunity-url";
import type { Opportunity, OpportunityCategory } from "@/types/yuva";
import { Badge } from "./Badge";

export const CATEGORY_LABELS: Record<OpportunityCategory, string> = {
  private_job: "Private Jobs",
  internship: "Internships",
  government_vacancy: "Government Vacancies",
  scholarship: "Scholarships",
  competition_hackathon: "Competitions and Hackathons",
  higher_studies: "Higher Studies",
};

export function DirectApplyButton({
  applicationUrl,
  label = "Direct Apply",
  className = "",
  onApplyClick,
}: {
  applicationUrl?: string | null;
  label?: string;
  className?: string;
  onApplyClick?: () => void;
}) {
  const validation = validateOfficialApplicationUrl(applicationUrl);

  if (!validation.valid) {
    return null;
  }

  const handleDirectApply = () => {
    onApplyClick?.();
    window.open(validation.url, "_blank", "noopener,noreferrer");
  };

  return (
    <button
      type="button"
      onClick={handleDirectApply}
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#215ABD] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1a499b] cursor-pointer ${className}`}
    >
      {label}
      <ExternalLink className="h-3.5 w-3.5 shrink-0" />
    </button>
  );
}

export function OpportunityCard({
  opportunity,
  saved,
  applied,
  onToggleSave,
  onApply,
  onInspect,
}: {
  opportunity: Opportunity;
  saved: boolean;
  applied?: boolean;
  onToggleSave: () => void;
  onApply?: () => void;
  onInspect?: () => void;
}) {
  const hasValidUrl = validateOfficialApplicationUrl(opportunity.applicationUrl).valid;

  return (
    <article className="enterprise-card enterprise-card-hover flex h-full flex-col justify-between p-5">
      <div>
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="blue">{CATEGORY_LABELS[opportunity.category]}</Badge>
            {opportunity.isDemoContent && <Badge variant="amber">Demo Data</Badge>}
            {applied && (
              <Badge variant="teal">
                <span className="inline-flex items-center gap-1">
                  <CheckCircle2 className="h-3 w-3" /> Tracked
                </span>
              </Badge>
            )}
          </div>
          <button
            type="button"
            onClick={onToggleSave}
            aria-label={saved ? "Remove from saved opportunities" : "Save opportunity"}
            aria-pressed={saved}
            className={`rounded-lg border p-1.5 transition-colors ${
              saved
                ? "border-[#00796B]/40 bg-[#00796B]/10 text-[#00796B]"
                : "border-slate-200 bg-white text-slate-400 hover:text-[#10283F]"
            }`}
          >
            <Bookmark className={`h-4 w-4 ${saved ? "fill-current" : ""}`} />
          </button>
        </div>

        <h3 className="mt-3 text-base font-semibold text-[#10283F]">
          <Link
            href={`/opportunities/${encodeURIComponent(opportunity.id)}`}
            className="hover:text-[#215ABD] transition-colors"
          >
            {opportunity.title}
          </Link>
        </h3>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1">
            <Building2 className="h-3.5 w-3.5 text-slate-400" />
            {opportunity.organisation}
          </span>
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5 text-slate-400" />
            {opportunity.location} ({opportunity.mode})
          </span>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-slate-600">{opportunity.description}</p>

        <div className="mt-3 space-y-1.5 rounded-lg bg-[#F5F8FC] p-3 text-xs text-slate-700">
          <p>
            <span className="font-semibold text-[#10283F]">Eligibility:</span>{" "}
            {opportunity.eligibility}
          </p>
          <p>
            <span className="font-semibold text-[#10283F]">Details:</span>{" "}
            {opportunity.stipendOrSalary}
          </p>
          <p className="inline-flex items-center gap-1 text-amber-800">
            <Calendar className="h-3.5 w-3.5" />
            <span className="font-semibold">Deadline:</span> {opportunity.deadline}
          </p>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {opportunity.requiredSkills.map((sk) => (
            <span
              key={sk}
              className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700"
            >
              {sk}
            </span>
          ))}
        </div>
      </div>

      <div
        className={`mt-5 flex gap-2 border-t border-slate-100 pt-4 ${
          hasValidUrl ? "flex-wrap items-center" : "flex-col sm:flex-row sm:items-start"
        }`}
      >
        {onInspect ? (
          <button
            type="button"
            onClick={onInspect}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-[#10283F] hover:bg-slate-50"
          >
            Details
          </button>
        ) : (
          <Link
            href={`/opportunities/${encodeURIComponent(opportunity.id)}`}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-center text-xs font-semibold text-[#10283F] hover:bg-slate-50"
          >
            Details
          </Link>
        )}
        <DirectApplyButton
          applicationUrl={opportunity.applicationUrl}
          label="Direct Apply"
          onApplyClick={onApply}
          className="flex-1"
        />
      </div>
    </article>
  );
}
