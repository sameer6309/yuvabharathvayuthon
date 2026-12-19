"use client";

import React, { useState } from "react";
import { StudentShell } from "@/components/portals/StudentShell";
import { useYuva } from "@/context/YuvaContext";
import { apiRequest } from "@/lib/api-client";
import { DashboardCard } from "@/components/ui/DashboardCard";
import { Badge } from "@/components/ui/Badge";

const CAREER_GOALS = [
  "Full-Stack Product Engineer",
  "Data & Governance Analyst",
  "Cloud & Infrastructure Associate",
  "Embedded & IoT Systems Engineer",
  "Public Digital Policy Fellow",
];

export default function StudentProfilePage() {
  const {
    user,
    careerGoal,
    setCareerGoal,
    studentBio,
    setStudentBio,
    studentLocation,
    setStudentLocation,
    studentInstitution,
    setStudentInstitution,
    pushToast,
  } = useYuva();

  const [goalDraft, setGoalDraft] = useState(careerGoal);
  const [bioDraft, setBioDraft] = useState(studentBio);
  const [locDraft, setLocDraft] = useState(studentLocation);
  const [instDraft, setInstDraft] = useState(studentInstitution);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!locDraft.trim() || !instDraft.trim()) {
      pushToast({
        title: "Missing details",
        description: "Location and institution cannot be empty.",
        variant: "error",
      });
      return;
    }
    const res = await apiRequest("/api/profile", {
      method: "PATCH",
      body: JSON.stringify({
        bio: bioDraft.trim(),
        location: locDraft.trim(),
        institution: instDraft.trim(),
      }),
    });
    if (!res.ok) {
      pushToast({
        title: "Failed to update profile",
        description: res.error,
        variant: "error",
      });
      return;
    }
    setCareerGoal(goalDraft);
    setStudentBio(bioDraft.trim());
    setStudentLocation(locDraft.trim());
    setStudentInstitution(instDraft.trim());
    pushToast({
      title: "Profile & Career Goal saved",
      description: "Persisted to database.",
      variant: "success",
    });
  };

  return (
    <StudentShell>
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-2xl font-bold text-[#10283F]">Profile & Career Goal</h1>
            <p className="text-sm text-slate-600">
              Manage your learner details and target career track.
            </p>
          </div>
          <Badge variant="amber">Demo Profile</Badge>
        </div>

        <DashboardCard title="Learner Details & Career Goal Selection">
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="p-name" className="block text-sm font-medium text-[#10283F]">
                  Account Name
                </label>
                <input
                  id="p-name"
                  type="text"
                  disabled
                  value={user?.name || ""}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-sm text-slate-600"
                />
              </div>
              <div>
                <label htmlFor="p-email" className="block text-sm font-medium text-[#10283F]">
                  Email
                </label>
                <input
                  id="p-email"
                  type="email"
                  disabled
                  value={user?.email || ""}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-sm text-slate-600"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="p-inst" className="block text-sm font-medium text-[#10283F]">
                  Institution / Campus
                </label>
                <input
                  id="p-inst"
                  type="text"
                  value={instDraft}
                  onChange={(e) => setInstDraft(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="p-loc" className="block text-sm font-medium text-[#10283F]">
                  City & State
                </label>
                <input
                  id="p-loc"
                  type="text"
                  value={locDraft}
                  onChange={(e) => setLocDraft(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label htmlFor="p-goal" className="block text-sm font-medium text-[#10283F]">
                Selected Career Goal
              </label>
              <select
                id="p-goal"
                value={goalDraft}
                onChange={(e) => setGoalDraft(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {CAREER_GOALS.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="p-bio" className="block text-sm font-medium text-[#10283F]">
                Learning & Career Summary
              </label>
              <textarea
                id="p-bio"
                rows={4}
                value={bioDraft}
                onChange={(e) => setBioDraft(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                className="rounded-lg bg-[#215ABD] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1a499b]"
              >
                Save Changes
              </button>
            </div>
          </form>
        </DashboardCard>
      </div>
    </StudentShell>
  );
}
