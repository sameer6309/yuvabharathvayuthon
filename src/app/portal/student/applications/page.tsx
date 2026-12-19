"use client";

import React from "react";
import Link from "next/link";
import { Sparkles } from "lucide-react";
import { StudentShell } from "@/components/portals/StudentShell";
import { useYuva } from "@/context/YuvaContext";
import { DashboardCard } from "@/components/ui/DashboardCard";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/States";
import { CATEGORY_LABELS } from "@/components/ui/OpportunityCard";

export default function StudentApplicationsPage() {
  const { applications, drafts } = useYuva();

  return (
    <StudentShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[#10283F]">Applications & Drafts</h1>
            <p className="text-sm text-slate-600">
              Track submitted applications, shared fields, and saved drafts.
            </p>
          </div>
          <Link
            href="/portal/student/assistant"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#00796B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#006357]"
          >
            <Sparkles className="h-4 w-4" /> Open FormReady & DraftBack
          </Link>
        </div>

        <DashboardCard title="Submitted Applications">
          {applications.length === 0 ? (
            <EmptyState
              title="No applications yet"
              description="Browse opportunities and apply using PrivacySafe consent controls."
              action={
                <Link
                  href="/portal/student/opportunities"
                  className="rounded-lg bg-[#215ABD] px-4 py-2 text-xs font-semibold text-white"
                >
                  Browse Opportunities
                </Link>
              }
            />
          ) : (
            <div className="space-y-3">
              {applications.map((app) => (
                <div
                  key={app.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-[#10283F]">
                        {app.opportunityTitle}
                      </span>
                      <Badge variant="blue">{CATEGORY_LABELS[app.category]}</Badge>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">
                      {app.organisation} • Applied {app.appliedAt} • Shared:{" "}
                      {app.sharedFields.join(", ")}
                    </p>
                    {app.interviewSlot && (
                      <p className="mt-1 text-xs font-semibold text-[#00796B]">
                        Interview Scheduled: {app.interviewSlot}
                      </p>
                    )}
                  </div>
                  <Badge variant={app.status === "Shortlisted" ? "teal" : "amber"}>
                    {app.status}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </DashboardCard>

        <DashboardCard title="Saved Application Drafts">
          <div className="space-y-3">
            {drafts.map((d) => (
              <div
                key={d.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-[#F5F8FC] p-4"
              >
                <div>
                  <p className="text-sm font-bold text-[#10283F]">{d.opportunityTitle}</p>
                  <p className="text-xs text-slate-600">
                    {d.completionPercent}% ready • Deadline {d.expiryDate}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="blue">{d.syncStatus}</Badge>
                  <Link
                    href="/portal/student/assistant"
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#10283F]"
                  >
                    Manage Draft
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </DashboardCard>
      </div>
    </StudentShell>
  );
}
