import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/services/authz-service";
import { handleApiError } from "@/lib/services/errors";
import {
  createCompetitionRecord,
  getOrganiserWorkspace,
  scoreCompetitionTeam,
} from "@/lib/services/portals-service";

const CreateCompSchema = z.object({
  title: z.string().trim().min(3).max(160),
  theme: z.string().trim().min(3).max(200),
  mode: z.enum(["Online", "Hybrid", "In-Person"]),
  deadline: z.string().trim().min(4).max(40),
  teamSizeLimit: z.string().trim().min(2).max(60),
});

const ScoreTeamSchema = z.object({
  teamId: z.string().min(1),
  rubricScore: z.number().int().min(0).max(100),
  rankNote: z.string().trim().max(240).default(""),
});

export async function GET() {
  try {
    await requireRole(["organiser"], "/api/organiser");
    const data = await getOrganiserWorkspace();
    return NextResponse.json({ ok: true, ...data });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireRole(["organiser"], "/api/organiser");
    const json = await request.json();
    const parsed = CreateCompSchema.parse(json);
    const created = await createCompetitionRecord(user.id, parsed);
    return NextResponse.json({ ok: true, competition: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await requireRole(["organiser"], "/api/organiser");
    const json = await request.json();
    const parsed = ScoreTeamSchema.parse(json);
    const result = await scoreCompetitionTeam(
      user.id,
      parsed.teamId,
      parsed.rubricScore,
      parsed.rankNote
    );
    return NextResponse.json({ ok: true, team: result });
  } catch (err) {
    return handleApiError(err);
  }
}
