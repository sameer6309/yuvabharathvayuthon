"use client";

import React, { useMemo, useState } from "react";
import {
  Award,
  BookOpen,
  Briefcase,
  Building,
  Download,
  FileBarChart2,
  GraduationCap,
  LayoutDashboard,
  UserCheck,
  Users,
} from "lucide-react";
import { PortalShell, type PortalNavItem } from "@/components/layout/PortalShell";
import { useYuva } from "@/context/YuvaContext";
import { StatCard } from "@/components/ui/StatCard";
import { DashboardCard } from "@/components/ui/DashboardCard";
import { Badge } from "@/components/ui/Badge";
import { DataTable } from "@/components/ui/DataTable";
import { MetricBarChart } from "@/components/ui/DynamicCharts";
import type { CollegeStudentRecord, Opportunity } from "@/types/yuva";

type CollegeSection =
  | "dashboard"
  | "students"
  | "placement"
  | "skills"
  | "training"
  | "mentors"
  | "drives"
  | "reports"
  | "opportunities";

export default function CollegePortalPage() {
  const {
    collegeStudents,
    assignMentorToStudent,
    trainingProgrammes,
    addTrainingProgramme,
    opportunities,
    pushToast,
  } = useYuva();

  const [section, setSection] = useState<CollegeSection>("dashboard");
  const [progTitle, setProgTitle] = useState("");
  const [progDistrict, setProgDistrict] = useState("Pune");
  const [progEnrolled, setProgEnrolled] = useState(25);

  const [drives, setDrives] = useState([
    {
      id: "drv-1",
      company: "Sample Employer Partner A (Demo Data)",
      role: "Frontend Engineering Intern (Demo)",
      date: "2027-01-14",
      eligibleDepts: "CS & IT",
      status: "Scheduled (Demo)",
    },
    {
      id: "drv-2",
      company: "Sample Employer Partner B (Demo Data)",
      role: "Junior Data & Governance Analyst (Demo)",
      date: "2027-01-22",
      eligibleDepts: "CS, IT, ECE",
      status: "Draft / Planned",
    },
  ]);
  const [driveCompany, setDriveCompany] = useState("");
  const [driveRole, setDriveRole] = useState("");
  const [driveDate, setDriveDate] = useState("2027-02-04");

  const avgReadiness = Math.round(
    collegeStudents.reduce((s, c) => s + c.readinessScore, 0) /
      Math.max(1, collegeStudents.length)
  );

  const chartData = collegeStudents.map((s) => ({
    name: s.name.split(" ")[0],
    value: s.readinessScore,
  }));

  const departmentSummary = useMemo(() => {
    const groups = new Map<string, { count: number; totalReadiness: number }>();
    for (const st of collegeStudents) {
      const prev = groups.get(st.department) || { count: 0, totalReadiness: 0 };
      groups.set(st.department, {
        count: prev.count + 1,
        totalReadiness: prev.totalReadiness + st.readinessScore,
      });
    }
    return Array.from(groups.entries()).map(([department, v]) => ({
      department,
      students: v.count,
      avgReadiness: Math.round(v.totalReadiness / v.count),
    }));
  }, [collegeStudents]);

  const navItems: PortalNavItem[] = [
    {
      href: "/portal/college",
      label: "College Dashboard",
      icon: LayoutDashboard,
      active: section === "dashboard",
      onClick: () => setSection("dashboard"),
    },
    {
      href: "/portal/college",
      label: "Student Management",
      icon: Users,
      active: section === "students",
      onClick: () => setSection("students"),
    },
    {
      href: "/portal/college",
      label: "Placement Readiness",
      icon: Briefcase,
      active: section === "placement",
      onClick: () => setSection("placement"),
    },
    {
      href: "/portal/college",
      label: "Skill Analytics",
      icon: Award,
      active: section === "skills",
      onClick: () => setSection("skills"),
    },
    {
      href: "/portal/college",
      label: "Training Programmes",
      icon: BookOpen,
      active: section === "training",
      onClick: () => setSection("training"),
    },
    {
      href: "/portal/college",
      label: "Mentor Allocation",
      icon: UserCheck,
      active: section === "mentors",
      onClick: () => setSection("mentors"),
    },
    {
      href: "/portal/college",
      label: "Placement Drives",
      icon: Building,
      active: section === "drives",
      onClick: () => setSection("drives"),
    },
    {
      href: "/portal/college",
      label: "Department Reports",
      icon: FileBarChart2,
      active: section === "reports",
      onClick: () => setSection("reports"),
    },
    {
      href: "/portal/college",
      label: "Opportunities",
      icon: GraduationCap,
      active: section === "opportunities",
      onClick: () => setSection("opportunities"),
    },
  ];

  const downloadReport = () => {
    const csv = [
      "Department,TrackedStudents,AvgReadiness",
      ...departmentSummary.map(
        (d) => `"${d.department}",${d.students},${d.avgReadiness}%`
      ),
    ].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "college-department-demo-report.csv";
    a.click();
    URL.revokeObjectURL(url);
    pushToast({ title: "Department demo CSV downloaded", variant: "success" });
  };

  return (
    <PortalShell requiredRole="college" portalTitle="College Portal" navItems={navItems}>
      <div className="space-y-6">
        {section === "dashboard" && (
          <>
            <div>
              <h1 className="text-2xl font-bold text-[#10283F]">College & Placement Dashboard</h1>
              <p className="text-sm text-slate-600">
                National Institute Demo Campus, Pune • Cohort readiness, drives, and mentor mapping.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard label="Tracked Demo Students" value={collegeStudents.length} icon={Users} accent="blue" />
              <StatCard label="Avg Readiness Score" value={`${avgReadiness}%`} icon={Award} accent="teal" />
              <StatCard label="Active Drives (Demo)" value={drives.length} icon={Building} accent="navy" />
              <StatCard
                label="Unassigned Mentors"
                value={collegeStudents.filter((s) => s.assignedMentor === "Unassigned").length}
                icon={UserCheck}
                accent="amber"
              />
            </div>

            <DashboardCard title="Grouped Skill-Development Insights (Demo Cohort)">
              <MetricBarChart
                data={departmentSummary.map((d) => ({
                  name: d.department.split(" ")[0],
                  value: d.avgReadiness,
                }))}
                color="#215ABD"
              />
            </DashboardCard>
          </>
        )}

        {(section === "students" || section === "placement" || section === "skills") && (
          <DashboardCard
            title={
              section === "students"
                ? "Student Management (Demo)"
                : section === "placement"
                ? "Placement Readiness Pipeline"
                : "Skill Development Analytics"
            }
          >
            <DataTable<CollegeStudentRecord>
              data={collegeStudents}
              keyExtractor={(s) => s.id}
              searchFilter={(s, q) =>
                s.name.toLowerCase().includes(q) || s.department.toLowerCase().includes(q)
              }
              columns={[
                {
                  key: "name",
                  header: "Student",
                  render: (s) => (
                    <div>
                      <p className="font-semibold text-[#10283F]">{s.name}</p>
                      <p className="text-xs text-slate-500">
                        {s.department} • {s.semester}
                      </p>
                    </div>
                  ),
                },
                { key: "goal", header: "Career Goal", render: (s) => <span className="text-xs">{s.careerGoal}</span> },
                {
                  key: "score",
                  header: "Readiness",
                  render: (s) => <span className="font-semibold text-[#00796B]">{s.readinessScore}%</span>,
                },
                {
                  key: "stage",
                  header: "Placement Stage",
                  render: (s) => <Badge variant="blue">{s.placementStage}</Badge>,
                },
              ]}
            />
          </DashboardCard>
        )}

        {section === "training" && (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <DashboardCard title="Active Training Programmes">
                <div className="space-y-3">
                  {trainingProgrammes.map((tp) => (
                    <div key={tp.id} className="rounded-xl border border-slate-200 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm font-bold text-[#10283F]">{tp.title}</h3>
                        <Badge variant="teal">{tp.status}</Badge>
                      </div>
                      <p className="mt-1 text-xs text-slate-600">
                        {tp.provider} • District: {tp.district} • Enrolled: {tp.enrolledCount}
                      </p>
                      <p className="mt-1.5 text-xs font-medium text-[#10283F]">
                        Completion Rate:{" "}
                        {tp.suppressed || tp.completionRatePercent === null
                          ? "Insufficient evidence (cohort < 5 suppressed)"
                          : `${tp.completionRatePercent}%`}
                      </p>
                    </div>
                  ))}
                </div>
              </DashboardCard>
            </div>
            <div className="lg:col-span-5">
              <DashboardCard title="Add Training Programme">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!progTitle.trim()) return;
                    addTrainingProgramme({
                      title: `${progTitle.trim()} (Demo)`,
                      provider: "Campus Skill Cell",
                      district: progDistrict,
                      enrolledCount: progEnrolled,
                      completionRatePercent: progEnrolled < 5 ? null : 80,
                      suppressed: progEnrolled < 5,
                      status: "Active",
                    });
                    setProgTitle("");
                  }}
                  className="space-y-3"
                >
                  <div>
                    <label className="block text-xs font-semibold text-[#10283F]">
                      Programme Title
                    </label>
                    <input
                      type="text"
                      value={progTitle}
                      onChange={(e) => setProgTitle(e.target.value)}
                      placeholder="e.g. Data Hygiene Workshop"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#10283F]">
                        District
                      </label>
                      <input
                        type="text"
                        value={progDistrict}
                        onChange={(e) => setProgDistrict(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#10283F]">
                        Enrolled Count
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={progEnrolled}
                        onChange={(e) => setProgEnrolled(Number(e.target.value))}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    className="w-full rounded-lg bg-[#215ABD] px-4 py-2 text-xs font-semibold text-white"
                  >
                    Create Programme
                  </button>
                </form>
              </DashboardCard>
            </div>
          </div>
        )}

        {section === "mentors" && (
          <DashboardCard title="Mentor Allocation">
            <div className="space-y-3">
              {collegeStudents.map((s) => (
                <div
                  key={s.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4"
                >
                  <div>
                    <p className="text-sm font-bold text-[#10283F]">{s.name}</p>
                    <p className="text-xs text-slate-600">
                      {s.department} • Current Mentor: <strong>{s.assignedMentor}</strong>
                    </p>
                  </div>
                  <select
                    aria-label={`Assign mentor for ${s.name}`}
                    value={s.assignedMentor}
                    onChange={(e) => assignMentorToStudent(s.id, e.target.value)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium"
                  >
                    <option value="Unassigned">Unassigned</option>
                    <option value="Siddharth Rao (Demo Mentor)">Siddharth Rao (Demo Mentor)</option>
                    <option value="Dr. Anjali Menon (Demo Mentor)">
                      Dr. Anjali Menon (Demo Mentor)
                    </option>
                  </select>
                </div>
              ))}
            </div>
          </DashboardCard>
        )}

        {section === "drives" && (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <DashboardCard title="Scheduled Placement Drives (Demo)">
                <div className="space-y-3">
                  {drives.map((d) => (
                    <div key={d.id} className="rounded-xl border border-slate-200 p-4 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-bold text-[#10283F]">{d.company}</span>
                        <Badge variant="teal">{d.status}</Badge>
                      </div>
                      <p className="mt-1 text-slate-700">
                        Role: {d.role} • Drive Date: {d.date} • Eligible: {d.eligibleDepts}
                      </p>
                    </div>
                  ))}
                </div>
              </DashboardCard>
            </div>
            <div className="lg:col-span-5">
              <DashboardCard title="Schedule Placement Drive">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!driveCompany.trim() || !driveRole.trim()) return;
                    setDrives((prev) => [
                      {
                        id: `drv-${Date.now()}`,
                        company: `${driveCompany.trim()} (Demo)`,
                        role: driveRole.trim(),
                        date: driveDate,
                        eligibleDepts: "All Eligible Branches",
                        status: "Scheduled",
                      },
                      ...prev,
                    ]);
                    setDriveCompany("");
                    setDriveRole("");
                    pushToast({ title: "Placement drive added (Demo)", variant: "success" });
                  }}
                  className="space-y-3"
                >
                  <div>
                    <label className="block text-xs font-semibold text-[#10283F]">
                      Recruiting Company
                    </label>
                    <input
                      type="text"
                      value={driveCompany}
                      onChange={(e) => setDriveCompany(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#10283F]">Role</label>
                    <input
                      type="text"
                      value={driveRole}
                      onChange={(e) => setDriveRole(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#10283F]">Drive Date</label>
                    <input
                      type="date"
                      value={driveDate}
                      onChange={(e) => setDriveDate(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full rounded-lg bg-[#215ABD] px-4 py-2 text-xs font-semibold text-white"
                  >
                    Add Drive
                  </button>
                </form>
              </DashboardCard>
            </div>
          </div>
        )}

        {section === "reports" && (
          <DashboardCard
            title="Department-Level Reports (Demo Export)"
            action={
              <button
                type="button"
                onClick={downloadReport}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#00796B] px-3.5 py-2 text-xs font-semibold text-white"
              >
                <Download className="h-4 w-4" /> Export CSV
              </button>
            }
          >
            <div className="space-y-3">
              {departmentSummary.map((dep) => (
                <div
                  key={dep.department}
                  className="flex items-center justify-between rounded-xl border border-slate-200 bg-[#F5F8FC] p-4 text-xs"
                >
                  <div>
                    <p className="text-sm font-bold text-[#10283F]">{dep.department}</p>
                    <p className="text-slate-600">{dep.students} tracked demo student(s)</p>
                  </div>
                  <Badge variant="teal">{dep.avgReadiness}% Avg Readiness</Badge>
                </div>
              ))}
            </div>
          </DashboardCard>
        )}

        {section === "opportunities" && (
          <DashboardCard title="Campus Opportunity Management">
            <DataTable<Opportunity>
              data={opportunities}
              keyExtractor={(o) => o.id}
              columns={[
                {
                  key: "title",
                  header: "Opportunity",
                  render: (o) => (
                    <div>
                      <p className="font-semibold text-[#10283F]">{o.title}</p>
                      <p className="text-xs text-slate-500">{o.organisation}</p>
                    </div>
                  ),
                },
                { key: "dl", header: "Deadline", render: (o) => <span className="text-xs">{o.deadline}</span> },
                {
                  key: "mod",
                  header: "Status",
                  render: (o) => (
                    <Badge variant={o.moderationStatus === "approved" ? "teal" : "amber"}>
                      {o.moderationStatus}
                    </Badge>
                  ),
                },
              ]}
            />
          </DashboardCard>
        )}
      </div>
    </PortalShell>
  );
}
