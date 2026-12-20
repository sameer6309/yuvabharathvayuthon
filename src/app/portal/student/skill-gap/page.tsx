"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  FolderGit2,
  Loader2,
  Plus,
  RefreshCw,
  Target,
  TrendingUp,
} from "lucide-react";
import { StudentShell } from "@/components/portals/StudentShell";
import { extractApiErrorMessage } from "@/lib/api-error-message";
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

export default function SkillGapAnalysisPage() {
  const { careerGoal, skills, addSkill, pushToast } = useYuva();
  const [analysis, setAnalysis] = useState<ResumeSkillGapAnalysis | null>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);

  const loadAnalysis = async (runFresh = false) => {
    if (runFresh) setRunning(true);
    else setLoading(true);
    try {
      const res = await fetch("/api/student/resume-analyze", {
        method: runFresh ? "POST" : "GET",
        credentials: "include",
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        error?: unknown;
        analysis?: ResumeSkillGapAnalysis | null;
      };
      if (runFresh && (!res.ok || !json.ok || !json.analysis)) {
        throw new Error(extractApiErrorMessage(json, "Unable to refresh skill gap analysis."));
      }
      if (json.ok && json.analysis) {
        setAnalysis(json.analysis);
        if (runFresh) {
          pushToast({
            title: "Skill Gap Analysis updated",
            description: `Skill match: ${json.analysis.readinessPercent}% across ${json.analysis.targetOpportunityCount} live opportunities.`,
            variant: "success",
          });
        }
      }
    } catch (err) {
      pushToast({
        title: "Analysis failed",
        description: err instanceof Error ? err.message : "Try again shortly.",
        variant: "error",
      });
    } finally {
      setLoading(false);
      setRunning(false);
    }
  };

  useEffect(() => {
    void loadAnalysis(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleTrackSkill = (skillName: string) => {
    if (skills.some((s) => s.name.toLowerCase() === skillName.toLowerCase())) {
      pushToast({ title: "Already tracked in My Skills", description: skillName, variant: "info" });
      return;
    }
    addSkill({ name: skillName, category: "Technical", level: "Beginner", source: "self_reported" });
  };

  return (
    <StudentShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <TrendingUp className="h-6 w-6 text-[#215ABD]" />
              <h1 className="text-2xl font-bold text-[#10283F]">Skill Gap Analysis</h1>
              <Badge variant="blue">Real Resume &amp; Profile Data</Badge>
            </div>
            <p className="mt-1 text-sm text-slate-600">
              Compares your extracted resume skills and Yuva Bharath profile against{" "}
              <strong className="text-[#10283F]">{careerGoal}</strong> and verified live
              opportunities.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/portal/student/resume-analyzer"
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#10283F] hover:bg-slate-50"
            >
              Update Resume
            </Link>
            <button
              type="button"
              disabled={running}
              onClick={() => void loadAnalysis(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#215ABD] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1a499b] disabled:opacity-60 cursor-pointer"
            >
              {running ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4" />
              )}
              {analysis ? "Re-run Analysis" : "Run Skill Gap Analysis"}
            </button>
          </div>
        </div>

        {loading ? (
          <div className="enterprise-card p-8 text-center text-sm text-slate-500">
            Loading skill gap analysis...
          </div>
        ) : !analysis ? (
          <div className="enterprise-card p-8 text-center space-y-3">
            <Target className="mx-auto h-10 w-10 text-[#215ABD]" />
            <h2 className="text-base font-bold text-[#10283F]">
              Run Your First Skill Gap Analysis
            </h2>
            <p className="mx-auto max-w-lg text-xs text-slate-600">
              Click below to compare your actual resume and profile skills against your selected
              career goal ({careerGoal}) and live verified opportunities.
            </p>
            <div className="flex flex-wrap justify-center gap-2 pt-1">
              <button
                type="button"
                disabled={running}
                onClick={() => void loadAnalysis(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#00796B] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#006357]"
              >
                <RefreshCw className="h-4 w-4" /> Analyze Now
              </button>
              <Link
                href="/portal/student/resume-analyzer"
                className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-[#10283F] hover:bg-slate-50"
              >
                Upload Resume First
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Skill Match Summary */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="enterprise-card p-5">
                <p className="text-xs font-semibold text-slate-500">Skill Match</p>
                <p className="mt-1 text-3xl font-bold text-[#00796B]">
                  {analysis.readinessPercent}%
                </p>
                <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full rounded-full bg-[#00796B] transition-all"
                    style={{ width: `${analysis.readinessPercent}%` }}
                  />
                </div>
              </div>
              <div className="enterprise-card p-5">
                <p className="text-xs font-semibold text-slate-500">Available Skills</p>
                <p className="mt-1 text-3xl font-bold text-[#10283F]">
                  {analysis.skillsAlreadyHave.length}
                </p>
                <p className="mt-1 text-[11px] text-slate-500">From resume &amp; profile</p>
              </div>
              <div className="enterprise-card p-5">
                <p className="text-xs font-semibold text-slate-500">Missing Skills</p>
                <p className="mt-1 text-3xl font-bold text-amber-700">
                  {analysis.skillsMissing.length}
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  Compared across {analysis.targetOpportunityCount} live listings
                </p>
              </div>
              <div className="enterprise-card p-5">
                <p className="text-xs font-semibold text-slate-500">Needs Improvement</p>
                <p className="mt-1 text-3xl font-bold text-[#215ABD]">
                  {analysis.skillsToImprove.length}
                </p>
                <p className="mt-1 text-[11px] text-slate-500">Needs assessment or practice</p>
              </div>
            </div>

            {/* 3 Breakdown Columns */}
            <div className="grid gap-6 lg:grid-cols-3">
              <DashboardCard
                title="Available Skills"
                subtitle="Skills present on your resume or profile"
                action={<CheckCircle2 className="h-4 w-4 text-[#00796B]" />}
              >
                {analysis.skillsAlreadyHave.length === 0 ? (
                  <p className="text-xs text-slate-500">No skills detected yet.</p>
                ) : (
                  <div className="space-y-2.5">
                    {analysis.skillsAlreadyHave.map((s) => {
                      const b = SOURCE_BADGE[s.source] || SOURCE_BADGE.resume;
                      return (
                        <div key={s.skill} className="rounded-lg border border-slate-200 bg-[#F5F8FC] p-3 text-xs">
                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <span className="font-bold text-[#10283F]">{s.skill}</span>
                            <Badge variant={b.variant}>{b.label}</Badge>
                          </div>
                          <p className="mt-1 text-slate-600">{s.reason}</p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </DashboardCard>

              <DashboardCard
                title="Missing Skills"
                subtitle="Required by target roles, absent from profile"
                action={<AlertTriangle className="h-4 w-4 text-amber-600" />}
              >
                {analysis.skillsMissing.length === 0 ? (
                  <p className="text-xs font-medium text-[#00796B]">No missing required skills.</p>
                ) : (
                  <div className="space-y-2.5">
                    {analysis.skillsMissing.map((s) => (
                      <div key={s.skill} className="rounded-lg border border-amber-200 bg-amber-50/60 p-3 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <span className="font-bold text-[#10283F]">{s.skill}</span>
                          <Badge variant={s.priority === "High" ? "amber" : "blue"}>
                            {s.priority || "Medium"}
                          </Badge>
                        </div>
                        <p className="mt-1 text-slate-700">{s.reason}</p>
                        <button
                          type="button"
                          onClick={() => handleTrackSkill(s.skill)}
                          className="mt-2 inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#10283F] hover:bg-slate-50"
                        >
                          <Plus className="h-3 w-3" /> Track in My Skills
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </DashboardCard>

              <DashboardCard
                title="Needs Improvement"
                subtitle="Unverified or beginner skills"
                action={<TrendingUp className="h-4 w-4 text-[#215ABD]" />}
              >
                {analysis.skillsToImprove.length === 0 ? (
                  <p className="text-xs text-slate-500">All listed skills are verified.</p>
                ) : (
                  <div className="space-y-2.5">
                    {analysis.skillsToImprove.map((s) => (
                      <div key={s.skill} className="rounded-lg border border-slate-200 bg-white p-3 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <span className="font-bold text-[#10283F]">{s.skill}</span>
                          <Badge variant="blue">{s.priority || "Medium"}</Badge>
                        </div>
                        <p className="mt-1 text-slate-600">{s.reason}</p>
                        <Link
                          href="/portal/student/practice"
                          className="mt-2 inline-block text-[11px] font-semibold text-[#215ABD] hover:underline"
                        >
                          Practice &amp; Assess →
                        </Link>
                      </div>
                    ))}
                  </div>
                )}
              </DashboardCard>
            </div>

            {/* Courses & Projects */}
            <div className="grid gap-6 lg:grid-cols-2">
              <DashboardCard
                title="Recommended Courses & Tutorials"
                action={<BookOpen className="h-4 w-4 text-[#215ABD]" />}
              >
                <div className="space-y-2.5">
                  {analysis.recommendedCourses.map((c) => (
                    <div key={c.title} className="rounded-xl border border-slate-200 bg-[#F5F8FC] p-3.5 text-xs">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="font-bold text-[#10283F]">{c.title}</p>
                          <p className="text-slate-600">
                            {c.provider} • Skill: <strong>{c.skill}</strong>
                          </p>
                        </div>
                        <Badge variant="teal">{c.costLabel}</Badge>
                      </div>
                      <a
                        href={c.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-2 inline-flex items-center gap-1 font-semibold text-[#215ABD] hover:underline"
                      >
                        Open Official Portal <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  ))}
                </div>
              </DashboardCard>

              <DashboardCard
                title="Recommended Practical Projects"
                action={<FolderGit2 className="h-4 w-4 text-[#00796B]" />}
              >
                <div className="space-y-2.5">
                  {analysis.recommendedProjects.map((p) => (
                    <div key={p.title} className="rounded-xl border border-slate-200 bg-white p-3.5 text-xs space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-bold text-[#10283F]">{p.title}</p>
                        <Badge variant="blue">{p.difficulty}</Badge>
                      </div>
                      <p className="text-slate-600">{p.description}</p>
                      <p className="font-medium text-[#00796B]">Deliverable: {p.deliverable}</p>
                    </div>
                  ))}
                </div>
              </DashboardCard>
            </div>

            <div className="enterprise-card flex flex-wrap items-center justify-between gap-3 bg-[#10283F] p-5 text-white">
              <div>
                <p className="text-sm font-bold">Turn these gaps into a step-by-step schedule</p>
                <p className="text-xs text-slate-300">
                  Your missing skills are already synced into your Personalized Learning Roadmap.
                </p>
              </div>
              <Link
                href="/portal/student/roadmap"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#00796B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#006357]"
              >
                Open Learning Roadmap <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        )}
      </div>
    </StudentShell>
  );
}
