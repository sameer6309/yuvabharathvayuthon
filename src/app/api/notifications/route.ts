import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/services/authz-service";
import { handleApiError } from "@/lib/services/errors";
import {
  listNotificationsForUser,
  markAllNotificationsReadForUser,
  markNotificationReadForUser,
} from "@/lib/services/notification-service";

const PatchNotifSchema = z.object({
  notificationId: z.string().optional(),
  markAll: z.boolean().optional(),
});

export async function GET() {
  try {
    const user = await requireAuth();
    const notifications = await listNotificationsForUser(user.id, user.role);
    return NextResponse.json({ ok: true, notifications });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await requireAuth();
    const json = await request.json();
    const parsed = PatchNotifSchema.parse(json);

    if (parsed.markAll) {
      await markAllNotificationsReadForUser(user.id, user.role);
    } else if (parsed.notificationId) {
      await markNotificationReadForUser(parsed.notificationId, user.id, user.role);
    }

    const notifications = await listNotificationsForUser(user.id, user.role);
    return NextResponse.json({ ok: true, notifications });
  } catch (err) {
    return handleApiError(err);
  }
}
