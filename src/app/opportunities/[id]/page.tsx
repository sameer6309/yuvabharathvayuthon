import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Building2, Calendar, MapPin } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Badge } from "@/components/ui/Badge";
import { CATEGORY_LABELS, DirectApplyButton } from "@/components/ui/OpportunityCard";
import { getOpportunityById } from "@/lib/services/opportunity-service";
import { getServerSession } from "@/lib/server-auth";

export const dynamic = "force-dynamic";

export default async function OpportunityDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await getServerSession();
  const includeUnapproved =
    session.authenticated &&
    ["admin", "recruiter", "organiser", "college"].includes(session.user.role);

  const opportunity = await getOpportunityById(id, includeUnapproved);

  if (!opportunity) {
    notFound();
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F8FC]">
      <Navbar />

      <main className="flex-1 mx-auto w-full max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
        <Link
          href="/opportunities"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#215ABD] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Opportunities
        </Link>

        <article className="enterprise-card mt-5 p-6 sm:p-8 space-y-6">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="blue">{CATEGORY_LABELS[opportunity.category]}</Badge>
              {opportunity.isDemoContent && <Badge variant="amber">Demo Data</Badge>}
            </div>

            <h1 className="text-2xl font-bold text-[#10283F] sm:text-3xl">
              {opportunity.title}
            </h1>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <Building2 className="h-4 w-4 text-slate-400" />
                {opportunity.organisation}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-slate-400" />
                {opportunity.location} ({opportunity.mode})
              </span>
              <span className="inline-flex items-center gap-1.5 text-amber-800">
                <Calendar className="h-4 w-4" />
                <span className="font-semibold">Deadline:</span> {opportunity.deadline}
              </span>
            </div>
          </div>

          <section className="space-y-2">
            <h2 className="text-sm font-bold text-[#10283F]">Overview</h2>
            <p className="text-sm leading-relaxed text-slate-700">{opportunity.description}</p>
          </section>

          <section className="grid gap-4 rounded-xl bg-[#F5F8FC] p-4 sm:grid-cols-2 text-sm">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Eligibility
              </p>
              <p className="mt-1 text-[#10283F]">{opportunity.eligibility}</p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Stipend / Terms
              </p>
              <p className="mt-1 text-[#10283F]">{opportunity.stipendOrSalary}</p>
            </div>
          </section>

          {opportunity.requiredSkills.length > 0 && (
            <section className="space-y-2">
              <h2 className="text-sm font-bold text-[#10283F]">Required Skills</h2>
              <div className="flex flex-wrap gap-2">
                {opportunity.requiredSkills.map((sk) => (
                  <span
                    key={sk}
                    className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700"
                  >
                    {sk}
                  </span>
                ))}
              </div>
            </section>
          )}

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-6">
            <p className="text-xs text-slate-500">
              Official application portals open in a new browser tab.
            </p>
            <DirectApplyButton
              applicationUrl={opportunity.applicationUrl}
              label="Direct Apply"
              className="min-w-[180px]"
            />
          </div>
        </article>
      </main>

      <Footer />
    </div>
  );
}
