"use client";

import React, { useState } from "react";
import { ExternalLink, FolderGit2, Plus, Trash2 } from "lucide-react";
import { StudentShell } from "@/components/portals/StudentShell";
import { useYuva } from "@/context/YuvaContext";
import { DashboardCard } from "@/components/ui/DashboardCard";
import { Badge } from "@/components/ui/Badge";

export default function StudentProjectsPage() {
  const { resume, setResume, pushToast } = useYuva();
  const [title, setTitle] = useState("");
  const [techStack, setTechStack] = useState("");
  const [description, setDescription] = useState("");
  const [link, setLink] = useState("");

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) {
      pushToast({ title: "Enter project title and description", variant: "warning" });
      return;
    }
    setResume((prev) => ({
      ...prev,
      projects: [
        {
          id: `proj-${Date.now()}`,
          title: title.trim(),
          techStack: techStack.trim() || "TypeScript, Next.js",
          description: description.trim(),
          link: link.trim(),
        },
        ...prev.projects,
      ],
    }));
    setTitle("");
    setTechStack("");
    setDescription("");
    setLink("");
    pushToast({
      title: "Project added to portfolio & resume",
      variant: "success",
    });
  };

  return (
    <StudentShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-[#10283F]">My Projects</h1>
          <p className="text-sm text-slate-600">
            Maintain your project portfolio. Projects saved here automatically appear in your
            Resume Builder.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-4">
            <DashboardCard title="Project Portfolio">
              <div className="space-y-3">
                {resume.projects.map((p) => (
                  <div key={p.id} className="rounded-xl border border-slate-200 bg-[#F5F8FC] p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h2 className="inline-flex items-center gap-2 text-sm font-bold text-[#10283F]">
                          <FolderGit2 className="h-4 w-4 text-[#215ABD]" />
                          {p.title}
                        </h2>
                        <div className="mt-1">
                          <Badge variant="blue">{p.techStack}</Badge>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setResume((prev) => ({
                            ...prev,
                            projects: prev.projects.filter((x) => x.id !== p.id),
                          }))
                        }
                        aria-label={`Remove ${p.title}`}
                        className="rounded-md p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-slate-700">{p.description}</p>
                    {p.link && (
                      <a
                        href={p.link}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#00796B] hover:underline"
                      >
                        View Artifact <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </DashboardCard>
          </div>

          <div className="lg:col-span-5">
            <DashboardCard title="Add Project">
              <form onSubmit={handleAdd} className="space-y-3">
                <div>
                  <label htmlFor="pj-title" className="block text-xs font-semibold text-[#10283F]">
                    Project Title
                  </label>
                  <input
                    id="pj-title"
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Accessible Scholarship Finder"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="pj-stack" className="block text-xs font-semibold text-[#10283F]">
                    Tech Stack / Tools
                  </label>
                  <input
                    id="pj-stack"
                    type="text"
                    value={techStack}
                    onChange={(e) => setTechStack(e.target.value)}
                    placeholder="Next.js, Tailwind CSS, SQL"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="pj-link" className="block text-xs font-semibold text-[#10283F]">
                    Repository / Demo URL
                  </label>
                  <input
                    id="pj-link"
                    type="url"
                    value={link}
                    onChange={(e) => setLink(e.target.value)}
                    placeholder="https://github.com/..."
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="pj-desc" className="block text-xs font-semibold text-[#10283F]">
                    Summary & Outcome
                  </label>
                  <textarea
                    id="pj-desc"
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#215ABD] px-4 py-2 text-xs font-semibold text-white"
                >
                  <Plus className="h-4 w-4" /> Add to Portfolio
                </button>
              </form>
            </DashboardCard>
          </div>
        </div>
      </div>
    </StudentShell>
  );
}
