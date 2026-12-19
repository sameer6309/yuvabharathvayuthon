"use client";

import React from "react";
import { Bell, CheckCheck } from "lucide-react";
import { StudentShell } from "@/components/portals/StudentShell";
import { useYuva } from "@/context/YuvaContext";
import { DashboardCard } from "@/components/ui/DashboardCard";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/States";

export default function StudentNotificationsPage() {
  const { notifications, markNotificationRead, markAllNotificationsRead } = useYuva();

  const studentNotifs = notifications.filter(
    (n) => n.targetRole === "student" || n.targetRole === "all"
  );

  return (
    <StudentShell>
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[#10283F]">Notifications</h1>
            <p className="text-sm text-slate-600">
              Updates on interview slots, FormReady expiry reminders, and mentor reviews.
            </p>
          </div>
          <button
            type="button"
            onClick={markAllNotificationsRead}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#10283F] hover:bg-slate-50"
          >
            <CheckCheck className="h-4 w-4 text-[#00796B]" /> Mark All Read
          </button>
        </div>

        <DashboardCard title="Activity Inbox">
          {studentNotifs.length === 0 ? (
            <EmptyState
              title="All caught up"
              description="You have no student notifications right now."
            />
          ) : (
            <div className="space-y-3">
              {studentNotifs.map((n) => (
                <div
                  key={n.id}
                  className={`flex flex-wrap items-start justify-between gap-3 rounded-xl border p-4 ${
                    n.read
                      ? "border-slate-200 bg-white"
                      : "border-[#215ABD]/30 bg-[#215ABD]/5"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <Bell className="mt-0.5 h-4 w-4 shrink-0 text-[#215ABD]" />
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-sm font-semibold text-[#10283F]">{n.title}</h2>
                        {!n.read && <Badge variant="blue">Unread</Badge>}
                      </div>
                      <p className="mt-1 text-xs text-slate-600">{n.message}</p>
                      <p className="mt-1 text-[11px] text-slate-400">{n.timestamp}</p>
                    </div>
                  </div>
                  {!n.read && (
                    <button
                      type="button"
                      onClick={() => markNotificationRead(n.id)}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#10283F]"
                    >
                      Mark read
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </DashboardCard>
      </div>
    </StudentShell>
  );
}
