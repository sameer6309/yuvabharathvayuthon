"use client";

import React, { useState } from "react";
import {
  Award,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  LayoutDashboard,
  MessageSquarePlus,
  Sparkles,
  Users,
} from "lucide-react";
import { PortalShell, type PortalNavItem } from "@/components/layout/PortalShell";
import { useYuva } from "@/context/YuvaContext";
import { StatCard } from "@/components/ui/StatCard";
import { DashboardCard } from "@/components/ui/DashboardCard";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import type { TaskSubmission } from "@/types/yuva";

type MentorSection = "dashboard" | "students" | "reviews" | "recommend" | "sessions";

export default function MentorPortalPage() {
  const {
    collegeStudents,
    submissions,
    reviewSubmission,
    recommendPracticeTask,
    mentorSessions,
    addMentorSession,
    pushToast,
  } = useYuva();

  const [section, setSection] = useState<MentorSection>("dashboard");
  const [activeSub, setActiveSub] = useState<TaskSubmission | null>(null);
  const [feedbackText, setFeedbackText] = useState("");
  const [scoreInput, setScoreInput] = useState(84);
  const [verifyChecked, setVerifyChecked] = useState(true);

  // Recommend task form
  const [recTitle, setRecTitle] = useState("");
  const [recSkill, setRecSkill] = useState("Automated Accessibility Testing");
  const [recDesc, setRecDesc] = useState("");

  // Log session form
  const [sessStudent, setSessStudent] = useState(collegeStudents[0]?.name || "Aarav Sharma (Demo)");
  const [sessTopic, setSessTopic] = useState("");
  const [sessDate, setSessDate] = useState("2026-12-23 16:00 IST");
  const [sessAction, setSessAction] = useState("");

  const assignedStudents = collegeStudents.filter((s) =>
    s.assignedMentor.includes("Siddharth")
  );
  const pendingReviews = submissions.filter((s) => s.status === "Pending Review");

  const navItems: PortalNavItem[] = [
    {
      href: "/portal/mentor",
      label: "Mentor Dashboard",
      icon: LayoutDashboard,
      active: section === "dashboard",
      onClick: () => setSection("dashboard"),
    },
    {
      href: "/portal/mentor",
      label: "Assigned Students",
      icon: Users,
      active: section === "students",
      onClick: () => setSection("students"),
    },
    {
      href: "/portal/mentor",
      label: "Review Submissions",
      icon: ClipboardCheck,
      active: section === "reviews",
      onClick: () => setSection("reviews"),
    },
    {
      href: "/portal/mentor",
      label: "Recommend Practice",
      icon: Sparkles,
      active: section === "recommend",
      onClick: () => setSection("recommend"),
    },
    {
      href: "/portal/mentor",
      label: "Mentoring Sessions",
      icon: CalendarClock,
      active: section === "sessions",
      onClick: () => setSection("sessions"),
    },
  ];

  return (
    <PortalShell requiredRole="mentor" portalTitle="Mentor Portal" navItems={navItems}>
      <div className="space-y-6">
        {section === "dashboard" && (
          <>
            <div>
              <h1 className="text-2xl font-bold text-[#10283F]">Mentor Dashboard</h1>
              <p className="text-sm text-slate-600">
                Review student practice artifacts, provide rubric feedback, and guide skill growth.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard
                label="Assigned Students (Demo)"
                value={assignedStudents.length}
                icon={Users}
                accent="blue"
              />
              <StatCard
                label="Pending Task Reviews"
                value={pendingReviews.length}
                icon={ClipboardCheck}
                accent="amber"
              />
              <StatCard
                label="Verified Submissions"
                value={submissions.filter((s) => s.status === "Verified").length}
                icon={Award}
                accent="teal"
              />
              <StatCard
                label="Mentoring Sessions"
                value={mentorSessions.length}
                icon={CalendarClock}
                accent="navy"
              />
            </div>

            <DashboardCard title="Submissions Awaiting Feedback">
              <div className="space-y-3">
                {submissions.map((sub) => (
                  <div
                    key={sub.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-[#10283F]">{sub.taskTitle}</span>
                        <Badge variant={sub.status === "Verified" ? "teal" : "amber"}>
                          {sub.status}
                        </Badge>
                      </div>
                      <p className="mt-1 text-xs text-slate-600">
                        {sub.studentName} • Submitted {sub.submittedAt}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveSub(sub);
                        setFeedbackText(sub.mentorFeedback || "");
                        setScoreInput(sub.score || 84);
                      }}
                      className="rounded-lg bg-[#215ABD] px-3.5 py-2 text-xs font-semibold text-white"
                    >
                      Review & Give Feedback
                    </button>
                  </div>
                ))}
              </div>
            </DashboardCard>
          </>
        )}

        {section === "students" && (
          <DashboardCard title="Assigned Students & Progress (Demo)">
            <div className="grid gap-4 md:grid-cols-2">
              {assignedStudents.map((st) => (
                <div key={st.id} className="rounded-xl border border-slate-200 bg-[#F5F8FC] p-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-[#10283F]">{st.name}</h3>
                    <Badge variant="teal">{st.readinessScore}% Readiness</Badge>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">
                    {st.department} ({st.semester}) • Goal: {st.careerGoal}
                  </p>
                  <p className="mt-2 text-xs text-slate-700">
                    Placement Stage: <strong>{st.placementStage}</strong>
                  </p>
                </div>
              ))}
            </div>
          </DashboardCard>
        )}

        {section === "reviews" && (
          <DashboardCard title="Review Submitted Tasks & Provide Feedback">
            <div className="space-y-3">
              {submissions.map((sub) => (
                <div key={sub.id} className="rounded-xl border border-slate-200 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-[#10283F]">{sub.taskTitle}</p>
                      <p className="text-xs text-slate-600">
                        {sub.studentName} • Artifact: {sub.submissionUrl}
                      </p>
                    </div>
                    <Badge variant={sub.status === "Verified" ? "teal" : "amber"}>
                      {sub.status}
                    </Badge>
                  </div>
                  <p className="mt-2 text-xs text-slate-700">{sub.notes}</p>
                  {sub.mentorFeedback && (
                    <p className="mt-2 rounded-lg bg-[#00796B]/8 p-2.5 text-xs text-[#10283F]">
                      <strong>Saved Feedback:</strong> {sub.mentorFeedback}
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setActiveSub(sub);
                      setFeedbackText(sub.mentorFeedback || "");
                      setScoreInput(sub.score || 84);
                    }}
                    className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#00796B] px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    <MessageSquarePlus className="h-3.5 w-3.5" /> Evaluate Submission
                  </button>
                </div>
              ))}
            </div>
          </DashboardCard>
        )}

        {section === "recommend" && (
          <DashboardCard
            title="Recommend Practice Activity"
            subtitle="Recommended tasks appear directly in the student's Skills & Practice dashboard."
          >
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!recTitle.trim() || !recDesc.trim()) {
                  pushToast({ title: "Enter task title and description", variant: "warning" });
                  return;
                }
                recommendPracticeTask({
                  title: recTitle.trim(),
                  skillTarget: recSkill,
                  difficulty: "Intermediate",
                  estimatedMinutes: 45,
                  description: recDesc.trim(),
                  deliverableHint: "Repository URL + short verification summary",
                });
                setRecTitle("");
                setRecDesc("");
              }}
              className="max-w-xl space-y-4"
            >
              <div>
                <label htmlFor="m-t" className="block text-xs font-semibold text-[#10283F]">
                  Practice Task Title
                </label>
                <input
                  id="m-t"
                  type="text"
                  value={recTitle}
                  onChange={(e) => setRecTitle(e.target.value)}
                  placeholder="e.g. Write Unit Tests for Consent Filter"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="m-s" className="block text-xs font-semibold text-[#10283F]">
                  Target Skill
                </label>
                <input
                  id="m-s"
                  type="text"
                  value={recSkill}
                  onChange={(e) => setRecSkill(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="m-d" className="block text-xs font-semibold text-[#10283F]">
                  Instructions & Rubric Criteria
                </label>
                <textarea
                  id="m-d"
                  rows={3}
                  value={recDesc}
                  onChange={(e) => setRecDesc(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                className="rounded-lg bg-[#215ABD] px-4 py-2 text-xs font-semibold text-white"
              >
                Send Recommendation to Student
              </button>
            </form>
          </DashboardCard>
        )}

        {section === "sessions" && (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <DashboardCard title="Mentoring Sessions Log">
                <div className="space-y-3">
                  {mentorSessions.map((ms) => (
                    <div key={ms.id} className="rounded-xl border border-slate-200 p-4 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[#10283F]">{ms.studentName}</span>
                        <Badge variant={ms.status === "Completed" ? "teal" : "blue"}>
                          {ms.status}
                        </Badge>
                      </div>
                      <p className="mt-1 font-medium text-slate-700">{ms.topic}</p>
                      <p className="mt-0.5 text-slate-500">
                        {ms.scheduledDate} • Action: {ms.actionItem}
                      </p>
                    </div>
                  ))}
                </div>
              </DashboardCard>
            </div>
            <div className="lg:col-span-5">
              <DashboardCard title="Schedule / Log Mentoring Session">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!sessTopic.trim()) return;
                    addMentorSession({
                      studentId: "demo-stu-01",
                      studentName: sessStudent,
                      topic: sessTopic.trim(),
                      scheduledDate: sessDate,
                      status: "Scheduled",
                      actionItem: sessAction.trim() || "Follow up on practice task",
                    });
                    setSessTopic("");
                    setSessAction("");
                  }}
                  className="space-y-3"
                >
                  <div>
                    <label className="block text-xs font-semibold text-[#10283F]">Student</label>
                    <input
                      type="text"
                      value={sessStudent}
                      onChange={(e) => setSessStudent(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#10283F]">Topic</label>
                    <input
                      type="text"
                      value={sessTopic}
                      onChange={(e) => setSessTopic(e.target.value)}
                      placeholder="e.g. Resume evidence walkthrough"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#10283F]">Date & Time</label>
                    <input
                      type="text"
                      value={sessDate}
                      onChange={(e) => setSessDate(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#10283F]">
                      Action Item
                    </label>
                    <input
                      type="text"
                      value={sessAction}
                      onChange={(e) => setSessAction(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full rounded-lg bg-[#00796B] px-4 py-2 text-xs font-semibold text-white"
                  >
                    Save Session
                  </button>
                </form>
              </DashboardCard>
            </div>
          </div>
        )}
      </div>

      {/* Review Submission Modal */}
      <Modal
        open={Boolean(activeSub)}
        onClose={() => setActiveSub(null)}
        title="Review Practice Submission"
        subtitle={activeSub?.taskTitle}
      >
        {activeSub && (
          <div className="space-y-4 text-sm">
            <p className="rounded-lg bg-[#F5F8FC] p-3 text-xs text-slate-700">
              <strong>Student:</strong> {activeSub.studentName}
              <br />
              <strong>Submission URL:</strong> {activeSub.submissionUrl}
            </p>
            <div>
              <label className="block text-xs font-semibold text-[#10283F]">
                Rubric Score (0–100)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                value={scoreInput}
                onChange={(e) => setScoreInput(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#10283F]">
                Structured Feedback
              </label>
              <textarea
                rows={3}
                value={feedbackText}
                onChange={(e) => setFeedbackText(e.target.value)}
                placeholder="Highlight strengths and concrete next improvements..."
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <label className="flex items-center gap-2 text-xs font-semibold text-[#10283F]">
              <input
                type="checkbox"
                checked={verifyChecked}
                onChange={(e) => setVerifyChecked(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-[#00796B]"
              />
              Mark submission as Verified Skill Evidence on student&apos;s Digital Twin
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setActiveSub(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  reviewSubmission(
                    activeSub.id,
                    feedbackText || "Reviewed in Mentor Portal (Demo).",
                    verifyChecked,
                    scoreInput
                  );
                  setActiveSub(null);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#00796B] px-4 py-2 text-xs font-semibold text-white"
              >
                <CheckCircle2 className="h-4 w-4" /> Submit Review
              </button>
            </div>
          </div>
        )}
      </Modal>
    </PortalShell>
  );
}
