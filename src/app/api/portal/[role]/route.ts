import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/services/authz-service";
import { ForbiddenError, handleApiError, NotFoundError } from "@/lib/services/errors";
import { queryOne } from "@/lib/db";
import type { UserRole } from "@/types/yuva";

const VALID_ROLES: UserRole[] = [
  "student",
  "recruiter",
  "organiser",
  "college",
  "mentor",
  "government",
  "admin",
];

export async function GET(
  _request: Request,
  context: { params: Promise<{ role: string }> }
) {
  try {
    const { role } = await context.params;
    if (!VALID_ROLES.includes(role as UserRole)) {
      throw new NotFoundError("Unknown portal scope.");
    }

    const user = await requireAuth();
    if (user.role !== role) {
      throw new ForbiddenError(
        `Forbidden: ${user.role} accounts cannot access ${role} portal data.`
      );
    }

    if (role === "student") {
      let skillsCount = 0;
      let appsCount = 0;
      try {
        skillsCount = (await queryOne<{ c: number }>(`SELECT COUNT(*) AS c FROM student_skills WHERE student_id = ?`, [user.id]))?.c ?? 0;
        appsCount = (await queryOne<{ c: number }>(`SELECT COUNT(*) AS c FROM applications WHERE student_id = ?`, [user.id]))?.c ?? 0;
      } catch {
        // Non-fatal when local SQLite is unavailable on serverless hosts
      }
      return NextResponse.json({ ok: true, role, user, skillsCount, appsCount });
    }

    return NextResponse.json({ ok: true, role, user });
  } catch (err) {
    return handleApiError(err);
  }
}
