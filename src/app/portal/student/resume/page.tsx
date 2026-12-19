"use client";

import React, { useState } from "react";
import { Download, Eye, FileUp, Plus, Printer, Shield, Trash2 } from "lucide-react";
import { StudentShell } from "@/components/portals/StudentShell";
import { ResumeOnboardingFlow } from "@/components/resume/ResumeOnboardingFlow";
import { useYuva } from "@/context/YuvaContext";
import { DashboardCard } from "@/components/ui/DashboardCard";
import { Badge } from "@/components/ui/Badge";
import type { ResumeData } from "@/types/yuva";

export default function ResumeBuilderPage() {
  const { resume, setResume, resumeUpload, pushToast } = useYuva();
  const [activeTab, setActiveTab] = useState<
    "personal" | "education" | "skills" | "projects" | "experience" | "certs" | "privacy"
  >("personal");

  const [newSkill, setNewSkill] = useState("");
  const [showAnalyzerPanel, setShowAnalyzerPanel] = useState(false);

  const downloadJson = () => {
    const blob = new Blob([JSON.stringify(resume, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "yuva-bharath-resume-demo.json";
    a.click();
    URL.revokeObjectURL(url);
    pushToast({ title: "Resume JSON downloaded", variant: "success" });
  };

  const updateResumeField = <K extends keyof ResumeData>(key: K, val: ResumeData[K]) => {
    setResume((prev) => ({ ...prev, [key]: val }));
  };

  return (
    <StudentShell>
      <div className="space-y-6">
        <div className="no-print flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold text-[#10283F]">Resume Builder</h1>
              <Badge variant="amber">Demo Builder</Badge>
            </div>
            <p className="mt-1 text-sm text-slate-600">
              Edit structured resume sections, review uploaded extractions before saving, and
              control sensitive fields.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowAnalyzerPanel((v) => !v)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#10283F] hover:bg-slate-50"
            >
              <FileUp className="h-4 w-4 text-[#215ABD]" />
              {resumeUpload?.hasUploadedResume
                ? showAnalyzerPanel
                  ? "Hide Resume Analyzer"
                  : "Preview / Re-upload Resume"
                : showAnalyzerPanel
                ? "Hide Upload Panel"
                : "Upload & Analyze Resume (PDF/JPG/PNG)"}
            </button>
            <button
              type="button"
              onClick={downloadJson}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#10283F] hover:bg-slate-50"
            >
              <Download className="h-4 w-4" /> Export JSON
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#215ABD] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1a499b]"
            >
              <Printer className="h-4 w-4" /> Print / Save PDF
            </button>
          </div>
        </div>

        {showAnalyzerPanel && (
          <div className="no-print">
            <ResumeOnboardingFlow
              welcomeMode={!resumeUpload?.hasUploadedResume}
              onSaved={() => setShowAnalyzerPanel(false)}
            />
          </div>
        )}

        <div className="grid gap-6 xl:grid-cols-12">
          {/* Editor Panel */}
          <div className="no-print xl:col-span-6 space-y-4">
            <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-white p-2">
              {(
                [
                  ["personal", "Personal"],
                  ["education", "Education"],
                  ["skills", "Skills"],
                  ["projects", "Projects"],
                  ["experience", "Experience"],
                  ["certs", "Certifications"],
                  ["privacy", "Privacy"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    activeTab === id
                      ? "bg-[#10283F] text-white"
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <DashboardCard title={`Edit ${activeTab.charAt(0).toUpperCase() + activeTab.slice(1)}`}>
              {activeTab === "personal" && (
                <div className="space-y-3">
                  <div>
                    <label htmlFor="r-name" className="block text-xs font-semibold text-[#10283F]">
                      Full Name
                    </label>
                    <input
                      id="r-name"
                      type="text"
                      value={resume.fullName}
                      onChange={(e) => updateResumeField("fullName", e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="r-head" className="block text-xs font-semibold text-[#10283F]">
                      Headline
                    </label>
                    <input
                      id="r-head"
                      type="text"
                      value={resume.headline}
                      onChange={(e) => updateResumeField("headline", e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor="r-email" className="block text-xs font-semibold text-[#10283F]">
                        Email
                      </label>
                      <input
                        id="r-email"
                        type="email"
                        value={resume.email}
                        onChange={(e) => updateResumeField("email", e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label htmlFor="r-phone" className="block text-xs font-semibold text-[#10283F]">
                        Phone
                      </label>
                      <input
                        id="r-phone"
                        type="text"
                        value={resume.phone}
                        onChange={(e) => updateResumeField("phone", e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="r-loc" className="block text-xs font-semibold text-[#10283F]">
                      Location
                    </label>
                    <input
                      id="r-loc"
                      type="text"
                      value={resume.location}
                      onChange={(e) => updateResumeField("location", e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="r-sum" className="block text-xs font-semibold text-[#10283F]">
                      Professional Summary
                    </label>
                    <textarea
                      id="r-sum"
                      rows={3}
                      value={resume.summary}
                      onChange={(e) => updateResumeField("summary", e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>
              )}

              {activeTab === "education" && (
                <div className="space-y-4">
                  {resume.education.map((edu, idx) => (
                    <div key={edu.id} className="rounded-xl border border-slate-200 p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[#10283F]">
                          Education #{idx + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateResumeField(
                              "education",
                              resume.education.filter((e) => e.id !== edu.id)
                            )
                          }
                          className="text-red-600 hover:underline text-xs"
                        >
                          Remove
                        </button>
                      </div>
                      <input
                        type="text"
                        value={edu.institution}
                        onChange={(e) =>
                          updateResumeField(
                            "education",
                            resume.education.map((x) =>
                              x.id === edu.id ? { ...x, institution: e.target.value } : x
                            )
                          )
                        }
                        placeholder="Institution"
                        className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                      />
                      <input
                        type="text"
                        value={edu.degree}
                        onChange={(e) =>
                          updateResumeField(
                            "education",
                            resume.education.map((x) =>
                              x.id === edu.id ? { ...x, degree: e.target.value } : x
                            )
                          )
                        }
                        placeholder="Degree / Stream"
                        className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={edu.year}
                          onChange={(e) =>
                            updateResumeField(
                              "education",
                              resume.education.map((x) =>
                                x.id === edu.id ? { ...x, year: e.target.value } : x
                              )
                            )
                          }
                          placeholder="Year"
                          className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                        />
                        <input
                          type="text"
                          value={edu.grade}
                          onChange={(e) =>
                            updateResumeField(
                              "education",
                              resume.education.map((x) =>
                                x.id === edu.id ? { ...x, grade: e.target.value } : x
                              )
                            )
                          }
                          placeholder="CGPA / Percentage"
                          className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                        />
                      </div>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      updateResumeField("education", [
                        ...resume.education,
                        {
                          id: `edu-${Date.now()}`,
                          institution: "Higher Secondary School (Demo)",
                          degree: "Class XII Science",
                          year: "2023",
                          grade: "88%",
                        },
                      ])
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-[#10283F]"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Education
                  </button>
                </div>
              )}

              {activeTab === "skills" && (
                <div className="space-y-3">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newSkill}
                      onChange={(e) => setNewSkill(e.target.value)}
                      placeholder="Add skill to resume..."
                      className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newSkill.trim()) return;
                        updateResumeField("skills", [...resume.skills, newSkill.trim()]);
                        setNewSkill("");
                      }}
                      className="rounded-lg bg-[#215ABD] px-3 py-2 text-xs font-semibold text-white"
                    >
                      Add
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {resume.skills.map((s, i) => (
                      <span
                        key={`${s}-${i}`}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#F5F8FC] border border-slate-200 px-3 py-1 text-xs font-medium text-[#10283F]"
                      >
                        {s}
                        <button
                          type="button"
                          onClick={() =>
                            updateResumeField(
                              "skills",
                              resume.skills.filter((_, idx) => idx !== i)
                            )
                          }
                          aria-label={`Remove ${s}`}
                          className="text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {activeTab === "projects" && (
                <div className="space-y-4">
                  {resume.projects.map((p) => (
                    <div key={p.id} className="rounded-xl border border-slate-200 p-3 space-y-2">
                      <div className="flex justify-between">
                        <span className="text-xs font-bold text-[#10283F]">Project</span>
                        <button
                          type="button"
                          onClick={() =>
                            updateResumeField(
                              "projects",
                              resume.projects.filter((x) => x.id !== p.id)
                            )
                          }
                          className="text-xs text-red-600 hover:underline"
                        >
                          Remove
                        </button>
                      </div>
                      <input
                        type="text"
                        value={p.title}
                        onChange={(e) =>
                          updateResumeField(
                            "projects",
                            resume.projects.map((x) =>
                              x.id === p.id ? { ...x, title: e.target.value } : x
                            )
                          )
                        }
                        className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                      />
                      <input
                        type="text"
                        value={p.techStack}
                        onChange={(e) =>
                          updateResumeField(
                            "projects",
                            resume.projects.map((x) =>
                              x.id === p.id ? { ...x, techStack: e.target.value } : x
                            )
                          )
                        }
                        className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                      />
                      <textarea
                        rows={2}
                        value={p.description}
                        onChange={(e) =>
                          updateResumeField(
                            "projects",
                            resume.projects.map((x) =>
                              x.id === p.id ? { ...x, description: e.target.value } : x
                            )
                          )
                        }
                        className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                      />
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      updateResumeField("projects", [
                        ...resume.projects,
                        {
                          id: `proj-${Date.now()}`,
                          title: "New Practice Project",
                          techStack: "React, SQL",
                          description: "Describe measurable outcomes and accessibility checks.",
                          link: "",
                        },
                      ])
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-[#10283F]"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Project
                  </button>
                </div>
              )}

              {activeTab === "experience" && (
                <div className="space-y-4">
                  {resume.experience.map((exp) => (
                    <div key={exp.id} className="rounded-xl border border-slate-200 p-3 space-y-2">
                      <div className="flex justify-between">
                        <span className="text-xs font-bold text-[#10283F]">Experience</span>
                        <button
                          type="button"
                          onClick={() =>
                            updateResumeField(
                              "experience",
                              resume.experience.filter((x) => x.id !== exp.id)
                            )
                          }
                          className="text-xs text-red-600 hover:underline"
                        >
                          Remove
                        </button>
                      </div>
                      <input
                        type="text"
                        value={exp.role}
                        onChange={(e) =>
                          updateResumeField(
                            "experience",
                            resume.experience.map((x) =>
                              x.id === exp.id ? { ...x, role: e.target.value } : x
                            )
                          )
                        }
                        className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={exp.organisation}
                          onChange={(e) =>
                            updateResumeField(
                              "experience",
                              resume.experience.map((x) =>
                                x.id === exp.id ? { ...x, organisation: e.target.value } : x
                              )
                            )
                          }
                          className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                        />
                        <input
                          type="text"
                          value={exp.duration}
                          onChange={(e) =>
                            updateResumeField(
                              "experience",
                              resume.experience.map((x) =>
                                x.id === exp.id ? { ...x, duration: e.target.value } : x
                              )
                            )
                          }
                          className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                        />
                      </div>
                      <textarea
                        rows={2}
                        value={exp.highlights}
                        onChange={(e) =>
                          updateResumeField(
                            "experience",
                            resume.experience.map((x) =>
                              x.id === exp.id ? { ...x, highlights: e.target.value } : x
                            )
                          )
                        }
                        className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                      />
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      updateResumeField("experience", [
                        ...resume.experience,
                        {
                          id: `exp-${Date.now()}`,
                          role: "Intern / Volunteer",
                          organisation: "Organisation Name",
                          duration: "2026",
                          highlights: "Key deliverables and outcomes.",
                        },
                      ])
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-[#10283F]"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Experience
                  </button>
                </div>
              )}

              {activeTab === "certs" && (
                <div className="space-y-4">
                  {resume.certifications.map((cert) => (
                    <div key={cert.id} className="rounded-xl border border-slate-200 p-3 space-y-2">
                      <div className="flex justify-between">
                        <span className="text-xs font-bold text-[#10283F]">Certification</span>
                        <button
                          type="button"
                          onClick={() =>
                            updateResumeField(
                              "certifications",
                              resume.certifications.filter((x) => x.id !== cert.id)
                            )
                          }
                          className="text-xs text-red-600 hover:underline"
                        >
                          Remove
                        </button>
                      </div>
                      <input
                        type="text"
                        value={cert.name}
                        onChange={(e) =>
                          updateResumeField(
                            "certifications",
                            resume.certifications.map((x) =>
                              x.id === cert.id ? { ...x, name: e.target.value } : x
                            )
                          )
                        }
                        className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={cert.issuer}
                          onChange={(e) =>
                            updateResumeField(
                              "certifications",
                              resume.certifications.map((x) =>
                                x.id === cert.id ? { ...x, issuer: e.target.value } : x
                              )
                            )
                          }
                          className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                        />
                        <input
                          type="text"
                          value={cert.year}
                          onChange={(e) =>
                            updateResumeField(
                              "certifications",
                              resume.certifications.map((x) =>
                                x.id === cert.id ? { ...x, year: e.target.value } : x
                              )
                            )
                          }
                          className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                        />
                      </div>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      updateResumeField("certifications", [
                        ...resume.certifications,
                        {
                          id: `cert-${Date.now()}`,
                          name: "New Certification",
                          issuer: "Issuing Body",
                          year: "2026",
                        },
                      ])
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-[#10283F]"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Certification
                  </button>
                </div>
              )}

              {activeTab === "privacy" && (
                <div className="space-y-3 text-sm">
                  <div className="flex items-start gap-2 rounded-lg bg-[#00796B]/10 p-3 text-xs text-[#00796B]">
                    <Shield className="mt-0.5 h-4 w-4 shrink-0" />
                    <p>
                      Control which fields appear on your exported resume preview and whether
                      recruiters can download it.
                    </p>
                  </div>
                  {(
                    [
                      ["showEmail", "Show Email on Resume Preview"],
                      ["showPhone", "Show Phone Number on Resume Preview"],
                      ["showGrades", "Show Academic CGPA / Grades"],
                      ["allowRecruiterDownload", "Allow Shortlisted Recruiters to Download"],
                    ] as const
                  ).map(([key, label]) => (
                    <label
                      key={key}
                      className="flex items-center justify-between rounded-lg border border-slate-200 px-3.5 py-2.5 text-xs font-medium text-[#10283F]"
                    >
                      <span>{label}</span>
                      <input
                        type="checkbox"
                        checked={resume.privacy[key]}
                        onChange={(e) =>
                          updateResumeField("privacy", {
                            ...resume.privacy,
                            [key]: e.target.checked,
                          })
                        }
                        className="h-4 w-4 rounded border-slate-300 text-[#00796B]"
                      />
                    </label>
                  ))}
                </div>
              )}
            </DashboardCard>
          </div>

          {/* Live Resume Preview */}
          <div className="xl:col-span-6">
            <div className="print-only-resume enterprise-card p-6 sm:p-8 bg-white">
              <div className="no-print mb-4 flex items-center justify-between border-b border-slate-100 pb-2 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1 font-semibold text-[#215ABD]">
                  <Eye className="h-3.5 w-3.5" /> Live Resume Preview
                </span>
                <span>Privacy filters applied immediately</span>
              </div>

              <header className="border-b border-slate-200 pb-4">
                <h2 className="text-xl font-bold text-[#10283F]">{resume.fullName}</h2>
                <p className="text-sm font-medium text-[#00796B]">{resume.headline}</p>
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
                  <span>{resume.location}</span>
                  <span>{resume.privacy.showEmail ? resume.email : "[Email Hidden]"}</span>
                  <span>{resume.privacy.showPhone ? resume.phone : "[Phone Masked]"}</span>
                </div>
              </header>

              <section className="mt-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Summary
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-700">{resume.summary}</p>
              </section>

              <section className="mt-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Skills
                </h3>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {resume.skills.map((sk, idx) => (
                    <span
                      key={`${sk}-${idx}`}
                      className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-[#10283F]"
                    >
                      {sk}
                    </span>
                  ))}
                </div>
              </section>

              <section className="mt-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Projects
                </h3>
                <div className="mt-1.5 space-y-2.5">
                  {resume.projects.map((p) => (
                    <div key={p.id}>
                      <p className="text-xs font-bold text-[#10283F]">
                        {p.title}{" "}
                        <span className="font-normal text-slate-500">({p.techStack})</span>
                      </p>
                      <p className="text-xs text-slate-700">{p.description}</p>
                    </div>
                  ))}
                </div>
              </section>

              <section className="mt-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Experience
                </h3>
                <div className="mt-1.5 space-y-2">
                  {resume.experience.map((e) => (
                    <div key={e.id}>
                      <p className="text-xs font-bold text-[#10283F]">
                        {e.role} — {e.organisation}{" "}
                        <span className="font-normal text-slate-500">({e.duration})</span>
                      </p>
                      <p className="text-xs text-slate-700">{e.highlights}</p>
                    </div>
                  ))}
                </div>
              </section>

              <section className="mt-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Education
                </h3>
                <div className="mt-1.5 space-y-1.5">
                  {resume.education.map((edu) => (
                    <div key={edu.id} className="text-xs">
                      <p className="font-bold text-[#10283F]">{edu.institution}</p>
                      <p className="text-slate-700">
                        {edu.degree} • {edu.year}
                        {resume.privacy.showGrades ? ` • ${edu.grade}` : ""}
                      </p>
                    </div>
                  ))}
                </div>
              </section>

              <section className="mt-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Certifications
                </h3>
                <ul className="mt-1 list-disc pl-4 text-xs text-slate-700">
                  {resume.certifications.map((c) => (
                    <li key={c.id}>
                      {c.name} — {c.issuer} ({c.year})
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          </div>
        </div>
      </div>

    </StudentShell>
  );
}
