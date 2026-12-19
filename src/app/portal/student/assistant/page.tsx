"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  CloudOff,
  FileWarning,
  RefreshCw,
  ShieldCheck,
  Wifi,
} from "lucide-react";
import { StudentShell } from "@/components/portals/StudentShell";
import { useYuva } from "@/context/YuvaContext";
import { DashboardCard } from "@/components/ui/DashboardCard";
import { Badge } from "@/components/ui/Badge";
import { ConfirmDialog } from "@/components/ui/Modal";

export default function ApplicationAssistantPage() {
  const {
    drafts,
    recoverDraft,
    syncOfflineDrafts,
    isOfflineSimulated,
    setIsOfflineSimulated,
    privacy,
    updatePrivacy,
    resume,
    opportunities,
    submitApplication,
    pushToast,
  } = useYuva();

  const [selectedOppId, setSelectedOppId] = useState(opportunities[0]?.id || "");
  const [confirmShareOpen, setConfirmShareOpen] = useState(false);

  const selectedOpp = opportunities.find((o) => o.id === selectedOppId) || opportunities[0];

  const sensitivePreview = [
    {
      label: "Email Address",
      value: resume.email,
      shared: privacy.shareEmailWithRecruiters,
      key: "shareEmailWithRecruiters" as const,
    },
    {
      label: "Phone Number",
      value: resume.phone,
      shared: privacy.sharePhoneWithRecruiters,
      key: "sharePhoneWithRecruiters" as const,
    },
    {
      label: "Location",
      value: resume.location,
      shared: privacy.shareLocationWithRecruiters,
      key: "shareLocationWithRecruiters" as const,
    },
    {
      label: "Academic CGPA / Marks",
      value: resume.education[0]?.grade || "Not listed",
      shared: privacy.shareAcademicMarks,
      key: "shareAcademicMarks" as const,
    },
    {
      label: "Verified Skills & Practice Evidence",
      value: "TypeScript & React UI, REST API Integration",
      shared: privacy.shareAssessedSkills && privacy.sharePracticeEvidence,
      key: "sharePracticeEvidence" as const,
    },
  ];

  const sharedLabels = sensitivePreview.filter((s) => s.shared).map((s) => s.label);

  return (
    <StudentShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[#10283F]">Application Assistant</h1>
            <p className="mt-1 text-sm text-slate-600">
              Prepare accurate applications with FormReady, control disclosures with PrivacySafe,
              and recover local work with DraftBack.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsOfflineSimulated(!isOfflineSimulated)}
            className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold ${
              isOfflineSimulated
                ? "border-amber-300 bg-amber-50 text-amber-900"
                : "border-slate-300 bg-white text-[#10283F]"
            }`}
          >
            {isOfflineSimulated ? (
              <>
                <CloudOff className="h-4 w-4 text-amber-600" /> Offline Mode Simulated (Click to Go
                Online)
              </>
            ) : (
              <>
                <Wifi className="h-4 w-4 text-[#00796B]" /> Local Sync Ready (Simulate Offline)
              </>
            )}
          </button>
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
          <strong>Integration Transparency:</strong> FormReady, PrivacySafe, and DraftBack operate
          on your Yuva Bharath application records. External third-party portal autofill or automated
          submission is not claimed or enabled without an explicit backend integration.
        </div>

        {/* 1. FormReady */}
        <DashboardCard
          title="1. FormReady — Readiness, Consistency & Expiry Checks"
          subtitle="Review missing fields, profile-vs-resume inconsistencies, and approaching deadlines before applying."
          action={<Badge variant="blue">Pre-Flight Check</Badge>}
        >
          <div className="grid gap-4 md:grid-cols-2">
            {drafts.map((drf) => (
              <div
                key={drf.id}
                className="rounded-xl border border-slate-200 bg-[#F5F8FC] p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-[#10283F]">{drf.opportunityTitle}</h3>
                    <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-amber-800">
                      <Clock className="h-3.5 w-3.5" /> Expiry Reminder: {drf.expiryDate}
                    </p>
                  </div>
                  <Badge variant={drf.completionPercent >= 75 ? "teal" : "amber"}>
                    {drf.completionPercent}% Ready
                  </Badge>
                </div>

                <div>
                  <p className="text-xs font-semibold text-[#10283F]">Missing Fields:</p>
                  {drf.missingFields.length === 0 ? (
                    <p className="text-xs text-[#00796B]">No missing fields detected.</p>
                  ) : (
                    <ul className="mt-1 space-y-1">
                      {drf.missingFields.map((mf) => (
                        <li
                          key={mf}
                          className="flex items-center gap-1.5 text-xs text-amber-900"
                        >
                          <FileWarning className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                          {mf}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div>
                  <p className="text-xs font-semibold text-[#10283F]">Consistency Check:</p>
                  {drf.inconsistencies.length === 0 ? (
                    <p className="inline-flex items-center gap-1 text-xs text-[#00796B]">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Profile & resume details match.
                    </p>
                  ) : (
                    <ul className="mt-1 space-y-1">
                      {drf.inconsistencies.map((inc) => (
                        <li
                          key={inc}
                          className="flex items-start gap-1.5 rounded-md bg-amber-100/70 p-2 text-xs text-amber-950"
                        >
                          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" />
                          {inc}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            ))}
          </div>
        </DashboardCard>

        {/* 2. PrivacySafe */}
        <DashboardCard
          title="2. PrivacySafe — Sensitive Information Preview & Sharing Control"
          subtitle="Inspect exact personal values before granting access to a selected opportunity."
          action={<ShieldCheck className="h-5 w-5 text-[#00796B]" />}
        >
          <div className="mb-4 max-w-md">
            <label htmlFor="ps-opp" className="block text-xs font-semibold text-[#10283F]">
              Target Demo Opportunity
            </label>
            <select
              id="ps-opp"
              value={selectedOppId}
              onChange={(e) => setSelectedOppId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {opportunities.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.title} — {o.organisation}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2.5">
            {sensitivePreview.map((item) => (
              <div
                key={item.label}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3"
              >
                <div>
                  <p className="text-xs font-semibold text-[#10283F]">{item.label}</p>
                  <p className="text-xs text-slate-600">
                    {item.shared ? item.value : "[Protected — Not shared with recipient]"}
                  </p>
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#10283F]">
                  <input
                    type="checkbox"
                    checked={item.shared}
                    onChange={(e) => updatePrivacy({ [item.key]: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300 text-[#00796B]"
                  />
                  {item.shared ? "Will Share" : "Hidden"}
                </label>
              </div>
            ))}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <p className="text-xs text-slate-600">
              Currently sharing {sharedLabels.length} of {sensitivePreview.length} field groups.
            </p>
            <button
              type="button"
              onClick={() => setConfirmShareOpen(true)}
              className="rounded-lg bg-[#215ABD] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1a499b]"
            >
              Preview & Confirm Sharing
            </button>
          </div>
        </DashboardCard>

        {/* 3. DraftBack */}
        <DashboardCard
          title="3. DraftBack — Saved Draft Status, Recovery & Sync"
          subtitle="Recover locally saved drafts cleanly and track offline vs. local sync status."
          action={
            <button
              type="button"
              onClick={syncOfflineDrafts}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#10283F] hover:bg-slate-50"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Reconcile Offline Drafts
            </button>
          }
        >
          <div className="space-y-3">
            {drafts.map((drf) => (
              <div
                key={drf.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 p-4"
              >
                <div className="max-w-xl">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold text-[#10283F]">{drf.opportunityTitle}</h3>
                    <Badge
                      variant={
                        drf.syncStatus === "Offline Pending Sync"
                          ? "amber"
                          : drf.syncStatus === "Recovered"
                          ? "teal"
                          : "blue"
                      }
                    >
                      {drf.syncStatus}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">{drf.payloadSummary}</p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    Last saved: {drf.lastSavedAt} • Deadline: {drf.expiryDate}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => recoverDraft(drf.id)}
                    className="rounded-lg bg-[#00796B] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#006357]"
                  >
                    Recover Draft
                  </button>
                </div>
              </div>
            ))}
          </div>
        </DashboardCard>
      </div>

      <ConfirmDialog
        open={confirmShareOpen}
        onClose={() => setConfirmShareOpen(false)}
        onConfirm={() => {
          if (selectedOpp) {
            submitApplication(selectedOpp, sharedLabels);
          } else {
            pushToast({ title: "No opportunity selected", variant: "warning" });
          }
        }}
        title="Confirm PrivacySafe Disclosure"
        message={`You are staging a Demo Application for "${selectedOpp?.title}". Only these permitted fields will be visible: ${
          sharedLabels.join(", ") || "None"
        }. No external submission will occur.`}
        confirmLabel="Confirm & Stage Demo Application"
      />
    </StudentShell>
  );
}
