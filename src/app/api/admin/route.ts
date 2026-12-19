import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/services/authz-service";
import { handleApiError } from "@/lib/services/errors";
import {
  adminAssignUserRole,
  adminModerateCompetition,
  adminModerateOpportunity,
  adminVerifyCollege,
  adminVerifyOrganisation,
  getAdminWorkspace,
} from "@/lib/services/portals-service";
import { UserRoleSchema } from "@/lib/services/validation";

const AdminActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("assign_role"),
    profileId: z.string().min(1),
    role: UserRoleSchema,
  }),
  z.object({
    action: z.literal("verify_org"),
    orgId: z.string().min(1),
    status: z.enum(["Approved", "Verified", "Flagged"]),
  }),
  z.object({
    action: z.literal("moderate_opportunity"),
    opportunityId: z.string().min(1),
    moderationStatus: z.enum(["approved", "flagged"]),
  }),
  z.object({
    action: z.literal("moderate_competition"),
    competitionId: z.string().min(1),
    moderationStatus: z.enum(["approved", "pending"]),
  }),
  z.object({
    action: z.literal("verify_college"),
    collegeId: z.string().min(1),
    status: z.enum(["verified", "rejected", "pending"]),
  }),
]);

export async function GET() {
  try {
    await requireRole(["admin"], "/api/admin");
    const data = await getAdminWorkspace();
    return NextResponse.json({ ok: true, ...data });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: Request) {
  try {
    const admin = await requireRole(["admin"], "/api/admin");
    const json = await request.json();
    const parsed = AdminActionSchema.parse(json);

    if (parsed.action === "assign_role") {
      const res = await adminAssignUserRole(admin.id, parsed.profileId, parsed.role);
      return NextResponse.json({ ok: true, ...res });
    }
    if (parsed.action === "verify_org") {
      const res = await adminVerifyOrganisation(admin.id, parsed.orgId, parsed.status);
      return NextResponse.json({ ok: true, ...res });
    }
    if (parsed.action === "moderate_opportunity") {
      const res = await adminModerateOpportunity(
        admin.id,
        parsed.opportunityId,
        parsed.moderationStatus
      );
      return NextResponse.json({ ok: true, ...res });
    }
    if (parsed.action === "moderate_competition") {
      const res = await adminModerateCompetition(
        admin.id,
        parsed.competitionId,
        parsed.moderationStatus
      );
      return NextResponse.json({ ok: true, ...res });
    }
    const res = await adminVerifyCollege(admin.id, parsed.collegeId, parsed.status);
    return NextResponse.json({ ok: true, ...res });
  } catch (err) {
    return handleApiError(err);
  }
}
