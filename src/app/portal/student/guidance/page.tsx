"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, BrainCircuit, CheckCircle2, Compass, Sparkles } from "lucide-react";
import { StudentShell } from "@/components/portals/StudentShell";
import { useYuva } from "@/context/YuvaContext";
import { generateCareerGuidance } from "@/lib/career-engine";
import { DashboardCard } from "@/components/ui/DashboardCard";
import { Badge } from "@/components/ui/Badge";

const INTEREST_AREAS = [
  "Civic & Public Digital Systems",
  "Enterprise Web & APIs",
  "Data & Privacy Analytics",
];

export default function StudentGuidancePage() {
  const { careerGoal, skills, practiceTasks } = useYuva();
  const [interestArea, setInterestArea] = useState(INTEREST_AREAS[0]);

  const guidance = useMemo(
    () => generateCareerGuidance(careerGoal, interestArea, skills, practiceTasks),
    [careerGoal, interestArea, skills, practiceTasks]
  );

  return (
    <StudentShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold text-[#10283F]">
                Rules-Based Career Guidance
              </h1>
              <Badge variant="blue">Rules-Based Engine</Badge>
            </div>
            <p className="mt-1 text-sm text-slate-600">
              Transparent career path and practice task recommendations derived via deterministic
              rules from your active goal, interests, and available evidence.
            </p>
          </div>
          <div className="min-w-[240px]">
            <label htmlFor="interest-sel" className="block text-xs font-semibold text-[#10283F]">
              Focus Interest Area
            </label>
            <select
              id="interest-sel"
              value={interestArea}
              onChange={(e) => setInterestArea(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-[#10283F]"
            >
              {INTEREST_AREAS.map((area) => (
                <option key={area} value={area}>
                  {area}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
          <strong>Engine Transparency:</strong> Recommendations below are computed deterministically
          from your profile skills, assessment evidence, and selected interest area. External
          generative AI API calls are not connected in this pilot environment.
        </div>

        <DashboardCard
          title="Recommended Career Paths & Evidence Rationale"
          action={<BrainCircuit className="h-5 w-5 text-[#215ABD]" />}
        >
          <div className="grid gap-4 md:grid-cols-3">
            {guidance.paths.map((rec) => (
              <div
                key={rec.path}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-[#F5F8FC] p-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="teal">{rec.fitPercent}% Fit</Badge>
                    <Compass className="h-4 w-4 text-[#215ABD]" />
                  </div>
                  <h2 className="mt-3 text-base font-bold text-[#10283F]">{rec.path}</h2>
                  <p className="mt-2 text-xs leading-relaxed text-slate-700">
                    <strong>Why recommended:</strong> {rec.rationale}
                  </p>
                  <div className="mt-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Demonstrated Evidence
                    </p>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {rec.matchedEvidence.length === 0 ? (
                        <span className="text-xs text-slate-500">No verified overlap yet</span>
                      ) : (
                        rec.matchedEvidence.map((ev) => (
                          <Badge key={ev} variant="blue">
                            {ev}
                          </Badge>
                        ))
                      )}
                    </div>
                  </div>
                </div>
                <div className="mt-4 border-t border-slate-200 pt-3 text-xs">
                  <span className="font-semibold text-[#00796B]">Next Skill Focus: </span>
                  <span className="text-[#10283F]">{rec.nextFocusSkill}</span>
                </div>
              </div>
            ))}
          </div>
        </DashboardCard>

        <DashboardCard
          title="Why Each Practice Task Is Recommended"
          action={<Sparkles className="h-5 w-5 text-[#00796B]" />}
        >
          <div className="space-y-3">
            {guidance.taskReasons.map(({ task, whyRecommended }) => (
              <div
                key={task.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 p-4"
              >
                <div className="max-w-2xl">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold text-[#10283F]">{task.title}</h3>
                    <Badge variant="blue">{task.skillTarget}</Badge>
                  </div>
                  <p className="mt-1.5 flex items-start gap-1.5 text-xs text-slate-700">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#00796B]" />
                    <span>
                      <strong>Reason:</strong> {whyRecommended}
                    </span>
                  </p>
                </div>
                <Link
                  href="/portal/student/tasks"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#00796B] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#006357]"
                >
                  Open Task <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            ))}
          </div>
        </DashboardCard>
      </div>
    </StudentShell>
  );
}
