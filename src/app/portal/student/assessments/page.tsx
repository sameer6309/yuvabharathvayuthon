"use client";

import React, { useState } from "react";
import { Award, CheckCircle2, ClipboardCheck, ShieldAlert } from "lucide-react";
import { StudentShell } from "@/components/portals/StudentShell";
import { useYuva } from "@/context/YuvaContext";
import { apiRequest } from "@/lib/api-client";
import { DashboardCard } from "@/components/ui/DashboardCard";
import { DataTable } from "@/components/ui/DataTable";
import { AssessmentTrendChart } from "@/components/ui/DynamicCharts";
import { Badge } from "@/components/ui/Badge";
import type { AssessmentRecord } from "@/types/yuva";

const RUBRIC_ITEMS = [
  { criterion: "Keyboard Accessibility & Semantic HTML", weight: "35%" },
  { criterion: "Input Validation & Clear Error Summaries", weight: "35%" },
  { criterion: "Consent & Privacy-Safe Field Handling", weight: "30%" },
];

export default function StudentAssessmentsPage() {
  const { assessments, pushToast } = useYuva();

  const [selectedModule, setSelectedModule] = useState("Automated Accessibility Testing");
  const [q1, setQ1] = useState("aria-describedby");
  const [q2, setQ2] = useState("4.5:1");
  const [handsOnUrl, setHandsOnUrl] = useState("");
  const [requestHumanReview, setRequestHumanReview] = useState(true);
  const [evaluationResult, setEvaluationResult] = useState<{
    score: number;
    feedback: string;
    improvements: string[];
    humanReviewQueued: boolean;
  } | null>(null);

  const chartData = assessments.map((a) => ({
    name: a.skillArea.split(" ")[0],
    score: a.score,
  }));

  const handleRunAssessment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!handsOnUrl.trim().startsWith("http")) {
      pushToast({
        title: "Provide a hands-on artifact URL",
        description: "Include a valid http:// or https:// repository or sandbox link.",
        variant: "warning",
      });
      return;
    }

    const rubricId =
      selectedModule.includes("SQL") ? "rub-2" : selectedModule.includes("API") ? "rub-3" : "rub-1";

    const res = await apiRequest<{
      result?: { score: number; feedback: string; humanReviewQueued: boolean };
    }>("/api/assessments", {
      method: "POST",
      body: JSON.stringify({
        action: "submit",
        rubricId,
        answers: { q1, q2 },
        handsOnUrl: handsOnUrl.trim(),
        requestHumanReview,
      }),
    });

    if (!res.ok || !res.data?.result) {
      pushToast({
        title: "Assessment submission failed",
        description: res.error,
        variant: "error",
      });
      return;
    }

    const improvements: string[] = [];
    if (q1 !== "aria-describedby") {
      improvements.push("Use aria-describedby to link inputs with inline error messages.");
    }
    if (q2 !== "4.5:1") {
      improvements.push("Ensure normal body text meets WCAG AA minimum 4.5:1 contrast.");
    }

    setEvaluationResult({
      score: res.data.result.score,
      feedback: res.data.result.feedback,
      improvements:
        improvements.length > 0
          ? improvements
          : ["Add automated accessibility checks to your workflow."],
      humanReviewQueued: res.data.result.humanReviewQueued,
    });

    pushToast({
      title: `Practical assessment saved (${res.data.result.score}/100)`,
      description: res.data.result.humanReviewQueued
        ? "Persisted and queued for human mentor review."
        : "Saved rubric evaluation to database.",
      variant: "success",
    });
  };

  return (
    <StudentShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-[#10283F]">Practical Skill Assessments</h1>
          <p className="text-sm text-slate-600">
            Complete diagnostic questions and hands-on tasks evaluated against transparent rubrics,
            with human mentor review when required.
          </p>
        </div>

        {/* Interactive Practical Assessment Runner */}
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <DashboardCard
              title="Take Practical Assessment"
              subtitle="Combines conceptual checks with a real hands-on deliverable."
              action={<ClipboardCheck className="h-5 w-5 text-[#00796B]" />}
            >
              <form onSubmit={handleRunAssessment} className="space-y-4">
                <div>
                  <label htmlFor="as-mod" className="block text-xs font-semibold text-[#10283F]">
                    Assessment Module
                  </label>
                  <select
                    id="as-mod"
                    value={selectedModule}
                    onChange={(e) => setSelectedModule(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option>Automated Accessibility Testing</option>
                    <option>REST API Resilience & Validation</option>
                    <option>Privacy-Preserving SQL Aggregation</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="as-q1" className="block text-xs font-semibold text-[#10283F]">
                    Q1. Which ARIA attribute associates a form input with its inline error text?
                  </label>
                  <select
                    id="as-q1"
                    value={q1}
                    onChange={(e) => setQ1(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="aria-describedby">aria-describedby</option>
                    <option value="aria-hidden">aria-hidden</option>
                    <option value="tabindex">tabindex</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="as-q2" className="block text-xs font-semibold text-[#10283F]">
                    Q2. Minimum WCAG AA contrast ratio for normal body text:
                  </label>
                  <select
                    id="as-q2"
                    value={q2}
                    onChange={(e) => setQ2(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="4.5:1">4.5:1</option>
                    <option value="2.0:1">2.0:1</option>
                    <option value="1.5:1">1.5:1</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="as-url" className="block text-xs font-semibold text-[#10283F]">
                    Hands-On Task Deliverable URL
                  </label>
                  <input
                    id="as-url"
                    type="url"
                    value={handsOnUrl}
                    onChange={(e) => setHandsOnUrl(e.target.value)}
                    placeholder="https://github.com/username/accessible-form-task"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <label className="flex items-center gap-2 text-xs font-medium text-[#10283F]">
                  <input
                    type="checkbox"
                    checked={requestHumanReview}
                    onChange={(e) => setRequestHumanReview(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-[#00796B]"
                  />
                  Request human mentor review to upgrade skill to Verified Evidence
                </label>

                <button
                  type="submit"
                  className="rounded-lg bg-[#00796B] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#006357]"
                >
                  Evaluate & Submit Rubric
                </button>
              </form>
            </DashboardCard>
          </div>

          <div className="lg:col-span-5 space-y-6">
            <DashboardCard title="Evaluation Rubric">
              <ul className="space-y-2.5 text-xs">
                {RUBRIC_ITEMS.map((r) => (
                  <li
                    key={r.criterion}
                    className="flex items-center justify-between rounded-lg bg-[#F5F8FC] p-3"
                  >
                    <span className="font-medium text-[#10283F]">{r.criterion}</span>
                    <Badge variant="blue">{r.weight}</Badge>
                  </li>
                ))}
              </ul>
            </DashboardCard>

            {evaluationResult && (
              <DashboardCard title="Rubric Feedback & Next Steps">
                <div className="space-y-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#10283F]">Preliminary Score</span>
                    <Badge variant="teal">{evaluationResult.score}/100</Badge>
                  </div>
                  <p className="text-slate-700">{evaluationResult.feedback}</p>
                  <div>
                    <p className="font-semibold text-[#10283F]">Improvement Recommendations:</p>
                    <ul className="mt-1 list-disc pl-4 space-y-1 text-slate-600">
                      {evaluationResult.improvements.map((imp) => (
                        <li key={imp}>{imp}</li>
                      ))}
                    </ul>
                  </div>
                  {evaluationResult.humanReviewQueued && (
                    <div className="flex items-center gap-1.5 rounded-lg bg-amber-50 border border-amber-200 p-2.5 text-amber-900">
                      <ShieldAlert className="h-4 w-4 shrink-0 text-amber-600" />
                      <span>Human mentor review requested for final verification.</span>
                    </div>
                  )}
                </div>
              </DashboardCard>
            )}
          </div>
        </div>

        <DashboardCard title="Assessment Score Trend">
          <AssessmentTrendChart data={chartData} />
        </DashboardCard>

        <DashboardCard title="Completed Assessment History">
          <DataTable<AssessmentRecord>
            data={assessments}
            keyExtractor={(a) => a.id}
            searchFilter={(a, q) =>
              a.title.toLowerCase().includes(q) || a.skillArea.toLowerCase().includes(q)
            }
            columns={[
              {
                key: "title",
                header: "Assessment",
                render: (a) => (
                  <div>
                    <p className="font-semibold text-[#10283F]">{a.title}</p>
                    <p className="text-xs text-slate-500">
                      {a.skillArea} • {a.assessor}
                    </p>
                  </div>
                ),
              },
              {
                key: "score",
                header: "Score",
                render: (a) => (
                  <span className="inline-flex items-center gap-1 font-bold text-[#00796B]">
                    <Award className="h-4 w-4" /> {a.score}/{a.maxScore}
                  </span>
                ),
              },
              {
                key: "status",
                header: "Status",
                render: (a) => (
                  <Badge variant="teal">
                    <CheckCircle2 className="h-3 w-3" /> {a.status}
                  </Badge>
                ),
              },
              { key: "date", header: "Date", render: (a) => <span className="text-xs">{a.date}</span> },
            ]}
          />
        </DashboardCard>
      </div>
    </StudentShell>
  );
}
