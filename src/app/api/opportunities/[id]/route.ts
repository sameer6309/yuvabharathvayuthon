import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/server-auth";
import { handleApiError, NotFoundError } from "@/lib/services/errors";
import { getOpportunityById } from "@/lib/services/opportunity-service";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const session = await getServerSession();
    const includeUnapproved =
      session.authenticated &&
      ["admin", "recruiter", "organiser", "college"].includes(session.user.role);

    const opportunity = await getOpportunityById(id, includeUnapproved);
    if (!opportunity) {
      throw new NotFoundError("Opportunity not found.");
    }

    return NextResponse.json({
      ok: true,
      opportunity,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
