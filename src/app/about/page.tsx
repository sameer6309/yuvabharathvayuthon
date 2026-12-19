import React from "react";
import Link from "next/link";
import { Building2, Eye, GraduationCap, ShieldCheck } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";

export default function AboutPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F5F8FC]">
      <Navbar />
      <main className="flex-1 mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#00796B]">
            About Yuva Bharath
          </p>
          <h1 className="mt-2 text-3xl font-bold text-[#10283F]">
            From Student Potential to Real Opportunities
          </h1>
          <p className="mt-4 text-base leading-relaxed text-slate-600">
            Yuva Bharath is designed to bridge the gap between classroom learning and verifiable
            career readiness across Indian campuses, districts, and employers. Instead of relying on
            unverified resume claims, students build structured evidence through practice tasks,
            mentor reviews, and assessments.
          </p>

          <div className="mt-8 grid gap-5 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-[#F5F8FC] p-5">
              <GraduationCap className="h-6 w-6 text-[#215ABD]" />
              <h2 className="mt-3 text-base font-semibold text-[#10283F]">
                Student Ownership & Digital Twin
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Learners own their Career Digital Twin and resume, with clear separation between
                self-reported skills and independently assessed or mentor-verified evidence.
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-[#F5F8FC] p-5">
              <ShieldCheck className="h-6 w-6 text-[#00796B]" />
              <h2 className="mt-3 text-base font-semibold text-[#10283F]">
                Consent-Controlled Sharing
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Recruiters and external partners can access only the specific profile fields and
                artifacts that a student explicitly permits.
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-[#F5F8FC] p-5">
              <Building2 className="h-6 w-6 text-[#10283F]" />
              <h2 className="mt-3 text-base font-semibold text-[#10283F]">
                Ecosystem Alignment
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Dedicated portals align Colleges, Mentors, Hackathon Organisers, Employers, and
                Platform Administrators under transparent moderation and audit logs.
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-[#F5F8FC] p-5">
              <Eye className="h-6 w-6 text-amber-600" />
              <h2 className="mt-3 text-base font-semibold text-[#10283F]">
                Privacy-Safe Public Analytics
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Government Official views rely strictly on aggregated metrics and suppress small
                cohorts as &ldquo;Insufficient evidence&rdquo; to protect individual privacy.
              </p>
            </div>
          </div>

          <div className="mt-8 flex flex-wrap gap-3 border-t border-slate-100 pt-6">
            <Link
              href="/how-it-works"
              className="rounded-lg bg-[#215ABD] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1a499b]"
            >
              See How It Works
            </Link>
            <Link
              href="/opportunities"
              className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-[#10283F] hover:bg-slate-50"
            >
              Explore Demo Opportunities
            </Link>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
