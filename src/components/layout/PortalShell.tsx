"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  ChevronDown,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
  User as UserIcon,
  X,
  type LucideIcon,
} from "lucide-react";
import { useYuva } from "@/context/YuvaContext";
import { ROLE_META } from "@/lib/demo-data";
import { verifyPortalAccess } from "@/lib/api-client";
import type { UserRole } from "@/types/yuva";
import { Badge } from "@/components/ui/Badge";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { DashboardSkeleton } from "@/components/ui/Skeleton";

export interface PortalNavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  active?: boolean;
  onClick?: () => void;
}

export function PortalShell({
  requiredRole,
  portalTitle,
  navItems,
  children,
}: {
  requiredRole: UserRole;
  portalTitle: string;
  navItems: PortalNavItem[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    user,
    hydrated,
    sessionExpired,
    logout,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
  } = useYuva();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [verifiedRole, setVerifiedRole] = useState<UserRole | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  const roleNotifications = notifications.filter(
    (n) => n.targetRole === requiredRole || n.targetRole === "all"
  );
  const unreadCount = roleNotifications.filter((n) => !n.read).length;

  useEffect(() => {
    if (!hydrated || loggingOut) return;

    if (!user) {
      const target = sessionExpired
        ? `/session-expired?next=${encodeURIComponent(pathname)}`
        : `/login?next=${encodeURIComponent(pathname)}`;
      router.replace(target);
      return;
    }

    if (user.role !== requiredRole) {
      router.replace(`/access-denied?attempted=${encodeURIComponent(pathname)}`);
      return;
    }

    if (verifiedRole === requiredRole) return;

    let cancelled = false;
    void verifyPortalAccess(requiredRole).then((res) => {
      if (cancelled) return;
      if (!res.ok) {
        if (res.status === 401) {
          router.replace(`/session-expired?next=${encodeURIComponent(pathname)}`);
        } else {
          router.replace(`/access-denied?attempted=${encodeURIComponent(pathname)}`);
        }
        return;
      }
      setVerifiedRole(requiredRole);
    });

    return () => {
      cancelled = true;
    };
  }, [hydrated, loggingOut, user, requiredRole, pathname, router, sessionExpired, verifiedRole]);

  const handleLogout = async () => {
    setLoggingOut(true);
    await logout();
    window.location.assign("/login?reason=logged_out");
  };

  if (loggingOut || !hydrated || !user || user.role !== requiredRole || verifiedRole !== requiredRole) {
    return (
      <div className="min-h-screen bg-[#F5F8FC] p-4 sm:p-6 lg:p-8">
        <div className="mx-auto max-w-7xl space-y-6">
          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-5 py-3 shadow-xs">
            <BrandLogo variant="light" subtitle={`Loading ${portalTitle}...`} />
            <span className="text-xs font-medium text-slate-500">Checking credentials</span>
          </div>
          <DashboardSkeleton />
        </div>
      </div>
    );
  }

  const renderSidebar = (isMobile = false) => {
    const isCompact = !isMobile && collapsed;
    return (
      <div className="flex h-full flex-col justify-between bg-[#10283F] text-slate-100">
        <div className="min-h-0 flex-1 flex flex-col">
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-4">
            <Link
              href={ROLE_META[user.role].portalPath}
              className="flex items-center min-w-0"
              title="Yuva Bharath"
            >
              <BrandLogo
                variant="dark"
                compact={isCompact}
                subtitle={portalTitle}
                size="sm"
              />
            </Link>

            {isMobile ? (
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                aria-label="Close sidebar"
                className="rounded-md p-1 text-slate-300 hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setCollapsed((v) => !v)}
                aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                className="rounded-md p-1 text-slate-300 hover:bg-white/10 hover:text-white"
              >
                {collapsed ? (
                  <PanelLeftOpen className="h-4 w-4" />
                ) : (
                  <PanelLeftClose className="h-4 w-4" />
                )}
              </button>
            )}
          </div>

          <nav
            aria-label={`${portalTitle} navigation`}
            className="flex-1 space-y-1 overflow-y-auto p-2.5"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = item.active !== undefined ? item.active : pathname === item.href;
              const commonClass = `flex items-center gap-3 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                active
                  ? "bg-[#215ABD] text-white shadow-xs"
                  : "text-slate-300 hover:bg-white/10 hover:text-white"
              } ${isCompact ? "justify-center" : ""}`;

              if (item.onClick) {
                return (
                  <button
                    key={`${item.href}-${item.label}`}
                    type="button"
                    title={isCompact ? item.label : undefined}
                    onClick={() => {
                      item.onClick?.();
                      setSidebarOpen(false);
                    }}
                    className={`w-full text-left ${commonClass}`}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {!isCompact && <span className="truncate">{item.label}</span>}
                  </button>
                );
              }
              return (
                <Link
                  key={`${item.href}-${item.label}`}
                  href={item.href}
                  title={isCompact ? item.label : undefined}
                  onClick={() => setSidebarOpen(false)}
                  className={commonClass}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {!isCompact && <span className="truncate">{item.label}</span>}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-white/10 p-3 space-y-2.5">
          {!isCompact && (
            <div className="rounded-lg bg-white/5 p-3 text-xs">
              <p className="font-semibold text-white truncate">{user.name}</p>
              <p className="text-slate-300 truncate">
                {user.organisation || ROLE_META[user.role].label}
              </p>
              <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-[#64DFCD]">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                <span>Verified {ROLE_META[user.role].label}</span>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => void handleLogout()}
            title={isCompact ? "Logout" : undefined}
            className={`flex w-full items-center gap-2.5 rounded-lg border border-white/15 px-3 py-2 text-xs font-semibold text-slate-100 hover:bg-white/10 ${
              isCompact ? "justify-center" : ""
            }`}
          >
            <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
            {!isCompact && <span>Logout</span>}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="flex min-h-screen bg-[#F5F8FC]">
      {/* Collapsible Desktop Sidebar */}
      <aside
        className={`no-print hidden shrink-0 transition-[width] duration-200 lg:block ${
          collapsed ? "w-[72px]" : "w-64"
        }`}
      >
        <div className="sticky top-0 h-screen">{renderSidebar(false)}</div>
      </aside>

      {/* Mobile Drawer Sidebar */}
      {sidebarOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#10283F]/50"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-72 max-w-[85vw]">{renderSidebar(true)}</aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-30 border-b border-slate-200 bg-white">
          <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                aria-label="Open portal navigation"
                className="rounded-lg border border-slate-200 p-2 text-[#10283F] lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="truncate text-base font-bold text-[#10283F] sm:text-lg">
                    {portalTitle}
                  </span>
                  <Badge variant="teal">{ROLE_META[user.role].label}</Badge>
                </div>
                <p className="hidden text-xs text-slate-500 sm:block">
                  Signed in as {user.name} ({user.email})
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {/* Notifications Dropdown */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen((v) => !v);
                    setProfileOpen(false);
                  }}
                  aria-label="Notifications"
                  className="relative rounded-lg border border-slate-200 bg-white p-2 text-slate-700 hover:bg-slate-50"
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-amber-600 text-[10px] font-bold text-white">
                      {unreadCount}
                    </span>
                  )}
                </button>
                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 max-w-[90vw] rounded-xl border border-slate-200 bg-white p-3 shadow-lg z-40">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                      <span className="text-xs font-semibold text-[#10283F]">Notifications</span>
                      <button
                        type="button"
                        onClick={markAllNotificationsRead}
                        className="text-[11px] font-medium text-[#215ABD] hover:underline"
                      >
                        Mark all read
                      </button>
                    </div>
                    <div className="mt-2 max-h-64 space-y-2 overflow-y-auto">
                      {roleNotifications.length === 0 ? (
                        <p className="py-4 text-center text-xs text-slate-500">
                          No notifications for this portal.
                        </p>
                      ) : (
                        roleNotifications.map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => markNotificationRead(n.id)}
                            className={`w-full rounded-lg border p-2.5 text-left transition-colors ${
                              n.read
                                ? "border-slate-100 bg-white"
                                : "border-[#215ABD]/20 bg-[#215ABD]/5"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-[#10283F]">{n.title}</span>
                              <span className="text-[10px] text-slate-400">{n.timestamp}</span>
                            </div>
                            <p className="mt-1 text-xs text-slate-600">{n.message}</p>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Profile Menu */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen((v) => !v);
                    setNotifOpen(false);
                  }}
                  aria-expanded={profileOpen}
                  aria-label="Open profile menu"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#10283F] hover:bg-slate-50"
                >
                  <UserIcon className="h-3.5 w-3.5 text-[#215ABD]" />
                  <span className="hidden sm:inline max-w-[120px] truncate">{user.name}</span>
                  <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                </button>
                {profileOpen && (
                  <div className="absolute right-0 mt-2 w-64 rounded-xl border border-slate-200 bg-white p-3 shadow-lg z-40 text-xs">
                    <div className="border-b border-slate-100 pb-2.5">
                      <p className="font-semibold text-[#10283F] truncate">{user.name}</p>
                      <p className="text-slate-500 truncate">{user.email}</p>
                      {user.organisation && (
                        <p className="mt-0.5 text-[11px] text-slate-600 truncate">
                          {user.organisation}
                        </p>
                      )}
                    </div>
                    <div className="mt-2 space-y-1">
                      {user.role === "student" && (
                        <>
                          <Link
                            href="/portal/student/profile"
                            onClick={() => setProfileOpen(false)}
                            className="block rounded-lg px-2.5 py-1.5 font-medium text-slate-700 hover:bg-slate-100"
                          >
                            Edit Student Profile
                          </Link>
                          <Link
                            href="/portal/student/privacy"
                            onClick={() => setProfileOpen(false)}
                            className="block rounded-lg px-2.5 py-1.5 font-medium text-slate-700 hover:bg-slate-100"
                          >
                            Privacy &amp; Consent Settings
                          </Link>
                        </>
                      )}
                      <Link
                        href="/"
                        onClick={() => setProfileOpen(false)}
                        className="block rounded-lg px-2.5 py-1.5 font-medium text-slate-700 hover:bg-slate-100"
                      >
                        Public Website Home
                      </Link>
                      <button
                        type="button"
                        onClick={() => void handleLogout()}
                        className="flex w-full items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-left font-semibold text-red-700 hover:bg-red-50"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        Sign Out
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
