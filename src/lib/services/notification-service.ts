import { execute, newId, queryAll } from "@/lib/db";
import type { NotificationItem, UserRole } from "@/types/yuva";

export async function createNotification(input: {
  recipientId?: string | null;
  targetRole: UserRole | "all";
  title: string;
  message: string;
  type?: "info" | "warning" | "success";
}): Promise<void> {
  await execute(
    `INSERT INTO notifications (id, recipient_id, target_role, title, message, type, is_read)
     VALUES (?, ?, ?, ?, ?, ?, 0)`,
    [
      newId("notif"),
      input.recipientId ?? null,
      input.targetRole,
      input.title,
      input.message,
      input.type || "info",
    ]
  );
}

export async function listNotificationsForUser(
  userId: string,
  role: UserRole
): Promise<NotificationItem[]> {
  const rows = await queryAll<{
    id: string;
    title: string;
    message: string;
    created_at: string;
    type: "info" | "warning" | "success";
    is_read: number;
    target_role: UserRole | "all";
  }>(
    `SELECT id, title, message, created_at, type, is_read, target_role
     FROM notifications
     WHERE recipient_id = ? OR (recipient_id IS NULL AND (target_role = ? OR target_role = 'all'))
     ORDER BY created_at DESC LIMIT 50`,
    [userId, role]
  );

  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    message: r.message,
    timestamp: r.created_at,
    type: r.type,
    read: r.is_read === 1,
    targetRole: r.target_role,
  }));
}

export async function markNotificationReadForUser(
  notificationId: string,
  userId: string,
  role: UserRole
): Promise<void> {
  await execute(
    `UPDATE notifications SET is_read = 1
     WHERE id = ? AND (recipient_id = ? OR (recipient_id IS NULL AND (target_role = ? OR target_role = 'all')))`,
    [notificationId, userId, role]
  );
}

export async function markAllNotificationsReadForUser(
  userId: string,
  role: UserRole
): Promise<void> {
  await execute(
    `UPDATE notifications SET is_read = 1
     WHERE recipient_id = ? OR (recipient_id IS NULL AND (target_role = ? OR target_role = 'all'))`,
    [userId, role]
  );
}
