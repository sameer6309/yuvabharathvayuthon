import { NextResponse } from "next/server";
import { requireRole } from "@/lib/services/authz-service";
import { handleApiError } from "@/lib/services/errors";
import { getCareerRecommendationsForStudent } from "@/lib/services/career-intelligence-service";
import { getDigitalTwinSnapshot, setStudentCareerGoal } from "@/lib/services/student-service";
import { CareerGoalInputSchema } from "@/lib/services/validation";

export async function GET(request: Request) {
  try {
    const user = await requireRole(["student"], "/api/career");
    const { searchParams } = new URL(request.url);
    const interest = searchParams.get("interest") || undefined;

    const [recommendations, digitalTwin] = await Promise.all([
      getCareerRecommendationsForStudent(user.id, interest),
      getDigitalTwinSnapshot(user.id),
    ]);

    return NextResponse.json({
      ok: true,
      recommendations,
      digitalTwin,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireRole(["student"], "/api/career");
    const json = await request.json();
    const parsed = CareerGoalInputSchema.parse(json);
    const updated = await setStudentCareerGoal(user.id, parsed.goalTitle, parsed.interestArea);
    return NextResponse.json({ ok: true, goal: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
