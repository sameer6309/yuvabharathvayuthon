import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/services/authz-service";
import { handleApiError } from "@/lib/services/errors";
import {
  assignMentorInCollege,
  createTrainingProgrammeRecord,
  getCollegeWorkspace,
} from "@/lib/services/portals-service";

const CreateProgrammeSchema = z.object({
  title: z.string().trim().min(3).max(160),
  provider: z.string().trim().min(2).max(120).default("Campus Skill Cell"),
  district: z.string().trim().min(2).max(80),
  enrolledCount: z.number().int().min(1).max(10000),
});

const AssignMentorSchema = z.object({
  studentId: z.string().min(1),
  mentorId: z.string().min(1),
});

export async function GET() {
  try {
    await requireRole(["college"], "/api/college");
    const data = await getCollegeWorkspace();
    return NextResponse.json({ ok: true, ...data });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireRole(["college"], "/api/college");
    const json = await request.json();
    const parsed = CreateProgrammeSchema.parse(json);
    const programme = await createTrainingProgrammeRecord(user.id, user.role, parsed);
    return NextResponse.json({ ok: true, programme }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await requireRole(["college"], "/api/college");
    const json = await request.json();
    const parsed = AssignMentorSchema.parse(json);
    const assignment = await assignMentorInCollege(user.id, parsed.studentId, parsed.mentorId);
    return NextResponse.json({ ok: true, assignment });
  } catch (err) {
    return handleApiError(err);
  }
}
