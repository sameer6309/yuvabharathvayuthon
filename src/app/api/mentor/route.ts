import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/services/authz-service";
import { handleApiError } from "@/lib/services/errors";
import {
  getMentorWorkspace,
  mentorAssignTask,
  mentorReviewSubmission,
} from "@/lib/services/portals-service";

const MentorActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("assign_task"),
    title: z.string().trim().min(3).max(160),
    skillTarget: z.string().trim().min(2).max(100),
    difficulty: z.enum(["Beginner", "Intermediate", "Advanced"]).default("Intermediate"),
    description: z.string().trim().min(10).max(1500),
    targetStudentId: z.string().optional(),
  }),
  z.object({
    action: z.literal("review_submission"),
    submissionId: z.string().min(1),
    comment: z.string().trim().min(3).max(1500),
    score: z.number().int().min(0).max(100),
    verifySkill: z.boolean().default(false),
  }),
]);

export async function GET() {
  try {
    const user = await requireRole(["mentor"], "/api/mentor");
    const data = await getMentorWorkspace(user.id);
    return NextResponse.json({ ok: true, ...data });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireRole(["mentor"], "/api/mentor");
    const json = await request.json();
    const parsed = MentorActionSchema.parse(json);

    if (parsed.action === "assign_task") {
      const task = await mentorAssignTask(user.id, parsed);
      return NextResponse.json({ ok: true, task }, { status: 201 });
    }

    const review = await mentorReviewSubmission(user.id, parsed);
    return NextResponse.json({ ok: true, review });
  } catch (err) {
    return handleApiError(err);
  }
}
