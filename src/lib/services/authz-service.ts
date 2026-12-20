import { execute, newId, queryOne } from "@/lib/db";
import { getServerSession } from "@/lib/server-auth";
import type { AuthUser, UserRole } from "@/types/yuva";
import { ForbiddenError, UnauthorizedError } from "./errors";
import { recordAuditLog } from "./audit-service";

/**
 * Ensures an already server-authenticated user (e.g. a real Supabase Auth user whose UUID
 * only lives in hosted Supabase PostgreSQL) has a corresponding local workspace profile row
 * so domain services querying SQLite never fail with 404 or FOREIGN KEY errors.
 * Never stores passwords/hashes (cannot be used for password authentication).
 */
async function ensureWorkspaceProfileExists(user: AuthUser): Promise<void> {
  try {
    const existing = await queryOne<{ id: string }>(
      `SELECT id FROM profiles WHERE id = ? LIMIT 1`,
      [user.id]
    );
    if (existing) return;

    const emailConflict = await queryOne<{ id: string }>(
      `SELECT id FROM profiles WHERE LOWER(email) = LOWER(?) LIMIT 1`,
      [user.email]
    );
    if (emailConflict) return;

    const location = [user.district, user.state].filter(Boolean).join(", ");
    await execute(
      `INSERT OR IGNORE INTO profiles
       (id, email, name, mobile, password_salt, password_hash, bio, location, institution, district, state, approved, email_verified)
       VALUES (?, ?, ?, '', '', '', '', ?, ?, ?, ?, 1, 1)`,
      [
        user.id,
        user.email.toLowerCase(),
        user.name || user.email.split("@")[0],
        location,
        user.organisation || "",
        user.district || null,
        user.state || null,
      ]
    );

    await execute(
      `INSERT OR IGNORE INTO user_roles (id, profile_id, role, assigned_by)
       VALUES (?, ?, ?, 'session-sync')`,
      [newId("ur"), user.id, user.role]
    );

    if (user.role === "student") {
      await execute(
        `INSERT OR IGNORE INTO evidence_shares (id, student_id) VALUES (?, ?)`,
        [newId("es"), user.id]
      );
      await execute(
        `INSERT OR IGNORE INTO career_goals (id, student_id, goal_title, interest_area, is_active)
         VALUES (?, ?, 'Full-Stack Product Engineer', 'Civic & Public Digital Systems', 1)`,
        [newId("cg"), user.id]
      );
    } else if (user.role === "mentor") {
      await execute(
        `INSERT OR IGNORE INTO mentors (id, profile_id, expertise, organisation)
         VALUES (?, ?, 'General Career Guidance', ?)`,
        [newId("men"), user.id, user.organisation || "Mentor Guild"]
      );
    }
  } catch (err) {
    console.warn("[Authz] Workspace profile sync skipped:", {
      message: err instanceof Error ? err.message : String(err),
    });
  }
}

export async function requireAuth(): Promise<AuthUser> {
  const session = await getServerSession();
  if (!session.authenticated) {
    throw new UnauthorizedError(
      session.reason === "expired"
        ? "Session expired. Please sign in again."
        : "Authentication required."
    );
  }
  await ensureWorkspaceProfileExists(session.user);
  return session.user;
}

export async function requireRole(
  allowedRoles: UserRole[],
  auditResource?: string
): Promise<AuthUser> {
  const user = await requireAuth();
  if (!allowedRoles.includes(user.role)) {
    if (auditResource) {
      await recordAuditLog({
        actorId: user.id,
        actorRole: user.role,
        action: "UNAUTHORISED_ROLE_ACCESS",
        resource: auditResource,
        outcome: "Blocked",
      });
    }
    throw new ForbiddenError(
      `Forbidden: ${user.role} accounts cannot access this resource.`
    );
  }
  return user;
}

export async function requireOwnerOrRole(
  ownerId: string,
  allowedElevatedRoles: UserRole[] = ["admin"],
  auditResource?: string
): Promise<AuthUser> {
  const user = await requireAuth();
  if (user.id === ownerId || allowedElevatedRoles.includes(user.role)) {
    return user;
  }
  if (auditResource) {
    await recordAuditLog({
      actorId: user.id,
      actorRole: user.role,
      action: "UNAUTHORISED_RECORD_ACCESS",
      resource: auditResource,
      outcome: "Blocked",
    });
  }
  throw new ForbiddenError("Forbidden: you cannot access another user's private records.");
}
