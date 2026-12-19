import { NextResponse } from "next/server";
import { z } from "zod";
import { execute, newId, queryOne } from "@/lib/db";
import { requireRole } from "@/lib/services/authz-service";
import { recordAuditLog } from "@/lib/services/audit-service";
import { handleApiError } from "@/lib/services/errors";
import { getStudentResume } from "@/lib/services/student-service";

const PortfolioSaveSchema = z.object({
  template: z.enum(["modern", "minimal", "executive"]).default("modern"),
  isPublished: z.boolean().default(false),
  selectedProjectIds: z.array(z.string()).default([]),
  config: z.object({
    fullName: z.string().trim().max(120).default(""),
    headline: z.string().trim().max(200).default(""),
    aboutMe: z.string().trim().max(2000).default(""),
    skills: z.array(z.string().trim().max(80)).default([]),
    education: z
      .array(
        z.object({
          institution: z.string().trim().max(200),
          degree: z.string().trim().max(200),
          year: z.string().trim().max(40),
        })
      )
      .default([]),
    certifications: z
      .array(
        z.object({
          name: z.string().trim().max(200),
          issuer: z.string().trim().max(160),
          year: z.string().trim().max(40),
        })
      )
      .default([]),
    email: z.string().trim().max(160).default(""),
    location: z.string().trim().max(120).default(""),
    github: z.string().trim().max(240).default(""),
    linkedin: z.string().trim().max(240).default(""),
  }),
});

function buildSlug(name: string, studentId: string): string {
  const base = (name || "student")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
  const suffix = studentId.replace(/[^a-z0-9]/gi, "").slice(-6).toLowerCase();
  return `${base || "portfolio"}-${suffix}`;
}

export async function GET() {
  try {
    const user = await requireRole(["student"], "/api/student/portfolio");
    const [row, resume] = await Promise.all([
      queryOne<{
        id: string;
        slug: string;
        template: "modern" | "minimal" | "executive";
        is_published: number;
        selected_project_ids_json: string;
        config_json: string;
        updated_at: string;
      }>(`SELECT * FROM student_portfolios WHERE student_id = ?`, [user.id]),
      getStudentResume(user.id),
    ]);

    if (!row) {
      return NextResponse.json({
        ok: true,
        portfolio: {
          slug: buildSlug(resume.fullName || user.name, user.id),
          template: "modern",
          isPublished: false,
          selectedProjectIds: resume.projects.map((p) => p.id),
          config: {
            fullName: resume.fullName || user.name,
            headline: resume.headline || "",
            aboutMe: resume.summary || "",
            skills: resume.skills.map((s) => s.replace(/\s*\([^)]*\)\s*/g, "").trim()).filter(Boolean),
            education: resume.education.map((e) => ({
              institution: e.institution,
              degree: e.degree,
              year: e.year,
            })),
            certifications: resume.certifications.map((c) => ({
              name: c.name,
              issuer: c.issuer,
              year: c.year,
            })),
            email: resume.email || user.email,
            location: resume.location || "",
            github: resume.github || "",
            linkedin: resume.linkedin || "",
          },
          updatedAt: null,
        },
        availableProjects: resume.projects,
      });
    }

    return NextResponse.json({
      ok: true,
      portfolio: {
        id: row.id,
        slug: row.slug,
        template: row.template,
        isPublished: row.is_published === 1,
        selectedProjectIds: JSON.parse(row.selected_project_ids_json || "[]"),
        config: JSON.parse(row.config_json || "{}"),
        updatedAt: row.updated_at,
      },
      availableProjects: resume.projects,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(request: Request) {
  try {
    const user = await requireRole(["student"], "/api/student/portfolio");
    const json = await request.json();
    const parsed = PortfolioSaveSchema.parse(json);

    const existing = await queryOne<{ id: string; slug: string }>(
      `SELECT id, slug FROM student_portfolios WHERE student_id = ?`,
      [user.id]
    );
    const id = existing?.id || newId("pf");
    const slug = existing?.slug || buildSlug(parsed.config.fullName || user.name, user.id);

    await execute(
      `INSERT INTO student_portfolios
       (id, student_id, slug, template, is_published, selected_project_ids_json, config_json, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))
       ON CONFLICT(student_id) DO UPDATE SET
        template = excluded.template,
        is_published = excluded.is_published,
        selected_project_ids_json = excluded.selected_project_ids_json,
        config_json = excluded.config_json,
        updated_at = datetime('now')`,
      [
        id,
        user.id,
        slug,
        parsed.template,
        parsed.isPublished ? 1 : 0,
        JSON.stringify(parsed.selectedProjectIds),
        JSON.stringify(parsed.config),
      ]
    );

    await recordAuditLog({
      actorId: user.id,
      actorRole: "student",
      action: parsed.isPublished ? "PORTFOLIO_PUBLISHED" : "PORTFOLIO_SAVED",
      resource: `slug=${slug},template=${parsed.template}`,
      outcome: "Allowed",
    });

    return NextResponse.json({
      ok: true,
      portfolio: {
        id,
        slug,
        template: parsed.template,
        isPublished: parsed.isPublished,
        selectedProjectIds: parsed.selectedProjectIds,
        config: parsed.config,
        publicUrl: `/portfolio/${slug}`,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
