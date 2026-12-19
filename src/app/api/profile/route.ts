import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/services/authz-service";
import { handleApiError } from "@/lib/services/errors";
import { getStudentProfile, updateStudentProfile } from "@/lib/services/student-service";
import { ProfilePatchSchema } from "@/lib/services/validation";

export async function GET() {
  try {
    const user = await requireAuth();
    const profile = await getStudentProfile(user.id);
    return NextResponse.json({ ok: true, profile });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await requireAuth();
    const json = await request.json();
    const parsed = ProfilePatchSchema.parse(json);
    const profile = await updateStudentProfile(user.id, parsed);
    return NextResponse.json({ ok: true, profile });
  } catch (err) {
    return handleApiError(err);
  }
}
