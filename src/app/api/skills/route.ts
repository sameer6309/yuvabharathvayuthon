import { NextResponse } from "next/server";
import { requireRole } from "@/lib/services/authz-service";
import { handleApiError, ValidationError } from "@/lib/services/errors";
import {
  addSelfReportedSkill,
  deleteSelfReportedSkill,
  listStudentSkills,
} from "@/lib/services/student-service";
import { AddSkillInputSchema } from "@/lib/services/validation";

export async function GET() {
  try {
    const user = await requireRole(["student"], "/api/skills");
    const skills = await listStudentSkills(user.id);
    return NextResponse.json({ ok: true, skills });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireRole(["student"], "/api/skills");
    const json = await request.json();
    const parsed = AddSkillInputSchema.parse(json);
    const skill = await addSelfReportedSkill(user.id, parsed);
    return NextResponse.json({ ok: true, skill }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await requireRole(["student"], "/api/skills");
    const { searchParams } = new URL(request.url);
    const skillId = searchParams.get("id");
    if (!skillId) throw new ValidationError("Skill id query parameter is required.");
    await deleteSelfReportedSkill(user.id, skillId);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
