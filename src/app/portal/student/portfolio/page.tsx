"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Download,
  ExternalLink,
  FolderGit2,
  Globe,
  Loader2,
  Save,
} from "lucide-react";
import { StudentShell } from "@/components/portals/StudentShell";
import { extractApiErrorMessage } from "@/lib/api-error-message";
import { useYuva } from "@/context/YuvaContext";
import { DashboardCard } from "@/components/ui/DashboardCard";
import { Badge } from "@/components/ui/Badge";
import type { ResumeData } from "@/types/yuva";

interface PortfolioConfig {
  fullName: string;
  headline: string;
  aboutMe: string;
  skills: string[];
  education: Array<{ institution: string; degree: string; year: string }>;
  certifications: Array<{ name: string; issuer: string; year: string }>;
  email: string;
  location: string;
  github: string;
  linkedin: string;
}

type TemplateKey = "modern" | "minimal" | "executive";

function escapeHtml(text: string): string {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildStandaloneHtml(
  template: TemplateKey,
  config: PortfolioConfig,
  projects: ResumeData["projects"]
): string {
  const accent = template === "modern" ? "#215ABD" : template === "executive" ? "#00796B" : "#10283F";
  const bg = template === "minimal" ? "#ffffff" : "#F5F8FC";
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${escapeHtml(config.fullName)} — Portfolio</title>
<style>
  body{margin:0;font-family:system-ui,-apple-system,sans-serif;background:${bg};color:#10283F;line-height:1.6}
  .wrap{max-width:920px;margin:0 auto;padding:40px 20px}
  header{background:#10283F;color:#fff;padding:36px 28px;border-radius:16px}
  h1{margin:0 0 8px;font-size:2rem}
  h2{border-bottom:2px solid ${accent};padding-bottom:6px;margin-top:36px;color:#10283F}
  .chip{display:inline-block;background:${accent}18;color:${accent};padding:4px 12px;border-radius:999px;font-size:.85rem;margin:4px 6px 0 0;font-weight:600}
  .card{background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:18px;margin-top:14px}
  a{color:${accent};font-weight:600;text-decoration:none}
</style>
</head>
<body>
<div class="wrap">
  <header>
    <h1>${escapeHtml(config.fullName)}</h1>
    <p>${escapeHtml(config.headline)}</p>
    <p style="font-size:.9rem;opacity:.85">${escapeHtml(config.location)}${config.email ? ` • ${escapeHtml(config.email)}` : ""}</p>
  </header>
  ${config.aboutMe ? `<section><h2>About Me</h2><p>${escapeHtml(config.aboutMe)}</p></section>` : ""}
  ${config.skills.length ? `<section><h2>Skills</h2><div>${config.skills.map((s) => `<span class="chip">${escapeHtml(s)}</span>`).join("")}</div></section>` : ""}
  ${projects.length ? `<section><h2>Projects</h2>${projects.map((p) => `<div class="card"><h3>${escapeHtml(p.title)}</h3><p style="font-size:.85rem;color:${accent};font-weight:600">${escapeHtml(p.techStack)}</p><p>${escapeHtml(p.description)}</p>${p.link ? `<a href="${escapeHtml(p.link)}" target="_blank" rel="noopener noreferrer">View Repository / Demo →</a>` : ""}</div>`).join("")}</section>` : ""}
  ${config.education.length ? `<section><h2>Education</h2>${config.education.map((e) => `<div class="card"><strong>${escapeHtml(e.degree)}</strong><p>${escapeHtml(e.institution)} • ${escapeHtml(e.year)}</p></div>`).join("")}</section>` : ""}
  ${config.certifications.length ? `<section><h2>Certifications</h2>${config.certifications.map((c) => `<div class="card"><strong>${escapeHtml(c.name)}</strong><p>${escapeHtml(c.issuer)}${c.year ? ` • ${escapeHtml(c.year)}` : ""}</p></div>`).join("")}</section>` : ""}
  <section><h2>Contact</h2><p>${config.email ? `Email: ${escapeHtml(config.email)} ` : ""}${config.github ? `• <a href="${escapeHtml(config.github.startsWith("http") ? config.github : `https://${config.github}`)}">GitHub</a> ` : ""}${config.linkedin ? `• <a href="${escapeHtml(config.linkedin.startsWith("http") ? config.linkedin : `https://${config.linkedin}`)}">LinkedIn</a>` : ""}</p></section>
</div>
</body>
</html>`;
}

export default function PortfolioGeneratorPage() {
  const { pushToast } = useYuva();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [slug, setSlug] = useState("");
  const [template, setTemplate] = useState<TemplateKey>("modern");
  const [isPublished, setIsPublished] = useState(false);
  const [availableProjects, setAvailableProjects] = useState<ResumeData["projects"]>([]);
  const [selectedProjectIds, setSelectedProjectIds] = useState<string[]>([]);
  const [config, setConfig] = useState<PortfolioConfig>({
    fullName: "",
    headline: "",
    aboutMe: "",
    skills: [],
    education: [],
    certifications: [],
    email: "",
    location: "",
    github: "",
    linkedin: "",
  });

  useEffect(() => {
    fetch("/api/student/portfolio", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => {
        if (d.ok && d.portfolio) {
          setSlug(d.portfolio.slug || "");
          setTemplate(d.portfolio.template || "modern");
          setIsPublished(Boolean(d.portfolio.isPublished));
          setSelectedProjectIds(d.portfolio.selectedProjectIds || []);
          setConfig(d.portfolio.config);
          setAvailableProjects(d.availableProjects || []);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const toggleProject = (id: string) => {
    setSelectedProjectIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const includedProjects = availableProjects.filter((p) => selectedProjectIds.includes(p.id));

  const savePortfolio = async (publishState: boolean) => {
    setSaving(true);
    try {
      const res = await fetch("/api/student/portfolio", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          template,
          isPublished: publishState,
          selectedProjectIds,
          config,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        error?: unknown;
        portfolio?: { slug: string; isPublished: boolean };
      };
      if (!res.ok || !json.ok || !json.portfolio) {
        throw new Error(extractApiErrorMessage(json, "Could not save portfolio."));
      }
      setSlug(json.portfolio.slug);
      setIsPublished(json.portfolio.isPublished);
      pushToast({
        title: publishState ? "Portfolio published!" : "Portfolio saved",
        description: publishState
          ? `Live at /portfolio/${json.portfolio.slug}`
          : "Your draft has been saved to your account.",
        variant: "success",
      });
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

  const downloadHtml = () => {
    const html = buildStandaloneHtml(template, config, includedProjects);
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${slug || "portfolio"}.html`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast({ title: "Responsive HTML portfolio exported", variant: "success" });
  };

  return (
    <StudentShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Globe className="h-6 w-6 text-[#215ABD]" />
              <h1 className="text-2xl font-bold text-[#10283F]">Portfolio Generator</h1>
              <Badge variant={isPublished ? "teal" : "slate"}>
                {isPublished ? "Published" : "Draft"}
              </Badge>
            </div>
            <p className="mt-1 text-sm text-slate-600">
              Automatically imports your real projects from <strong>My Projects</strong>. Select
              projects, customize sections, export responsive HTML, or publish live.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={downloadHtml}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#10283F] hover:bg-slate-50"
            >
              <Download className="h-4 w-4" /> Export HTML
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void savePortfolio(isPublished)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#215ABD] bg-white px-3.5 py-2 text-xs font-semibold text-[#215ABD] hover:bg-[#215ABD]/5"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Save Draft
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void savePortfolio(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#00796B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#006357]"
            >
              <CheckCircle2 className="h-4 w-4" /> Publish Portfolio
            </button>
          </div>
        </div>

        {isPublished && slug && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#00796B]/30 bg-[#00796B]/5 px-4 py-3 text-xs">
            <span className="font-semibold text-[#10283F]">
              Live Portfolio URL: <code className="text-[#00796B]">/portfolio/{slug}</code>
            </span>
            <Link
              href={`/portfolio/${encodeURIComponent(slug)}`}
              target="_blank"
              className="inline-flex items-center gap-1 font-semibold text-[#215ABD] hover:underline"
            >
              Open Live Portfolio <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          </div>
        )}

        {loading ? (
          <div className="enterprise-card p-8 text-center text-sm text-slate-500">
            Importing your projects and resume details...
          </div>
        ) : (
          <div className="grid gap-6 xl:grid-cols-12">
            {/* Editor */}
            <div className="xl:col-span-5 space-y-4">
              <DashboardCard title="1. Template">
                <div className="grid grid-cols-3 gap-2">
                  {(["modern", "minimal", "executive"] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTemplate(t)}
                      className={`rounded-lg border px-3 py-2 text-xs font-semibold capitalize ${
                        template === t
                          ? "border-[#215ABD] bg-[#215ABD] text-white"
                          : "border-slate-200 bg-white text-slate-700"
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </DashboardCard>

              <DashboardCard
                title="2. Select Projects (from My Projects)"
                action={
                  <Link href="/portal/student/projects" className="text-xs font-semibold text-[#215ABD] hover:underline">
                    Manage →
                  </Link>
                }
              >
                {availableProjects.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No projects found in My Projects yet. Add your real projects first — nothing is invented.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {availableProjects.map((p) => (
                      <label
                        key={p.id}
                        className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-slate-200 bg-[#F5F8FC] p-3 text-xs"
                      >
                        <input
                          type="checkbox"
                          checked={selectedProjectIds.includes(p.id)}
                          onChange={() => toggleProject(p.id)}
                          className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#215ABD]"
                        />
                        <div>
                          <p className="font-bold text-[#10283F]">{p.title}</p>
                          <p className="text-slate-600">{p.techStack}</p>
                        </div>
                      </label>
                    ))}
                  </div>
                )}
              </DashboardCard>

              <DashboardCard title="3. Edit Sections">
                <div className="space-y-3 text-xs">
                  <div>
                    <label className="font-semibold text-[#10283F]">Full Name</label>
                    <input
                      type="text"
                      value={config.fullName}
                      onChange={(e) => setConfig({ ...config, fullName: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-[#10283F]">Headline</label>
                    <input
                      type="text"
                      value={config.headline}
                      onChange={(e) => setConfig({ ...config, headline: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-[#10283F]">About Me</label>
                    <textarea
                      rows={3}
                      value={config.aboutMe}
                      onChange={(e) => setConfig({ ...config, aboutMe: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-[#10283F]">Skills (comma-separated)</label>
                    <input
                      type="text"
                      value={config.skills.join(", ")}
                      onChange={(e) =>
                        setConfig({
                          ...config,
                          skills: e.target.value.split(",").map((s) => s.trim()).filter(Boolean),
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <div>
                      <label className="font-semibold text-[#10283F]">GitHub</label>
                      <input
                        type="text"
                        value={config.github}
                        onChange={(e) => setConfig({ ...config, github: e.target.value })}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="font-semibold text-[#10283F]">LinkedIn</label>
                      <input
                        type="text"
                        value={config.linkedin}
                        onChange={(e) => setConfig({ ...config, linkedin: e.target.value })}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                  </div>
                </div>
              </DashboardCard>
            </div>

            {/* Live Preview */}
            <div className="xl:col-span-7">
              <div
                className={`overflow-hidden rounded-2xl border border-slate-200 shadow-sm ${
                  template === "minimal" ? "bg-white" : "bg-[#F5F8FC]"
                }`}
              >
                <div
                  className={`p-7 text-white ${
                    template === "executive"
                      ? "bg-[#00796B]"
                      : template === "minimal"
                      ? "bg-[#10283F]"
                      : "bg-gradient-to-r from-[#10283F] to-[#215ABD]"
                  }`}
                >
                  <p className="text-[11px] uppercase tracking-wider opacity-80">Live Portfolio Preview</p>
                  <h2 className="mt-1 text-2xl font-bold">{config.fullName || "Your Name"}</h2>
                  <p className="mt-1 text-sm opacity-90">{config.headline || "Add your headline"}</p>
                  <p className="mt-2 text-xs opacity-80">
                    {[config.location, config.email].filter(Boolean).join(" • ")}
                  </p>
                </div>

                <div className="p-6 space-y-6 text-sm">
                  {config.aboutMe && (
                    <section>
                      <h3 className="text-xs font-bold uppercase tracking-wider text-[#215ABD]">About Me</h3>
                      <p className="mt-1.5 text-slate-700 leading-relaxed">{config.aboutMe}</p>
                    </section>
                  )}

                  {config.skills.length > 0 && (
                    <section>
                      <h3 className="text-xs font-bold uppercase tracking-wider text-[#215ABD]">Skills</h3>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {config.skills.map((sk) => (
                          <Badge key={sk} variant="blue">
                            {sk}
                          </Badge>
                        ))}
                      </div>
                    </section>
                  )}

                  <section>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#215ABD]">
                      Projects ({includedProjects.length})
                    </h3>
                    {includedProjects.length === 0 ? (
                      <p className="mt-1.5 text-xs text-slate-500">Select one or more projects to display.</p>
                    ) : (
                      <div className="mt-2 grid gap-3 sm:grid-cols-2">
                        {includedProjects.map((p) => (
                          <div key={p.id} className="rounded-xl border border-slate-200 bg-white p-4 text-xs">
                            <p className="inline-flex items-center gap-1.5 font-bold text-[#10283F]">
                              <FolderGit2 className="h-3.5 w-3.5 text-[#215ABD]" />
                              {p.title}
                            </p>
                            <p className="mt-1 font-medium text-[#00796B]">{p.techStack}</p>
                            <p className="mt-1.5 text-slate-600">{p.description}</p>
                            {p.link && (
                              <a
                                href={p.link}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="mt-2 inline-flex items-center gap-1 font-semibold text-[#215ABD] hover:underline"
                              >
                                View <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </section>

                  {config.education.length > 0 && (
                    <section>
                      <h3 className="text-xs font-bold uppercase tracking-wider text-[#215ABD]">Education</h3>
                      <div className="mt-2 space-y-2">
                        {config.education.map((e, i) => (
                          <div key={i} className="rounded-lg border border-slate-200 bg-white p-3 text-xs">
                            <p className="font-bold text-[#10283F]">{e.degree}</p>
                            <p className="text-slate-600">
                              {e.institution} • {e.year}
                            </p>
                          </div>
                        ))}
                      </div>
                    </section>
                  )}

                  {config.certifications.length > 0 && (
                    <section>
                      <h3 className="text-xs font-bold uppercase tracking-wider text-[#215ABD]">Certifications</h3>
                      <div className="mt-2 space-y-2">
                        {config.certifications.map((c, i) => (
                          <div key={i} className="rounded-lg border border-slate-200 bg-white p-3 text-xs">
                            <p className="font-bold text-[#10283F]">{c.name}</p>
                            <p className="text-slate-600">
                              {c.issuer} {c.year ? `• ${c.year}` : ""}
                            </p>
                          </div>
                        ))}
                      </div>
                    </section>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </StudentShell>
  );
}
