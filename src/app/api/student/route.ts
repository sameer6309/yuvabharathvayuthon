import { NextResponse } from "next/server";
import { requireRole } from "@/lib/services/authz-service";
import { handleApiError } from "@/lib/services/errors";
import {
  getDigitalTwinSnapshot,
  getStudentPrivacy,
  getStudentProfile,
  getStudentResume,
  listRubricsAndAssessments,
  listStudentSkills,
  listTasksAndSubmissions,
  saveStudentResume,
  updateStudentPrivacy,
} from "@/lib/services/student-service";
import {
  listApplicationsForStudent,
  listOpportunities,
  listSavedOpportunityIds,
} from "@/lib/services/opportunity-service";
import { listNotificationsForUser } from "@/lib/services/notification-service";
import { getResumeUploadMetadata } from "@/lib/services/resume-storage-service";
import { PrivacySharesPatchSchema, ResumeSaveSchema } from "@/lib/services/validation";
import type { ResumeData } from "@/types/yuva";

export async function GET() {
  try {
    const user = await requireRole(["student"], "/api/student");
    const [
      profile,
      skills,
      taskData,
      assessData,
      resume,
      resumeUpload,
      privacy,
      savedIds,
      applications,
      opportunities,
      notifications,
      digitalTwin,
    ] = await Promise.all([
      getStudentProfile(user.id),
      listStudentSkills(user.id),
      listTasksAndSubmissions(user.id),
      listRubricsAndAssessments(user.id),
      getStudentResume(user.id),
      getResumeUploadMetadata(user.id),
      getStudentPrivacy(user.id),
      listSavedOpportunityIds(user.id),
      listApplicationsForStudent(user.id),
      listOpportunities(),
      listNotificationsForUser(user.id, "student"),
      getDigitalTwinSnapshot(user.id),
    ]);

    return NextResponse.json({
      ok: true,
      profile,
      skills,
      tasks: taskData.tasks,
      submissions: taskData.submissions,
      rubrics: assessData.rubrics,
      assessments: assessData.assessments,
      resume,
      resumeUpload,
      privacy,
      savedOpportunityIds: savedIds,
      applications,
      opportunities,
      notifications,
      digitalTwin,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(request: Request) {
  try {
    const user = await requireRole(["student"], "/api/student");
    const json = await request.json();
    const parsed = ResumeSaveSchema.parse(json) as unknown as ResumeData;
    const saved = await saveStudentResume(user.id, parsed);
    return NextResponse.json({ ok: true, resume: saved });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await requireRole(["student"], "/api/student");
    const json = await request.json();
    const parsed = PrivacySharesPatchSchema.parse(json);
    const privacy = await updateStudentPrivacy(user.id, parsed);
    return NextResponse.json({ ok: true, privacy });
  } catch (err) {
    return handleApiError(err);
  }
}
