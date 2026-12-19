import { NextResponse } from "next/server";
import { requireRole } from "@/lib/services/authz-service";
import { handleApiError } from "@/lib/services/errors";
import {
  evaluatePracticalAssessment,
  listRubricsAndAssessments,
  requestAssessmentRetest,
  submitAssessmentAppeal,
} from "@/lib/services/student-service";
import { AssessmentActionSchema } from "@/lib/services/validation";

export async function GET() {
  try {
    const user = await requireRole(["student"], "/api/assessments");
    const data = await listRubricsAndAssessments(user.id);
    return NextResponse.json({ ok: true, ...data });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireRole(["student"], "/api/assessments");
    const json = await request.json();
    const parsed = AssessmentActionSchema.parse(json);

    if (parsed.action === "submit") {
      const result = await evaluatePracticalAssessment(user.id, parsed);
      return NextResponse.json({ ok: true, result }, { status: 201 });
    }
    if (parsed.action === "retest") {
      const result = await requestAssessmentRetest(user.id, parsed.assessmentResultId);
      return NextResponse.json({ ok: true, result });
    }
    const result = await submitAssessmentAppeal(user.id, parsed.assessmentResultId, parsed.reason);
    return NextResponse.json({ ok: true, result });
  } catch (err) {
    return handleApiError(err);
  }
}
