"use client";

import React, { useState } from "react";
import Link from "next/link";
import { CheckCircle2, Target } from "lucide-react";
import { StudentShell } from "@/components/portals/StudentShell";
import { useYuva } from "@/context/YuvaContext";
import { DashboardCard } from "@/components/ui/DashboardCard";
import { Badge } from "@/components/ui/Badge";

const GOAL_TRACKS = [
  {
    title: "Full-Stack Product Engineer",
    competencies: ["TypeScript & React UI", "REST API Integration", "Automated Accessibility Testing", "SQL & Relational Modelling"],
    horizon: "6–9 Months",
  },
  {
    title: "Data & Governance Analyst",
    competencies: ["SQL & Relational Modelling", "Python Data Analysis", "Privacy-Safe Cohort Reporting"],
    horizon: "4–6 Months",
  },
  {
    title: "Cloud & Infrastructure Associate",
    competencies: ["Docker & Container Basics", "REST API Integration", "System Security & OWASP Fundamentals"],
    horizon: "6 Months",
  },
  {
    title: "Public Digital Policy Fellow",
    competencies: ["Technical Documentation", "Accessible Digital Public Infrastructure", "Data Governance"],
    horizon: "6–12 Months",
  },
];

export default function StudentGoalsPage() {
  const { careerGoal, setCareerGoal, pushToast } = useYuva();
  const [selected, setSelected] = useState(careerGoal);

  const handleSave = () => {
    setCareerGoal(selected);
    pushToast({
      title: "Career goal updated",
      description: `Active goal set to ${selected}.`,
      variant: "success",
    });
  };

  return (
    <StudentShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[#10283F]">Career Goals</h1>
            <p className="text-sm text-slate-600">
              Select your target career track to align your learning roadmap, practice tasks, and
              internship recommendations.
            </p>
          </div>
          <Badge variant="teal">Active: {careerGoal}</Badge>
        </div>

        <DashboardCard title="Choose Your Primary Career Track">
          <div className="grid gap-4 md:grid-cols-2">
            {GOAL_TRACKS.map((track) => {
              const isSelected = selected === track.title;
              return (
                <button
                  key={track.title}
                  type="button"
                  onClick={() => setSelected(track.title)}
                  className={`rounded-xl border p-5 text-left transition-all ${
                    isSelected
                      ? "border-[#00796B] bg-[#00796B]/5 shadow-xs"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-base font-bold text-[#10283F]">
                      <Target className="h-4 w-4 text-[#215ABD]" />
                      {track.title}
                    </span>
                    {isSelected && <CheckCircle2 className="h-5 w-5 text-[#00796B]" />}
                  </div>
                  <p className="mt-1 text-xs text-slate-500">Suggested Horizon: {track.horizon}</p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {track.competencies.map((c) => (
                      <span
                        key={c}
                        className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700"
                      >
                        {c}
                      </span>
                    ))}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <Link
              href="/portal/student/roadmap"
              className="text-xs font-semibold text-[#215ABD] hover:underline"
            >
              View Learning Roadmap →
            </Link>
            <button
              type="button"
              onClick={handleSave}
              className="rounded-lg bg-[#00796B] px-5 py-2 text-xs font-semibold text-white hover:bg-[#006357]"
            >
              Confirm Career Goal
            </button>
          </div>
        </DashboardCard>
      </div>
    </StudentShell>
  );
}
