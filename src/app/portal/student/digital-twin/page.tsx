"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import type { ResumeSkillGapAnalysis } from "@/types/yuva";
import {
  Award,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  FileCheck2,
  Layers,
  Send,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { StudentShell } from "@/components/portals/StudentShell";
import { useYuva } from "@/context/YuvaContext";
import { SKILLS_TO_EXPLORE } from "@/lib/demo-data";
import { DashboardCard } from "@/components/ui/DashboardCard";
import { Badge } from "@/components/ui/Badge";

export default function CareerDigitalTwinPage() {
  const {
    user,
    careerGoal,
    studentInstitution,
    studentLocation,
    skills,
    practiceTasks,
    submissions,
    assessments,
    timeline,
    resume,
  } = useYuva();

  const [analysis, setAnalysis] = useState<ResumeSkillGapAnalysis | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/student/resume-analyze", { credentials: "include" })
      .then((r) => r.json())
      .then((d: { ok?: boolean; analysis?: ResumeSkillGapAnalysis | null }) => {
        if (active && d.ok && d.analysis) setAnalysis(d.analysis);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const roadmapPct =
    analysis && analysis.personalizedRoadmap.length > 0
      ? Math.round((analysis.completedStepIds.length / analysis.personalizedRoadmap.length) * 100)
      : 0;

  const avgAssessment =
    assessments.length > 0
      ? Math.round(assessments.reduce((sum, a) => sum + (a.score / a.maxScore) * 100, 0) / assessments.length)
      : 0;

  const liveReadiness = analysis
    ? Math.round(analysis.readinessPercent * 0.5 + roadmapPct * 0.25 + avgAssessment * 0.25)
    : avgAssessment;

  const selfReportedSkills = skills.filter((s) => s.source === "self_reported");
  const assessedSkills = skills.filter((s) => s.source === "assessed");
  const verifiedSkills = skills.filter((s) => s.source === "verified");
  const submittedWork = submissions.filter((s) => s.status !== "Verified");
  const verifiedEvidence = submissions.filter((s) => s.status === "Verified");

  return (
    <StudentShell>
      <div className="space-y-6">
        {/* Header Summary */}
        <section className="enterprise-card p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="rounded-2xl bg-[#10283F] p-3.5 text-white">
                <Layers className="h-7 w-7 text-[#4DB6AC]" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl font-bold text-[#10283F]">Career Digital Twin</h1>
                  <Badge variant="amber">Demo Twin</Badge>
                </div>
                <p className="mt-1 text-sm text-slate-600">
                  {user?.name} • {studentInstitution} • {studentLocation}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Badge variant="blue">Career Goal: {careerGoal}</Badge>
                  <Badge variant="slate">{selfReportedSkills.length} Self-Reported</Badge>
                  <Badge variant="amber">{submittedWork.length} Submitted Work</Badge>
                  <Badge variant="blue">{assessedSkills.length} Assessed</Badge>
                  <Badge variant="teal">{verifiedSkills.length} Verified Evidence</Badge>
                  <Badge variant="slate">{resume.projects.length} Project(s)</Badge>
                </div>
              </div>
            </div>
            <Link
              href="/portal/student/privacy"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#10283F] hover:bg-slate-50"
            >
              <ShieldCheck className="h-4 w-4 text-[#00796B]" /> Manage Sharing Settings
            </Link>
          </div>
        </section>

        {/* Live Readiness, Strengths & Improvement Areas */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="enterprise-card p-4">
            <p className="text-xs font-semibold text-slate-500">Career Readiness</p>
            <p className="mt-1 text-2xl font-bold text-[#00796B]">{liveReadiness}%</p>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
              <div className="h-full rounded-full bg-[#00796B]" style={{ width: `${liveReadiness}%` }} />
            </div>
          </div>
          <div className="enterprise-card p-4">
            <p className="text-xs font-semibold text-slate-500">Resume Skills</p>
            <p className="mt-1 text-2xl font-bold text-[#10283F]">{resume.skills.length}</p>
            <Link href="/portal/student/resume-analyzer" className="text-[11px] font-semibold text-[#215ABD] hover:underline">
              AI Resume Analyzer →
            </Link>
          </div>
          <div className="enterprise-card p-4">
            <p className="text-xs font-semibold text-slate-500">Roadmap Progress</p>
            <p className="mt-1 text-2xl font-bold text-[#215ABD]">{roadmapPct}%</p>
            <Link href="/portal/student/roadmap" className="text-[11px] font-semibold text-[#215ABD] hover:underline">
              Open Roadmap →
            </Link>
          </div>
          <div className="enterprise-card p-4">
            <p className="text-xs font-semibold text-slate-500">Avg Assessment</p>
            <p className="mt-1 text-2xl font-bold text-[#10283F]">{avgAssessment}%</p>
            <Link href="/portal/student/practice" className="text-[11px] font-semibold text-[#215ABD] hover:underline">
              Practice &amp; Assess →
            </Link>
          </div>
        </section>

        {analysis && (
          <section className="grid gap-6 lg:grid-cols-2">
            <DashboardCard title="Current Strengths (Live Sync)" subtitle="From resume & verified skills">
              <div className="flex flex-wrap gap-1.5">
                {analysis.skillsAlreadyHave.length === 0 ? (
                  <p className="text-xs text-slate-500">No strengths recorded yet.</p>
                ) : (
                  analysis.skillsAlreadyHave.map((s) => (
                    <Badge key={s.skill} variant="teal">
                      {s.skill}
                    </Badge>
                  ))
                )}
              </div>
            </DashboardCard>
            <DashboardCard title="Improvement Areas (Skill Gap Sync)" subtitle={`Needed for ${analysis.careerGoal}`}>
              <div className="flex flex-wrap gap-1.5">
                {analysis.skillsMissing.length === 0 ? (
                  <p className="text-xs text-[#00796B]">All detected core skills covered!</p>
                ) : (
                  analysis.skillsMissing.map((s) => (
                    <Badge key={s.skill} variant="amber">
                      {s.skill}
                    </Badge>
                  ))
                )}
              </div>
              <Link href="/portal/student/skill-gap" className="mt-3 inline-block text-xs font-semibold text-[#215ABD] hover:underline">
                View Full Skill Gap Analysis →
              </Link>
            </DashboardCard>
          </section>
        )}

        {/* FOUR CLEARLY SEPARATED LAYERS */}
        <div className="grid gap-6 lg:grid-cols-2">
          {/* 1. Self-Reported Skills */}
          <DashboardCard
            title="1. Self-Reported Skills"
            subtitle="Skills declared by the student that have not yet been assessed or verified."
            action={<Badge variant="slate">Unassessed Claims</Badge>}
          >
            <div className="space-y-3">
              {selfReportedSkills.length === 0 ? (
                <p className="text-xs text-slate-500">No unassessed self-reported skills.</p>
              ) : (
                selfReportedSkills.map((sk) => (
                  <div
                    key={sk.id}
                    className="flex items-center justify-between rounded-xl border border-slate-200 bg-[#F5F8FC] p-4"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#10283F]">{sk.name}</p>
                      <p className="text-xs text-slate-600">
                        {sk.category} • Self-declared {sk.level}
                      </p>
                    </div>
                    <Link
                      href="/portal/student/tasks"
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#215ABD] hover:bg-slate-50"
                    >
                      Practise Task
                    </Link>
                  </div>
                ))
              )}
            </div>
          </DashboardCard>

          {/* 2. Submitted Work */}
          <DashboardCard
            title="2. Submitted Work"
            subtitle="Practice task deliverables submitted by the student awaiting or receiving feedback."
            action={<Badge variant="amber">Pending / Feedback</Badge>}
          >
            <div className="space-y-3">
              {submittedWork.length === 0 ? (
                <p className="text-xs text-slate-500">No pending submissions right now.</p>
              ) : (
                submittedWork.map((sub) => (
                  <div key={sub.id} className="rounded-xl border border-amber-200 bg-amber-50/50 p-4 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-bold text-[#10283F]">
                        <Send className="h-3.5 w-3.5 text-amber-700" />
                        {sub.taskTitle}
                      </span>
                      <Badge variant="amber">{sub.status}</Badge>
                    </div>
                    <p className="mt-1 text-slate-700">{sub.notes}</p>
                    <p className="mt-1 text-slate-500">Submitted: {sub.submittedAt}</p>
                    {sub.mentorFeedback && (
                      <p className="mt-2 rounded-md bg-white p-2 text-[#10283F] border border-amber-200">
                        <strong>Feedback:</strong> {sub.mentorFeedback}
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>
          </DashboardCard>

          {/* 3. Assessed Skills */}
          <DashboardCard
            title="3. Assessed Skills"
            subtitle="Competencies evaluated via structured assessments or rubrics (Demo records)."
            action={<Badge variant="blue">Assessed</Badge>}
          >
            <div className="space-y-3">
              {assessedSkills.map((sk) => (
                <div
                  key={sk.id}
                  className="rounded-xl border border-[#215ABD]/25 bg-[#215ABD]/5 p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#10283F]">
                      <ClipboardCheck className="h-4 w-4 text-[#215ABD]" />
                      {sk.name}
                    </span>
                    <Badge variant="blue">{sk.score ?? "—"}/100</Badge>
                  </div>
                  <p className="mt-1 text-xs text-slate-700">
                    {sk.verifiedBy || "Assessment"} • {sk.assessedDate}
                  </p>
                  {sk.evidenceTitle && (
                    <p className="mt-0.5 text-xs text-slate-600">Exercise: {sk.evidenceTitle}</p>
                  )}
                </div>
              ))}
              {assessments.slice(0, 1).map((a) => (
                <div key={a.id} className="rounded-lg border border-slate-200 bg-white p-3 text-xs">
                  <span className="font-semibold text-[#10283F]">{a.title}</span> —{" "}
                  <span className="text-[#215ABD] font-semibold">
                    {a.score}/{a.maxScore}
                  </span>{" "}
                  ({a.assessor})
                </div>
              ))}
            </div>
          </DashboardCard>

          {/* 4. Verified Evidence */}
          <DashboardCard
            title="4. Verified Evidence"
            subtitle="Mentor-reviewed deliverables and confirmed evidence artifacts (Demo records)."
            action={<Badge variant="teal">Verified</Badge>}
          >
            <div className="space-y-3">
              {verifiedSkills.map((sk) => (
                <div
                  key={sk.id}
                  className="rounded-xl border border-[#00796B]/25 bg-[#00796B]/5 p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#10283F]">
                      <FileCheck2 className="h-4 w-4 text-[#00796B]" />
                      {sk.name}
                    </span>
                    <Badge variant="teal">{sk.score ?? "—"}/100</Badge>
                  </div>
                  <p className="mt-1 text-xs text-slate-700">
                    <strong>Verified By:</strong> {sk.verifiedBy}
                  </p>
                  {sk.evidenceTitle && (
                    <p className="mt-0.5 text-xs text-slate-600">
                      <strong>Artifact:</strong> {sk.evidenceTitle} ({sk.assessedDate})
                    </p>
                  )}
                </div>
              ))}
              {verifiedEvidence.map((ev) => (
                <div key={ev.id} className="rounded-xl border border-slate-200 bg-white p-3.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#10283F]">{ev.taskTitle}</span>
                    <Badge variant="teal">Verified Deliverable</Badge>
                  </div>
                  {ev.mentorFeedback && (
                    <p className="mt-1.5 text-slate-600">
                      <strong>Mentor Review:</strong> {ev.mentorFeedback}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </DashboardCard>
        </div>

        {/* Next Actions & Progress Timeline */}
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <DashboardCard
              title="Skills to Explore & Next Actions"
              action={<Sparkles className="h-4 w-4 text-[#215ABD]" />}
            >
              <div className="space-y-2.5">
                {SKILLS_TO_EXPLORE.map((gap) => (
                  <div key={gap.name} className="rounded-xl bg-[#F5F8FC] p-3 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[#10283F]">{gap.name}</span>
                      <Badge variant={gap.priority === "High" ? "amber" : "slate"}>
                        {gap.priority}
                      </Badge>
                    </div>
                    <p className="mt-1 text-slate-600">{gap.reason}</p>
                  </div>
                ))}
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link
                  href="/portal/student/tasks"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#215ABD] px-3.5 py-2 text-xs font-semibold text-white"
                >
                  <Award className="h-3.5 w-3.5" /> Practise Next Task ({practiceTasks.length})
                </Link>
                <Link
                  href="/portal/student/opportunities"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#10283F]"
                >
                  <Compass className="h-3.5 w-3.5" /> Match Opportunities
                </Link>
              </div>
            </DashboardCard>
          </div>

          <div className="lg:col-span-7">
            <DashboardCard title="Career Progress Timeline">
              <ol className="relative border-l border-slate-200 ml-3 space-y-5 pl-6">
                {timeline.map((item) => (
                  <li key={item.id} className="relative">
                    <span className="absolute -left-[31px] top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#215ABD] text-white">
                      <CheckCircle2 className="h-3 w-3" />
                    </span>
                    <p className="text-xs font-semibold text-[#00796B]">{item.date}</p>
                    <h3 className="text-sm font-bold text-[#10283F]">{item.title}</h3>
                    <p className="mt-0.5 text-xs text-slate-600">{item.detail}</p>
                  </li>
                ))}
              </ol>
            </DashboardCard>
          </div>
        </div>
      </div>
    </StudentShell>
  );
}
