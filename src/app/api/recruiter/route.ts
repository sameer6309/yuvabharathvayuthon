import { NextResponse } from "next/server";
import { requireRole } from "@/lib/services/authz-service";
import { handleApiError } from "@/lib/services/errors";
import { getRecruiterWorkspace } from "@/lib/services/portals-service";
import { updateApplicationStatusByActor } from "@/lib/services/opportunity-service";
import { ApplicationPatchSchema } from "@/lib/services/validation";

export async function GET() {
  try {
    const user = await requireRole(["recruiter"], "/api/recruiter");
    const data = await getRecruiterWorkspace(user.id);
    return NextResponse.json({ ok: true, ...data });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await requireRole(["recruiter"], "/api/recruiter");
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
