import { NextResponse } from "next/server";
import { z } from "zod";
import { execute, newId, queryOne } from "@/lib/db";
import { requireRole } from "@/lib/services/authz-service";
import { recordAuditLog } from "@/lib/services/audit-service";
import { handleApiError } from "@/lib/services/errors";
import { listOpportunities } from "@/lib/services/opportunity-service";
import {
  getStudentProfile,
  getStudentResume,
  listStudentSkills,
} from "@/lib/services/student-service";
import { analyzeResumeSkillGap } from "@/lib/resume-skill-gap";
import type { ResumeSkillGapAnalysis } from "@/types/yuva";

const ProgressPatchSchema = z.object({
  completedStepIds: z.array(z.string().trim().min(1).max(160)),
});

async function loadSavedAnalysis(studentId: string): Promise<{
  analysis: ResumeSkillGapAnalysis | null;
  completedStepIds: string[];
}> {
  const row = await queryOne<{
    analysis_json: string | null;
    roadmap_progress_json: string | null;
  }>(
    `SELECT analysis_json, roadmap_progress_json FROM resumes WHERE student_id = ?`,
    [studentId]
  );

  let completedStepIds: string[] = [];
  if (row?.roadmap_progress_json) {
    try {
      const parsed = JSON.parse(row.roadmap_progress_json);
      if (Array.isArray(parsed)) completedStepIds = parsed.map(String);
    } catch {
      completedStepIds = [];
    }
  }

  let analysis: ResumeSkillGapAnalysis | null = null;
  if (row?.analysis_json) {
    try {
      analysis = JSON.parse(row.analysis_json) as ResumeSkillGapAnalysis;
      analysis.completedStepIds = completedStepIds;
    } catch {
      analysis = null;
    }
  }

  return { analysis, completedStepIds };
}

export async function GET() {
  try {
    const user = await requireRole(["student"], "/api/student/resume-analyze");
    const { analysis } = await loadSavedAnalysis(user.id);
    return NextResponse.json({ ok: true, analysis });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST() {
  try {
    const user = await requireRole(["student"], "/api/student/resume-analyze");

    const [profile, resume, skills, opportunities, rawResumeRow, saved] = await Promise.all([
      getStudentProfile(user.id),
      getStudentResume(user.id),
      listStudentSkills(user.id),
      listOpportunities(),
      queryOne<{ extracted_text: string | null }>(
        `SELECT extracted_text FROM resumes WHERE student_id = ?`,
        [user.id]
      ),
      loadSavedAnalysis(user.id),
    ]);

    const analysis = analyzeResumeSkillGap({
      careerGoal: profile.careerGoal,
      resumeSkills: resume.skills,
      resumeRawText: rawResumeRow?.extracted_text || "",
      profileSkills: skills,
      opportunities,
      existingCompletedStepIds: saved.completedStepIds,
    });

    // Ensure a resumes row exists so brand-new Supabase students persist analysis & roadmap progress
    await execute(
      `INSERT OR IGNORE INTO resumes
       (id, student_id, full_name, email, analysis_json, roadmap_progress_json, analyzed_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))`,
      [
        newId("res"),
        user.id,
        resume.fullName || user.name,
        resume.email || user.email,
        JSON.stringify(analysis),
        JSON.stringify(analysis.completedStepIds),
        analysis.analyzedAt,
      ]
    );

    await execute(
      `UPDATE resumes
       SET analysis_json = ?, roadmap_progress_json = ?, analyzed_at = ?, updated_at = datetime('now')
       WHERE student_id = ?`,
      [
        JSON.stringify(analysis),
        JSON.stringify(analysis.completedStepIds),
        analysis.analyzedAt,
        user.id,
      ]
    );

    await recordAuditLog({
      actorId: user.id,
      actorRole: "student",
      action: "RESUME_SKILL_GAP_ANALYZED",
      resource: `goal=${profile.careerGoal},missing=${analysis.skillsMissing.length},readiness=${analysis.readinessPercent}%`,
      outcome: "Allowed",
    });

    return NextResponse.json({ ok: true, analysis });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await requireRole(["student"], "/api/student/resume-analyze");
    const json = await request.json();
    const parsed = ProgressPatchSchema.parse(json);

    await execute(
      `UPDATE resumes
       SET roadmap_progress_json = ?, updated_at = datetime('now')
       WHERE student_id = ?`,
      [JSON.stringify(parsed.completedStepIds), user.id]
    );

    const { analysis } = await loadSavedAnalysis(user.id);
    return NextResponse.json({
      ok: true,
      completedStepIds: parsed.completedStepIds,
      analysis,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
