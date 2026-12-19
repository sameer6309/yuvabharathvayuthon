"use client";

import React, { useState } from "react";
import {
  Award,
  Calendar,
  ClipboardCheck,
  Download,
  FileCode2,
  Gavel,
  LayoutDashboard,
  PlusCircle,
  Trophy,
  Users,
} from "lucide-react";
import { PortalShell, type PortalNavItem } from "@/components/layout/PortalShell";
import { useYuva } from "@/context/YuvaContext";
import { StatCard } from "@/components/ui/StatCard";
import { DashboardCard } from "@/components/ui/DashboardCard";
import { Badge } from "@/components/ui/Badge";
import { DataTable } from "@/components/ui/DataTable";
import type { EventTeam, HackathonEvent } from "@/types/yuva";

type OrganiserSection =
  | "dashboard"
  | "create"
  | "events"
  | "registrations"
  | "teams"
  | "evaluation"
  | "results";

export default function OrganiserPortalPage() {
  const { events, createEvent, teams, scoreTeam, pushToast } = useYuva();

  const [section, setSection] = useState<OrganiserSection>("dashboard");
  const [evTitle, setEvTitle] = useState("");
  const [evTheme, setEvTheme] = useState("");
  const [evMode, setEvMode] = useState<"Online" | "Hybrid" | "In-Person">("Hybrid");
  const [evDeadline, setEvDeadline] = useState("2027-02-20");
  const [evLimit, setEvLimit] = useState("2–4 Members");

  const [scoreDrafts, setScoreDrafts] = useState<Record<string, number>>({
    "team-1": 86,
    "team-2": 74,
  });
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({
    "team-1": "Finalist Shortlist (Demo)",
    "team-2": "Strong civic problem statement",
  });

  const navItems: PortalNavItem[] = [
    {
      href: "/portal/organiser",
      label: "Event Management",
      icon: LayoutDashboard,
      active: section === "dashboard",
      onClick: () => setSection("dashboard"),
    },
    {
      href: "/portal/organiser",
      label: "Hackathon Creation",
      icon: PlusCircle,
      active: section === "create",
      onClick: () => setSection("create"),
    },
    {
      href: "/portal/organiser",
      label: "Competition Management",
      icon: Calendar,
      active: section === "events",
      onClick: () => setSection("events"),
    },
    {
      href: "/portal/organiser",
      label: "Team Registration",
      icon: ClipboardCheck,
      active: section === "registrations",
      onClick: () => setSection("registrations"),
    },
    {
      href: "/portal/organiser",
      label: "Submission Management",
      icon: Users,
      active: section === "teams",
      onClick: () => setSection("teams"),
    },
    {
      href: "/portal/organiser",
      label: "Judge & Evaluation",
      icon: Gavel,
      active: section === "evaluation",
      onClick: () => setSection("evaluation"),
    },
    {
      href: "/portal/organiser",
      label: "Leaderboards & Certificates",
      icon: Trophy,
      active: section === "results",
      onClick: () => setSection("results"),
    },
  ];

  const handleCreateEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!evTitle.trim() || !evTheme.trim()) {
      pushToast({ title: "Provide event title and theme", variant: "warning" });
      return;
    }
    createEvent({
      title: `${evTitle.trim()} (Demo)`,
      theme: evTheme.trim(),
      mode: evMode,
      deadline: evDeadline,
      teamSizeLimit: evLimit,
      status: "Open",
    });
    setEvTitle("");
    setEvTheme("");
    setSection("events");
  };

  const downloadCertificate = (team: EventTeam, rank: number) => {
    const cert = {
      platform: "Yuva Bharath (Demo Certificate)",
      rank: `#${rank}`,
      teamName: team.teamName,
      members: team.members,
      project: team.submissionTitle,
      rubricScore: `${team.rubricScore ?? 0}/100`,
      remark: team.rankNote || "Participant",
      issuedAt: new Date().toISOString().slice(0, 10),
    };
    const blob = new Blob([JSON.stringify(cert, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `certificate-${team.id}-demo.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast({ title: `Demo certificate generated for ${team.teamName}`, variant: "success" });
  };

  return (
    <PortalShell requiredRole="organiser" portalTitle="Organiser Portal" navItems={navItems}>
      <div className="space-y-6">
        {section === "dashboard" && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl font-bold text-[#10283F]">Organiser Overview</h1>
                <p className="text-sm text-slate-600">
                  Manage hackathons, team submissions, judge evaluations, leaderboards, and
                  certificates.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSection("create")}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#215ABD] px-4 py-2 text-xs font-semibold text-white"
              >
                <PlusCircle className="h-4 w-4" /> New Hackathon / Competition
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard label="Managed Events (Demo)" value={events.length} icon={Calendar} accent="blue" />
              <StatCard
                label="Demo Registrations"
                value={events.reduce((acc, e) => acc + e.registeredCount, 0)}
                icon={ClipboardCheck}
                accent="teal"
              />
              <StatCard label="Active Teams" value={teams.length} icon={Users} accent="navy" />
              <StatCard
                label="Evaluated Submissions"
                value={teams.filter((t) => t.rubricScore !== undefined).length}
                icon={Award}
                accent="amber"
              />
            </div>

            <DashboardCard title="Active Competitions">
              <DataTable<HackathonEvent>
                data={events}
                keyExtractor={(e) => e.id}
                columns={[
                  {
                    key: "title",
                    header: "Event",
                    render: (e) => (
                      <div>
                        <p className="font-semibold text-[#10283F]">{e.title}</p>
                        <p className="text-xs text-slate-500">{e.theme}</p>
                      </div>
                    ),
                  },
                  { key: "mode", header: "Mode", render: (e) => <Badge variant="blue">{e.mode}</Badge> },
                  { key: "status", header: "Stage", render: (e) => <Badge variant="teal">{e.status}</Badge> },
                ]}
              />
            </DashboardCard>
          </>
        )}

        {section === "create" && (
          <DashboardCard title="Create Hackathon or Competition (Demo)">
            <form onSubmit={handleCreateEvent} className="max-w-xl space-y-4">
              <div>
                <label htmlFor="ev-title" className="block text-xs font-semibold text-[#10283F]">
                  Event Title
                </label>
                <input
                  id="ev-title"
                  type="text"
                  value={evTitle}
                  onChange={(e) => setEvTitle(e.target.value)}
                  placeholder="e.g. Rural Skill Tech Ideathon 2027"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="ev-theme" className="block text-xs font-semibold text-[#10283F]">
                  Theme / Problem Track
                </label>
                <input
                  id="ev-theme"
                  type="text"
                  value={evTheme}
                  onChange={(e) => setEvTheme(e.target.value)}
                  placeholder="e.g. Vernacular Career Guidance"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="ev-mode" className="block text-xs font-semibold text-[#10283F]">
                    Mode
                  </label>
                  <select
                    id="ev-mode"
                    value={evMode}
                    onChange={(e) => setEvMode(e.target.value as "Online" | "Hybrid" | "In-Person")}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option>Hybrid</option>
                    <option>Online</option>
                    <option>In-Person</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="ev-dl" className="block text-xs font-semibold text-[#10283F]">
                    Deadline
                  </label>
                  <input
                    id="ev-dl"
                    type="date"
                    value={evDeadline}
                    onChange={(e) => setEvDeadline(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="ev-lim" className="block text-xs font-semibold text-[#10283F]">
                    Team Size
                  </label>
                  <input
                    id="ev-lim"
                    type="text"
                    value={evLimit}
                    onChange={(e) => setEvLimit(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="rounded-lg bg-[#215ABD] px-5 py-2.5 text-xs font-semibold text-white"
              >
                Create Event (Demo)
              </button>
            </form>
          </DashboardCard>
        )}

        {(section === "events" || section === "registrations") && (
          <DashboardCard
            title={
              section === "events" ? "Competition Management" : "Team Registration Overview (Demo)"
            }
          >
            <DataTable<HackathonEvent>
              data={events}
              keyExtractor={(e) => e.id}
              columns={[
                {
                  key: "ev",
                  header: "Event",
                  render: (e) => (
                    <div>
                      <p className="font-semibold text-[#10283F]">{e.title}</p>
                      <p className="text-xs text-slate-500">
                        {e.teamSizeLimit} • Deadline {e.deadline}
                      </p>
                    </div>
                  ),
                },
                {
                  key: "reg",
                  header: "Registered",
                  render: (e) => <span className="font-semibold">{e.registeredCount}</span>,
                },
                {
                  key: "mod",
                  header: "Admin Moderation",
                  render: (e) => (
                    <Badge variant={e.moderationStatus === "approved" ? "teal" : "amber"}>
                      {e.moderationStatus}
                    </Badge>
                  ),
                },
              ]}
            />
          </DashboardCard>
        )}

        {section === "teams" && (
          <DashboardCard title="Submission Management">
            <DataTable<EventTeam>
              data={teams}
              keyExtractor={(t) => t.id}
              columns={[
                {
                  key: "team",
                  header: "Team & Members",
                  render: (t) => (
                    <div>
                      <p className="font-semibold text-[#10283F]">{t.teamName}</p>
                      <p className="text-xs text-slate-500">{t.members.join(", ")}</p>
                    </div>
                  ),
                },
                {
                  key: "sub",
                  header: "Submission",
                  render: (t) => <span className="text-xs font-medium">{t.submissionTitle}</span>,
                },
                {
                  key: "status",
                  header: "Status",
                  render: (t) => (
                    <Badge variant={t.submissionStatus === "Submitted" ? "teal" : "amber"}>
                      {t.submissionStatus}
                    </Badge>
                  ),
                },
              ]}
            />
          </DashboardCard>
        )}

        {section === "evaluation" && (
          <DashboardCard
            title="Judge Dashboard & Evaluation Interface"
            action={<FileCode2 className="h-5 w-5 text-[#215ABD]" />}
          >
            <div className="space-y-4">
              {teams.map((t) => (
                <div key={t.id} className="rounded-xl border border-slate-200 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-[#10283F]">{t.teamName}</h3>
                      <p className="text-xs text-slate-600">{t.submissionTitle}</p>
                    </div>
                    <Badge variant="blue">Current Score: {t.rubricScore ?? "Unscored"}</Badge>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#10283F]">
                        Rubric Score (0–100)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={scoreDrafts[t.id] ?? 75}
                        onChange={(e) =>
                          setScoreDrafts((prev) => ({
                            ...prev,
                            [t.id]: Number(e.target.value),
                          }))
                        }
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-[#10283F]">
                        Judge Note / Rank Remark
                      </label>
                      <input
                        type="text"
                        value={noteDrafts[t.id] ?? ""}
                        onChange={(e) =>
                          setNoteDrafts((prev) => ({ ...prev, [t.id]: e.target.value }))
                        }
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      scoreTeam(t.id, scoreDrafts[t.id] ?? 75, noteDrafts[t.id] ?? "")
                    }
                    className="rounded-lg bg-[#00796B] px-3.5 py-1.5 text-xs font-semibold text-white"
                  >
                    Save Evaluation
                  </button>
                </div>
              ))}
            </div>
          </DashboardCard>
        )}

        {section === "results" && (
          <DashboardCard title="Leaderboards, Results & Certificates (Demo)">
            <div className="space-y-3">
              {[...teams]
                .sort((a, b) => (b.rubricScore ?? 0) - (a.rubricScore ?? 0))
                .map((t, idx) => (
                  <div
                    key={t.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-[#F5F8FC] p-4"
                  >
                    <div>
                      <p className="text-sm font-bold text-[#10283F]">
                        #{idx + 1} {t.teamName}
                      </p>
                      <p className="text-xs text-slate-600">
                        {t.submissionTitle} • {t.rankNote || "Evaluated"}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="teal">{t.rubricScore ?? 0} / 100</Badge>
                      <button
                        type="button"
                        onClick={() => downloadCertificate(t, idx + 1)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#10283F] hover:bg-slate-50"
                      >
                        <Download className="h-3.5 w-3.5 text-[#00796B]" /> Certificate (Demo)
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          </DashboardCard>
        )}
      </div>
    </PortalShell>
  );
}
