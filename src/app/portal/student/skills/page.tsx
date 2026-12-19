"use client";

import React, { useState } from "react";
import { Award, CheckCircle2, Plus, Send, Trash2 } from "lucide-react";
import { StudentShell } from "@/components/portals/StudentShell";
import { useYuva } from "@/context/YuvaContext";
import { SKILLS_TO_EXPLORE } from "@/lib/demo-data";
import { DashboardCard } from "@/components/ui/DashboardCard";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { DataTable } from "@/components/ui/DataTable";
import type { AssessmentRecord, PracticeTask } from "@/types/yuva";

export default function StudentSkillsPage() {
  const {
    skills,
    addSkill,
    removeSkill,
    practiceTasks,
    submissions,
    submitPracticeTask,
    assessments,
    pushToast,
  } = useYuva();

  const [newSkillName, setNewSkillName] = useState("");
  const [newSkillCategory, setNewSkillCategory] = useState("Software Engineering");
  const [newSkillLevel, setNewSkillLevel] = useState<"Beginner" | "Intermediate" | "Advanced">(
    "Beginner"
  );

  const [activeTask, setActiveTask] = useState<PracticeTask | null>(null);
  const [submissionUrl, setSubmissionUrl] = useState("");
  const [submissionNotes, setSubmissionNotes] = useState("");

  const handleAddSkill = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSkillName.trim()) {
      pushToast({ title: "Enter a skill name", variant: "warning" });
      return;
    }
    addSkill({
      name: newSkillName.trim(),
      category: newSkillCategory,
      level: newSkillLevel,
      source: "self_reported",
    });
    setNewSkillName("");
  };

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
          <h1 className="text-2xl font-bold text-[#10283F]">
            Skills, Practice Tasks & Verified Evidence
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Self-reported skills remain clearly marked until verified via assessments or mentor
            rubric review.
          </p>
        </div>

        {/* Skills Dashboard + Add Self-Reported Skill */}
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <DashboardCard title="Your Skills Inventory">
              <div className="space-y-2.5">
                {skills.map((skill) => (
                  <div
                    key={skill.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3.5"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-[#10283F]">{skill.name}</span>
                        <Badge
                          variant={
                            skill.source === "verified"
                              ? "teal"
                              : skill.source === "assessed"
                              ? "blue"
                              : "slate"
                          }
                        >
                          {skill.source === "verified"
                            ? "Verified"
                            : skill.source === "assessed"
                            ? "Assessed"
                            : "Self-Reported"}
                        </Badge>
                      </div>
                      <p className="mt-1 text-xs text-slate-600">
                        {skill.category} • {skill.level}
                        {skill.verifiedBy ? ` • ${skill.verifiedBy}` : ""}
                        {skill.evidenceTitle ? ` • Evidence: ${skill.evidenceTitle}` : ""}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      {skill.score !== undefined && (
                        <span className="rounded-md bg-[#F5F8FC] px-2.5 py-1 text-xs font-bold text-[#10283F]">
                          {skill.score}/100
                        </span>
                      )}
                      {skill.source === "self_reported" && (
                        <button
                          type="button"
                          onClick={() => removeSkill(skill.id)}
                          aria-label={`Remove ${skill.name}`}
                          className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </DashboardCard>
          </div>

          <div className="lg:col-span-5 space-y-6">
            <DashboardCard
              title="Add Self-Reported Skill"
              subtitle="Newly added skills start as Self-Reported until verified."
            >
              <form onSubmit={handleAddSkill} className="space-y-3">
                <div>
                  <label htmlFor="sk-name" className="block text-xs font-semibold text-[#10283F]">
                    Skill Name
                  </label>
                  <input
                    id="sk-name"
                    type="text"
                    value={newSkillName}
                    onChange={(e) => setNewSkillName(e.target.value)}
                    placeholder="e.g. Automated Accessibility Testing"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="sk-cat" className="block text-xs font-semibold text-[#10283F]">
                      Domain
                    </label>
                    <select
                      id="sk-cat"
                      value={newSkillCategory}
                      onChange={(e) => setNewSkillCategory(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      <option>Software Engineering</option>
                      <option>Data Systems</option>
                      <option>Backend & APIs</option>
                      <option>Communication</option>
                      <option>Cloud & DevOps</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="sk-lvl" className="block text-xs font-semibold text-[#10283F]">
                      Self-Assessed Level
                    </label>
                    <select
                      id="sk-lvl"
                      value={newSkillLevel}
                      onChange={(e) =>
                        setNewSkillLevel(
                          e.target.value as "Beginner" | "Intermediate" | "Advanced"
                        )
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      <option>Beginner</option>
                      <option>Intermediate</option>
                      <option>Advanced</option>
                    </select>
                  </div>
                </div>
                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#215ABD] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1a499b]"
                >
                  <Plus className="h-4 w-4" /> Add as Self-Reported
                </button>
              </form>
            </DashboardCard>

            <DashboardCard title="Skill Gap Exploration">
              <ul className="space-y-2.5">
                {SKILLS_TO_EXPLORE.map((gap) => (
                  <li key={gap.name} className="rounded-lg bg-[#F5F8FC] p-3 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[#10283F]">{gap.name}</span>
                      <Badge variant={gap.priority === "High" ? "amber" : "slate"}>
                        {gap.priority} Priority
                      </Badge>
                    </div>
                    <p className="mt-1 text-slate-600">{gap.reason}</p>
                  </li>
                ))}
              </ul>
            </DashboardCard>
          </div>
        </div>

        {/* Recommended Practice Tasks */}
        <DashboardCard
          title="Recommended Practice Tasks"
          subtitle="Complete tasks and submit repository or document links for mentor review."
        >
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
                  <h3 className="mt-3 text-sm font-bold text-[#10283F]">{task.title}</h3>
                  <p className="mt-1 text-xs font-medium text-[#00796B]">
                    Target: {task.skillTarget}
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
                  {task.status === "submitted" ? "Submitted for Review" : "Submit Task"}
                </button>
              </div>
            ))}
          </div>
        </DashboardCard>

        {/* Submissions & Assessment History */}
        <div className="grid gap-6 lg:grid-cols-2">
          <DashboardCard title="Submitted Practice Evidence">
            <div className="space-y-3">
              {submissions.map((sub) => (
                <div key={sub.id} className="rounded-xl border border-slate-200 p-3.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#10283F]">{sub.taskTitle}</span>
                    <Badge variant={sub.status === "Verified" ? "teal" : "amber"}>
                      {sub.status}
                    </Badge>
                  </div>
                  <p className="mt-1 text-slate-600">Submitted: {sub.submittedAt}</p>
                  {sub.mentorFeedback && (
                    <p className="mt-2 rounded-md bg-[#00796B]/8 p-2 text-[#10283F]">
                      <strong>Mentor Feedback:</strong> {sub.mentorFeedback}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </DashboardCard>

          <DashboardCard title="Assessment History">
            <DataTable<AssessmentRecord>
              data={assessments}
              keyExtractor={(r) => r.id}
              columns={[
                {
                  key: "title",
                  header: "Assessment",
                  render: (r) => (
                    <div>
                      <p className="font-semibold text-[#10283F]">{r.title}</p>
                      <p className="text-xs text-slate-500">{r.assessor}</p>
                    </div>
                  ),
                },
                {
                  key: "score",
                  header: "Score",
                  render: (r) => (
                    <span className="inline-flex items-center gap-1 font-semibold text-[#00796B]">
                      <Award className="h-3.5 w-3.5" /> {r.score}/{r.maxScore}
                    </span>
                  ),
                },
                {
                  key: "date",
                  header: "Date",
                  render: (r) => <span className="text-xs">{r.date}</span>,
                },
              ]}
            />
          </DashboardCard>
        </div>
      </div>

      {/* Task Submission Modal */}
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
              <label htmlFor="sub-url" className="block text-sm font-medium text-[#10283F]">
                Artifact / Repository URL
              </label>
              <input
                id="sub-url"
                type="url"
                required
                value={submissionUrl}
                onChange={(e) => setSubmissionUrl(e.target.value)}
                placeholder="https://github.com/username/project"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="sub-notes" className="block text-sm font-medium text-[#10283F]">
                Reflection & Notes for Mentor
              </label>
              <textarea
                id="sub-notes"
                rows={3}
                value={submissionNotes}
                onChange={(e) => setSubmissionNotes(e.target.value)}
                placeholder="Describe what you tested and any edge cases handled..."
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
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#00796B] px-4 py-2 text-sm font-semibold text-white hover:bg-[#006357]"
              >
                <CheckCircle2 className="h-4 w-4" /> Submit for Review
              </button>
            </div>
          </form>
        )}
      </Modal>
    </StudentShell>
  );
}
