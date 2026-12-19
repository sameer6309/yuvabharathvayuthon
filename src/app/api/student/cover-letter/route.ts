import { NextResponse } from "next/server";
import { z } from "zod";
import { execute, newId, queryAll, queryOne } from "@/lib/db";
import { requireRole } from "@/lib/services/authz-service";
import { recordAuditLog } from "@/lib/services/audit-service";
import { handleApiError, NotFoundError } from "@/lib/services/errors";
import { getStudentResume, listStudentSkills } from "@/lib/services/student-service";

const GenerateLetterSchema = z.object({
  action: z.literal("generate"),
  opportunityId: z.string().optional(),
  companyName: z.string().trim().min(2).max(160),
  jobRole: z.string().trim().min(2).max(160),
  jobDescription: z.string().trim().max(4000).default(""),
  template: z.enum(["formal", "modern", "concise"]).default("formal"),
  selectedSkills: z.array(z.string()).default([]),
});

const SaveLetterSchema = z.object({
  action: z.literal("save"),
  id: z.string().optional(),
  opportunityId: z.string().optional(),
  companyName: z.string().trim().min(2).max(160),
  jobRole: z.string().trim().min(2).max(160),
  jobDescription: z.string().trim().max(4000).default(""),
  template: z.enum(["formal", "modern", "concise"]).default("formal"),
  content: z.string().trim().min(20).max(8000),
});

function buildCoverLetter(params: {
  name: string;
  email: string;
  phone: string;
  location: string;
  companyName: string;
  jobRole: string;
  jobDescription: string;
  template: "formal" | "modern" | "concise";
  matchedSkills: string[];
  educationLine: string;
  projectLine: string;
  experienceLine: string;
}): string {
  const today = new Date().toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const skillsText =
    params.matchedSkills.length > 0
      ? params.matchedSkills.slice(0, 6).join(", ")
      : "relevant technical and problem-solving skills";

  const headerLines = [
    params.name || "Applicant Name",
    [params.location, params.email, params.phone].filter(Boolean).join(" | "),
    "",
    today,
    "",
    `Hiring Manager`,
    params.companyName,
    "",
    `Subject: Application for ${params.jobRole}`,
    "",
  ].join("\n");

  const bodyParts: string[] = [];
  if (params.template === "concise") {
    bodyParts.push(
      `Dear Hiring Manager,`,
      ``,
      `I am writing to apply for the ${params.jobRole} role at ${params.companyName}. ${
        params.educationLine ? `As ${params.educationLine}, ` : ""
      }I bring hands-on familiarity with ${skillsText}.`,
      params.projectLine ? `\n${params.projectLine}` : "",
      params.experienceLine ? `\n${params.experienceLine}` : "",
      ``,
      `I would welcome the opportunity to discuss how my verified coursework and project experience can support your team. Thank you for your time and consideration.`,
      ``,
      `Sincerely,`,
      params.name || "Applicant Name"
    );
  } else if (params.template === "modern") {
    bodyParts.push(
      `Hello ${params.companyName} Hiring Team,`,
      ``,
      `I am excited to apply for the ${params.jobRole} position at ${params.companyName}. My background combines ${
        params.educationLine || "academic training"
      } with practical work across ${skillsText}.`,
      params.projectLine ? `\nSelected Project Highlight:\n${params.projectLine}` : "",
      params.experienceLine ? `\nExperience Highlight:\n${params.experienceLine}` : "",
      params.jobDescription
        ? `\nAfter reviewing the role requirements, I am particularly motivated to contribute where ${skillsText} can deliver reliable, user-focused outcomes.`
        : "",
      ``,
      `Thank you for considering my application. I look forward to hearing from you.`,
      ``,
      `Best regards,`,
      params.name || "Applicant Name"
    );
  } else {
    bodyParts.push(
      `Dear Hiring Manager,`,
      ``,
      `I am writing to express my strong interest in the ${params.jobRole} opportunity at ${params.companyName}. ${
        params.educationLine ? `I am currently / recently ${params.educationLine}. ` : ""
      }My practical strengths align with this role across ${skillsText}.`,
      params.projectLine ? `\n${params.projectLine}` : "",
      params.experienceLine ? `\n${params.experienceLine}` : "",
      ``,
      `I value disciplined engineering, clear documentation, and continuous learning, and I would be glad to bring this mindset to ${params.companyName}. Please find my resume attached for your review.`,
      ``,
      `Thank you for your time and consideration.`,
      ``,
      `Yours sincerely,`,
      params.name || "Applicant Name"
    );
  }

  return `${headerLines}${bodyParts.filter((line) => line !== undefined).join("\n").replace(/\n{3,}/g, "\n\n")}`;
}

export async function GET() {
  try {
    const user = await requireRole(["student"], "/api/student/cover-letter");
    const rows = await queryAll<{
      id: string;
      opportunity_id: string | null;
      company_name: string;
      job_role: string;
      template: "formal" | "modern" | "concise";
      job_description: string;
      content: string;
      created_at: string;
      updated_at: string;
    }>(
      `SELECT * FROM cover_letters WHERE student_id = ? ORDER BY updated_at DESC`,
      [user.id]
    );
    return NextResponse.json({
      ok: true,
      letters: rows.map((r) => ({
        id: r.id,
        opportunityId: r.opportunity_id,
        companyName: r.company_name,
        jobRole: r.job_role,
        template: r.template,
        jobDescription: r.job_description,
        content: r.content,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireRole(["student"], "/api/student/cover-letter");
    const json = await request.json();

    if (json?.action === "generate") {
      const parsed = GenerateLetterSchema.parse(json);
      const [resume, skills] = await Promise.all([
        getStudentResume(user.id),
        listStudentSkills(user.id),
      ]);

      const availableSkills = Array.from(
        new Set([
          ...parsed.selectedSkills,
          ...resume.skills.map((s) => s.replace(/\s*\([^)]*\)\s*/g, "").trim()),
          ...skills.map((s) => s.name),
        ].filter(Boolean))
      );

      const jdLower = parsed.jobDescription.toLowerCase();
      const matchedSkills = jdLower
        ? [
            ...availableSkills.filter((sk) =>
              jdLower.includes(sk.toLowerCase().split(" ")[0])
            ),
            ...availableSkills,
          ]
        : availableSkills;

      const uniqueMatched = Array.from(new Set(matchedSkills)).slice(0, 8);
      const primaryEdu = resume.education[0];
      const primaryProj = resume.projects[0];
      const primaryExp = resume.experience[0];

      // Strictly use REAL resume records — never invent missing degrees, projects, or experience
      const educationLine = primaryEdu
        ? `${primaryEdu.degree}${primaryEdu.institution ? ` at ${primaryEdu.institution}` : ""}${
            primaryEdu.year ? ` (${primaryEdu.year})` : ""
          }`
        : "";
      const projectLine = primaryProj
        ? `In my project "${primaryProj.title}"${
            primaryProj.techStack ? ` (${primaryProj.techStack})` : ""
          }, ${primaryProj.description}`
        : "";
      const experienceLine = primaryExp
        ? `Previously, as ${primaryExp.role}${
            primaryExp.organisation ? ` at ${primaryExp.organisation}` : ""
          }${primaryExp.duration ? ` (${primaryExp.duration})` : ""}, ${primaryExp.highlights}`
        : "";

      const content = buildCoverLetter({
        name: resume.fullName || user.name,
        email: resume.email || user.email,
        phone: resume.phone || "",
        location: resume.location || "",
        companyName: parsed.companyName,
        jobRole: parsed.jobRole,
        jobDescription: parsed.jobDescription,
        template: parsed.template,
        matchedSkills: uniqueMatched,
        educationLine,
        projectLine,
        experienceLine,
      });

      return NextResponse.json({
        ok: true,
        content,
        matchedSkills: uniqueMatched,
      });
    }

    const parsed = SaveLetterSchema.parse(json);
    const id = parsed.id || newId("cl");
    await execute(
      `INSERT INTO cover_letters
       (id, student_id, opportunity_id, company_name, job_role, template, job_description, content, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
       ON CONFLICT(id) DO UPDATE SET
        company_name = excluded.company_name,
        job_role = excluded.job_role,
        template = excluded.template,
        job_description = excluded.job_description,
        content = excluded.content,
        updated_at = datetime('now')`,
      [
        id,
        user.id,
        parsed.opportunityId || null,
        parsed.companyName,
        parsed.jobRole,
        parsed.template,
        parsed.jobDescription,
        parsed.content,
      ]
    );

    await recordAuditLog({
      actorId: user.id,
      actorRole: "student",
      action: "COVER_LETTER_SAVED",
      resource: `${parsed.companyName} — ${parsed.jobRole}`,
      outcome: "Allowed",
    });

    return NextResponse.json({ ok: true, id });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await requireRole(["student"], "/api/student/cover-letter");
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id")?.trim();
    if (!id) throw new NotFoundError("Cover letter ID required.");
    const existing = await queryOne<{ id: string }>(
      `SELECT id FROM cover_letters WHERE id = ? AND student_id = ?`,
      [id, user.id]
    );
    if (!existing) throw new NotFoundError("Cover letter not found.");
    await execute(`DELETE FROM cover_letters WHERE id = ? AND student_id = ?`, [id, user.id]);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
