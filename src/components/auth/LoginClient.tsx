"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Award,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  Landmark,
  Lock,
  Mail,
  Target,
  UserCheck,
  Users,
} from "lucide-react";
import { loginRequest } from "@/lib/api-client";
import { useYuva } from "@/context/YuvaContext";
import { BrandLogo } from "@/components/layout/BrandLogo";

export type LoginRoleSlug =
  | "student"
  | "mentor"
  | "organiser"
  | "college"
  | "recruiter"
  | "government";

const PUBLIC_TAB_SLUGS: LoginRoleSlug[] = [
  "student",
  "mentor",
  "organiser",
  "college",
  "recruiter",
];

const ROLE_LOGIN_CONFIG: Record<
  LoginRoleSlug,
  {
    title: string;
    subtitle: string;
    emailLabel: string;
    emailPlaceholder: string;
    registerLabel: string;
    registerHref: string;
    portalHref: string;
    icon: typeof GraduationCap;
    tabLabel: string;
  }
> = {
  student: {
    title: "Student Login",
    subtitle: "Access your skills, Career Digital Twin, practice tasks, and applications.",
    emailLabel: "Student Email Address",
    emailPlaceholder: "student@institution.edu.in",
    registerLabel: "Student Registration",
    registerHref: "/register?type=student",
    portalHref: "/login/student",
    icon: GraduationCap,
    tabLabel: "Student",
  },
  mentor: {
    title: "Mentor Login",
    subtitle: "Review student task submissions, issue feedback, and recommend practice paths.",
    emailLabel: "Mentor Email Address",
    emailPlaceholder: "mentor@organisation.in",
    registerLabel: "Mentor Registration",
    registerHref: "/register?type=mentor",
    portalHref: "/login/mentor",
    icon: UserCheck,
    tabLabel: "Mentor",
  },
  organiser: {
    title: "Organiser Login",
    subtitle: "Manage hackathons, team registrations, project evaluations, and leaderboards.",
    emailLabel: "Organiser Email Address",
    emailPlaceholder: "organiser@campusforum.in",
    registerLabel: "Organiser Registration",
    registerHref: "/register?type=organiser",
    portalHref: "/login/organiser",
    icon: Calendar,
    tabLabel: "Organiser",
  },
  college: {
    title: "College Login",
    subtitle: "Monitor campus placement readiness, training programmes, and mentor allocation.",
    emailLabel: "Official College Email",
    emailPlaceholder: "placement@college.edu.in",
    registerLabel: "College Representative Registration",
    registerHref: "/register?type=college",
    portalHref: "/login/college",
    icon: Users,
    tabLabel: "College",
  },
  recruiter: {
    title: "Recruiter Login",
    subtitle: "Manage internship & job openings and review consented student skill evidence.",
    emailLabel: "Official Work Email",
    emailPlaceholder: "talent@company.in",
    registerLabel: "Recruiter Registration",
    registerHref: "/register?type=recruiter",
    portalHref: "/login/recruiter",
    icon: Building2,
    tabLabel: "Recruiter",
  },
  government: {
    title: "Government Official Login",
    subtitle:
      "Access privacy-protected regional skill aggregates and authorised district analytics.",
    emailLabel: "Official Government Email",
    emailPlaceholder: "official@department.gov.in",
    registerLabel: "",
    registerHref: "",
    portalHref: "/login/government",
    icon: Landmark,
    tabLabel: "Government",
  },
};

function CareerIllustration() {
  return (
    <svg
      viewBox="0 0 420 200"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="w-full max-w-md"
      role="img"
      aria-label="Illustration of student skill growth and verified opportunities"
    >
      <rect x="8" y="10" width="404" height="180" rx="18" fill="#173857" stroke="#285178" />
      <path
        d="M42 146 C105 138, 145 102, 204 92 C262 82, 305 50, 368 42"
        stroke="#00796B"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path
        d="M42 146 C105 138, 145 102, 204 92 C262 82, 305 50, 368 42 L368 164 L42 164 Z"
        fill="#00796B"
        fillOpacity="0.16"
      />
      <rect x="34" y="34" width="132" height="52" rx="10" fill="#FFFFFF" fillOpacity="0.96" />
      <circle cx="54" cy="60" r="10" fill="#EAF1FC" />
      <circle cx="54" cy="60" r="4" fill="#215ABD" />
      <rect x="72" y="50" width="76" height="8" rx="4" fill="#10283F" />
      <rect x="72" y="64" width="54" height="6" rx="3" fill="#64748B" />

      <rect x="148" y="112" width="142" height="54" rx="10" fill="#FFFFFF" fillOpacity="0.96" />
      <circle cx="170" cy="139" r="11" fill="#E6F4F1" />
      <path
        d="M165 139 L169 143 L176 135"
        stroke="#00796B"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x="190" y="128" width="84" height="8" rx="4" fill="#10283F" />
      <rect x="190" y="142" width="60" height="6" rx="3" fill="#00796B" />

      <circle cx="368" cy="42" r="11" fill="#215ABD" stroke="#FFFFFF" strokeWidth="3" />
      <circle cx="204" cy="92" r="7" fill="#00796B" stroke="#FFFFFF" strokeWidth="2.5" />
    </svg>
  );
}

export function LoginClient({
  reason: initialReason,
  nextPath: initialNextPath,
  initialRole = "student",
  dedicatedMode = false,
}: {
  reason?: string;
  nextPath?: string;
  initialRole?: LoginRoleSlug;
  dedicatedMode?: boolean;
}) {
  const router = useRouter();
  const { setAuthenticatedUser, pushToast } = useYuva();

  const [selectedRole, setSelectedRole] = useState<LoginRoleSlug>(initialRole);
  const [reason, setReason] = useState(initialReason);
  const [nextPath, setNextPath] = useState(initialNextPath);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const activeCfg = ROLE_LOGIN_CONFIG[selectedRole];

  React.useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const r = sp.get("reason");
    const n = sp.get("next");
    if (r) setReason(r);
    if (n) setNextPath(n);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Please enter a valid email address.");
      return;
    }
    if (!password) {
      setError("Please enter your password.");
      return;
    }

    setLoading(true);
    const res = await loginRequest(email.trim(), password, rememberMe);
    setLoading(false);

    if (!res.ok || !res.data) {
      setError(res.error || "Invalid credentials. Please check your email and password.");
      return;
    }

    setAuthenticatedUser(res.data.user);

    const roleMismatch = dedicatedMode && res.data.user.role !== selectedRole;
    pushToast({
      title: `Welcome back, ${res.data.user.name}`,
      description: roleMismatch
        ? `Server verified account role: ${res.data.user.role}. Redirecting to your authorised portal.`
        : "Session verified. Opening your role portal.",
      variant: roleMismatch ? "warning" : "success",
    });

    const destination =
      nextPath && nextPath.startsWith(res.data.redirectTo)
        ? nextPath
        : res.data.redirectTo;
    // Use full navigation so the newly set HttpOnly cookie is guaranteed on the /portal/* request
    window.location.assign(destination);
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-[#F5F8FC]">
      {/* LEFT BRANDING PANEL */}
      <section className="relative flex flex-col justify-between bg-[#10283F] px-6 py-8 text-white sm:px-10 lg:col-span-5 lg:px-12 lg:py-10">
        <div>
          <Link href="/" className="inline-block">
            <BrandLogo variant="dark" size="lg" showTagline />
          </Link>

          <div className="mt-8 max-w-xl">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#00796B]/50 bg-[#00796B]/20 px-3 py-1 text-xs font-semibold text-[#64DFCD]">
              Verified Career &amp; Skill Ecosystem
            </span>
            <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              Your Potential Deserves an Opportunity.
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-300 sm:text-base">
              Discover your career path, demonstrate practical evidence, and connect with relevant
              opportunities across India.
            </p>
          </div>

          <div className="mt-7 hidden sm:block">
            <CareerIllustration />
          </div>

          <ul className="mt-7 space-y-3 max-w-md">
            <li className="flex items-center gap-3 text-sm text-slate-100">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/10 text-[#64DFCD]">
                <Target className="h-4 w-4" aria-hidden="true" />
              </span>
              <span>Discover your career direction and skill gaps.</span>
            </li>
            <li className="flex items-center gap-3 text-sm text-slate-100">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/10 text-[#64DFCD]">
                <Award className="h-4 w-4" aria-hidden="true" />
              </span>
              <span>Build practical, mentor-reviewed evidence.</span>
            </li>
            <li className="flex items-center gap-3 text-sm text-slate-100">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/10 text-[#64DFCD]">
                <Briefcase className="h-4 w-4" aria-hidden="true" />
              </span>
              <span>Connect with internships, jobs, and scholarships.</span>
            </li>
          </ul>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-5 text-xs text-slate-400">
          <span>Server-verified role portals • Consent-first privacy</span>
          <div className="flex items-center gap-4">
            <Link href="/" className="hover:text-white">
              Home
            </Link>
            <Link href="/about" className="hover:text-white">
              About
            </Link>
            <Link href="/privacy" className="hover:text-white">
              Privacy
            </Link>
            <Link href="/terms" className="hover:text-white">
              Terms
            </Link>
          </div>
        </div>
      </section>

      {/* RIGHT LOGIN PANEL */}
      <main className="flex flex-col items-center justify-center px-4 py-8 sm:px-8 lg:col-span-7">
        <div className="w-full max-w-lg">
          {/* Role Selection Tabs */}
          <div className="mb-4">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                {dedicatedMode ? "Switch Portal Login" : "Select Portal Login"}
              </span>
              <Link href="/" className="text-xs font-semibold text-[#215ABD] hover:underline">
                Back to Website
              </Link>
            </div>
            <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
              {PUBLIC_TAB_SLUGS.map((slug) => {
                const cfg = ROLE_LOGIN_CONFIG[slug];
                const Icon = cfg.icon;
                const active = selectedRole === slug;
                return dedicatedMode ? (
                  <Link
                    key={slug}
                    href={cfg.portalHref}
                    className={`flex flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2.5 text-center text-xs font-semibold transition-colors ${
                      active
                        ? "border-[#215ABD] bg-[#215ABD] text-white shadow-xs"
                        : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                    }`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    <span>{cfg.tabLabel}</span>
                  </Link>
                ) : (
                  <button
                    key={slug}
                    type="button"
                    onClick={() => {
                      setSelectedRole(slug);
                      setError(null);
                    }}
                    className={`flex flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2.5 text-center text-xs font-semibold transition-colors ${
                      active
                        ? "border-[#215ABD] bg-[#215ABD] text-white shadow-xs"
                        : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                    }`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    <span>{cfg.tabLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm sm:p-9">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="lg:hidden">
                <BrandLogo variant="light" size="sm" />
              </div>
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#00796B]">
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Authenticated Server Login</span>
              </div>
            </div>

            <div className="mt-3 flex items-center justify-between gap-2">
              <h2 className="text-2xl font-bold text-[#10283F]">{activeCfg.title}</h2>
              {!dedicatedMode && (
                <Link
                  href={activeCfg.portalHref}
                  className="text-xs font-semibold text-[#215ABD] hover:underline"
                >
                  Open dedicated page
                </Link>
              )}
            </div>
            <p className="mt-1 text-sm text-slate-600">{activeCfg.subtitle}</p>

            {reason === "expired" && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <span>Your previous session expired. Please sign in again to continue.</span>
              </div>
            )}

            {reason === "logged_out" && (
              <div
                role="status"
                className="mt-4 flex items-start gap-2 rounded-xl border border-[#00796B]/30 bg-[#00796B]/10 p-3 text-xs text-[#00796B]"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <span>You have been securely signed out.</span>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-800"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="login-email"
                  className="block text-sm font-semibold text-[#10283F]"
                >
                  {activeCfg.emailLabel}
                </label>
                <div className="relative mt-1.5">
                  <Mail
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    id="login-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={activeCfg.emailPlaceholder}
                    className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-3 text-sm text-[#10283F] placeholder:text-slate-400 focus:border-[#00796B]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-sm font-semibold text-[#10283F]"
                >
                  Password
                </label>
                <div className="relative mt-1.5">
                  <Lock
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    id="login-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-10 text-sm text-[#10283F] placeholder:text-slate-400 focus:border-[#00796B]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    aria-pressed={showPassword}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-500 hover:bg-slate-100 hover:text-[#10283F]"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 text-xs">
                <label className="inline-flex items-center gap-2 font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-[#00796B]"
                  />
                  Remember me
                </label>
                <Link
                  href="/forgot-password"
                  className="font-semibold text-[#215ABD] hover:underline"
                >
                  Forgot password?
                </Link>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#00796B] px-5 py-3 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#006357] disabled:opacity-60"
              >
                {loading ? "Signing in..." : `Sign in as ${activeCfg.tabLabel}`}
                {!loading && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
              </button>
            </form>

            {activeCfg.registerHref ? (
              <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-5 text-sm">
                <span className="text-slate-600">Need an account?</span>
                <Link
                  href={activeCfg.registerHref}
                  className="font-semibold text-[#215ABD] hover:underline"
                >
                  {activeCfg.registerLabel} →
                </Link>
              </div>
            ) : (
              <div className="mt-6 border-t border-slate-100 pt-4 text-xs text-slate-600">
                Government Official accounts are provisioned by authorised administrators and
                cannot be created via public registration.
              </div>
            )}
          </div>

          <p className="mt-4 text-center text-xs text-slate-600">
            Role verification happens strictly on the server. Authorised{" "}
            <Link href="/login/government" className="font-semibold text-[#215ABD] hover:underline">
              Government Officials
            </Link>{" "}
            and Platform Administrators may sign in using their provisioned credentials.
          </p>
        </div>
      </main>
    </div>
  );
}
