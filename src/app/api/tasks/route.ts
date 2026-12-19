import { NextResponse } from "next/server";
import { requireRole } from "@/lib/services/authz-service";
import { handleApiError } from "@/lib/services/errors";
import {
  listTasksAndSubmissions,
  submitTaskDeliverable,
} from "@/lib/services/student-service";
import { getCareerRecommendationsForStudent } from "@/lib/services/career-intelligence-service";
import { TaskSubmissionInputSchema } from "@/lib/services/validation";

export async function GET() {
  try {
    const user = await requireRole(["student"], "/api/tasks");
    const [taskData, guidance] = await Promise.all([
      listTasksAndSubmissions(user.id),
      getCareerRecommendationsForStudent(user.id),
    ]);
    return NextResponse.json({
      ok: true,
      tasks: taskData.tasks,
      submissions: taskData.submissions,
      recommendedWithReasons: guidance.recommendedTasks,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireRole(["student"], "/api/tasks");
    const json = await request.json();
    const parsed = TaskSubmissionInputSchema.parse(json);
    const submission = await submitTaskDeliverable(user.id, user.name, parsed);
    return NextResponse.json({ ok: true, submission }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
