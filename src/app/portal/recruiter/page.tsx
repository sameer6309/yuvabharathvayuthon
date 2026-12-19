"use client";

import React, { useMemo, useState } from "react";
import {
  BarChart3,
  Briefcase,
  Building2,
  CalendarCheck,
  CheckCircle2,
  FileCheck2,
  GitCompare,
  LayoutDashboard,
  Lock,
  PlusCircle,
  Search,
  Users,
} from "lucide-react";
import { PortalShell, type PortalNavItem } from "@/components/layout/PortalShell";
import { useYuva } from "@/context/YuvaContext";
import { StatCard } from "@/components/ui/StatCard";
import { DashboardCard } from "@/components/ui/DashboardCard";
import { Badge } from "@/components/ui/Badge";
import { DataTable } from "@/components/ui/DataTable";
import { Modal } from "@/components/ui/Modal";
import { MetricBarChart } from "@/components/ui/DynamicCharts";
import { CATEGORY_LABELS } from "@/components/ui/OpportunityCard";
import type { ApplicationRecord, Opportunity, OpportunityCategory } from "@/types/yuva";

type RecruiterSection =
  | "dashboard"
  | "company"
  | "create"
  | "listings"
  | "applications"
  | "candidates"
  | "compare"
  | "interviews"
  | "analytics";

export default function RecruiterPortalPage() {
  const {
    opportunities,
    createOpportunity,
    applications,
    updateApplicationStatus,
    privacy,
    skills,
    submissions,
    assessments,
    resume,
    studentLocation,
    collegeStudents,
    pushToast,
  } = useYuva();

  const [section, setSection] = useState<RecruiterSection>("dashboard");
  const [companyName, setCompanyName] = useState("Sample Employer Organisation (Demo Data)");
  const [companySector, setCompanySector] = useState("Technology & Digital Services");
  const [companyLoc, setCompanyLoc] = useState("Bengaluru, Karnataka");
  const [companyAbout, setCompanyAbout] = useState(
    "Sample employer workspace demonstrating consent-filtered candidate evidence review."
  );

  // Skill-based discovery filter
  const [skillQuery, setSkillQuery] = useState("");

  // Create opportunity state
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<OpportunityCategory>("internship");
  const [location, setLocation] = useState("Bengaluru, Karnataka");
  const [mode, setMode] = useState<"Remote" | "On-site" | "Hybrid">("Hybrid");
  const [stipend, setStipend] = useState("Demo Data — Compensation not specified");
  const [deadline, setDeadline] = useState("2027-02-10");
  const [eligibility, setEligibility] = useState("Pre-final / Final year students");
  const [reqSkills, setReqSkills] = useState("TypeScript & React UI, REST API Integration");
  const [applicationUrl, setApplicationUrl] = useState("");
  const [desc, setDesc] = useState("");

  const [inspectApp, setInspectApp] = useState<ApplicationRecord | null>(null);
  const [slotInput, setSlotInput] = useState("2026-12-24 15:00 IST");
  const [noteInput, setNoteInput] = useState("Verified practice evidence reviewed.");

  const recruiterListings = opportunities.filter((o) => o.postedByRole === "recruiter");
  const shortlistedApps = applications.filter(
    (a) => a.status === "Shortlisted" || a.status === "Interview Scheduled"
  );

  const visibleSkills = skills.filter((sk) =>
    sk.source === "self_reported" ? privacy.shareSelfReportedSkills : privacy.shareAssessedSkills
  );

  const candidatePool = useMemo(() => {
    const base = [
      {
        id: "cand-1",
        name: "Aarav Sharma (Demo Profile)",
        goal: "Full-Stack Product Engineer",
        location: privacy.shareLocationWithRecruiters ? studentLocation : "Hidden by Student Privacy",
        verifiedSkills: visibleSkills.map((s) => s.name),
        readiness: 80,
        evidenceCount: privacy.sharePracticeEvidence ? submissions.length : 0,
      },
      ...collegeStudents.slice(1).map((cs) => ({
        id: cs.id,
        name: cs.name,
        goal: cs.careerGoal,
        location: "Consent-Protected (Demo)",
        verifiedSkills:
          cs.careerGoal.includes("Data")
            ? ["SQL & Relational Modelling", "Python Data Analysis"]
            : ["REST API Integration", "Embedded C"],
        readiness: cs.readinessScore,
        evidenceCount: 1,
      })),
    ];
    if (!skillQuery.trim()) return base;
    const q = skillQuery.trim().toLowerCase();
    return base.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.goal.toLowerCase().includes(q) ||
        c.verifiedSkills.some((s) => s.toLowerCase().includes(q))
    );
  }, [
    collegeStudents,
    privacy.shareLocationWithRecruiters,
    privacy.sharePracticeEvidence,
    skillQuery,
    studentLocation,
    submissions.length,
    visibleSkills,
  ]);

  const navItems: PortalNavItem[] = [
    {
      href: "/portal/recruiter",
      label: "Recruiter Overview",
      icon: LayoutDashboard,
      active: section === "dashboard",
      onClick: () => setSection("dashboard"),
    },
    {
      href: "/portal/recruiter",
      label: "Company Profile",
      icon: Building2,
      active: section === "company",
      onClick: () => setSection("company"),
    },
    {
      href: "/portal/recruiter",
      label: "Create Opportunity",
      icon: PlusCircle,
      active: section === "create",
      onClick: () => setSection("create"),
    },
    {
      href: "/portal/recruiter",
      label: "Opportunity Management",
      icon: Briefcase,
      active: section === "listings",
      onClick: () => setSection("listings"),
    },
    {
      href: "/portal/recruiter",
      label: "Application Pipeline",
      icon: FileCheck2,
      active: section === "applications",
      onClick: () => setSection("applications"),
    },
    {
      href: "/portal/recruiter",
      label: "Candidate Discovery",
      icon: Users,
      active: section === "candidates",
      onClick: () => setSection("candidates"),
    },
    {
      href: "/portal/recruiter",
      label: "Candidate Comparison",
      icon: GitCompare,
      active: section === "compare",
      onClick: () => setSection("compare"),
    },
    {
      href: "/portal/recruiter",
      label: "Interview Management",
      icon: CalendarCheck,
      active: section === "interviews",
      onClick: () => setSection("interviews"),
    },
    {
      href: "/portal/recruiter",
      label: "Recruiter Analytics",
      icon: BarChart3,
      active: section === "analytics",
      onClick: () => setSection("analytics"),
    },
  ];

  const handleCreateOpp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !desc.trim()) {
      pushToast({
        title: "Incomplete listing",
        description: "Please provide a role title and description.",
        variant: "warning",
      });
      return;
    }
    createOpportunity({
      title: `${title.trim()} (Demo)`,
      organisation: companyName,
      category,
      location,
      mode,
      stipendOrSalary: stipend,
      deadline,
      eligibility,
      requiredSkills: reqSkills
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      description: desc.trim(),
      applicationUrl: applicationUrl.trim() || null,
      postedByRole: "recruiter",
    });
    setTitle("");
    setApplicationUrl("");
    setDesc("");
    setSection("listings");
  };

  return (
    <PortalShell requiredRole="recruiter" portalTitle="Recruiter Portal" navItems={navItems}>
      <div className="space-y-6">
        {section === "dashboard" && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl font-bold text-[#10283F]">Recruiter Overview</h1>
                <p className="text-sm text-slate-600">
                  {companyName} • Review consent-permitted student evidence and manage hiring
                  pipelines.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSection("create")}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#215ABD] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1a499b]"
              >
                <PlusCircle className="h-4 w-4" /> Create Opportunity
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard
                label="Company Listings (Demo)"
                value={recruiterListings.length}
                icon={Briefcase}
                accent="blue"
              />
              <StatCard
                label="Applications Received"
                value={applications.length}
                icon={FileCheck2}
                accent="teal"
              />
              <StatCard
                label="Shortlisted / Interviews"
                value={shortlistedApps.length}
                icon={CalendarCheck}
                accent="navy"
              />
              <StatCard
                label="Consent-Protected Mode"
                value="Active"
                hint="Only student-permitted fields shown"
                icon={Lock}
                accent="amber"
              />
            </div>

            <DashboardCard
              title="Recent Application Pipeline"
              subtitle="Inspect candidate evidence and shortlist or schedule interviews."
            >
              <DataTable<ApplicationRecord>
                data={applications}
                keyExtractor={(r) => r.id}
                columns={[
                  {
                    key: "candidate",
                    header: "Candidate",
                    render: (r) => (
                      <div>
                        <p className="font-semibold text-[#10283F]">{r.studentName}</p>
                        <p className="text-xs text-slate-500">{r.opportunityTitle}</p>
                      </div>
                    ),
                  },
                  {
                    key: "status",
                    header: "Status",
                    render: (r) => (
                      <Badge variant={r.status === "Shortlisted" ? "teal" : "blue"}>
                        {r.status}
                      </Badge>
                    ),
                  },
                  {
                    key: "actions",
                    header: "Action",
                    render: (r) => (
                      <button
                        type="button"
                        onClick={() => setInspectApp(r)}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#10283F] hover:bg-slate-50"
                      >
                        Inspect Candidate
                      </button>
                    ),
                  },
                ]}
              />
            </DashboardCard>
          </>
        )}

        {section === "company" && (
          <DashboardCard title="Company Profile (Demo)">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                pushToast({ title: "Company profile updated (Demo)", variant: "success" });
              }}
              className="max-w-2xl space-y-4"
            >
              <div>
                <label htmlFor="co-name" className="block text-xs font-semibold text-[#10283F]">
                  Company Name
                </label>
                <input
                  id="co-name"
                  type="text"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="co-sec" className="block text-xs font-semibold text-[#10283F]">
                    Industry Sector
                  </label>
                  <input
                    id="co-sec"
                    type="text"
                    value={companySector}
                    onChange={(e) => setCompanySector(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="co-loc" className="block text-xs font-semibold text-[#10283F]">
                    Headquarters
                  </label>
                  <input
                    id="co-loc"
                    type="text"
                    value={companyLoc}
                    onChange={(e) => setCompanyLoc(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="co-about" className="block text-xs font-semibold text-[#10283F]">
                  Organisation Overview
                </label>
                <textarea
                  id="co-about"
                  rows={3}
                  value={companyAbout}
                  onChange={(e) => setCompanyAbout(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                className="rounded-lg bg-[#215ABD] px-4 py-2 text-xs font-semibold text-white"
              >
                Save Company Profile
              </button>
            </form>
          </DashboardCard>
        )}

        {section === "create" && (
          <DashboardCard
            title="Create Opportunity (Demo)"
            subtitle="New listings enter Admin moderation before appearing on the public board."
          >
            <form onSubmit={handleCreateOpp} className="max-w-2xl space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="op-title" className="block text-xs font-semibold text-[#10283F]">
                    Role Title
                  </label>
                  <input
                    id="op-title"
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Junior Cloud Support Intern"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="op-cat" className="block text-xs font-semibold text-[#10283F]">
                    Category
                  </label>
                  <select
                    id="op-cat"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as OpportunityCategory)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="internship">Internship</option>
                    <option value="private_job">Private Job</option>
                  </select>
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="op-loc" className="block text-xs font-semibold text-[#10283F]">
                    Location
                  </label>
                  <input
                    id="op-loc"
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="op-mode" className="block text-xs font-semibold text-[#10283F]">
                    Work Mode
                  </label>
                  <select
                    id="op-mode"
                    value={mode}
                    onChange={(e) => setMode(e.target.value as "Remote" | "On-site" | "Hybrid")}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option>Hybrid</option>
                    <option>Remote</option>
                    <option>On-site</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="op-dl" className="block text-xs font-semibold text-[#10283F]">
                    Deadline
                  </label>
                  <input
                    id="op-dl"
                    type="date"
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="op-pay" className="block text-xs font-semibold text-[#10283F]">
                    Stipend / Compensation
                  </label>
                  <input
                    id="op-pay"
                    type="text"
                    value={stipend}
                    onChange={(e) => setStipend(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="op-el" className="block text-xs font-semibold text-[#10283F]">
                    Eligibility
                  </label>
                  <input
                    id="op-el"
                    type="text"
                    value={eligibility}
                    onChange={(e) => setEligibility(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="op-sk" className="block text-xs font-semibold text-[#10283F]">
                  Required Skills (comma separated)
                </label>
                <input
                  id="op-sk"
                  type="text"
                  value={reqSkills}
                  onChange={(e) => setReqSkills(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="op-url" className="block text-xs font-semibold text-[#10283F]">
                  Official Application URL (optional)
                </label>
                <input
                  id="op-url"
                  type="url"
                  value={applicationUrl}
                  onChange={(e) => setApplicationUrl(e.target.value)}
                  placeholder="https://official-portal.gov.in/apply"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="op-desc" className="block text-xs font-semibold text-[#10283F]">
                  Role Description
                </label>
                <textarea
                  id="op-desc"
                  rows={3}
                  value={desc}
                  onChange={(e) => setDesc(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                className="rounded-lg bg-[#215ABD] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#1a499b]"
              >
                Submit Demo Listing
              </button>
            </form>
          </DashboardCard>
        )}

        {section === "listings" && (
          <DashboardCard title="Opportunity Management">
            <DataTable<Opportunity>
              data={recruiterListings}
              keyExtractor={(o) => o.id}
              searchFilter={(o, q) => o.title.toLowerCase().includes(q)}
              columns={[
                {
                  key: "title",
                  header: "Role",
                  render: (o) => (
                    <div>
                      <p className="font-semibold text-[#10283F]">{o.title}</p>
                      <p className="text-xs text-slate-500">
                        {CATEGORY_LABELS[o.category]} • {o.location}
                      </p>
                    </div>
                  ),
                },
                { key: "deadline", header: "Deadline", render: (o) => <span className="text-xs">{o.deadline}</span> },
                {
                  key: "mod",
                  header: "Moderation",
                  render: (o) => (
                    <Badge variant={o.moderationStatus === "approved" ? "teal" : "amber"}>
                      {o.moderationStatus}
                    </Badge>
                  ),
                },
              ]}
            />
          </DashboardCard>
        )}

        {section === "applications" && (
          <DashboardCard title="Application Pipeline & Shortlisting">
            <DataTable<ApplicationRecord>
              data={applications}
              keyExtractor={(a) => a.id}
              columns={[
                {
                  key: "cand",
                  header: "Candidate",
                  render: (a) => (
                    <div>
                      <p className="font-semibold text-[#10283F]">{a.studentName}</p>
                      <p className="text-xs text-slate-500">{a.opportunityTitle}</p>
                    </div>
                  ),
                },
                { key: "status", header: "Stage", render: (a) => <Badge variant="blue">{a.status}</Badge> },
                {
                  key: "actions",
                  header: "Shortlist / Review",
                  render: (a) => (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setInspectApp(a)}
                        className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-semibold text-[#10283F]"
                      >
                        Review Profile
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateApplicationStatus(a.id, "Shortlisted", "Shortlisted after evidence check")
                        }
                        className="rounded-md bg-[#00796B] px-2.5 py-1 text-xs font-semibold text-white"
                      >
                        Shortlist
                      </button>
                    </div>
                  ),
                },
              ]}
            />
          </DashboardCard>
        )}

        {section === "candidates" && (
          <div className="space-y-6">
            <DashboardCard
              title="Skill-Based Candidate Discovery (Consent-Protected)"
              subtitle="Search candidates by verified skills or career goal."
            >
              <div className="relative mb-4 max-w-md">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={skillQuery}
                  onChange={(e) => setSkillQuery(e.target.value)}
                  placeholder="Search by skill (e.g. React, SQL, API)..."
                  aria-label="Search candidates by skill"
                  className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm"
                />
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                {candidatePool.map((c) => (
                  <div key={c.id} className="rounded-xl border border-slate-200 bg-[#F5F8FC] p-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-[#10283F]">{c.name}</h3>
                      <Badge variant="teal">{c.readiness}% Readiness</Badge>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">
                      {c.goal} • {c.location}
                    </p>
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {c.verifiedSkills.map((sk) => (
                        <Badge key={sk} variant="blue">
                          {sk}
                        </Badge>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </DashboardCard>

            <div className="grid gap-6 lg:grid-cols-2">
              <DashboardCard
                title="Permitted Resume & Profile Fields"
                subtitle="Aarav Sharma (Demo Profile)"
              >
                <dl className="space-y-2 text-xs">
                  <div className="flex justify-between border-b border-slate-100 pb-2">
                    <dt className="font-semibold text-slate-500">Email</dt>
                    <dd>{privacy.shareEmailWithRecruiters ? resume.email : "Hidden by Student Privacy"}</dd>
                  </div>
                  <div className="flex justify-between border-b border-slate-100 pb-2">
                    <dt className="font-semibold text-slate-500">Phone</dt>
                    <dd>{privacy.sharePhoneWithRecruiters ? resume.phone : "Hidden by Student Privacy"}</dd>
                  </div>
                  <div className="flex justify-between border-b border-slate-100 pb-2">
                    <dt className="font-semibold text-slate-500">Location</dt>
                    <dd>{privacy.shareLocationWithRecruiters ? studentLocation : "Hidden by Student Privacy"}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="font-semibold text-slate-500">Resume</dt>
                    <dd>{privacy.shareResumeWithRecruiters ? resume.headline : "Hidden by Student Privacy"}</dd>
                  </div>
                </dl>
              </DashboardCard>

              <DashboardCard title="Evidence & Assessment Review">
                {!privacy.sharePracticeEvidence ? (
                  <p className="rounded-lg bg-slate-100 p-4 text-xs text-slate-600">
                    Practice task evidence is restricted by the student&apos;s privacy settings.
                  </p>
                ) : (
                  <div className="space-y-2.5 text-xs">
                    {submissions.map((sub) => (
                      <div key={sub.id} className="rounded-lg border border-slate-200 p-3">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-[#10283F]">{sub.taskTitle}</span>
                          <Badge variant={sub.status === "Verified" ? "teal" : "amber"}>
                            {sub.status}
                          </Badge>
                        </div>
                        <p className="mt-1 text-slate-600">{sub.notes}</p>
                      </div>
                    ))}
                    {assessments.map((a) => (
                      <div key={a.id} className="flex justify-between pt-1 text-slate-700">
                        <span>{a.title}</span>
                        <span className="font-semibold text-[#00796B]">
                          {a.score}/{a.maxScore}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </DashboardCard>
            </div>
          </div>
        )}

        {section === "compare" && (
          <DashboardCard
            title="Candidate Comparison (Demo)"
            subtitle="Side-by-side comparison using consent-permitted evidence and readiness indicators."
          >
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="px-4 py-3 font-semibold text-slate-600">Candidate</th>
                    <th className="px-4 py-3 font-semibold text-slate-600">Target Goal</th>
                    <th className="px-4 py-3 font-semibold text-slate-600">Readiness</th>
                    <th className="px-4 py-3 font-semibold text-slate-600">Permitted Skills</th>
                    <th className="px-4 py-3 font-semibold text-slate-600">Evidence Artifacts</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {candidatePool.map((c) => (
                    <tr key={c.id}>
                      <td className="px-4 py-3 font-bold text-[#10283F]">{c.name}</td>
                      <td className="px-4 py-3">{c.goal}</td>
                      <td className="px-4 py-3 font-semibold text-[#00796B]">{c.readiness}%</td>
                      <td className="px-4 py-3">{c.verifiedSkills.join(", ")}</td>
                      <td className="px-4 py-3">{c.evidenceCount} item(s)</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </DashboardCard>
        )}

        {section === "interviews" && (
          <DashboardCard title="Interview Management (Demo)">
            <div className="space-y-3">
              {applications.map((app) => (
                <div
                  key={app.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4"
                >
                  <div>
                    <p className="text-sm font-bold text-[#10283F]">{app.studentName}</p>
                    <p className="text-xs text-slate-600">{app.opportunityTitle}</p>
                    <p className="mt-1 text-xs text-[#00796B]">
                      {app.interviewSlot
                        ? `Scheduled Slot: ${app.interviewSlot}`
                        : "No interview slot assigned yet"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={app.status === "Interview Scheduled" ? "teal" : "blue"}>
                      {app.status}
                    </Badge>
                    <button
                      type="button"
                      onClick={() => setInspectApp(app)}
                      className="rounded-lg bg-[#215ABD] px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      Schedule / Update
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </DashboardCard>
        )}

        {section === "analytics" && (
          <DashboardCard title="Recruiter Pipeline Analytics (Demo)">
            <MetricBarChart
              color="#215ABD"
              data={[
                { name: "Listings", value: recruiterListings.length },
                { name: "Applications", value: applications.length },
                {
                  name: "Shortlisted",
                  value: applications.filter((a) => a.status === "Shortlisted").length,
                },
                {
                  name: "Interviews",
                  value: applications.filter((a) => a.status === "Interview Scheduled").length,
                },
              ]}
            />
          </DashboardCard>
        )}
      </div>

      <Modal
        open={Boolean(inspectApp)}
        onClose={() => setInspectApp(null)}
        title="Candidate Shortlist & Interview Action"
        subtitle={inspectApp ? `${inspectApp.studentName} • ${inspectApp.opportunityTitle}` : ""}
      >
        {inspectApp && (
          <div className="space-y-4 text-sm">
            <div>
              <label htmlFor="int-slot" className="block text-xs font-semibold text-[#10283F]">
                Proposed Interview Slot
              </label>
              <input
                id="int-slot"
                type="text"
                value={slotInput}
                onChange={(e) => setSlotInput(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="int-note" className="block text-xs font-semibold text-[#10283F]">
                Evaluation Note
              </label>
              <textarea
                id="int-note"
                rows={2}
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  updateApplicationStatus(inspectApp.id, "Shortlisted", noteInput);
                  setInspectApp(null);
                }}
                className="rounded-lg border border-[#00796B] px-3.5 py-2 text-xs font-semibold text-[#00796B]"
              >
                Mark Shortlisted
              </button>
              <button
                type="button"
                onClick={() => {
                  updateApplicationStatus(
                    inspectApp.id,
                    "Interview Scheduled",
                    noteInput,
                    slotInput
                  );
                  setInspectApp(null);
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-[#215ABD] px-4 py-2 text-xs font-semibold text-white"
              >
                <CheckCircle2 className="h-4 w-4" /> Schedule Interview
              </button>
            </div>
          </div>
        )}
      </Modal>
    </PortalShell>
  );
}
