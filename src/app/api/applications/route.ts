import { NextResponse } from "next/server";
import { requireAuth, requireRole } from "@/lib/services/authz-service";
import { handleApiError } from "@/lib/services/errors";
import {
  createOrConfirmApplication,
  listApplicationsForStudent,
  updateApplicationStatusByActor,
} from "@/lib/services/opportunity-service";
import {
  ApplicationCreateSchema,
  ApplicationPatchSchema,
} from "@/lib/services/validation";

export async function GET() {
  try {
    const user = await requireRole(["student"], "/api/applications");
    const applications = await listApplicationsForStudent(user.id);
    return NextResponse.json({ ok: true, applications });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireRole(["student"], "/api/applications");
    const json = await request.json();
    const parsed = ApplicationCreateSchema.parse(json);
    const application = await createOrConfirmApplication(user.id, parsed);
    return NextResponse.json({ ok: true, application }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await requireAuth();
    const json = await request.json();
    const parsed = ApplicationPatchSchema.parse(json);
    const updated = await updateApplicationStatusByActor(
      { id: user.id, role: user.role },
      parsed
    );
    return NextResponse.json({ ok: true, application: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
