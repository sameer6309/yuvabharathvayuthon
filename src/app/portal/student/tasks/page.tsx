"use client";

import React, { useState } from "react";
import { CheckCircle2, Send } from "lucide-react";
import { StudentShell } from "@/components/portals/StudentShell";
import { useYuva } from "@/context/YuvaContext";
import { DashboardCard } from "@/components/ui/DashboardCard";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import type { PracticeTask } from "@/types/yuva";

export default function StudentTasksPage() {
  const { practiceTasks, submissions, submitPracticeTask, pushToast } = useYuva();
  const [activeTask, setActiveTask] = useState<PracticeTask | null>(null);
  const [submissionUrl, setSubmissionUrl] = useState("");
  const [submissionNotes, setSubmissionNotes] = useState("");

  const handleTaskSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTask) return;
    if (!submissionUrl.trim().startsWith("http")) {
      pushToast({
        title: "Valid artifact URL required",
        description: "Please provide a full http:// or https:// repository/prototype URL.",
        variant: "warning",
      });
      return;
    }
    submitPracticeTask(activeTask.id, submissionUrl.trim(), submissionNotes.trim());
    setActiveTask(null);
    setSubmissionUrl("");
    setSubmissionNotes("");
  };

  return (
    <StudentShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-[#10283F]">Practice Tasks</h1>
          <p className="text-sm text-slate-600">
            Complete practical tasks and submit artifact links for mentor review and skill
            verification.
          </p>
        </div>

        <DashboardCard title="Available Practice Tasks">
          <div className="grid gap-4 md:grid-cols-3">
            {practiceTasks.map((task) => (
              <div
                key={task.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-[#F5F8FC] p-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="blue">{task.difficulty}</Badge>
                    <Badge
                      variant={
                        task.status === "submitted" || task.status === "reviewed"
                          ? "teal"
                          : "amber"
                      }
                    >
                      {task.status.replace("_", " ")}
                    </Badge>
                  </div>
                  <h2 className="mt-3 text-sm font-bold text-[#10283F]">{task.title}</h2>
                  <p className="mt-1 text-xs font-medium text-[#00796B]">
                    Target: {task.skillTarget} • ~{task.estimatedMinutes} min
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600">{task.description}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTask(task)}
                  disabled={task.status === "submitted"}
                  className="mt-4 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#00796B] px-3 py-2 text-xs font-semibold text-white hover:bg-[#006357] disabled:bg-slate-300"
                >
                  <Send className="h-3.5 w-3.5" />
                  {task.status === "submitted" ? "Submitted for Review" : "Submit Artifact"}
                </button>
              </div>
            ))}
          </div>
        </DashboardCard>

        <DashboardCard title="My Task Submissions">
          <div className="space-y-3">
            {submissions.map((sub) => (
              <div key={sub.id} className="rounded-xl border border-slate-200 p-4 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#10283F]">{sub.taskTitle}</span>
                  <Badge variant={sub.status === "Verified" ? "teal" : "amber"}>
                    {sub.status}
                  </Badge>
                </div>
                <p className="mt-1 text-slate-600">
                  Submitted {sub.submittedAt} • {sub.submissionUrl}
                </p>
                {sub.mentorFeedback && (
                  <p className="mt-2 rounded-lg bg-[#00796B]/10 p-2.5 text-[#10283F]">
                    <strong>Mentor Feedback:</strong> {sub.mentorFeedback}
                  </p>
                )}
              </div>
            ))}
          </div>
        </DashboardCard>
      </div>

      <Modal
        open={Boolean(activeTask)}
        onClose={() => setActiveTask(null)}
        title="Submit Practice Task"
        subtitle={activeTask?.title}
      >
        {activeTask && (
          <form onSubmit={handleTaskSubmit} className="space-y-4">
            <p className="rounded-lg bg-[#F5F8FC] p-3 text-xs text-slate-700">
              <strong>Expected deliverable:</strong> {activeTask.deliverableHint}
            </p>
            <div>
              <label htmlFor="t-url" className="block text-sm font-medium text-[#10283F]">
                Artifact / Repository URL
              </label>
              <input
                id="t-url"
                type="url"
                required
                value={submissionUrl}
                onChange={(e) => setSubmissionUrl(e.target.value)}
                placeholder="https://github.com/username/project"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="t-notes" className="block text-sm font-medium text-[#10283F]">
                Notes for Mentor
              </label>
              <textarea
                id="t-notes"
                rows={3}
                value={submissionNotes}
                onChange={(e) => setSubmissionNotes(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setActiveTask(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#00796B] px-4 py-2 text-sm font-semibold text-white"
              >
                <CheckCircle2 className="h-4 w-4" /> Submit
              </button>
            </div>
          </form>
        )}
      </Modal>
    </StudentShell>
  );
}
