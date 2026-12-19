"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ClipboardCheck, Send, Sparkles, Video } from "lucide-react";
import { StudentShell } from "@/components/portals/StudentShell";
import { VideoMockInterview } from "@/components/practice/VideoMockInterview";
import { useYuva } from "@/context/YuvaContext";
import { DashboardCard } from "@/components/ui/DashboardCard";
import { Badge } from "@/components/ui/Badge";

export default function PracticeAndAssessmentsPage() {
  const { practiceTasks, submissions, assessments } = useYuva();
  const [tab, setTab] = useState<"mock" | "tasks" | "assessments">("mock");

  return (
    <StudentShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <ClipboardCheck className="h-6 w-6 text-[#215ABD]" />
              <h1 className="text-2xl font-bold text-[#10283F]">Practice &amp; Assessments</h1>
              <Badge variant="teal">Video Mock Interviews</Badge>
            </div>
            <p className="mt-1 text-sm text-slate-600">
              Combine hands-on practice tasks, rubric assessments, and real browser camera mock
              interviews.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/portal/student/tasks"
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#10283F] hover:bg-slate-50"
            >
              Full Tasks Page
            </Link>
            <Link
              href="/portal/student/assessments"
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#10283F] hover:bg-slate-50"
            >
              Full Assessments Page
            </Link>
          </div>
        </div>

        {/* Combined Module Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
          {(
            [
              ["mock", "AI Video Mock Interview", Video],
              ["tasks", `Practice Tasks (${practiceTasks.length})`, Sparkles],
              ["assessments", `Assessments (${assessments.length})`, ClipboardCheck],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold cursor-pointer ${
                tab === id
                  ? "bg-[#10283F] text-white"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>

        {tab === "mock" && <VideoMockInterview />}

        {tab === "tasks" && (
          <DashboardCard
            title="Practice Tasks"
            subtitle={`${submissions.length} submission(s) recorded`}
            action={
              <Link
                href="/portal/student/tasks"
                className="text-xs font-semibold text-[#215ABD] hover:underline"
              >
                Open Full Submission Workspace →
              </Link>
            }
          >
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {practiceTasks.map((t) => (
                <div key={t.id} className="rounded-xl border border-slate-200 bg-[#F5F8FC] p-4 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="blue">{t.difficulty}</Badge>
                      <Badge variant={t.status === "submitted" || t.status === "reviewed" ? "teal" : "amber"}>
                        {t.status.replace("_", " ")}
                      </Badge>
                    </div>
                    <h2 className="mt-2.5 text-sm font-bold text-[#10283F]">{t.title}</h2>
                    <p className="mt-1 text-xs text-[#00796B] font-medium">
                      {t.skillTarget} • ~{t.estimatedMinutes} min
                    </p>
                    <p className="mt-1.5 text-xs text-slate-600">{t.description}</p>
                  </div>
                  <Link
                    href="/portal/student/tasks"
                    className="mt-3 inline-flex items-center justify-center gap-1 rounded-lg bg-[#00796B] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#006357]"
                  >
                    <Send className="h-3 w-3" /> Open &amp; Submit
                  </Link>
                </div>
              ))}
            </div>
          </DashboardCard>
        )}

        {tab === "assessments" && (
          <DashboardCard
            title="Skill Assessments"
            action={
              <Link
                href="/portal/student/assessments"
                className="text-xs font-semibold text-[#215ABD] hover:underline"
              >
                Take New Rubric Assessment →
              </Link>
            }
          >
            <div className="space-y-3">
              {assessments.map((a) => (
                <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 text-xs">
                  <div>
                    <p className="text-sm font-bold text-[#10283F]">{a.title}</p>
                    <p className="text-slate-600">
                      {a.skillArea} • {a.date} • {a.assessor}
                    </p>
                  </div>
                  <Badge variant="teal">
                    {a.score}/{a.maxScore}
                  </Badge>
                </div>
              ))}
            </div>
          </DashboardCard>
        )}
      </div>
    </StudentShell>
  );
}
