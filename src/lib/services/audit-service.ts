import { execute, newId, queryAll } from "@/lib/db";
import type { AuditLogEntry, UserRole } from "@/types/yuva";

export async function recordAuditLog(input: {
  actorId: string;
  actorRole: UserRole | "guest";
  action: string;
  resource: string;
  outcome: "Allowed" | "Blocked" | "Flagged";
  metadata?: Record<string, unknown>;
}): Promise<void> {
  try {
    const id = newId("aud");
    // Never store sensitive fields in metadata
    await execute(
      `INSERT INTO audit_logs (id, actor_id, actor_role, action, resource, outcome, metadata_json)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        input.actorId,
        input.actorRole,
        input.action,
        input.resource,
        input.outcome,
        JSON.stringify(input.metadata || {}),
      ]
    );
  } catch (err) {
    console.warn("[Audit] Non-fatal audit log write skipped:", {
      action: input.action,
      message: err instanceof Error ? err.message : String(err),
    });
  }
}

export async function listAuditLogs(limit = 50): Promise<AuditLogEntry[]> {
  const rows = await queryAll<{
    id: string;
    actor_id: string;
    actor_role: UserRole;
    action: string;
    resource: string;
    outcome: "Allowed" | "Blocked" | "Flagged";
    created_at: string;
  }>(
    `SELECT id, actor_id, actor_role, action, resource, outcome, created_at
     FROM audit_logs ORDER BY created_at DESC LIMIT ?`,
    [limit]
  );

  return rows.map((r) => ({
    id: r.id,
    timestamp: r.created_at,
    actor: r.actor_id,
    role: r.actor_role,
    action: r.action,
    resource: r.resource,
    outcome: r.outcome,
  }));
}
