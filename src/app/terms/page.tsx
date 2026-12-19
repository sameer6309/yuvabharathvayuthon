import React from "react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";

export default function TermsPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F5F8FC]">
      <Navbar />
      <main className="flex-1 mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <article className="enterprise-card p-6 sm:p-10 space-y-5 text-sm leading-relaxed text-slate-700">
          <h1 className="text-2xl font-bold text-[#10283F] sm:text-3xl">Terms & Conditions</h1>
          <p className="text-xs text-slate-500">
            Last updated: December 2026 • Yuva Bharath Pilot Governance
          </p>
          <section className="space-y-2">
            <h2 className="text-base font-semibold text-[#10283F]">1. Role & Access Integrity</h2>
            <p>
              Public self-registration grants a Student role only. Institutional, employer,
              organiser, mentor, government, and administrative roles require verified provisioning
              and server-side authorization in production environments.
            </p>
          </section>
          <section className="space-y-2">
            <h2 className="text-base font-semibold text-[#10283F]">2. Authentic Evidence</h2>
            <p>
              Users must submit authentic coursework, code, or project artifacts for practice tasks
              and competitions. Misrepresentation may result in moderation review or revocation of
              verified badges.
            </p>
          </section>
          <section className="space-y-2">
            <h2 className="text-base font-semibold text-[#10283F]">3. Demo Content Notice</h2>
            <p>
              Any profile, vacancy, scholarship, or district metric marked &ldquo;Demo&rdquo; is
              illustrative pilot data only and does not represent an active commercial offer or
              official government notification.
            </p>
          </section>
        </article>
      </main>
      <Footer />
    </div>
  );
}
