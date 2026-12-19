"use client";

import React from "react";
import {
  Award,
  Briefcase,
  ClipboardCheck,
  FileCheck2,
  FilePenLine,
  FileText,
  FileUser,
  FolderGit2,
  Globe,
  Layers,
  LayoutDashboard,
  Map,
  Target,
  TrendingUp,
  Trophy,
  User,
} from "lucide-react";
import { PortalShell, type PortalNavItem } from "@/components/layout/PortalShell";

const STUDENT_NAV: PortalNavItem[] = [
  { href: "/portal/student", label: "Overview", icon: LayoutDashboard },
  { href: "/portal/student/profile", label: "My Profile", icon: User },
  { href: "/portal/student/resume", label: "Resume Builder", icon: FileText },
  { href: "/portal/student/resume-analyzer", label: "AI Resume Analyzer", icon: FileUser },
  { href: "/portal/student/goals", label: "Career Goals", icon: Target },
  { href: "/portal/student/opportunities", label: "Opportunities", icon: Briefcase },
  { href: "/portal/student/skill-gap", label: "Skill Gap Analysis", icon: TrendingUp },
  { href: "/portal/student/roadmap", label: "Learning Roadmap", icon: Map },
  { href: "/portal/student/practice", label: "Practice & Assessments", icon: ClipboardCheck },
  { href: "/portal/student/digital-twin", label: "Career Digital Twin", icon: Layers },
  { href: "/portal/student/projects", label: "My Projects", icon: FolderGit2 },
  { href: "/portal/student/achievements", label: "Achievements", icon: Trophy },
  { href: "/portal/student/applications", label: "Applications", icon: FileCheck2 },
  { href: "/portal/student/portfolio", label: "Portfolio Generator", icon: Globe },
  { href: "/portal/student/cover-letter", label: "Cover Letter Generator", icon: FilePenLine },
  // Preserve quick access note: My Skills stays accessible via /portal/student/skills
  { href: "/portal/student/skills", label: "My Skills", icon: Award },
];

export function StudentShell({ children }: { children: React.ReactNode }) {
  return (
    <PortalShell requiredRole="student" portalTitle="Student Portal" navItems={STUDENT_NAV}>
      {children}
    </PortalShell>
  );
}
