"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Calendar,
  CheckCircle2,
  Circle,
  ClipboardCheck,
  ExternalLink,
  FolderGit2,
  Map,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { StudentShell } from "@/components/portals/StudentShell";
import { useYuva } from "@/context/YuvaContext";
import { DashboardCard } from "@/components/ui/DashboardCard";
import { Badge } from "@/components/ui/Badge";
import type { ResumeSkillGapAnalysis } from "@/types/yuva";

export default function StudentRoadmapPage() {
  const { careerGoal, skills, pushToast } = useYuva();
  const [analysis, setAnalysis] = useState<ResumeSkillGapAnalysis | null>(null);
  const [scheduleView, setScheduleView] = useState<"weekly" | "monthly">("weekly");
  const [refreshing, setRefreshing] = useState(false);

  const loadRoadmap = async (recompute = false) => {
    if (recompute) setRefreshing(true);
    try {
      const res = await fetch("/api/student/resume-analyze", {
        method: recompute ? "POST" : "GET",
        credentials: "include",
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        analysis?: ResumeSkillGapAnalysis | null;
      };
      if (json.ok && json.analysis) {
        setAnalysis(json.analysis);
        if (recompute) {
          pushToast({ title: "Roadmap regenerated from latest resume & goals", variant: "success" });
        }
      }
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    void loadRoadmap(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleStep = async (stepId: string) => {
    if (!analysis) return;
    const prevIds = analysis.completedStepIds;
    const nextIds = prevIds.includes(stepId)
      ? prevIds.filter((id) => id !== stepId)
      : [...prevIds, stepId];

    setAnalysis({ ...analysis, completedStepIds: nextIds });
    try {
      const res = await fetch("/api/student/resume-analyze", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ completedStepIds: nextIds }),
      });
      if (!res.ok) throw new Error();
      pushToast({
        title: prevIds.includes(stepId) ? "Marked incomplete" : "Milestone completed!",
        variant: "success",
      });
    } catch {
      setAnalysis({ ...analysis, completedStepIds: prevIds });
      pushToast({ title: "Could not save progress", variant: "error" });
    }
  };

  const stages = useMemo(() => {
    const steps = analysis?.personalizedRoadmap || [];
    const grouped = {
      Beginner: steps.filter((_, idx) => idx < 2),
      Intermediate: steps.filter((_, idx) => idx >= 2 && idx < 5),
      Advanced: steps.filter((_, idx) => idx >= 5),
    };
    return grouped;
  }, [analysis]);

  const totalSteps = analysis?.personalizedRoadmap.length || 0;
  const doneSteps = analysis?.completedStepIds.length || 0;
  const progressPct = totalSteps > 0 ? Math.round((doneSteps / totalSteps) * 100) : 0;

  return (
    <StudentShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Map className="h-6 w-6 text-[#00796B]" />
              <h1 className="text-2xl font-bold text-[#10283F]">Personalized Learning Roadmap</h1>
              <Badge variant="teal">{progressPct}% Complete</Badge>
            </div>
            <p className="mt-1 text-sm text-slate-600">
              Built from your resume analysis, missing skills, career goal (
              <strong>{careerGoal}</strong>), and live opportunities.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setScheduleView("weekly")}
                className={`rounded-md px-3 py-1.5 font-semibold ${
                  scheduleView === "weekly" ? "bg-[#10283F] text-white" : "text-slate-600"
                }`}
              >
                Weekly
              </button>
              <button
                type="button"
                onClick={() => setScheduleView("monthly")}
                className={`rounded-md px-3 py-1.5 font-semibold ${
                  scheduleView === "monthly" ? "bg-[#10283F] text-white" : "text-slate-600"
                }`}
              >
                Monthly
              </button>
            </div>
            <button
              type="button"
              disabled={refreshing}
              onClick={() => void loadRoadmap(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#215ABD] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1a499b] disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
              Sync Roadmap
            </button>
          </div>
        </div>

        {/* Progress Overview */}
        <div className="enterprise-card p-5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between text-xs font-semibold text-[#10283F]">
            <span>
              Overall Roadmap Completion ({doneSteps} of {totalSteps || 0} milestones)
            </span>
            <span className="text-[#00796B]">{progressPct}%</span>
          </div>
          <div className="h-3 w-full overflow-hidden rounded-full bg-slate-200">
            <div
              className="h-full rounded-full bg-[#00796B] transition-all"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <div className="flex flex-wrap gap-3 pt-1 text-xs text-slate-600">
            <Link href="/portal/student/skill-gap" className="font-semibold text-[#215ABD] hover:underline">
              Skill Gap Analysis →
            </Link>
            <Link href="/portal/student/practice" className="font-semibold text-[#215ABD] hover:underline">
              Practice &amp; Assessments →
            </Link>
            <Link href="/portal/student/projects" className="font-semibold text-[#215ABD] hover:underline">
              My Projects →
            </Link>
          </div>
        </div>

        {!analysis || totalSteps === 0 ? (
          <div className="enterprise-card p-8 text-center space-y-3">
            <Sparkles className="mx-auto h-9 w-9 text-[#215ABD]" />
            <h2 className="text-base font-bold text-[#10283F]">Generate Your Personalized Roadmap</h2>
            <p className="mx-auto max-w-md text-xs text-slate-600">
              Click <strong>Sync Roadmap</strong> to generate Beginner, Intermediate, and Advanced
              milestones directly from your saved resume, {skills.length} profile skills, and career
              goal.
            </p>
            <button
              type="button"
              onClick={() => void loadRoadmap(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#00796B] px-5 py-2 text-xs font-semibold text-white"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Generate Roadmap
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {(["Beginner", "Intermediate", "Advanced"] as const).map((stageName, stageIdx) => {
              const items = stages[stageName];
              if (items.length === 0) return null;
              return (
                <DashboardCard
                  key={stageName}
                  title={`${stageName} Stage`}
                  subtitle={
                    scheduleView === "weekly"
                      ? `Target schedule: Weeks ${stageIdx * 2 + 1}–${stageIdx * 2 + items.length * 2}`
                      : `Target schedule: Month ${stageIdx + 1}`
                  }
                  action={<Calendar className="h-4 w-4 text-[#215ABD]" />}
                >
                  <div className="space-y-3">
                    {items.map((step, i) => {
                      const done = analysis.completedStepIds.includes(step.id);
                      const timeLabel =
                        scheduleView === "weekly"
                          ? `Week ${stageIdx * 2 + i + 1}`
                          : `Month ${stageIdx + 1}`;
                      return (
                        <div
                          key={step.id}
                          className={`flex flex-wrap items-start justify-between gap-3 rounded-xl border p-4 ${
                            done
                              ? "border-[#00796B]/40 bg-[#00796B]/5"
                              : "border-slate-200 bg-[#F5F8FC]"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => void toggleStep(step.id)}
                            className="flex flex-1 items-start gap-3 text-left cursor-pointer"
                          >
                            {done ? (
                              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#00796B]" />
                            ) : (
                              <Circle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                            )}
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <Badge variant="blue">{timeLabel}</Badge>
                                <Badge variant={step.priority === "High" ? "amber" : "slate"}>
                                  {step.priority} Priority
                                </Badge>
                              </div>
                              <p
                                className={`mt-1 text-sm font-bold ${
                                  done ? "text-[#00796B] line-through" : "text-[#10283F]"
                                }`}
                              >
                                {step.actionTitle}
                              </p>
                              <p className="mt-0.5 text-xs text-slate-600">
                                Skill: <strong>{step.skill}</strong> • {step.milestone}
                              </p>
                            </div>
                          </button>

                          <div className="flex flex-wrap items-center gap-2">
                            {step.resourceUrl && (
                              <a
                                href={step.resourceUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#10283F] hover:bg-slate-50"
                              >
                                Learn <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                            <Link
                              href="/portal/student/practice"
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#215ABD] hover:bg-slate-50"
                            >
                              <ClipboardCheck className="h-3 w-3" /> Assess
                            </Link>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </DashboardCard>
              );
            })}

            {analysis.recommendedProjects.length > 0 && (
              <DashboardCard
                title="Roadmap Practice Projects"
                action={<FolderGit2 className="h-4 w-4 text-[#00796B]" />}
              >
                <div className="grid gap-3 md:grid-cols-2">
                  {analysis.recommendedProjects.map((p) => (
                    <div key={p.title} className="rounded-xl border border-slate-200 bg-white p-3.5 text-xs space-y-1">
                      <p className="font-bold text-[#10283F]">{p.title}</p>
                      <p className="text-slate-600">{p.description}</p>
                      <p className="font-medium text-[#00796B]">Deliverable: {p.deliverable}</p>
                    </div>
                  ))}
                </div>
              </DashboardCard>
            )}
          </div>
        )}
      </div>
    </StudentShell>
  );
}
