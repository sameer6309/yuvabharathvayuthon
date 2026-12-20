"use client";

import React, { useEffect, useState } from "react";
import {
  FilePenLine,
  Loader2,
  Printer,
  Save,
  Sparkles,
  Trash2,
} from "lucide-react";
import { StudentShell } from "@/components/portals/StudentShell";
import { extractApiErrorMessage } from "@/lib/api-error-message";
import { useYuva } from "@/context/YuvaContext";
import { DashboardCard } from "@/components/ui/DashboardCard";
import { Badge } from "@/components/ui/Badge";

interface SavedLetter {
  id: string;
  opportunityId: string | null;
  companyName: string;
  jobRole: string;
  template: "formal" | "modern" | "concise";
  jobDescription: string;
  content: string;
  updatedAt: string;
}

export default function CoverLetterGeneratorPage() {
  const { opportunities, resume, pushToast } = useYuva();

  const [selectedOppId, setSelectedOppId] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [jobRole, setJobRole] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [template, setTemplate] = useState<"formal" | "modern" | "concise">("formal");
  const [content, setContent] = useState("");
  const [activeId, setActiveId] = useState<string | undefined>(undefined);
  const [matchedSkills, setMatchedSkills] = useState<string[]>([]);
  const [savedLetters, setSavedLetters] = useState<SavedLetter[]>([]);

  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadSaved = async () => {
    const res = await fetch("/api/student/cover-letter", { credentials: "include" });
    const json = await res.json().catch(() => ({}));
    if (json.ok && Array.isArray(json.letters)) {
      setSavedLetters(json.letters);
    }
  };

  useEffect(() => {
    void loadSaved();
  }, []);

  const handleSelectOpportunity = (oppId: string) => {
    setSelectedOppId(oppId);
    const opp = opportunities.find((o) => o.id === oppId);
    if (opp) {
      setCompanyName(opp.organisation);
      setJobRole(opp.title);
      setJobDescription(`${opp.description}\nEligibility: ${opp.eligibility}\nRequired Skills: ${opp.requiredSkills.join(", ")}`);
    }
  };

  const handleGenerate = async () => {
    if (!companyName.trim() || !jobRole.trim()) {
      pushToast({
        title: "Enter company name and job role",
        description: "Or pick a live opportunity from the dropdown.",
        variant: "warning",
      });
      return;
    }
    setGenerating(true);
    try {
      const res = await fetch("/api/student/cover-letter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          action: "generate",
          opportunityId: selectedOppId || undefined,
          companyName: companyName.trim(),
          jobRole: jobRole.trim(),
          jobDescription: jobDescription.trim(),
          template,
          selectedSkills: resume.skills,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        throw new Error(extractApiErrorMessage(json, "Could not generate cover letter."));
      }
      setContent(json.content);
      setMatchedSkills(json.matchedSkills || []);
      setActiveId(undefined);
      pushToast({
        title: "Personalized cover letter generated",
        description: "Uses only your actual resume skills, education, and projects.",
        variant: "success",
      });
    } catch (err) {
      pushToast({
        title: "Generation failed",
        description: err instanceof Error ? err.message : "Try again.",
        variant: "error",
      });
    } finally {
      setGenerating(false);
    }
  };

  const handleSave = async () => {
    if (!content.trim() || !companyName.trim() || !jobRole.trim()) {
      pushToast({ title: "Generate or write a cover letter first", variant: "warning" });
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/student/cover-letter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          action: "save",
          id: activeId,
          opportunityId: selectedOppId || undefined,
          companyName: companyName.trim(),
          jobRole: jobRole.trim(),
          jobDescription: jobDescription.trim(),
          template,
          content: content.trim(),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        throw new Error(extractApiErrorMessage(json, "Failed to save cover letter."));
      }
      setActiveId(json.id);
      await loadSaved();
      pushToast({ title: "Cover letter saved to your account", variant: "success" });
    } catch (err) {
      pushToast({
        title: "Save failed",
        description: err instanceof Error ? err.message : "Try again.",
        variant: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    await fetch(`/api/student/cover-letter?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
      credentials: "include",
    });
    if (activeId === id) setActiveId(undefined);
    await loadSaved();
    pushToast({ title: "Cover letter deleted", variant: "info" });
  };

  return (
    <StudentShell>
      <div className="space-y-6">
        <div className="no-print flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <FilePenLine className="h-6 w-6 text-[#215ABD]" />
              <h1 className="text-2xl font-bold text-[#10283F]">Cover Letter Generator</h1>
              <Badge variant="teal">Real Resume Data Only</Badge>
            </div>
            <p className="mt-1 text-sm text-slate-600">
              Generate tailored cover letters from your actual resume, projects, and selected
              opportunities — never invents qualifications or experience.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={saving || !content.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#10283F] hover:bg-slate-50 disabled:opacity-50"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Save Letter
            </button>
            <button
              type="button"
              disabled={!content.trim()}
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#215ABD] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1a499b] disabled:opacity-50"
            >
              <Printer className="h-4 w-4" /> Print / Download PDF
            </button>
          </div>
        </div>

        <div className="grid gap-6 xl:grid-cols-12">
          {/* Controls */}
          <div className="no-print xl:col-span-5 space-y-4">
            <DashboardCard title="Role & Opportunity Details">
              <div className="space-y-3 text-xs">
                <div>
                  <label className="font-semibold text-[#10283F]">
                    Select Opportunity (optional)
                  </label>
                  <select
                    value={selectedOppId}
                    onChange={(e) => handleSelectOpportunity(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="">-- Choose a live opportunity or type manually --</option>
                    {opportunities.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.title} — {o.organisation}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-semibold text-[#10283F]">Company / Organisation *</label>
                  <input
                    type="text"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="e.g. Tata Consultancy Services"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="font-semibold text-[#10283F]">Job Role *</label>
                  <input
                    type="text"
                    value={jobRole}
                    onChange={(e) => setJobRole(e.target.value)}
                    placeholder="e.g. Software Engineer Intern"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="font-semibold text-[#10283F]">Template</label>
                  <div className="mt-1 grid grid-cols-3 gap-2">
                    {(["formal", "modern", "concise"] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setTemplate(t)}
                        className={`rounded-lg border px-2 py-1.5 font-semibold capitalize ${
                          template === t
                            ? "border-[#215ABD] bg-[#215ABD] text-white"
                            : "border-slate-200 bg-white text-slate-700"
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="font-semibold text-[#10283F]">Job Description</label>
                  <textarea
                    rows={4}
                    value={jobDescription}
                    onChange={(e) => setJobDescription(e.target.value)}
                    placeholder="Paste job requirements to match your actual resume skills..."
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <button
                  type="button"
                  disabled={generating}
                  onClick={() => void handleGenerate()}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#00796B] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#006357] disabled:opacity-60"
                >
                  {generating ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Sparkles className="h-4 w-4" />
                  )}
                  Generate Personalized Cover Letter
                </button>
              </div>
            </DashboardCard>

            <DashboardCard title={`Saved Cover Letters (${savedLetters.length})`}>
              {savedLetters.length === 0 ? (
                <p className="text-xs text-slate-500">No saved cover letters yet.</p>
              ) : (
                <div className="space-y-2">
                  {savedLetters.map((l) => (
                    <div
                      key={l.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-[#F5F8FC] p-3 text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setActiveId(l.id);
                          setCompanyName(l.companyName);
                          setJobRole(l.jobRole);
                          setJobDescription(l.jobDescription);
                          setTemplate(l.template);
                          setContent(l.content);
                        }}
                        className="text-left flex-1"
                      >
                        <p className="font-bold text-[#10283F]">{l.jobRole}</p>
                        <p className="text-slate-600">
                          {l.companyName} • {l.template}
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(l.id)}
                        aria-label="Delete cover letter"
                        className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </DashboardCard>
          </div>

          {/* Editor & Printable Preview */}
          <div className="xl:col-span-7 space-y-4">
            {matchedSkills.length > 0 && (
              <div className="no-print flex flex-wrap items-center gap-1.5 rounded-xl border border-[#00796B]/20 bg-[#00796B]/5 px-4 py-2.5 text-xs">
                <span className="font-semibold text-[#00796B]">Matched Skills Included:</span>
                {matchedSkills.map((sk) => (
                  <Badge key={sk} variant="teal">
                    {sk}
                  </Badge>
                ))}
              </div>
            )}

            <div className="no-print enterprise-card p-5 space-y-2">
              <label htmlFor="cl-editor" className="text-xs font-bold text-[#10283F]">
                Edit / Rewrite Cover Letter
              </label>
              <textarea
                id="cl-editor"
                rows={16}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Your generated cover letter will appear here for editing..."
                className="w-full rounded-xl border border-slate-300 p-4 text-sm leading-relaxed font-sans"
              />
            </div>

            {content.trim() && (
              <div className="enterprise-card bg-white p-8 shadow-sm">
                <p className="no-print mb-3 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Print / PDF Preview
                </p>
                <div className="whitespace-pre-wrap text-sm leading-relaxed text-[#10283F] font-serif">
                  {content}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </StudentShell>
  );
}
