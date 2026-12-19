"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Briefcase, CheckCircle2, Compass, Filter, Search, Sparkles } from "lucide-react";
import { StudentShell } from "@/components/portals/StudentShell";
import { useYuva } from "@/context/YuvaContext";
import { evaluateOpportunityMatches } from "@/lib/career-engine";
import { validateOfficialApplicationUrl } from "@/lib/opportunity-url";
import {
  CATEGORY_LABELS,
  DirectApplyButton,
  OpportunityCard,
} from "@/components/ui/OpportunityCard";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/States";
import { Modal } from "@/components/ui/Modal";
import type { Opportunity, OpportunityCategory } from "@/types/yuva";

const ORDERED_CATEGORIES: OpportunityCategory[] = [
  "private_job",
  "internship",
  "government_vacancy",
  "scholarship",
  "competition_hackathon",
  "higher_studies",
];

export default function StudentOpportunitiesPage() {
  const {
    opportunities,
    skills,
    careerGoal,
    savedOpportunityIds,
    toggleSaveOpportunity,
    applications,
    submitApplication,
    privacy,
  } = useYuva();

  const [tab, setTab] = useState<"discover" | "saved">("discover");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<OpportunityCategory | "all">("all");
  const [sortBy, setSortBy] = useState<"match" | "deadline">("match");
  const [selectedOpp, setSelectedOpp] = useState<Opportunity | null>(null);

  const permittedFields = useMemo(
    () =>
      [
        privacy.shareAssessedSkills && "Assessed & Verified Skills",
        privacy.sharePracticeEvidence && "Practice Evidence",
        privacy.shareResumeWithRecruiters && "Resume",
        privacy.shareEmailWithRecruiters && "Email",
        privacy.shareLocationWithRecruiters && "Location",
        privacy.shareAcademicMarks && "Academic Grades",
      ].filter(Boolean) as string[],
    [privacy]
  );

  const handleTrackDirectApply = (opp: Opportunity) => {
    if (!applications.some((a) => a.opportunityId === opp.id)) {
      submitApplication(opp, permittedFields);
    }
  };

  const approved = useMemo(
    () =>
      opportunities.filter(
        (o) =>
          o.moderationStatus === "approved" &&
          !o.isDemoContent &&
          validateOfficialApplicationUrl(o.applicationUrl).valid
      ),
    [opportunities]
  );

  const matchedList = useMemo(
    () => evaluateOpportunityMatches(approved, skills, careerGoal),
    [approved, skills, careerGoal]
  );

  const filtered = useMemo(() => {
    const base =
      tab === "saved"
        ? matchedList.filter((m) => savedOpportunityIds.includes(m.opportunity.id))
        : matchedList;

    const list = base.filter(({ opportunity }) => {
      const q = search.trim().toLowerCase();
      const matchesQ =
        !q ||
        opportunity.title.toLowerCase().includes(q) ||
        opportunity.organisation.toLowerCase().includes(q) ||
        opportunity.requiredSkills.some((s) => s.toLowerCase().includes(q));
      const matchesCat = category === "all" || opportunity.category === category;
      return matchesQ && matchesCat;
    });

    if (sortBy === "deadline") {
      return [...list].sort((a, b) => {
        const aIsDate = /^\d{4}-\d{2}-\d{2}$/.test(a.opportunity.deadline);
        const bIsDate = /^\d{4}-\d{2}-\d{2}$/.test(b.opportunity.deadline);
        if (aIsDate && !bIsDate) return -1;
        if (!aIsDate && bIsDate) return 1;
        return a.opportunity.deadline.localeCompare(b.opportunity.deadline);
      });
    }
    return list;
  }, [matchedList, savedOpportunityIds, tab, search, category, sortBy]);

  const featuredJobsAndInternships = useMemo(
    () =>
      filtered.filter(
        ({ opportunity }) =>
          opportunity.category === "private_job" || opportunity.category === "internship"
      ),
    [filtered]
  );

  const otherCategoriesGrouped = useMemo(() => {
    const others: OpportunityCategory[] = [
      "government_vacancy",
      "scholarship",
      "competition_hackathon",
      "higher_studies",
    ];
    return others
      .map((cat) => ({
        category: cat,
        label: CATEGORY_LABELS[cat],
        items: filtered.filter(({ opportunity }) => opportunity.category === cat),
      }))
      .filter((g) => g.items.length > 0);
  }, [filtered]);

  const renderMatchCard = ({
    opportunity,
    matchPercent,
    demonstratedSkills,
    skillsToExplore,
    reason,
  }: (typeof filtered)[number]) => (
    <div key={opportunity.id} className="flex flex-col gap-2">
      <div className="rounded-xl border border-[#215ABD]/20 bg-white p-3.5 text-xs space-y-1.5 shadow-2xs">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1 font-bold text-[#215ABD]">
            <Compass className="h-3.5 w-3.5" /> Rules-Based Match
          </span>
          <Badge variant={matchPercent >= 70 ? "teal" : "blue"}>{matchPercent}% Match</Badge>
        </div>
        <p className="text-slate-600">{reason}</p>
        {demonstratedSkills.length > 0 && (
          <p className="inline-flex items-center gap-1 text-[#00796B] font-medium">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
            Demonstrated: {demonstratedSkills.join(", ")}
          </p>
        )}
        {skillsToExplore.length > 0 && (
          <p className="text-amber-800">
            <strong>Explore:</strong> {skillsToExplore.join(", ")}
          </p>
        )}
      </div>

      <div className="flex-1">
        <OpportunityCard
          opportunity={opportunity}
          saved={savedOpportunityIds.includes(opportunity.id)}
          applied={applications.some((a) => a.opportunityId === opportunity.id)}
          onToggleSave={() => toggleSaveOpportunity(opportunity.id)}
          onApply={() => handleTrackDirectApply(opportunity)}
          onInspect={() => setSelectedOpp(opportunity)}
        />
      </div>
    </div>
  );

  return (
    <StudentShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold text-[#10283F]">Opportunity Discovery</h1>
              <Badge variant="teal">Verified Official Portals</Badge>
            </div>
            <p className="mt-1 text-sm text-slate-600">
              Six structured opportunity categories matched via rules against your career goal (
              {careerGoal}) and demonstrated evidence. Click Direct Apply to open the official portal.
            </p>
          </div>
          <Link
            href="/portal/student/assistant"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#00796B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#006357]"
          >
            <Sparkles className="h-4 w-4" /> FormReady & PrivacySafe
          </Link>
        </div>

        {/* Category Pills across all 6 categories */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setTab("discover")}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                tab === "discover" ? "bg-[#10283F] text-white" : "bg-white text-slate-700 border border-slate-200"
              }`}
            >
              All Discover ({approved.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("saved")}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                tab === "saved" ? "bg-[#10283F] text-white" : "bg-white text-slate-700 border border-slate-200"
              }`}
            >
              Saved ({savedOpportunityIds.length})
            </button>
          </div>

          <Link
            href="/portal/student/applications"
            className="text-xs font-semibold text-[#215ABD] hover:underline"
          >
            View Application Tracker ({applications.length}) →
          </Link>
        </div>

        {/* Quick 6-category filter chips */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setCategory("all")}
            className={`rounded-full px-3 py-1 text-xs font-semibold border ${
              category === "all"
                ? "border-[#215ABD] bg-[#215ABD] text-white"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            All 6 Categories
          </button>
          {ORDERED_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`rounded-full px-3 py-1 text-xs font-semibold border ${
                category === cat
                  ? "border-[#00796B] bg-[#00796B] text-white"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {CATEGORY_LABELS[cat]}
            </button>
          ))}
        </div>

        <div className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-12">
          <div className="relative sm:col-span-5">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search role, skill, or category..."
              aria-label="Search opportunities"
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm"
            />
          </div>
          <div className="relative sm:col-span-4">
            <Filter className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as OpportunityCategory | "all")}
              aria-label="Filter category"
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm"
            >
              <option value="all">All 6 Categories</option>
              {ORDERED_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {CATEGORY_LABELS[cat]}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-3">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as "match" | "deadline")}
              aria-label="Sort opportunities"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="match">Sort: Rules-Based Match</option>
              <option value="deadline">Sort: Earliest Deadline</option>
            </select>
          </div>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            title="No matching verified opportunities"
            description="Adjust search terms or select All 6 Categories to view verified official listings."
          />
        ) : (
          <div className="space-y-8">
            {/* Prominent placement for Private Jobs & Internships */}
            {featuredJobsAndInternships.length > 0 && (
              <section className="space-y-3 rounded-2xl border border-[#215ABD]/20 bg-white p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Briefcase className="h-5 w-5 text-[#215ABD]" />
                    <h2 className="text-lg font-bold text-[#10283F]">
                      Private Jobs & Internships (Prominent Career Tracks)
                    </h2>
                  </div>
                  <Badge variant="teal">Direct Apply</Badge>
                </div>
                <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                  {featuredJobsAndInternships.map(renderMatchCard)}
                </div>
              </section>
            )}

            {/* Clearly separated remaining categories */}
            {otherCategoriesGrouped.map((group) => (
              <section key={group.category} className="space-y-3">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                  <h2 className="text-base font-bold text-[#10283F]">{group.label}</h2>
                  <Badge variant="slate">{group.items.length} Official Listing(s)</Badge>
                </div>
                <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                  {group.items.map(renderMatchCard)}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>

      <Modal
        open={Boolean(selectedOpp)}
        onClose={() => setSelectedOpp(null)}
        title={selectedOpp?.title || ""}
        subtitle={selectedOpp ? `${selectedOpp.organisation} • ${selectedOpp.location}` : ""}
        footer={
          selectedOpp ? (
            <div className="flex w-full flex-wrap items-center justify-between gap-2">
              <Link
                href={`/opportunities/${encodeURIComponent(selectedOpp.id)}`}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-[#10283F] hover:bg-slate-50"
              >
                Open Full Details
              </Link>
              <DirectApplyButton
                applicationUrl={selectedOpp.applicationUrl}
                label="Direct Apply"
                onApplyClick={() => handleTrackDirectApply(selectedOpp)}
              />
            </div>
          ) : undefined
        }
      >
        {selectedOpp && (
          <div className="space-y-3 text-sm text-slate-700">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant="blue">{CATEGORY_LABELS[selectedOpp.category]}</Badge>
              {selectedOpp.isDemoContent && <Badge variant="amber">Demo Data</Badge>}
            </div>
            <p>{selectedOpp.description}</p>
            <div className="rounded-lg bg-[#F5F8FC] p-3 text-xs space-y-1">
              <p>
                <strong>Category:</strong> {CATEGORY_LABELS[selectedOpp.category]}
              </p>
              <p>
                <strong>Mode:</strong> {selectedOpp.mode}
              </p>
              <p>
                <strong>Eligibility:</strong> {selectedOpp.eligibility}
              </p>
              <p>
                <strong>Deadline:</strong> {selectedOpp.deadline}
              </p>
              <p>
                <strong>Details:</strong> {selectedOpp.stipendOrSalary}
              </p>
            </div>
            {selectedOpp.requiredSkills.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {selectedOpp.requiredSkills.map((sk) => (
                  <span
                    key={sk}
                    className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700"
                  >
                    {sk}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}
      </Modal>
    </StudentShell>
  );
}
