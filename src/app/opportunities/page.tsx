"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Briefcase, Filter, Search } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { useYuva } from "@/context/YuvaContext";
import { validateOfficialApplicationUrl } from "@/lib/opportunity-url";
import {
  CATEGORY_LABELS,
  DirectApplyButton,
  OpportunityCard,
} from "@/components/ui/OpportunityCard";
import { EmptyState } from "@/components/ui/States";
import { Modal } from "@/components/ui/Modal";
import { Badge } from "@/components/ui/Badge";
import type { Opportunity, OpportunityCategory } from "@/types/yuva";

const ORDERED_CATEGORIES: OpportunityCategory[] = [
  "private_job",
  "internship",
  "government_vacancy",
  "scholarship",
  "competition_hackathon",
  "higher_studies",
];

export default function PublicOpportunitiesPage() {
  const {
    user,
    opportunities,
    savedOpportunityIds,
    toggleSaveOpportunity,
    applications,
    submitApplication,
    privacy,
  } = useYuva();

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<OpportunityCategory | "all">("all");
  const [locationFilter, setLocationFilter] = useState("all");
  const [selectedOpp, setSelectedOpp] = useState<Opportunity | null>(null);

  const permittedFields = useMemo(
    () =>
      [
        privacy.shareAssessedSkills && "Assessed & Verified Skills",
        privacy.sharePracticeEvidence && "Practice Evidence",
        privacy.shareResumeWithRecruiters && "Resume Summary",
        privacy.shareEmailWithRecruiters && "Email",
        privacy.shareLocationWithRecruiters && "Location",
        privacy.shareAcademicMarks && "Academic Grades",
      ].filter(Boolean) as string[],
    [privacy]
  );

  const handleTrackDirectApply = (opp: Opportunity) => {
    if (user?.role === "student" && !applications.some((a) => a.opportunityId === opp.id)) {
      submitApplication(opp, permittedFields);
    }
  };

  const approvedListings = useMemo(
    () =>
      opportunities.filter(
        (o) =>
          o.moderationStatus === "approved" &&
          !o.isDemoContent &&
          validateOfficialApplicationUrl(o.applicationUrl).valid
      ),
    [opportunities]
  );

  const locations = useMemo(
    () => Array.from(new Set(approvedListings.map((o) => o.location))),
    [approvedListings]
  );

  const filtered = useMemo(() => {
    return approvedListings.filter((opp) => {
      const q = search.trim().toLowerCase();
      const matchesQ =
        !q ||
        opp.title.toLowerCase().includes(q) ||
        opp.organisation.toLowerCase().includes(q) ||
        opp.requiredSkills.some((s) => s.toLowerCase().includes(q));
      const matchesCat = category === "all" || opp.category === category;
      const matchesLoc = locationFilter === "all" || opp.location === locationFilter;
      return matchesQ && matchesCat && matchesLoc;
    });
  }, [approvedListings, search, category, locationFilter]);

  const featuredJobsAndInternships = useMemo(
    () => filtered.filter((o) => o.category === "private_job" || o.category === "internship"),
    [filtered]
  );

  const otherGroups = useMemo(() => {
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
        items: filtered.filter((o) => o.category === cat),
      }))
      .filter((g) => g.items.length > 0);
  }, [filtered]);

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F8FC]">
      <Navbar />

      <main className="flex-1 mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold text-[#10283F] sm:text-3xl">
                Opportunity Discovery
              </h1>
              <Badge variant="teal">Verified Official Portals</Badge>
            </div>
            <p className="mt-1.5 text-sm text-slate-600">
              Six categories: Private Jobs, Internships, Government Vacancies, Scholarships,
              Competitions and Hackathons, and Higher Studies. Click Direct Apply to open each official portal.
            </p>
          </div>
          {user?.role === "student" && (
            <Link
              href="/portal/student/opportunities"
              className="rounded-lg bg-[#00796B] px-4 py-2 text-sm font-semibold text-white hover:bg-[#006357]"
            >
              Open Rules-Based Matching in Student Portal
            </Link>
          )}
        </div>

        {/* Search & Filters */}
        <div className="mt-6 grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-12">
          <div className="relative sm:col-span-5">
            <label htmlFor="opp-search" className="sr-only">
              Search opportunities
            </label>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="opp-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title, skill, or category..."
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm text-[#10283F]"
            />
          </div>

          <div className="sm:col-span-4">
            <label htmlFor="opp-cat" className="sr-only">
              Filter by category
            </label>
            <div className="relative">
              <Filter className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <select
                id="opp-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as OpportunityCategory | "all")}
                className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-[#10283F]"
              >
                <option value="all">All 6 Categories</option>
                {ORDERED_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="sm:col-span-3">
            <label htmlFor="opp-loc" className="sr-only">
              Filter by location
            </label>
            <select
              id="opp-loc"
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#10283F]"
            >
              <option value="all">All Locations</option>
              {locations.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Results */}
        <div className="mt-6">
          {filtered.length === 0 ? (
            <EmptyState
              title="No matching verified opportunities"
              description="Try clearing your search or switching category/location filters."
              action={
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setCategory("all");
                    setLocationFilter("all");
                  }}
                  className="rounded-lg bg-[#215ABD] px-4 py-2 text-xs font-semibold text-white"
                >
                  Reset Filters
                </button>
              }
            />
          ) : (
            <div className="space-y-8">
              {featuredJobsAndInternships.length > 0 && (
                <section className="space-y-3 rounded-2xl border border-[#215ABD]/20 bg-white p-5">
                  <div className="flex items-center justify-between">
                    <h2 className="inline-flex items-center gap-2 text-lg font-bold text-[#10283F]">
                      <Briefcase className="h-5 w-5 text-[#215ABD]" />
                      Private Jobs & Internships (Featured Tracks)
                    </h2>
                    <Badge variant="teal">Direct Apply</Badge>
                  </div>
                  <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                    {featuredJobsAndInternships.map((opp) => (
                      <OpportunityCard
                        key={opp.id}
                        opportunity={opp}
                        saved={savedOpportunityIds.includes(opp.id)}
                        applied={applications.some((a) => a.opportunityId === opp.id)}
                        onToggleSave={() => toggleSaveOpportunity(opp.id)}
                        onApply={() => handleTrackDirectApply(opp)}
                        onInspect={() => setSelectedOpp(opp)}
                      />
                    ))}
                  </div>
                </section>
              )}

              {otherGroups.map((group) => (
                <section key={group.category} className="space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                    <h2 className="text-base font-bold text-[#10283F]">{group.label}</h2>
                    <Badge variant="slate">{group.items.length} Official Listing(s)</Badge>
                  </div>
                  <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                    {group.items.map((opp) => (
                      <OpportunityCard
                        key={opp.id}
                        opportunity={opp}
                        saved={savedOpportunityIds.includes(opp.id)}
                        applied={applications.some((a) => a.opportunityId === opp.id)}
                        onToggleSave={() => toggleSaveOpportunity(opp.id)}
                        onApply={() => handleTrackDirectApply(opp)}
                        onInspect={() => setSelectedOpp(opp)}
                      />
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>
      </main>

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

      <Footer />
    </div>
  );
}
