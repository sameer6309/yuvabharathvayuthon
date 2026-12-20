"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Circle,
  ExternalLink,
  FileUser,
  FolderGit2,
  Loader2,
  Map,
  Plus,
  Sparkles,
  Target,
  TrendingUp,
} from "lucide-react";
import { StudentShell } from "@/components/portals/StudentShell";
import { extractApiErrorMessage } from "@/lib/api-error-message";
import { ResumeOnboardingFlow } from "@/components/resume/ResumeOnboardingFlow";
import { useYuva } from "@/context/YuvaContext";
import { DashboardCard } from "@/components/ui/DashboardCard";
import { Badge } from "@/components/ui/Badge";
import type { ResumeSkillGapAnalysis } from "@/types/yuva";

const SOURCE_BADGE: Record<string, { label: string; variant: "teal" | "blue" | "amber" | "slate" }> = {
  verified: { label: "Verified", variant: "teal" },
  assessed: { label: "Assessed", variant: "blue" },
  self_reported: { label: "Self-Reported", variant: "amber" },
  resume: { label: "From Resume", variant: "slate" },
};

export default function ResumeAnalyzerPage() {
  const { careerGoal, resumeUpload, skills, addSkill, pushToast } = useYuva();

  const [analysis, setAnalysis] = useState<ResumeSkillGapAnalysis | null>(null);
  const [loadingSaved, setLoadingSaved] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [updatingStep, setUpdatingStep] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/student/resume-analyze", { credentials: "include" })
      .then((r) => r.json())
      .then((d: { ok?: boolean; analysis?: ResumeSkillGapAnalysis | null }) => {
        if (active && d.ok && d.analysis) {
          setAnalysis(d.analysis);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingSaved(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleAnalyzeResume = async () => {
    setAnalyzing(true);
    setError(null);
    try {
      const res = await fetch("/api/student/resume-analyze", {
        method: "POST",
        credentials: "include",
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        error?: unknown;
        analysis?: ResumeSkillGapAnalysis;
      };
      if (!res.ok || !json.ok || !json.analysis) {
        throw new Error(extractApiErrorMessage(json, "Unable to analyze resume right now."));
      }
      setAnalysis(json.analysis);
      pushToast({
        title: "Resume analysis complete",
        description: `${json.analysis.skillsMissing.length} missing skill(s) and ${json.analysis.personalizedRoadmap.length} roadmap steps generated.`,
        variant: "success",
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Resume analysis failed.";
      setError(msg);
      pushToast({ title: "Analysis failed", description: msg, variant: "error" });
    } finally {
      setAnalyzing(false);
    }
  };

  const toggleRoadmapStep = async (stepId: string) => {
    if (!analysis || updatingStep) return;
    const exists = analysis.completedStepIds.includes(stepId);
    const nextIds = exists
      ? analysis.completedStepIds.filter((id) => id !== stepId)
      : [...analysis.completedStepIds, stepId];

    // Optimistic update
    setAnalysis({ ...analysis, completedStepIds: nextIds });
    setUpdatingStep(true);
    try {
      const res = await fetch("/api/student/resume-analyze", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ completedStepIds: nextIds }),
      });
      if (!res.ok) {
        throw new Error("Could not save progress.");
      }
    } catch {
      // Roll back on failure
      setAnalysis({ ...analysis, completedStepIds: analysis.completedStepIds });
      pushToast({ title: "Failed to save roadmap progress", variant: "error" });
    } finally {
      setUpdatingStep(false);
    }
  };

  const handleAddSkillToProfile = (skillName: string) => {
    if (skills.some((s) => s.name.toLowerCase() === skillName.toLowerCase())) {
      pushToast({ title: "Already in My Skills", description: skillName, variant: "info" });
      return;
    }
    addSkill({ name: skillName, category: "Technical", level: "Beginner", source: "self_reported" });
  };

  const roadmapTotal = analysis?.personalizedRoadmap.length || 0;
  const roadmapDone = analysis?.completedStepIds.length || 0;
  const roadmapProgressPct =
    roadmapTotal > 0 ? Math.round((roadmapDone / roadmapTotal) * 100) : 0;

  return (
    <StudentShell>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <FileUser className="h-6 w-6 text-[#215ABD]" />
              <h1 className="text-2xl font-bold text-[#10283F]">AI Resume Analyzer</h1>
              <Badge variant="teal">Skill Gap Detection</Badge>
            </div>
            <p className="mt-1 text-sm text-slate-600">
              Upload your resume (PDF, JPG, PNG), review OCR-extracted details, and compare your
              skills against <strong className="text-[#10283F]">{careerGoal}</strong> and live
              opportunities.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/portal/student/resume"
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#10283F] hover:bg-slate-50"
            >
              Open Resume Builder
            </Link>
            <button
              type="button"
              disabled={analyzing}
              onClick={() => void handleAnalyzeResume()}
              className="inline-flex items-center gap-2 rounded-lg bg-[#215ABD] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1a499b] disabled:opacity-60 cursor-pointer"
            >
              {analyzing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              Analyze My Resume
            </button>
          </div>
        </div>

        {/* Integration Quick Links */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-semibold text-slate-500">Connected to:</span>
          <Link href="/portal/student/resume" className="rounded-full border border-slate-200 bg-white px-3 py-1 font-medium text-[#10283F] hover:border-[#215ABD]">
            Resume Builder
          </Link>
          <Link href="/portal/student/skills" className="rounded-full border border-slate-200 bg-white px-3 py-1 font-medium text-[#10283F] hover:border-[#215ABD]">
            My Skills ({skills.length})
          </Link>
          <Link href="/portal/student/roadmap" className="rounded-full border border-slate-200 bg-white px-3 py-1 font-medium text-[#10283F] hover:border-[#215ABD]">
            Learning Roadmap
          </Link>
          <Link href="/portal/student/goals" className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1 font-medium text-[#10283F] hover:border-[#215ABD]">
            <Target className="h-3 w-3 text-[#00796B]" />
            Goal: {careerGoal}
          </Link>
        </div>

        {error && (
          <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
            {error}
          </div>
        )}

        {/* Phase 1 & 2: Reusable Upload, OCR Extraction, Preview & Editable Review */}
        <ResumeOnboardingFlow
          welcomeMode={!resumeUpload?.hasUploadedResume}
          onSaved={() => {
            void handleAnalyzeResume();
          }}
        />

        {/* Analyze My Resume CTA Card */}
        <div className="enterprise-card flex flex-wrap items-center justify-between gap-4 border-[#215ABD]/20 bg-[#F5F8FC] p-5">
          <div>
            <h2 className="text-sm font-bold text-[#10283F]">Ready for Skill Gap Analysis?</h2>
            <p className="mt-0.5 text-xs text-slate-600">
              Compares your saved resume skills and Yuva Bharath profile against{" "}
              <strong>{careerGoal}</strong> and active verified opportunities.
            </p>
          </div>
          <button
            type="button"
            disabled={analyzing}
            onClick={() => void handleAnalyzeResume()}
            className="inline-flex items-center gap-2 rounded-lg bg-[#00796B] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#006357] disabled:opacity-60 cursor-pointer"
          >
            {analyzing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            Analyze My Resume
          </button>
        </div>

        {/* Phase 3: Real Skill Gap Analysis Results */}
        {loadingSaved ? (
          <div className="enterprise-card p-6 text-center text-xs text-slate-500">
            Loading saved resume analysis...
          </div>
        ) : analysis ? (
          <div className="space-y-6">
            {/* Summary Readiness Strip */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="enterprise-card p-4">
                <p className="text-xs font-semibold text-slate-500">Goal Readiness</p>
                <p className="mt-1 text-2xl font-bold text-[#00796B]">
                  {analysis.readinessPercent}%
                </p>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full rounded-full bg-[#00796B] transition-all"
                    style={{ width: `${analysis.readinessPercent}%` }}
                  />
                </div>
              </div>
              <div className="enterprise-card p-4">
                <p className="text-xs font-semibold text-slate-500">Skills I Already Have</p>
                <p className="mt-1 text-2xl font-bold text-[#10283F]">
                  {analysis.skillsAlreadyHave.length}
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  Matched across {analysis.targetOpportunityCount} live opportunities
                </p>
              </div>
              <div className="enterprise-card p-4">
                <p className="text-xs font-semibold text-slate-500">Skills I Am Missing</p>
                <p className="mt-1 text-2xl font-bold text-amber-700">
                  {analysis.skillsMissing.length}
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  Actionable skill gaps to prioritize
                </p>
              </div>
              <div className="enterprise-card p-4">
                <p className="text-xs font-semibold text-slate-500">Roadmap Progress</p>
                <p className="mt-1 text-2xl font-bold text-[#215ABD]">
                  {roadmapProgressPct}%
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  {roadmapDone} of {roadmapTotal} milestone(s) completed
                </p>
              </div>
            </div>

            {/* 3 Skill Gap Columns */}
            <div className="grid gap-6 lg:grid-cols-3">
              {/* Skills I Already Have */}
              <DashboardCard
                title="Skills I Already Have"
                subtitle="From your resume & verified/profile skills"
                action={<CheckCircle2 className="h-4 w-4 text-[#00796B]" />}
              >
                {analysis.skillsAlreadyHave.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No matching skills found yet. Upload your resume and save extracted skills.
                  </p>
                ) : (
                  <ul className="space-y-2.5">
                    {analysis.skillsAlreadyHave.map((item) => {
                      const badge = SOURCE_BADGE[item.source] || SOURCE_BADGE.resume;
                      return (
                        <li
                          key={item.skill}
                          className="rounded-lg border border-slate-200 bg-[#F5F8FC] p-3 text-xs"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <span className="font-bold text-[#10283F]">{item.skill}</span>
                            <Badge variant={badge.variant}>{badge.label}</Badge>
                          </div>
                          <p className="mt-1 text-slate-600">{item.reason}</p>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </DashboardCard>

              {/* Skills I Am Missing */}
              <DashboardCard
                title="Skills I Am Missing"
                subtitle={`Required for ${analysis.careerGoal}`}
                action={<AlertTriangle className="h-4 w-4 text-amber-600" />}
              >
                {analysis.skillsMissing.length === 0 ? (
                  <p className="text-xs text-[#00796B] font-medium">
                    Great work! You have coverage across all detected required skills for this goal.
                  </p>
                ) : (
                  <ul className="space-y-2.5">
                    {analysis.skillsMissing.map((item) => (
                      <li
                        key={item.skill}
                        className="rounded-lg border border-amber-200 bg-amber-50/60 p-3 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <span className="font-bold text-[#10283F]">{item.skill}</span>
                          <Badge variant={item.priority === "High" ? "amber" : "blue"}>
                            {item.priority || "Medium"}
                          </Badge>
                        </div>
                        <p className="mt-1 text-slate-700">{item.reason}</p>
                        <button
                          type="button"
                          onClick={() => handleAddSkillToProfile(item.skill)}
                          className="mt-2 inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#10283F] hover:bg-slate-50"
                        >
                          <Plus className="h-3 w-3" /> Track in My Skills
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </DashboardCard>

              {/* Skills I Should Improve */}
              <DashboardCard
                title="Skills I Should Improve"
                subtitle="Unverified or beginner skills needing proof"
                action={<TrendingUp className="h-4 w-4 text-[#215ABD]" />}
              >
                {analysis.skillsToImprove.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    All present skills are already assessed or verified.
                  </p>
                ) : (
                  <ul className="space-y-2.5">
                    {analysis.skillsToImprove.map((item) => (
                      <li
                        key={item.skill}
                        className="rounded-lg border border-slate-200 bg-white p-3 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <span className="font-bold text-[#10283F]">{item.skill}</span>
                          <Badge variant="blue">{item.priority || "Medium"}</Badge>
                        </div>
                        <p className="mt-1 text-slate-600">{item.reason}</p>
                        <Link
                          href="/portal/student/assessments"
                          className="mt-2 inline-block text-[11px] font-semibold text-[#215ABD] hover:underline"
                        >
                          Take Practical Assessment →
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </DashboardCard>
            </div>

            {/* Recommended Courses & Recommended Projects */}
            <div className="grid gap-6 lg:grid-cols-2">
              <DashboardCard
                title="Recommended Courses"
                subtitle="Official free & credit-aligned learning resources"
                action={<BookOpen className="h-4 w-4 text-[#215ABD]" />}
              >
                {analysis.recommendedCourses.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No course gaps detected for your current skill profile.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {analysis.recommendedCourses.map((course) => (
                      <div
                        key={course.title}
                        className="rounded-xl border border-slate-200 bg-[#F5F8FC] p-3.5 text-xs"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <p className="font-bold text-[#10283F]">{course.title}</p>
                            <p className="mt-0.5 text-slate-600">
                              {course.provider} • Target Skill: <strong>{course.skill}</strong>
                            </p>
                          </div>
                          <Badge variant="teal">{course.costLabel}</Badge>
                        </div>
                        <a
                          href={course.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-2.5 inline-flex items-center gap-1 font-semibold text-[#215ABD] hover:underline"
                        >
                          Open Official Course Portal <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    ))}
                  </div>
                )}
              </DashboardCard>

              <DashboardCard
                title="Recommended Projects"
                subtitle="Hands-on deliverables to close skill gaps"
                action={<FolderGit2 className="h-4 w-4 text-[#00796B]" />}
              >
                {analysis.recommendedProjects.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No project recommendations needed right now.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {analysis.recommendedProjects.map((project) => (
                      <div
                        key={project.title}
                        className="rounded-xl border border-slate-200 bg-white p-3.5 text-xs space-y-1.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="font-bold text-[#10283F]">{project.title}</p>
                          <Badge variant="blue">{project.difficulty}</Badge>
                        </div>
                        <p className="text-slate-600">{project.description}</p>
                        <p className="text-[#00796B] font-medium">
                          Deliverable: {project.deliverable}
                        </p>
                        <div className="flex flex-wrap gap-1 pt-0.5">
                          {project.skills.map((sk) => (
                            <span
                              key={sk}
                              className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                            >
                              {sk}
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </DashboardCard>
            </div>

            {/* Personalized Learning Roadmap with Interactive Progress Tracking */}
            <DashboardCard
              title="Personalized Learning Roadmap"
              subtitle={`Generated directly from your missing & unverified skills for ${analysis.careerGoal}`}
              action={
                <div className="flex items-center gap-2">
                  <Badge variant="blue">
                    {roadmapDone}/{roadmapTotal} Done ({roadmapProgressPct}%)
                  </Badge>
                  <Map className="h-4 w-4 text-[#00796B]" />
                </div>
              }
            >
              <div className="mb-4 h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-[#215ABD] transition-all"
                  style={{ width: `${roadmapProgressPct}%` }}
                />
              </div>

              {analysis.personalizedRoadmap.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Your roadmap will appear here once missing skills are identified.
                </p>
              ) : (
                <div className="space-y-3">
                  {analysis.personalizedRoadmap.map((step) => {
                    const checked = analysis.completedStepIds.includes(step.id);
                    return (
                      <div
                        key={step.id}
                        className={`flex flex-wrap items-start justify-between gap-3 rounded-xl border p-4 transition-colors ${
                          checked
                            ? "border-[#00796B]/40 bg-[#00796B]/5"
                            : "border-slate-200 bg-[#F5F8FC]"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => void toggleRoadmapStep(step.id)}
                          className="flex flex-1 items-start gap-3 text-left cursor-pointer"
                        >
                          {checked ? (
                            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#00796B]" />
                          ) : (
                            <Circle className="mt-0.5 h-5 w-5 shrink-0 text-slate-400" />
                          )}
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-[11px] font-semibold uppercase tracking-wide text-[#215ABD]">
                                {step.phase}
                              </span>
                              <Badge variant={step.priority === "High" ? "amber" : "slate"}>
                                {step.priority} • ~{step.estimatedWeeks} wk
                              </Badge>
                            </div>
                            <p
                              className={`mt-1 text-sm font-bold ${
                                checked ? "text-[#00796B] line-through" : "text-[#10283F]"
                              }`}
                            >
                              {step.actionTitle}
                            </p>
                            <p className="mt-0.5 text-xs text-slate-600">{step.milestone}</p>
                          </div>
                        </button>

                        {step.resourceUrl && (
                          <a
                            href={step.resourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#10283F] hover:bg-slate-50"
                          >
                            Course <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
                <span>
                  Last analyzed: {new Date(analysis.analyzedAt).toLocaleString("en-IN")}
                </span>
                <Link
                  href="/portal/student/roadmap"
                  className="font-semibold text-[#215ABD] hover:underline"
                >
                  View Full Learning Roadmap →
                </Link>
              </div>
            </DashboardCard>
          </div>
        ) : (
          <div className="enterprise-card p-8 text-center space-y-2">
            <p className="text-sm font-bold text-[#10283F]">No Analysis Saved Yet</p>
            <p className="text-xs text-slate-600">
              Upload your resume above (or click <strong>Analyze My Resume</strong> using your
              existing Resume Builder &amp; profile skills) to detect skill gaps and generate your
              personalized learning roadmap.
            </p>
          </div>
        )}
      </div>
    </StudentShell>
  );
}
