"use client";

import React from "react";
import { Award, CheckCircle2, FileCheck2, ShieldCheck, Trophy } from "lucide-react";
import { StudentShell } from "@/components/portals/StudentShell";
import { useYuva } from "@/context/YuvaContext";
import { DashboardCard } from "@/components/ui/DashboardCard";
import { Badge } from "@/components/ui/Badge";

export default function StudentAchievementsPage() {
  const { skills, submissions, assessments } = useYuva();

  const verifiedSkills = skills.filter(
    (s) => s.source === "verified" || s.source === "assessed"
  );
  const verifiedSubmissions = submissions.filter((s) => s.status === "Verified");

  return (
    <StudentShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[#10283F]">Achievement Gallery</h1>
            <p className="text-sm text-slate-600">
              Verified skill credentials, rubric evaluations, and mentor-endorsed project
              achievements.
            </p>
          </div>
          <Badge variant="teal">{verifiedSkills.length} Evidence-Backed Credentials</Badge>
        </div>

        <DashboardCard
          title="Verified Competency Badges"
          action={<ShieldCheck className="h-5 w-5 text-[#00796B]" />}
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {verifiedSkills.map((sk) => (
              <div
                key={sk.id}
                className="rounded-xl border border-[#00796B]/25 bg-[#00796B]/5 p-5"
              >
                <div className="flex items-center justify-between">
                  <div className="rounded-lg bg-[#00796B] p-2 text-white">
                    <Award className="h-5 w-5" />
                  </div>
                  <Badge variant="teal">{sk.score ?? "—"}/100</Badge>
                </div>
                <h2 className="mt-3 text-base font-bold text-[#10283F]">{sk.name}</h2>
                <p className="mt-1 text-xs text-slate-600">
                  {sk.verifiedBy || "Verified Assessment"}
                </p>
                {sk.evidenceTitle && (
                  <p className="mt-2 rounded-md bg-white p-2 text-xs text-slate-700 border border-slate-200">
                    <strong>Artifact:</strong> {sk.evidenceTitle}
                  </p>
                )}
              </div>
            ))}
          </div>
        </DashboardCard>

        <div className="grid gap-6 lg:grid-cols-2">
          <DashboardCard
            title="Verified Practice Milestones"
            action={<FileCheck2 className="h-5 w-5 text-[#215ABD]" />}
          >
            <div className="space-y-3">
              {verifiedSubmissions.map((sub) => (
                <div key={sub.id} className="rounded-xl border border-slate-200 p-4 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 font-bold text-[#10283F]">
                      <CheckCircle2 className="h-4 w-4 text-[#00796B]" />
                      {sub.taskTitle}
                    </span>
                    <Badge variant="teal">Verified</Badge>
                  </div>
                  <p className="mt-1.5 text-slate-600">{sub.mentorFeedback || sub.notes}</p>
                </div>
              ))}
            </div>
          </DashboardCard>

          <DashboardCard
            title="Completed Assessment Distinctions"
            action={<Trophy className="h-5 w-5 text-amber-600" />}
          >
            <div className="space-y-3">
              {assessments.map((a) => (
                <div
                  key={a.id}
                  className="flex items-center justify-between rounded-xl border border-slate-200 bg-[#F5F8FC] p-4 text-xs"
                >
                  <div>
                    <p className="font-bold text-[#10283F]">{a.title}</p>
                    <p className="text-slate-600">
                      {a.skillArea} • {a.date}
                    </p>
                  </div>
                  <Badge variant="blue">
                    {a.score}/{a.maxScore}
                  </Badge>
                </div>
              ))}
            </div>
          </DashboardCard>
        </div>
      </div>
    </StudentShell>
  );
}
