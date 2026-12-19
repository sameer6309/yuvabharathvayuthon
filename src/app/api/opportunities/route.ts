import { NextResponse } from "next/server";
import { z } from "zod";
import { getServerSession } from "@/lib/server-auth";
import { requireRole } from "@/lib/services/authz-service";
import { handleApiError } from "@/lib/services/errors";
import {
  createOpportunityRecord,
  listOpportunities,
  listSavedOpportunityIds,
  toggleSavedOpportunity,
} from "@/lib/services/opportunity-service";
import {
  CreateOpportunitySchema,
  OpportunityCategorySchema,
} from "@/lib/services/validation";

const SaveToggleSchema = z.object({
  action: z.literal("toggle_save"),
  opportunityId: z.string().min(1),
});

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const rawCat = searchParams.get("category");
    const category =
      rawCat && rawCat !== "all" ? OpportunityCategorySchema.parse(rawCat) : undefined;
    const location = searchParams.get("location") || undefined;
    const mode = searchParams.get("mode") || undefined;
    const eligibility = searchParams.get("eligibility") || undefined;
    const search = searchParams.get("search") || undefined;

    const session = await getServerSession();
    const includeUnapproved =
      session.authenticated &&
      ["admin", "recruiter", "organiser", "college"].includes(session.user.role);

    const opportunities = await listOpportunities({
      category,
      location,
      mode,
      eligibility,
      search,
      includeUnapproved,
    });

    const savedIds =
      session.authenticated && session.user.role === "student"
        ? await listSavedOpportunityIds(session.user.id)
        : [];

    return NextResponse.json({
      ok: true,
      opportunities,
      savedIds,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireRole(
      ["recruiter", "organiser", "college", "government", "admin"],
      "/api/opportunities"
    );
    const json = await request.json();
    const parsed = CreateOpportunitySchema.parse(json);
    const created = await createOpportunityRecord(
      { id: user.id, role: user.role, organisation: user.organisation },
      parsed
    );
    return NextResponse.json({ ok: true, opportunity: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await requireRole(["student"], "/api/opportunities");
    const json = await request.json();
    const parsed = SaveToggleSchema.parse(json);
    const result = await toggleSavedOpportunity(user.id, parsed.opportunityId);
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return handleApiError(err);
  }
}
