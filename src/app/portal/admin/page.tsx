"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Building2,
  CheckCircle2,
  Flag,
  GraduationCap,
  LayoutDashboard,
  RefreshCw,
  ScrollText,
  Settings,
  Shield,
  ShieldCheck,
  Trophy,
  Users,
  XCircle,
} from "lucide-react";
import { PortalShell, type PortalNavItem } from "@/components/layout/PortalShell";
import { useYuva } from "@/context/YuvaContext";
import { apiRequest } from "@/lib/api-client";
import { ROLE_META } from "@/lib/demo-data";
import { StatCard } from "@/components/ui/StatCard";
import { DashboardCard } from "@/components/ui/DashboardCard";
import { Badge } from "@/components/ui/Badge";
import { DataTable } from "@/components/ui/DataTable";
import { DashboardSkeleton } from "@/components/ui/Skeleton";
import { ErrorState } from "@/components/ui/States";
import type { AuditLogEntry, HackathonEvent, Opportunity, UserRole } from "@/types/yuva";

type AdminSection =
  | "dashboard"
  | "users"
  | "roles"
  | "colleges"
  | "organisations"
  | "mod-opps"
  | "mod-events"
  | "audit"
  | "settings";

interface AdminUserRow {
  id: string;
  email: string;
  name: string;
  institution: string;
  approved: number;
  role: UserRole;
}

interface AdminOrgRow {
  id: string;
  name: string;
  org_type: string;
  domain: string;
  verification_status: "Pending" | "Approved" | "Verified" | "Flagged";
}

interface AdminCollegeRow {
  id: string;
  name: string;
  state: string;
  district: string;
  college_type: string;
  affiliation: string;
  website: string;
  verification_status: "verified" | "pending" | "rejected";
  submitted_by: string;
}

interface AdminAuditRow {
  id: string;
  actor_id: string;
  actor_role: UserRole;
  action: string;
  resource: string;
  outcome: "Allowed" | "Blocked" | "Flagged";
  created_at: string;
}

export default function AdminPortalPage() {
  const {
    opportunities,
    moderateOpportunity,
    events,
    moderateEvent,
    pushToast,
  } = useYuva();

  const [section, setSection] = useState<AdminSection>("dashboard");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [organisations, setOrganisations] = useState<AdminOrgRow[]>([]);
  const [colleges, setColleges] = useState<AdminCollegeRow[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [collegeStatusFilter, setCollegeStatusFilter] = useState<
    "all" | "pending" | "verified" | "rejected"
  >("all");
  const [minCohortThreshold, setMinCohortThreshold] = useState(5);
  const [requireAdminApproval, setRequireAdminApproval] = useState(true);

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    const res = await apiRequest<{
      users: AdminUserRow[];
      organisations: AdminOrgRow[];
      colleges: AdminCollegeRow[];
      auditLogs: AdminAuditRow[];
    }>("/api/admin", { method: "GET" });
    setLoading(false);

    if (!res.ok || !res.data) {
      setLoadError(res.error || "Unable to load admin workspace from database.");
      return;
    }

    setUsers(res.data.users || []);
    setOrganisations(res.data.organisations || []);
    setColleges(res.data.colleges || []);
    setAuditLogs(
      (res.data.auditLogs || []).map((a) => ({
        id: a.id,
        timestamp: a.created_at,
        actor: a.actor_id,
        role: a.actor_role,
        action: a.action,
        resource: a.resource,
        outcome: a.outcome,
      }))
    );
  }, []);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  const navItems: PortalNavItem[] = [
    {
      href: "/portal/admin",
      label: "Platform Overview",
      icon: LayoutDashboard,
      active: section === "dashboard",
      onClick: () => setSection("dashboard"),
    },
    {
      href: "/portal/admin",
      label: "User Management",
      icon: Users,
      active: section === "users",
      onClick: () => setSection("users"),
    },
    {
      href: "/portal/admin",
      label: "Role Policies",
      icon: Shield,
      active: section === "roles",
      onClick: () => setSection("roles"),
    },
    {
      href: "/portal/admin",
      label: "College Directory",
      icon: GraduationCap,
      active: section === "colleges",
      onClick: () => setSection("colleges"),
    },
    {
      href: "/portal/admin",
      label: "Organisation Approvals",
      icon: Building2,
      active: section === "organisations",
      onClick: () => setSection("organisations"),
    },
    {
      href: "/portal/admin",
      label: "Opportunity Moderation",
      icon: Flag,
      active: section === "mod-opps",
      onClick: () => setSection("mod-opps"),
    },
    {
      href: "/portal/admin",
      label: "Event Moderation",
      icon: Trophy,
      active: section === "mod-events",
      onClick: () => setSection("mod-events"),
    },
    {
      href: "/portal/admin",
      label: "Audit Logs",
      icon: ScrollText,
      active: section === "audit",
      onClick: () => setSection("audit"),
    },
    {
      href: "/portal/admin",
      label: "Platform Settings",
      icon: Settings,
      active: section === "settings",
      onClick: () => setSection("settings"),
    },
  ];

  const handleRoleChange = async (profileId: string, newRole: UserRole) => {
    const res = await apiRequest<{ ok: boolean }>("/api/admin", {
      method: "PATCH",
      body: JSON.stringify({ action: "assign_role", profileId, role: newRole }),
    });
    if (!res.ok) {
      pushToast({
        title: "Role update failed",
        description: res.error || "Unable to update role in database.",
        variant: "warning",
      });
      return;
    }
    setUsers((prev) => prev.map((u) => (u.id === profileId ? { ...u, role: newRole } : u)));
    pushToast({
      title: "Role assignment updated",
      description: `User ${profileId} updated to ${ROLE_META[newRole].label}.`,
      variant: "success",
    });
    void loadWorkspace();
  };

  const handleVerifyOrg = async (orgId: string, status: "Approved" | "Verified" | "Flagged") => {
    const res = await apiRequest<{ ok: boolean }>("/api/admin", {
      method: "PATCH",
      body: JSON.stringify({ action: "verify_org", orgId, status }),
    });
    if (!res.ok) {
      pushToast({
        title: "Organisation update failed",
        description: res.error || "Unable to update organisation status.",
        variant: "warning",
      });
      return;
    }
    setOrganisations((prev) =>
      prev.map((o) => (o.id === orgId ? { ...o, verification_status: status } : o))
    );
    pushToast({ title: `Organisation marked ${status}`, variant: "success" });
    void loadWorkspace();
  };

  const handleVerifyCollege = async (
    collegeId: string,
    status: "verified" | "rejected" | "pending"
  ) => {
    const res = await apiRequest<{ ok: boolean }>("/api/admin", {
      method: "PATCH",
      body: JSON.stringify({ action: "verify_college", collegeId, status }),
    });
    if (!res.ok) {
      pushToast({
        title: "College verification failed",
        description: res.error || "Unable to update college directory status.",
        variant: "warning",
      });
      return;
    }
    setColleges((prev) =>
      prev.map((c) => (c.id === collegeId ? { ...c, verification_status: status } : c))
    );
    pushToast({
      title: `College status updated to ${status}`,
      variant: status === "verified" ? "success" : "warning",
    });
    void loadWorkspace();
  };

  const pendingCollegesCount = colleges.filter((c) => c.verification_status === "pending").length;
  const pendingOrgsCount = organisations.filter((o) => o.verification_status === "Pending").length;
  const filteredColleges =
    collegeStatusFilter === "all"
      ? colleges
      : colleges.filter((c) => c.verification_status === collegeStatusFilter);

  return (
    <PortalShell requiredRole="admin" portalTitle="Admin Portal" navItems={navItems}>
      <div className="space-y-6">
        {loading && users.length === 0 ? (
          <DashboardSkeleton />
        ) : loadError ? (
          <ErrorState
            title="Unable to Load Governance Workspace"
            message={loadError}
            onRetry={() => void loadWorkspace()}
          />
        ) : (
          <>
            {section === "dashboard" && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h1 className="text-2xl font-bold text-[#10283F]">Platform Governance Overview</h1>
                    <p className="text-sm text-slate-600">
                      User role provisioning, Indian College Directory verification, organisation
                      approvals, content moderation, and audit logs.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void loadWorkspace()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-[#10283F] hover:bg-slate-50"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Refresh Data
                  </button>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <StatCard label="Registered Accounts" value={users.length} icon={Users} accent="blue" />
                  <StatCard
                    label="Pending College Requests"
                    value={pendingCollegesCount}
                    hint={`${colleges.length} total directory entries`}
                    icon={GraduationCap}
                    accent="amber"
                  />
                  <StatCard
                    label="Pending Organisations"
                    value={pendingOrgsCount}
                    hint={`${organisations.length} total registered`}
                    icon={ShieldCheck}
                    accent="teal"
                  />
                  <StatCard label="Audit Log Events" value={auditLogs.length} icon={ScrollText} accent="navy" />
                </div>

                <DashboardCard title="Recent Server Audit Trail">
                  <DataTable<AuditLogEntry>
                    data={auditLogs}
                    keyExtractor={(a) => a.id}
                    pageSize={6}
                    columns={[
                      {
                        key: "ts",
                        header: "Timestamp",
                        render: (a) => <span className="text-xs">{a.timestamp}</span>,
                      },
                      {
                        key: "act",
                        header: "Action",
                        render: (a) => (
                          <div>
                            <p className="text-xs font-bold text-[#10283F]">{a.action}</p>
                            <p className="text-xs text-slate-500">{a.resource}</p>
                          </div>
                        ),
                      },
                      {
                        key: "out",
                        header: "Outcome",
                        render: (a) => (
                          <Badge
                            variant={
                              a.outcome === "Allowed"
                                ? "teal"
                                : a.outcome === "Blocked"
                                ? "red"
                                : "amber"
                            }
                          >
                            {a.outcome}
                          </Badge>
                        ),
                      },
                    ]}
                  />
                </DashboardCard>
              </>
            )}

            {section === "users" && (
              <DashboardCard
                title="User Management"
                subtitle="Authorised role assignments update both relational permissions and auth records with full audit trails."
              >
                <DataTable<AdminUserRow>
                  data={users}
                  keyExtractor={(u) => u.id}
                  searchFilter={(u, q) =>
                    u.name.toLowerCase().includes(q) ||
                    u.email.toLowerCase().includes(q) ||
                    u.institution.toLowerCase().includes(q)
                  }
                  columns={[
                    {
                      key: "user",
                      header: "User",
                      render: (u) => (
                        <div>
                          <p className="font-semibold text-[#10283F]">{u.name}</p>
                          <p className="text-xs text-slate-500">{u.email}</p>
                        </div>
                      ),
                    },
                    {
                      key: "org",
                      header: "Institution / Organisation",
                      render: (u) => <span className="text-xs">{u.institution || "—"}</span>,
                    },
                    {
                      key: "role",
                      header: "Assigned Role",
                      render: (u) => (
                        <select
                          aria-label={`Change role for ${u.name}`}
                          value={u.role}
                          onChange={(e) => void handleRoleChange(u.id, e.target.value as UserRole)}
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-[#10283F]"
                        >
                          {(Object.keys(ROLE_META) as UserRole[]).map((r) => (
                            <option key={r} value={r}>
                              {ROLE_META[r].label}
                            </option>
                          ))}
                        </select>
                      ),
                    },
                  ]}
                />
              </DashboardCard>
            )}

            {section === "roles" && (
              <DashboardCard title="Role-Based Access & Provisioning Policy">
                <div className="space-y-3">
                  {(Object.keys(ROLE_META) as UserRole[]).map((r) => (
                    <div
                      key={r}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-[#10283F]">
                            {ROLE_META[r].label}
                          </span>
                          <Badge variant={r === "government" || r === "admin" ? "amber" : "teal"}>
                            {r === "government" || r === "admin"
                              ? "Authorised Provisioning Required"
                              : "Public Registration Supported"}
                          </Badge>
                        </div>
                        <p className="mt-1 text-xs text-slate-600">{ROLE_META[r].description}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </DashboardCard>
            )}

            {section === "colleges" && (
              <DashboardCard
                title="Indian College Directory & Verification"
                subtitle="Review pending institutional submissions from students, mentors, and college representatives."
                action={
                  <select
                    aria-label="Filter colleges by verification status"
                    value={collegeStatusFilter}
                    onChange={(e) =>
                      setCollegeStatusFilter(
                        e.target.value as "all" | "pending" | "verified" | "rejected"
                      )
                    }
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#10283F]"
                  >
                    <option value="all">All Statuses ({colleges.length})</option>
                    <option value="pending">Pending Verification ({pendingCollegesCount})</option>
                    <option value="verified">Verified</option>
                    <option value="rejected">Rejected</option>
                  </select>
                }
              >
                <DataTable<AdminCollegeRow>
                  data={filteredColleges}
                  keyExtractor={(c) => c.id}
                  searchFilter={(c, q) =>
                    c.name.toLowerCase().includes(q) ||
                    c.state.toLowerCase().includes(q) ||
                    c.district.toLowerCase().includes(q)
                  }
                  columns={[
                    {
                      key: "name",
                      header: "Institution",
                      render: (c) => (
                        <div>
                          <p className="font-semibold text-[#10283F]">{c.name}</p>
                          <p className="text-xs text-slate-500">
                            {c.district}, {c.state} • {c.college_type}
                          </p>
                          {c.affiliation && (
                            <p className="text-[11px] text-slate-400">{c.affiliation}</p>
                          )}
                        </div>
                      ),
                    },
                    {
                      key: "status",
                      header: "Directory Status",
                      render: (c) => (
                        <Badge
                          variant={
                            c.verification_status === "verified"
                              ? "teal"
                              : c.verification_status === "rejected"
                              ? "red"
                              : "amber"
                          }
                        >
                          {c.verification_status === "verified"
                            ? "Verified"
                            : c.verification_status === "rejected"
                            ? "Rejected"
                            : "Pending Verification"}
                        </Badge>
                      ),
                    },
                    {
                      key: "actions",
                      header: "Review Action",
                      render: (c) => (
                        <div className="flex flex-wrap gap-2">
                          {c.verification_status !== "verified" && (
                            <button
                              type="button"
                              onClick={() => void handleVerifyCollege(c.id, "verified")}
                              className="inline-flex items-center gap-1 rounded-md bg-[#00796B] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#006357]"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                            </button>
                          )}
                          {c.verification_status !== "rejected" && (
                            <button
                              type="button"
                              onClick={() => void handleVerifyCollege(c.id, "rejected")}
                              className="inline-flex items-center gap-1 rounded-md border border-red-300 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-100"
                            >
                              <XCircle className="h-3.5 w-3.5" /> Reject
                            </button>
                          )}
                        </div>
                      ),
                    },
                  ]}
                />
              </DashboardCard>
            )}

            {section === "organisations" && (
              <DashboardCard
                title="Organisation & Employer Verification Queue"
                subtitle="Newly registered employers, colleges, and organisers enter as Pending until approved."
              >
                <div className="space-y-3">
                  {organisations.map((org) => (
                    <div
                      key={org.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-[#F5F8FC] p-4"
                    >
                      <div>
                        <p className="text-sm font-bold text-[#10283F]">{org.name}</p>
                        <p className="text-xs text-slate-600">
                          {org.org_type} {org.domain ? `• ${org.domain}` : ""}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge
                          variant={
                            org.verification_status === "Verified" ||
                            org.verification_status === "Approved"
                              ? "teal"
                              : org.verification_status === "Flagged"
                              ? "red"
                              : "amber"
                          }
                        >
                          {org.verification_status}
                        </Badge>
                        {org.verification_status !== "Verified" && (
                          <button
                            type="button"
                            onClick={() => void handleVerifyOrg(org.id, "Verified")}
                            className="rounded-lg bg-[#00796B] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#006357]"
                          >
                            Verify
                          </button>
                        )}
                        {org.verification_status !== "Flagged" && (
                          <button
                            type="button"
                            onClick={() => void handleVerifyOrg(org.id, "Flagged")}
                            className="rounded-lg border border-red-300 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                          >
                            Flag
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </DashboardCard>
            )}

            {section === "mod-opps" && (
              <DashboardCard title="Opportunity Moderation Queue">
                <DataTable<Opportunity>
                  data={opportunities}
                  keyExtractor={(o) => o.id}
                  columns={[
                    {
                      key: "title",
                      header: "Listing",
                      render: (o) => (
                        <div>
                          <p className="font-semibold text-[#10283F]">{o.title}</p>
                          <p className="text-xs text-slate-500">{o.organisation}</p>
                        </div>
                      ),
                    },
                    {
                      key: "status",
                      header: "Status",
                      render: (o) => (
                        <Badge
                          variant={
                            o.moderationStatus === "approved"
                              ? "teal"
                              : o.moderationStatus === "flagged"
                              ? "red"
                              : "amber"
                          }
                        >
                          {o.moderationStatus}
                        </Badge>
                      ),
                    },
                    {
                      key: "actions",
                      header: "Moderation",
                      render: (o) => (
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => moderateOpportunity(o.id, "approved")}
                            className="inline-flex items-center gap-1 rounded-md bg-[#00796B] px-2.5 py-1 text-xs font-semibold text-white"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => moderateOpportunity(o.id, "flagged")}
                            className="inline-flex items-center gap-1 rounded-md border border-red-300 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700"
                          >
                            <Flag className="h-3.5 w-3.5" /> Flag
                          </button>
                        </div>
                      ),
                    },
                  ]}
                />
              </DashboardCard>
            )}

            {section === "mod-events" && (
              <DashboardCard title="Event & Competition Moderation">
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
                    {
                      key: "mod",
                      header: "Status",
                      render: (e) => (
                        <Badge variant={e.moderationStatus === "approved" ? "teal" : "amber"}>
                          {e.moderationStatus}
                        </Badge>
                      ),
                    },
                    {
                      key: "act",
                      header: "Action",
                      render: (e) => (
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => moderateEvent(e.id, "approved")}
                            className="rounded-md bg-[#00796B] px-2.5 py-1 text-xs font-semibold text-white"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => moderateEvent(e.id, "pending")}
                            className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-700"
                          >
                            Hold Pending
                          </button>
                        </div>
                      ),
                    },
                  ]}
                />
              </DashboardCard>
            )}

            {section === "audit" && (
              <DashboardCard title="Audit Log Viewer">
                <DataTable<AuditLogEntry>
                  data={auditLogs}
                  keyExtractor={(a) => a.id}
                  searchFilter={(a, q) =>
                    a.action.toLowerCase().includes(q) || a.resource.toLowerCase().includes(q)
                  }
                  columns={[
                    {
                      key: "ts",
                      header: "Time",
                      render: (a) => <span className="text-xs">{a.timestamp}</span>,
                    },
                    {
                      key: "actor",
                      header: "Actor",
                      render: (a) => (
                        <span className="text-xs font-medium">
                          {a.actor} ({a.role})
                        </span>
                      ),
                    },
                    {
                      key: "action",
                      header: "Action",
                      render: (a) => <span className="text-xs font-bold">{a.action}</span>,
                    },
                    {
                      key: "res",
                      header: "Resource",
                      render: (a) => <span className="text-xs">{a.resource}</span>,
                    },
                    {
                      key: "out",
                      header: "Outcome",
                      render: (a) => (
                        <Badge
                          variant={
                            a.outcome === "Allowed"
                              ? "teal"
                              : a.outcome === "Blocked"
                              ? "red"
                              : "amber"
                          }
                        >
                          {a.outcome}
                        </Badge>
                      ),
                    },
                  ]}
                />
              </DashboardCard>
            )}

            {section === "settings" && (
              <DashboardCard
                title="Governance Threshold Settings"
                subtitle="Configure minimum cohort suppression and moderation policies."
              >
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    pushToast({
                      title: "Governance preference updated in current session",
                      description: `Cohort suppression threshold: ${minCohortThreshold}`,
                      variant: "info",
                    });
                  }}
                  className="max-w-lg space-y-4 text-sm"
                >
                  <div>
                    <label
                      htmlFor="sys-cohort"
                      className="block text-xs font-semibold text-[#10283F]"
                    >
                      Government Small-Cohort Suppression Threshold
                    </label>
                    <input
                      id="sys-cohort"
                      type="number"
                      min={5}
                      max={25}
                      value={minCohortThreshold}
                      onChange={(e) => setMinCohortThreshold(Number(e.target.value))}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <label className="flex items-center gap-2 text-xs font-semibold text-[#10283F]">
                    <input
                      type="checkbox"
                      checked={requireAdminApproval}
                      onChange={(e) => setRequireAdminApproval(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-[#215ABD]"
                    />
                    Require Admin moderation before newly created listings become public
                  </label>
                  <button
                    type="submit"
                    className="rounded-lg bg-[#215ABD] px-4 py-2 text-xs font-semibold text-white"
                  >
                    Apply Policy Settings
                  </button>
                </form>
              </DashboardCard>
            )}
          </>
        )}
      </div>
    </PortalShell>
  );
}
