"use client";

import React, { useState } from "react";
import {
  BarChart3,
  BookOpen,
  Briefcase,
  Download,
  GraduationCap,
  Landmark,
  LayoutDashboard,
  MapPin,
  ShieldAlert,
  TrendingUp,
} from "lucide-react";
import { PortalShell, type PortalNavItem } from "@/components/layout/PortalShell";
import { useYuva } from "@/context/YuvaContext";
import { StatCard } from "@/components/ui/StatCard";
import { DashboardCard } from "@/components/ui/DashboardCard";
import { Badge } from "@/components/ui/Badge";
import { DataTable } from "@/components/ui/DataTable";
import { MetricBarChart } from "@/components/ui/DynamicCharts";
import type { RegionalAggregateStat } from "@/types/yuva";

type GovSection =
  | "regional"
  | "districts"
  | "training"
  | "scholarships"
  | "opportunities"
  | "employment";

export default function GovernmentPortalPage() {
  const { regionalStats, trainingProgrammes, opportunities, addAuditLog, pushToast } = useYuva();
  const [section, setSection] = useState<GovSection>("regional");
  const [selectedDistrict, setSelectedDistrict] = useState("all");

  const visibleChartStats = regionalStats
    .filter((r) => !r.suppressed && r.assessedReadinessAvg !== null)
    .map((r) => ({
      name: r.district,
      value: r.assessedReadinessAvg || 0,
    }));

  const filteredDistricts =
    selectedDistrict === "all"
      ? regionalStats
      : regionalStats.filter((r) => r.district === selectedDistrict);

  const scholarships = opportunities.filter((o) => o.category === "scholarship");

  const navItems: PortalNavItem[] = [
    {
      href: "/portal/government",
      label: "Regional Skill Overview",
      icon: LayoutDashboard,
      active: section === "regional",
      onClick: () => setSection("regional"),
    },
    {
      href: "/portal/government",
      label: "District Analytics",
      icon: MapPin,
      active: section === "districts",
      onClick: () => setSection("districts"),
    },
    {
      href: "/portal/government",
      label: "Training Reports",
      icon: BookOpen,
      active: section === "training",
      onClick: () => setSection("training"),
    },
    {
      href: "/portal/government",
      label: "Scholarship Information",
      icon: GraduationCap,
      active: section === "scholarships",
      onClick: () => setSection("scholarships"),
    },
    {
      href: "/portal/government",
      label: "Opportunity Overview",
      icon: Briefcase,
      active: section === "opportunities",
      onClick: () => setSection("opportunities"),
    },
    {
      href: "/portal/government",
      label: "Employment Insights",
      icon: TrendingUp,
      active: section === "employment",
      onClick: () => setSection("employment"),
    },
  ];

  const downloadAuthorisedReport = () => {
    const csv = [
      "District,State,FocusSector,CohortSize,AssessedReadinessAvg,ActiveOpportunities,SuppressionStatus",
      ...regionalStats.map((r) =>
        r.suppressed
          ? `"${r.district}","${r.state}","${r.focusSector}","< 5 (Suppressed)","Insufficient evidence",${r.activeOpportunities},"Suppressed"`
          : `"${r.district}","${r.state}","${r.focusSector}",${r.cohortSize},${r.assessedReadinessAvg}%,${r.activeOpportunities},"Published"`
      ),
    ].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "yuva-bharath-regional-aggregate-demo.csv";
    a.click();
    URL.revokeObjectURL(url);
    addAuditLog("EXPORT_AUTHORISED_AGGREGATE_REPORT", "Regional Summary CSV (Suppressed)", "Allowed");
    pushToast({
      title: "Authorised aggregate report downloaded",
      description: "Small cohorts (< 5) remain suppressed as 'Insufficient evidence'.",
      variant: "success",
    });
  };

  return (
    <PortalShell
      requiredRole="government"
      portalTitle="Government Official Portal"
      navItems={navItems}
    >
      <div className="space-y-6">
        <div className="flex items-start gap-3 rounded-xl border border-[#10283F]/20 bg-white p-4 text-xs text-[#10283F] shadow-xs">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#00796B]" />
          <div>
            <p className="font-bold">
              Prototype Aggregate View — Privacy-Protected Regional Skill Patterns
            </p>
            <p className="mt-0.5 text-slate-600">
              Individual student records are never exposed. Live state/district data feeds are not
              connected; sample cohorts below the minimum threshold (n &lt; 5) are suppressed as{" "}
              <strong>&ldquo;Insufficient assessed evidence&rdquo;</strong>.
            </p>
          </div>
        </div>

        {section === "regional" && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl font-bold text-[#10283F]">Regional Skill Overview</h1>
                <p className="text-sm text-slate-600">
                  State Skill & Employment Directorate (Demo) • Aggregate district indicators only.
                </p>
              </div>
              <button
                type="button"
                onClick={downloadAuthorisedReport}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#00796B] px-4 py-2 text-xs font-semibold text-white"
              >
                <Download className="h-4 w-4" /> Download Authorised CSV
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard label="Tracked Districts (Demo)" value={regionalStats.length} icon={Landmark} accent="navy" />
              <StatCard
                label="Suppressed Cohorts"
                value={regionalStats.filter((r) => r.suppressed).length}
                hint="Shown as Insufficient evidence"
                icon={ShieldAlert}
                accent="amber"
              />
              <StatCard label="Active Training Cohorts" value={trainingProgrammes.length} icon={BookOpen} accent="teal" />
              <StatCard
                label="Approved Demo Listings"
                value={opportunities.filter((o) => o.moderationStatus === "approved").length}
                icon={Briefcase}
                accent="blue"
              />
            </div>

            <DashboardCard
              title="District Assessed Readiness (Suppressed Cohorts Excluded)"
              subtitle="Note: Satara (n < 5) is omitted from comparative bars to protect learner privacy."
            >
              <MetricBarChart data={visibleChartStats} color="#00796B" />
            </DashboardCard>
          </>
        )}

        {section === "districts" && (
          <DashboardCard
            title="District-Level Analytics (Privacy-Protected)"
            action={
              <select
                aria-label="Filter district"
                value={selectedDistrict}
                onChange={(e) => setSelectedDistrict(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium"
              >
                <option value="all">All Districts</option>
                {regionalStats.map((r) => (
                  <option key={r.id} value={r.district}>
                    {r.district}
                  </option>
                ))}
              </select>
            }
          >
            <DataTable<RegionalAggregateStat>
              data={filteredDistricts}
              keyExtractor={(r) => r.id}
              columns={[
                {
                  key: "dist",
                  header: "District",
                  render: (r) => (
                    <div>
                      <p className="font-semibold text-[#10283F]">
                        {r.district}, {r.state}
                      </p>
                      <p className="text-xs text-slate-500">{r.focusSector}</p>
                    </div>
                  ),
                },
                {
                  key: "cohort",
                  header: "Cohort Size",
                  render: (r) =>
                    r.suppressed ? (
                      <Badge variant="amber">Insufficient evidence</Badge>
                    ) : (
                      <span className="font-medium">{r.cohortSize} learners (Demo)</span>
                    ),
                },
                {
                  key: "avg",
                  header: "Assessed Readiness",
                  render: (r) =>
                    r.suppressed || r.assessedReadinessAvg === null ? (
                      <Badge variant="amber">Insufficient evidence</Badge>
                    ) : (
                      <span className="font-semibold text-[#00796B]">{r.assessedReadinessAvg}%</span>
                    ),
                },
                {
                  key: "opps",
                  header: "Opportunities",
                  render: (r) => <span className="text-xs">{r.activeOpportunities} demo</span>,
                },
              ]}
            />
          </DashboardCard>
        )}

        {section === "training" && (
          <DashboardCard title="Training Programme Reports (Aggregate Only)">
            <div className="space-y-3">
              {trainingProgrammes.map((tp) => (
                <div
                  key={tp.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4"
                >
                  <div>
                    <h3 className="text-sm font-bold text-[#10283F]">{tp.title}</h3>
                    <p className="text-xs text-slate-600">
                      District: {tp.district} • Provider: {tp.provider}
                    </p>
                  </div>
                  <div className="text-right">
                    {tp.suppressed || tp.completionRatePercent === null ? (
                      <Badge variant="amber">Insufficient evidence</Badge>
                    ) : (
                      <Badge variant="teal">
                        {tp.completionRatePercent}% Completion (n={tp.enrolledCount})
                      </Badge>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </DashboardCard>
        )}

        {section === "scholarships" && (
          <DashboardCard title="Scholarship Programmes Overview (Demo)">
            <div className="space-y-3">
              {scholarships.map((sc) => (
                <div key={sc.id} className="rounded-xl border border-slate-200 bg-[#F5F8FC] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-[#10283F]">{sc.title}</h3>
                    <Badge variant="amber">Demo Listing</Badge>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">
                    {sc.organisation} • {sc.stipendOrSalary} • Deadline: {sc.deadline}
                  </p>
                  <p className="mt-1.5 text-xs text-slate-700">{sc.eligibility}</p>
                </div>
              ))}
            </div>
          </DashboardCard>
        )}

        {section === "opportunities" && (
          <DashboardCard title="Opportunity Overview by Category (Demo)">
            <MetricBarChart
              color="#215ABD"
              data={[
                {
                  name: "Private Jobs",
                  value: opportunities.filter((o) => o.category === "private_job").length,
                },
                {
                  name: "Internships",
                  value: opportunities.filter((o) => o.category === "internship").length,
                },
                {
                  name: "Govt Vacancies",
                  value: opportunities.filter((o) => o.category === "government_vacancy").length,
                },
                {
                  name: "Scholarships",
                  value: opportunities.filter((o) => o.category === "scholarship").length,
                },
                {
                  name: "Competitions",
                  value: opportunities.filter((o) => o.category === "competition_hackathon").length,
                },
                {
                  name: "Higher Studies",
                  value: opportunities.filter((o) => o.category === "higher_studies").length,
                },
              ]}
            />
          </DashboardCard>
        )}

        {section === "employment" && (
          <DashboardCard
            title="Aggregated Employment & Readiness Insights (Privacy-Protected)"
            action={<BarChart3 className="h-5 w-5 text-[#00796B]" />}
          >
            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-slate-200 bg-[#F5F8FC] p-4 text-xs space-y-1.5">
                <p className="font-bold text-[#10283F]">Software & Digital Services (Pune Cohort)</p>
                <p className="text-slate-600">Cohort size: 128 (Demo aggregate)</p>
                <p className="font-semibold text-[#00796B]">Assessed Readiness Avg: 74%</p>
              </div>
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs space-y-1.5">
                <p className="font-bold text-[#10283F]">Cloud & Technical Support (Satara Cohort)</p>
                <p className="text-slate-700">Cohort size &lt; 5 — suppressed for learner privacy</p>
                <Badge variant="amber">Insufficient evidence</Badge>
              </div>
            </div>
            <div className="mt-4">
              <button
                type="button"
                onClick={downloadAuthorisedReport}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#00796B] px-4 py-2 text-xs font-semibold text-white"
              >
                <Download className="h-4 w-4" /> Download Authorised Aggregate CSV
              </button>
            </div>
          </DashboardCard>
        )}
      </div>
    </PortalShell>
  );
}
