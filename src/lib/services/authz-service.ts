import { getServerSession } from "@/lib/server-auth";
import type { AuthUser, UserRole } from "@/types/yuva";
import { ForbiddenError, UnauthorizedError } from "./errors";
import { recordAuditLog } from "./audit-service";

export async function requireAuth(): Promise<AuthUser> {
  const session = await getServerSession();
  if (!session.authenticated) {
    throw new UnauthorizedError(
      session.reason === "expired"
        ? "Session expired. Please sign in again."
        : "Authentication required."
    );
  }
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
