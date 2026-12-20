import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  BookOpen,
  Briefcase,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  FileCheck2,
  GraduationCap,
  Landmark,
  Layers,
  Lock,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Target,
  Trophy,
  UserCheck,
} from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { CinematicIntro } from "@/components/layout/CinematicIntro";

const WORKFLOW_STEPS = [
  {
    step: "Step 01",
    title: "Select a Career Direction",
    desc: "Choose a target role and map baseline coursework against structured competency expectations.",
    icon: Target,
  },
  {
    step: "Step 02",
    title: "Complete Practice & Assessments",
    desc: "Work on practical deliverables and rubric-based evaluations rather than passive checklists.",
    icon: ClipboardCheck,
  },
  {
    step: "Step 03",
    title: "Build Verified Evidence",
    desc: "Separate self-reported abilities from mentor-reviewed submissions on your Career Digital Twin.",
    icon: Layers,
  },
  {
    step: "Step 04",
    title: "Apply With Consent Controls",
    desc: "Share only the exact resume and skill evidence you approve using FormReady and PrivacySafe.",
    icon: ShieldCheck,
  },
];

const JOURNEY_NODES = [
  { label: "1. Career Goal", icon: Target },
  { label: "2. Practice", icon: Sparkles },
  { label: "3. Assessment", icon: ClipboardCheck },
  { label: "4. Evidence", icon: Layers },
  { label: "5. Opportunity", icon: Briefcase },
  { label: "6. Application", icon: FileCheck2 },
  { label: "7. Feedback", icon: MessageSquare },
];

const OPPORTUNITY_CATEGORIES = [
  {
    title: "Private Jobs",
    desc: "Entry-level technical, operations, and analyst positions published by verified organisations.",
    icon: Briefcase,
    tone: "bg-[#215ABD]/10 text-[#215ABD]",
  },
  {
    title: "Internships",
    desc: "Structured industrial and project internships matched to demonstrated student skills.",
    icon: Compass,
    tone: "bg-[#00796B]/10 text-[#00796B]",
  },
  {
    title: "Government Vacancies",
    desc: "Public-sector apprenticeships and technical openings organised with clear eligibility rules.",
    icon: Landmark,
    tone: "bg-[#10283F]/10 text-[#10283F]",
  },
  {
    title: "Scholarships",
    desc: "Merit and skill-advancement grants supporting undergraduate and vocational learners.",
    icon: Award,
    tone: "bg-amber-100 text-amber-800",
  },
  {
    title: "Competitions & Hackathons",
    desc: "Team challenges, civic hackathons, and evaluated project submissions.",
    icon: Trophy,
    tone: "bg-[#215ABD]/10 text-[#215ABD]",
  },
  {
    title: "Higher Studies",
    desc: "Postgraduate fellowships, research tracks, and specialised academic pathways.",
    icon: BookOpen,
    tone: "bg-[#00796B]/10 text-[#00796B]",
  },
];

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F5F8FC] text-[#10283F]">
      <CinematicIntro />
      <Navbar />

      <main className="flex-1">
        {/* HERO SECTION */}
        <section className="border-b border-slate-200 bg-white">
          <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:px-8 lg:py-20">
            <div className="lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#00796B]/25 bg-[#00796B]/5 px-3 py-1 text-xs font-semibold text-[#00796B]">
                <ShieldCheck className="h-3.5 w-3.5" />
                Yuva Bharath — From Student Potential to Real Opportunities
              </div>

              <h1 className="mt-4 text-3xl font-bold tracking-tight text-[#10283F] sm:text-5xl sm:leading-tight">
                Your Potential Deserves an Opportunity.
              </h1>

              <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
                Discover your skills, build practical experience and connect with career
                opportunities through Yuva Bharath.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  href="/opportunities"
                  className="inline-flex items-center gap-2 rounded-lg bg-[#215ABD] px-5 py-3 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#1a499b]"
                >
                  Explore Opportunities
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/register"
                  className="inline-flex items-center gap-2 rounded-lg bg-[#00796B] px-5 py-3 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#006357]"
                >
                  Get Started
                </Link>
                <Link
                  href="/login"
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-[#10283F] transition-colors hover:bg-slate-50"
                >
                  Login
                </Link>
              </div>

              <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 border-t border-slate-100 pt-6 text-xs font-medium text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-[#00796B]" />
                  Verified Skill Evidence Separation
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-[#00796B]" />
                  Student-Controlled Sharing Consent
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-[#00796B]" />
                  Indian Campus & District Directory
                </span>
              </div>
            </div>

            {/* Structured Platform Architecture Preview Card (No fake metrics) */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-slate-200 bg-[#10283F] p-6 text-white shadow-sm sm:p-7">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#64DFCD]">
                  Evidence-First Architecture
                </p>
                <h2 className="mt-2 text-xl font-bold text-white">
                  Seven Role-Specific Workspaces
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                  Dedicated server-verified portals connect students, mentors, colleges,
                  organisers, recruiters, public officials, and platform governance.
                </p>

                <div className="mt-5 grid grid-cols-2 gap-2.5 text-xs">
                  {[
                    { label: "Student Portal", href: "/login/student", note: "Digital Twin & Resume" },
                    { label: "Mentor Portal", href: "/login/mentor", note: "Rubric Task Review" },
                    { label: "College Portal", href: "/login/college", note: "Placement & Training" },
                    { label: "Recruiter Portal", href: "/login/recruiter", note: "Consented Evidence" },
                    { label: "Organiser Portal", href: "/login/organiser", note: "Hackathons & Teams" },
                    { label: "Official & Admin", href: "/login", note: "Authorised Access" },
                  ].map((item) => (
                    <Link
                      key={item.label}
                      href={item.href}
                      className="rounded-xl border border-white/15 bg-white/5 p-3 transition-colors hover:bg-white/10"
                    >
                      <span className="block font-semibold text-white">{item.label}</span>
                      <span className="mt-0.5 block text-[11px] text-slate-300">{item.note}</span>
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* HOW YUVA BHARATH WORKS */}
        <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#215ABD]">
                How Yuva Bharath Works
              </p>
              <h2 className="mt-1 text-2xl font-bold text-[#10283F] sm:text-3xl">
                Structured Progression Beyond Unverified Resumes
              </h2>
            </div>
            <Link
              href="/how-it-works"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#215ABD] hover:underline"
            >
              Read Full Workflow
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {WORKFLOW_STEPS.map((w) => {
              const Icon = w.icon;
              return (
                <div key={w.title} className="enterprise-card p-6">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#00796B]">
                      {w.step}
                    </span>
                    <div className="rounded-lg bg-[#215ABD]/10 p-2 text-[#215ABD]">
                      <Icon className="h-4 w-4" />
                    </div>
                  </div>
                  <h3 className="mt-4 text-base font-bold text-[#10283F]">{w.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{w.desc}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* STUDENT CAREER JOURNEY */}
        <section className="border-y border-slate-200 bg-white">
          <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
            <div className="text-center">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#00796B]">
                Student Career Journey
              </p>
              <h2 className="mt-1 text-2xl font-bold text-[#10283F]">
                Seven Connected Milestones from Potential to Feedback
              </h2>
            </div>

            <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
              {JOURNEY_NODES.map((node) => {
                const Icon = node.icon;
                return (
                  <div
                    key={node.label}
                    className="flex flex-col items-center rounded-xl border border-slate-200 bg-[#F5F8FC] p-4 text-center"
                  >
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#215ABD] shadow-xs">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="mt-3 text-xs font-semibold text-[#10283F]">{node.label}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* SKILLS & LEARNING (FOR STUDENTS) */}
        <section id="for-students" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-6">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#00796B]">
                For Students — Skills and Learning
              </p>
              <h2 className="mt-1 text-2xl font-bold text-[#10283F] sm:text-3xl">
                Transparent Career Digital Twin & Practice Engine
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
                Track what you have claimed, what you have submitted, and what mentors have
                independently verified. Rules-based skill mapping highlights concrete next steps
                without exaggerated claims.
              </p>

              <ul className="mt-6 space-y-3 text-sm text-slate-700">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#00796B]" />
                  <span>
                    <strong>Career Digital Twin:</strong> Separates self-reported skills from
                    submitted work, assessed rubrics, and mentor-verified evidence.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#00796B]" />
                  <span>
                    <strong>Structured Resume Builder:</strong> Edit education, projects, and
                    certifications while controlling recruiter visibility toggles.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#00796B]" />
                  <span>
                    <strong>Application Assistant:</strong> FormReady completeness checks,
                    PrivacySafe consent preview, and DraftBack recovery tracking.
                  </span>
                </li>
              </ul>

              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  href="/register?type=student"
                  className="rounded-lg bg-[#215ABD] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1a499b]"
                >
                  Register as Student
                </Link>
                <Link
                  href="/login/student"
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-[#10283F] hover:bg-slate-50"
                >
                  Student Login
                </Link>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:col-span-6">
              <div className="enterprise-card p-5">
                <Layers className="h-5 w-5 text-[#215ABD]" />
                <h3 className="mt-3 text-sm font-bold text-[#10283F]">Self-Reported vs Verified</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Recruiters always see whether a competency is self-declared or backed by mentor
                  rubric review.
                </p>
              </div>
              <div className="enterprise-card p-5">
                <Lock className="h-5 w-5 text-[#00796B]" />
                <h3 className="mt-3 text-sm font-bold text-[#10283F]">PrivacySafe Controls</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Email, phone number, grades, and resume sharing can be toggled or revoked per
                  audience.
                </p>
              </div>
              <div className="enterprise-card p-5">
                <Sparkles className="h-5 w-5 text-[#215ABD]" />
                <h3 className="mt-3 text-sm font-bold text-[#10283F]">Rules-Based Roadmap</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Explainable skill recommendations derived from your selected role goal and
                  existing deliverables.
                </p>
              </div>
              <div className="enterprise-card p-5">
                <FileCheck2 className="h-5 w-5 text-[#00796B]" />
                <h3 className="mt-3 text-sm font-bold text-[#10283F]">Honest Application State</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Applications remain as drafts until you explicitly review shared fields and confirm
                  submission.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* OPPORTUNITIES (6 CATEGORIES) */}
        <section className="border-y border-slate-200 bg-white">
          <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#215ABD]">
                  Opportunities Across Six Tracks
                </p>
                <h2 className="mt-1 text-2xl font-bold text-[#10283F] sm:text-3xl">
                  Jobs, Internships, Public Roles, Scholarships & Hackathons
                </h2>
              </div>
              <Link
                href="/opportunities"
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-[#10283F] hover:bg-slate-50"
              >
                Browse Opportunity Directory
              </Link>
            </div>

            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {OPPORTUNITY_CATEGORIES.map((cat) => {
                const Icon = cat.icon;
                return (
                  <div key={cat.title} className="enterprise-card p-5">
                    <div className={`inline-flex rounded-lg p-2.5 ${cat.tone}`}>
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="mt-3 text-base font-bold text-[#10283F]">{cat.title}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{cat.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* COLLEGES & RECRUITERS */}
        <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="grid gap-6 lg:grid-cols-2">
            {/* College Partnerships */}
            <div id="colleges" className="enterprise-card p-7">
              <div className="inline-flex rounded-lg bg-[#215ABD]/10 p-2.5 text-[#215ABD]">
                <GraduationCap className="h-6 w-6" />
              </div>
              <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-[#215ABD]">
                College Partnerships
              </p>
              <h2 className="mt-1 text-xl font-bold text-[#10283F]">
                Campus Readiness, Training & Mentor Coordination
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                Institutions across all Indian states and districts can register campus cells,
                connect students with mentors, monitor department skill progression, and coordinate
                placement drives with transparent verification controls.
              </p>
              <ul className="mt-4 space-y-2 text-xs text-slate-700">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-[#00796B]" />
                  Searchable Indian College Directory with admin verification workflow
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-[#00796B]" />
                  Small-cohort privacy suppression on grouped departmental metrics
                </li>
              </ul>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  href="/register?type=college"
                  className="rounded-lg bg-[#10283F] px-4 py-2 text-xs font-semibold text-white hover:bg-[#173857]"
                >
                  Register College Representative
                </Link>
                <Link
                  href="/login/college"
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-[#10283F] hover:bg-slate-50"
                >
                  College Login
                </Link>
              </div>
            </div>

            {/* Recruiter Connections */}
            <div id="for-recruiters" className="enterprise-card p-7">
              <div className="inline-flex rounded-lg bg-[#00796B]/10 p-2.5 text-[#00796B]">
                <Building2 className="h-6 w-6" />
              </div>
              <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-[#00796B]">
                Recruiter Connections
              </p>
              <h2 className="mt-1 text-xl font-bold text-[#10283F]">
                Evaluate Practical Evidence Permitted by Candidates
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                Publish internships and entry-level roles under platform moderation, filter
                candidates by verified competencies, review task artifacts that students explicitly
                share, and manage interview stages cleanly.
              </p>
              <ul className="mt-4 space-y-2 text-xs text-slate-700">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-[#00796B]" />
                  Strict student consent gates mask unshared contact details automatically
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-[#00796B]" />
                  Clear distinction between self-reported skills and verified deliverables
                </li>
              </ul>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  href="/register?type=recruiter"
                  className="rounded-lg bg-[#00796B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#006357]"
                >
                  Register Recruiter / Business
                </Link>
                <Link
                  href="/login/recruiter"
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-[#10283F] hover:bg-slate-50"
                >
                  Recruiter Login
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* PLATFORM BENEFITS */}
        <section className="border-t border-slate-200 bg-white">
          <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
            <div className="text-center">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#215ABD]">
                Platform Benefits & Governance
              </p>
              <h2 className="mt-1 text-2xl font-bold text-[#10283F]">
                Built for Real Institutional & National Pilot Standards
              </h2>
            </div>

            <div className="mt-8 grid gap-5 md:grid-cols-3">
              <div className="rounded-xl border border-slate-200 bg-[#F5F8FC] p-6">
                <UserCheck className="h-5 w-5 text-[#215ABD]" />
                <h3 className="mt-3 text-base font-bold text-[#10283F]">
                  No Auto-Approved Privilege
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  Public signups cannot claim Government or Administrator access, and newly
                  registered institutions enter a verification queue for review.
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-[#F5F8FC] p-6">
                <ShieldCheck className="h-5 w-5 text-[#00796B]" />
                <h3 className="mt-3 text-base font-bold text-[#10283F]">
                  Privacy-Preserving Regional Views
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  District dashboards use aggregated metrics and suppress cohorts under five learners
                  as &ldquo;Insufficient assessed evidence&rdquo;.
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-[#F5F8FC] p-6">
                <Landmark className="h-5 w-5 text-[#10283F]" />
                <h3 className="mt-3 text-base font-bold text-[#10283F]">
                  Pan-India Location & College Coverage
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  Covers all 28 Indian states and 8 Union Territories with district mapping and a
                  searchable, administrator-verified College Directory.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
