import { NextResponse } from "next/server";
import { requireRole } from "@/lib/services/authz-service";
import { handleApiError } from "@/lib/services/errors";
import { getGovernmentRegionalReport } from "@/lib/services/portals-service";

export async function GET() {
  try {
    const user = await requireRole(["government"], "/api/government");
    const data = await getGovernmentRegionalReport(user.id);
    return NextResponse.json({ ok: true, ...data });
  } catch (err) {
    return handleApiError(err);
  }
}
