import React from "react";
import { notFound } from "next/navigation";
import { ExternalLink, FolderGit2 } from "lucide-react";
import { queryOne } from "@/lib/db";
import { getStudentResume } from "@/lib/services/student-service";

export const dynamic = "force-dynamic";

export default async function PublicPortfolioPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const row = await queryOne<{
    student_id: string;
    template: "modern" | "minimal" | "executive";
    is_published: number;
    selected_project_ids_json: string;
    config_json: string;
  }>(`SELECT * FROM student_portfolios WHERE slug = ? AND is_published = 1`, [slug]);

  if (!row) notFound();

  const resume = await getStudentResume(row.student_id);
  const selectedIds = new Set<string>(JSON.parse(row.selected_project_ids_json || "[]"));
  const projects = resume.projects.filter((p) => selectedIds.has(p.id));
  const config = JSON.parse(row.config_json || "{}") as {
    fullName?: string;
    headline?: string;
    aboutMe?: string;
    skills?: string[];
    education?: Array<{ institution: string; degree: string; year: string }>;
    certifications?: Array<{ name: string; issuer: string; year: string }>;
    email?: string;
    location?: string;
    github?: string;
    linkedin?: string;
  };

  return (
    <main className="min-h-screen bg-[#F5F8FC] py-10 px-4">
      <div className="mx-auto max-w-4xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <header
          className={`p-8 text-white ${
            row.template === "executive"
              ? "bg-[#00796B]"
              : row.template === "minimal"
              ? "bg-[#10283F]"
              : "bg-gradient-to-r from-[#10283F] to-[#215ABD]"
          }`}
        >
          <h1 className="text-3xl font-bold">{config.fullName}</h1>
          <p className="mt-1 text-base opacity-90">{config.headline}</p>
          <p className="mt-2 text-xs opacity-80">
            {[config.location, config.email].filter(Boolean).join(" • ")}
          </p>
        </header>

        <div className="p-8 space-y-8 text-sm">
          {config.aboutMe && (
            <section>
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#215ABD]">About Me</h2>
              <p className="mt-2 leading-relaxed text-slate-700">{config.aboutMe}</p>
            </section>
          )}

          {config.skills && config.skills.length > 0 && (
            <section>
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#215ABD]">Skills</h2>
              <div className="mt-2 flex flex-wrap gap-2">
                {config.skills.map((sk) => (
                  <span
                    key={sk}
                    className="rounded-full bg-[#215ABD]/10 px-3 py-1 text-xs font-semibold text-[#215ABD]"
                  >
                    {sk}
                  </span>
                ))}
              </div>
            </section>
          )}

          {projects.length > 0 && (
            <section>
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#215ABD]">Projects</h2>
              <div className="mt-3 grid gap-4 sm:grid-cols-2">
                {projects.map((p) => (
                  <article key={p.id} className="rounded-xl border border-slate-200 bg-[#F5F8FC] p-4">
                    <h3 className="inline-flex items-center gap-1.5 font-bold text-[#10283F]">
                      <FolderGit2 className="h-4 w-4 text-[#215ABD]" />
                      {p.title}
                    </h3>
                    <p className="mt-1 text-xs font-semibold text-[#00796B]">{p.techStack}</p>
                    <p className="mt-2 text-xs text-slate-700">{p.description}</p>
                    {p.link && (
                      <a
                        href={p.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#215ABD] hover:underline"
                      >
                        View Project <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </article>
                ))}
              </div>
            </section>
          )}

          {config.education && config.education.length > 0 && (
            <section>
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#215ABD]">Education</h2>
              <div className="mt-2 space-y-2">
                {config.education.map((e, i) => (
                  <div key={i} className="rounded-lg border border-slate-200 p-3 text-xs">
                    <p className="font-bold text-[#10283F]">{e.degree}</p>
                    <p className="text-slate-600">
                      {e.institution} • {e.year}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {config.certifications && config.certifications.length > 0 && (
            <section>
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#215ABD]">Certifications</h2>
              <div className="mt-2 space-y-2">
                {config.certifications.map((c, i) => (
                  <div key={i} className="rounded-lg border border-slate-200 p-3 text-xs">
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
    </main>
  );
}
