"use client";

import React from "react";
import Link from "next/link";
import { Lock, ShieldCheck } from "lucide-react";
import { StudentShell } from "@/components/portals/StudentShell";
import { useYuva } from "@/context/YuvaContext";
import { DashboardCard } from "@/components/ui/DashboardCard";
import type { PrivacyPermissions } from "@/types/yuva";

const PERMISSION_ITEMS: Array<{
  key: keyof PrivacyPermissions;
  title: string;
  description: string;
}> = [
  {
    key: "shareEmailWithRecruiters",
    title: "Share Email with Recruiters",
    description: "Allow shortlisted or applied employers to view your email address.",
  },
  {
    key: "sharePhoneWithRecruiters",
    title: "Share Phone Number with Recruiters",
    description: "Keep hidden by default unless needed for interview coordination.",
  },
  {
    key: "shareLocationWithRecruiters",
    title: "Share City & State",
    description: "Helps recruiters verify relocation or local hybrid availability.",
  },
  {
    key: "shareAcademicMarks",
    title: "Share Academic Grades / CGPA",
    description: "Permit recruiters to view GPA/percentage records on applications.",
  },
  {
    key: "shareSelfReportedSkills",
    title: "Share Self-Reported Skills",
    description: "Show unverified self-declared skills alongside assessed skills.",
  },
  {
    key: "shareAssessedSkills",
    title: "Share Assessed & Verified Skills",
    description: "Allow employers to inspect rubric scores and verification sources.",
  },
  {
    key: "sharePracticeEvidence",
    title: "Share Practice Task Evidence",
    description: "Grant recruiters read access to submitted project artifacts.",
  },
  {
    key: "shareResumeWithRecruiters",
    title: "Share Resume Profile",
    description: "Allow recruiters reviewing your application to view your resume summary.",
  },
  {
    key: "shareProgressWithCollege",
    title: "Share Readiness Progress with College T&P Cell",
    description: "Allows your institution to track placement readiness milestones.",
  },
  {
    key: "shareProgressWithMentor",
    title: "Share Task & Skill Progress with Assigned Mentor",
    description: "Required for mentor rubric reviews and practice recommendations.",
  },
];

export default function StudentPrivacyPage() {
  const { privacy, updatePrivacy } = useYuva();

  return (
    <StudentShell>
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[#10283F]">Privacy & Sharing Settings</h1>
            <p className="mt-1 text-sm text-slate-600">
              Recruiters and institutions can only access information you explicitly permit here.
            </p>
          </div>
          <Link
            href="/portal/student/assistant"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#10283F] hover:bg-slate-50"
          >
            <Lock className="h-3.5 w-3.5 text-[#00796B]" /> Preview Consent in PrivacySafe
          </Link>
        </div>

        <DashboardCard
          title="Granular Consent Controls"
          subtitle="Changes take effect immediately across the Recruiter Portal candidate viewer."
          action={<ShieldCheck className="h-5 w-5 text-[#00796B]" />}
        >
          <div className="divide-y divide-slate-100">
            {PERMISSION_ITEMS.map((item) => (
              <div
                key={item.key}
                className="flex items-center justify-between gap-4 py-3.5 first:pt-0 last:pb-0"
              >
                <div>
                  <label
                    htmlFor={`priv-${item.key}`}
                    className="block text-sm font-semibold text-[#10283F]"
                  >
                    {item.title}
                  </label>
                  <p className="text-xs text-slate-600">{item.description}</p>
                </div>
                <input
                  id={`priv-${item.key}`}
                  type="checkbox"
                  checked={privacy[item.key]}
                  onChange={(e) => updatePrivacy({ [item.key]: e.target.checked })}
                  className="h-5 w-5 shrink-0 rounded border-slate-300 text-[#00796B]"
                />
              </div>
            ))}
          </div>
        </DashboardCard>
      </div>
    </StudentShell>
  );
}
