import React from "react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F5F8FC]">
      <Navbar />
      <main className="flex-1 mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <article className="enterprise-card p-6 sm:p-10 space-y-5 text-sm leading-relaxed text-slate-700">
          <h1 className="text-2xl font-bold text-[#10283F] sm:text-3xl">Privacy Policy</h1>
          <p className="text-xs text-slate-500">
            Last updated: December 2026 • Yuva Bharath Pilot Governance
          </p>
          <section className="space-y-2">
            <h2 className="text-base font-semibold text-[#10283F]">1. Consent-First Sharing</h2>
            <p>
              Students control which profile attributes, contact details, academic grades,
              resumes, and practice artifacts are visible to recruiters, mentors, and colleges.
              Recruiters can view only fields explicitly permitted by the student.
            </p>
          </section>
          <section className="space-y-2">
            <h2 className="text-base font-semibold text-[#10283F]">
              2. Skill Provenance Transparency
            </h2>
            <p>
              Yuva Bharath clearly distinguishes self-reported skills from independently assessed or
              mentor-verified skills so learners and reviewers understand the evidence basis for
              each claim.
            </p>
          </section>
          <section className="space-y-2">
            <h2 className="text-base font-semibold text-[#10283F]">
              3. Aggregate & Suppressed Public Reporting
            </h2>
            <p>
              Government Official dashboards present aggregated regional metrics only. Small groups
              are suppressed and labelled &ldquo;Insufficient evidence&rdquo; to prevent
              re-identification of individual learners.
            </p>
          </section>
          <section className="space-y-2">
            <h2 className="text-base font-semibold text-[#10283F]">4. Local Draft Storage</h2>
            <p>
              DraftBack stores application drafts locally in browser state during demo sessions and
              clearly indicates sync status without transmitting forms to external third-party
              websites.
            </p>
          </section>
        </article>
      </main>
      <Footer />
    </div>
  );
}
