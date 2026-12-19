import React from "react";
import Link from "next/link";
import { CheckCircle2, FileCheck2, Lock, RefreshCw, UserPlus } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";

export default function HowItWorksPage() {
  const steps = [
    {
      title: "1. Student Registration & Career Goal",
      desc: "Public registration creates a Student account only (never privileged roles). Students pick a target career role and enter baseline coursework.",
      icon: UserPlus,
    },
    {
      title: "2. Skill Gap Discovery & Practice Tasks",
      desc: "The platform maps target competencies against current skills and recommends practice tasks with clear deliverables.",
      icon: CheckCircle2,
    },
    {
      title: "3. Mentor Review & Digital Twin Verification",
      desc: "Mentors evaluate submitted evidence against rubrics. Verified tasks upgrade skills on the Career Digital Twin from self-reported to verified.",
      icon: FileCheck2,
    },
    {
      title: "4. FormReady, PrivacySafe & DraftBack",
      desc: "Before applying, FormReady flags missing fields and inconsistencies, PrivacySafe confirms exact fields shared, and DraftBack keeps offline drafts recoverable.",
      icon: Lock,
    },
    {
      title: "5. Multi-Portal Collaboration",
      desc: "Recruiters review permitted candidate evidence, Organisers judge hackathons, Colleges coordinate training, and Officials inspect suppressed aggregate dashboards.",
      icon: RefreshCw,
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F8FC]">
      <Navbar />
      <main className="flex-1 mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-8">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#215ABD]">
            Platform Workflow
          </p>
          <h1 className="mt-1 text-3xl font-bold text-[#10283F]">How Yuva Bharath Works</h1>
          <p className="mt-2 text-base text-slate-600">
            An end-to-end pathway from learning evidence to transparent opportunities.
          </p>
        </div>

        <div className="space-y-4">
          {steps.map((s) => {
            const Icon = s.icon;
            return (
              <div key={s.title} className="enterprise-card flex items-start gap-4 p-6">
                <div className="rounded-xl bg-[#215ABD]/10 p-3 text-[#215ABD]">
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-[#10283F]">{s.title}</h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{s.desc}</p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            href="/register"
            className="rounded-lg bg-[#215ABD] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1a499b]"
          >
            Register as Student
          </Link>
          <Link
            href="/login"
            className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-[#10283F] hover:bg-slate-50"
          >
            Sign In to Role Portals
          </Link>
        </div>
      </main>
      <Footer />
    </div>
  );
}
