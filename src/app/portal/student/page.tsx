"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  Bell,
  Bookmark,
  Briefcase,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  FolderGit2,
  Layers,
  Map,
  MessageSquare,
  Sparkles,
  Target,
} from "lucide-react";
import { StudentShell } from "@/components/portals/StudentShell";
import { ResumeOnboardingFlow } from "@/components/resume/ResumeOnboardingFlow";
import { useYuva } from "@/context/YuvaContext";
import { SKILLS_TO_EXPLORE } from "@/lib/demo-data";
import { StatCard } from "@/components/ui/StatCard";
import { DashboardCard } from "@/components/ui/DashboardCard";
import { Badge } from "@/components/ui/Badge";
import { AssessmentTrendChart } from "@/components/ui/DynamicCharts";

const CORE_JOURNEY = [
  { step: "1. Career Goal", href: "/portal/student/goals", icon: Target },
  { step: "2. Practice", href: "/portal/student/tasks", icon: Sparkles },
  { step: "3. Assessment", href: "/portal/student/assessments", icon: ClipboardCheck },
  { step: "4. Evidence", href: "/portal/student/digital-twin", icon: Layers },
  { step: "5. Opportunity", href: "/portal/student/opportunities", icon: Briefcase },
  { step: "6. Application", href: "/portal/student/applications", icon: FileText },
  { step: "7. Feedback", href: "/portal/student/notifications", icon: MessageSquare },
];

export default function StudentDashboardPage() {
  const {
    user,
    careerGoal,
    studentBio,
    studentLocation,
    skills,
    practiceTasks,
    assessments,
    opportunities,
    savedOpportunityIds,
    applications,
    notifications,
    resume,
    resumeUpload,
  } = useYuva();

  const [onboardingDismissed, setOnboardingDismissed] = useState(false);
  const showFirstTimeResumeOnboarding =
    Boolean(resumeUpload && !resumeUpload.hasUploadedResume) && !onboardingDismissed;

  const completionChecks = [
    Boolean(careerGoal),
    studentBio.trim().length > 20,
    Boolean(studentLocation),
    skills.length >= 3,
    resume.education.length > 0 && resume.projects.length > 0,
  ];
  const completionPct = Math.round(
    (completionChecks.filter(Boolean).length / completionChecks.length) * 100
  );

  const verifiedCount = skills.filter((s) => s.source !== "self_reported").length;
  const nextRecommendedTask =
    practiceTasks.find((t) => t.status === "recommended") || practiceTasks[0];
  const savedOpps = opportunities.filter((o) => savedOpportunityIds.includes(o.id));
  const featuredJobsAndInternships = opportunities
    .filter((o) => o.category === "private_job" || o.category === "internship")
    .slice(0, 3);
  const studentNotifications = notifications
    .filter((n) => n.targetRole === "student" || n.targetRole === "all")
    .slice(0, 3);

  const chartData = assessments.map((a) => ({
    name: a.skillArea.split(" ")[0],
    score: a.score,
  }));

  return (
    <StudentShell>
      <div className="space-y-6">
        {/* First-time Resume Onboarding (shown automatically until student uploads a resume) */}
        {showFirstTimeResumeOnboarding && (
          <ResumeOnboardingFlow
            welcomeMode
            onSkip={() => setOnboardingDismissed(true)}
            onSaved={() => setOnboardingDismissed(true)}
          />
        )}

        {/* Resume Analyzer Status Strip (shown once resume is uploaded) */}
        {resumeUpload?.hasUploadedResume && (
          <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#00796B]/25 bg-[#00796B]/5 px-4 py-3 text-xs">
            <div className="flex items-center gap-2 text-[#10283F]">
              <CheckCircle2 className="h-4 w-4 text-[#00796B] shrink-0" />
              <span>
                <strong>Resume on file:</strong> {resumeUpload.fileName || "Uploaded Resume"}
                {resumeUpload.onboardingCompleted ? " • Extracted & reviewed" : " • Pending review"}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/portal/student/resume"
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-[#10283F] hover:bg-slate-50"
              >
                Preview / Update Resume
              </Link>
              <Link
                href="/portal/student/resume-analyzer"
                className="inline-flex items-center gap-1 rounded-lg bg-[#215ABD] px-3 py-1.5 font-semibold text-white hover:bg-[#1a499b]"
              >
                <Sparkles className="h-3.5 w-3.5" />
                AI Resume Analyzer
              </Link>
            </div>
          </section>
        )}

        {/* Welcome + Profile Completion */}
        <section className="enterprise-card p-6">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold text-[#10283F] sm:text-2xl">
                  Welcome, {user?.name || "Student"}
                </h1>
                <Badge variant="teal">Student Session</Badge>
                <Badge variant="amber">Demo Data Preview</Badge>
              </div>
              <p className="mt-1 text-sm text-slate-600">
                Career Goal: <strong className="text-[#10283F]">{careerGoal}</strong> •{" "}
                {studentLocation}
              </p>
            </div>

            <div className="w-full max-w-xs rounded-xl border border-slate-200 bg-[#F5F8FC] p-3.5">
              <div className="flex items-center justify-between text-xs font-semibold text-[#10283F]">
                <span>Profile Completion</span>
                <span className="text-[#00796B]">{completionPct}%</span>
              </div>
              <div
                className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200"
                role="progressbar"
                aria-valuenow={completionPct}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div
                  className="h-full rounded-full bg-[#00796B] transition-all"
                  style={{ width: `${completionPct}%` }}
                />
              </div>
              <div className="mt-2 flex items-center justify-between text-[11px]">
                <Link
                  href="/portal/student/profile"
                  className="font-semibold text-[#215ABD] hover:underline"
                >
                  Edit Profile
                </Link>
                <Link
                  href="/portal/student/goals"
                  className="font-semibold text-[#00796B] hover:underline"
                >
                  Change Goal
                </Link>
              </div>
            </div>
          </div>

          {/* Core Yuva Bharath Journey */}
          <div className="mt-5 border-t border-slate-100 pt-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Your Yuva Bharath Development Journey
            </p>
            <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
              {CORE_JOURNEY.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.step}
                    href={item.href}
                    className="flex items-center gap-2 rounded-lg border border-slate-200 bg-[#F5F8FC] px-3 py-2 text-xs font-semibold text-[#10283F] transition-colors hover:border-[#00796B] hover:bg-white"
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0 text-[#00796B]" aria-hidden="true" />
                    <span className="truncate">{item.step}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>

        {/* Stat Row */}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Assessed & Verified Skills"
            value={`${verifiedCount} / ${skills.length}`}
            hint="Demo skill provenance records"
            icon={Award}
            accent="teal"
          />
          <StatCard
            label="Career Goal"
            value={careerGoal.split(" ")[0]}
            hint={careerGoal}
            icon={Target}
            accent="blue"
          />
          <StatCard
            label="Saved Opportunities"
            value={savedOpps.length}
            hint="Bookmarked demo listings"
            icon={Bookmark}
            accent="navy"
          />
          <StatCard
            label="Active Applications"
            value={applications.length}
            hint="Staged consent-filtered apps"
            icon={Briefcase}
            accent="amber"
          />
        </div>

        {/* Skills Overview + Digital Twin + Roadmap + Recommended Tasks */}
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-6">
            <DashboardCard
              title="Skills Overview"
              subtitle="Self-reported skills are separated from assessed and mentor-verified evidence."
              action={
                <Link
                  href="/portal/student/skills"
                  className="text-xs font-semibold text-[#215ABD] hover:underline"
                >
                  My Skills →
                </Link>
              }
            >
              <div className="space-y-2.5">
                {skills.map((skill) => (
                  <div
                    key={skill.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 bg-[#F5F8FC] px-3.5 py-2.5"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#10283F]">{skill.name}</p>
                      <p className="text-xs text-slate-500">
                        {skill.category} • {skill.level}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {skill.score !== undefined && (
                        <span className="text-xs font-bold text-[#10283F]">{skill.score}/100</span>
                      )}
                      <Badge
                        variant={
                          skill.source === "verified"
                            ? "teal"
                            : skill.source === "assessed"
                            ? "blue"
                            : "slate"
                        }
                      >
                        {skill.source === "verified"
                          ? "Verified (Demo)"
                          : skill.source === "assessed"
                          ? "Assessed (Demo)"
                          : "Self-Reported"}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            </DashboardCard>

            <DashboardCard
              title="Assessment Progress (Demo Data)"
              action={
                <Link
                  href="/portal/student/assessments"
                  className="text-xs font-semibold text-[#215ABD] hover:underline"
                >
                  Take / Review Assessments →
                </Link>
              }
            >
              <AssessmentTrendChart data={chartData} />
            </DashboardCard>

            <div className="grid gap-6 sm:grid-cols-2">
              <DashboardCard
                title="Project Portfolio"
                action={
                  <Link
                    href="/portal/student/projects"
                    className="text-xs font-semibold text-[#215ABD] hover:underline"
                  >
                    Manage →
                  </Link>
                }
              >
                <div className="space-y-2.5">
                  {resume.projects.slice(0, 2).map((p) => (
                    <div key={p.id} className="rounded-lg border border-slate-200 p-3 text-xs">
                      <p className="inline-flex items-center gap-1.5 font-bold text-[#10283F]">
                        <FolderGit2 className="h-3.5 w-3.5 text-[#215ABD]" />
                        {p.title}
                      </p>
                      <p className="mt-1 text-slate-600">{p.techStack}</p>
                    </div>
                  ))}
                </div>
              </DashboardCard>

              <DashboardCard
                title="Resume Builder"
                action={<FileText className="h-4 w-4 text-[#00796B]" />}
              >
                <p className="text-xs text-slate-600">{resume.headline}</p>
                <p className="mt-2 text-xs text-slate-500">
                  {resume.projects.length} project(s) • {resume.skills.length} skills listed
                </p>
                <Link
                  href="/portal/student/resume"
                  className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#215ABD] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1a499b]"
                >
                  Edit & Export Resume <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </DashboardCard>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-6">
            <DashboardCard
              title="Recommended Practice Task (Rules-Based)"
              action={<Sparkles className="h-4 w-4 text-[#00796B]" />}
            >
              {nextRecommendedTask && (
                <div className="rounded-xl border border-[#00796B]/25 bg-[#00796B]/5 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="teal">{nextRecommendedTask.skillTarget}</Badge>
                    <span className="text-xs font-medium text-slate-600">
                      ~{nextRecommendedTask.estimatedMinutes} min
                    </span>
                  </div>
                  <h3 className="mt-2 text-sm font-bold text-[#10283F]">
                    {nextRecommendedTask.title}
                  </h3>
                  <p className="mt-1 text-xs text-slate-600">{nextRecommendedTask.description}</p>
                  <Link
                    href="/portal/student/tasks"
                    className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#00796B] px-3.5 py-2 text-xs font-semibold text-white"
                  >
                    Open Practice Tasks <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              )}
            </DashboardCard>

            <DashboardCard
              title="Skill Roadmap & Career Digital Twin"
              action={<Layers className="h-4 w-4 text-[#215ABD]" />}
            >
              <div className="space-y-2.5">
                {SKILLS_TO_EXPLORE.map((gap) => (
                  <div
                    key={gap.name}
                    className="flex items-center justify-between rounded-lg bg-[#F5F8FC] p-3 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-[#10283F]">{gap.name}</p>
                      <p className="text-slate-600">{gap.reason}</p>
                    </div>
                    <Badge variant={gap.priority === "High" ? "amber" : "slate"}>
                      {gap.priority}
                    </Badge>
                  </div>
                ))}
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link
                  href="/portal/student/roadmap"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#10283F]"
                >
                  <Map className="h-3.5 w-3.5 text-[#00796B]" /> Learning Roadmap
                </Link>
                <Link
                  href="/portal/student/digital-twin"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#10283F] px-3 py-1.5 text-xs font-semibold text-white"
                >
                  <Layers className="h-3.5 w-3.5 text-[#64DFCD]" /> Career Digital Twin
                </Link>
              </div>
            </DashboardCard>

            <DashboardCard
              title="Feedback & Notifications"
              action={
                <Link
                  href="/portal/student/notifications"
                  className="text-xs font-semibold text-[#215ABD] hover:underline"
                >
                  View all →
                </Link>
              }
            >
              <div className="space-y-2.5">
                {studentNotifications.map((n) => (
                  <div key={n.id} className="flex items-start gap-2.5 text-xs">
                    <Bell className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#215ABD]" />
                    <div>
                      <p className="font-semibold text-[#10283F]">{n.title}</p>
                      <p className="text-slate-600">{n.message}</p>
                    </div>
                  </div>
                ))}
              </div>
            </DashboardCard>
          </div>
        </div>

        {/* Prominent Jobs & Internships + Saved + Application Tracker */}
        <div className="grid gap-6 lg:grid-cols-3">
          <DashboardCard
            title="Verified Jobs & Internships"
            action={
              <Link
                href="/portal/student/opportunities"
                className="text-xs font-semibold text-[#215ABD] hover:underline"
              >
                All 6 Categories →
              </Link>
            }
          >
            <div className="space-y-2.5">
              {featuredJobsAndInternships.map((opp) => (
                <div key={opp.id} className="rounded-lg border border-slate-200 p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#10283F]">{opp.title}</span>
                    <Badge variant={opp.isDemoContent ? "amber" : "teal"}>
                      {opp.isDemoContent ? "Demo Data" : "Verified"}
                    </Badge>
                  </div>
                  <p className="mt-1 text-slate-600">
                    {opp.organisation} • {opp.location}
                  </p>
                </div>
              ))}
            </div>
          </DashboardCard>

          <DashboardCard title="Saved Opportunities">
            {savedOpps.length === 0 ? (
              <p className="text-xs text-slate-500">No saved opportunities yet.</p>
            ) : (
              <div className="space-y-2.5">
                {savedOpps.map((o) => (
                  <div key={o.id} className="rounded-lg border border-slate-200 p-3 text-xs">
                    <p className="font-bold text-[#10283F]">{o.title}</p>
                    <p className="mt-1 text-slate-600">Deadline: {o.deadline}</p>
                  </div>
                ))}
              </div>
            )}
          </DashboardCard>

          <DashboardCard
            title="Application Tracker"
            action={
              <Link
                href="/portal/student/applications"
                className="text-xs font-semibold text-[#00796B] hover:underline"
              >
                Manage →
              </Link>
            }
          >
            <div className="space-y-2.5">
              {applications.map((app) => (
                <div
                  key={app.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 p-3 text-xs"
                >
                  <div>
                    <p className="font-bold text-[#10283F]">{app.opportunityTitle}</p>
                    <p className="text-slate-500">{app.appliedAt}</p>
                  </div>
                  <Badge variant="blue">{app.status}</Badge>
                </div>
              ))}
            </div>
          </DashboardCard>
        </div>
      </div>
    </StudentShell>
  );
}
