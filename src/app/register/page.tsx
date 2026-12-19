"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Building2,
  Calendar,
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  Loader2,
  ShieldAlert,
  UserCheck,
  Users,
} from "lucide-react";
import {
  fetchDistrictsByState,
  registerAccountRequest,
} from "@/lib/api-client";
import { getStatesAndUTs } from "@/lib/data/india-locations";
import { useYuva } from "@/context/YuvaContext";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { SearchableSelect, type SearchableOption } from "@/components/ui/SearchableSelect";
import { CollegeSelector } from "@/components/forms/CollegeSelector";
import type { UserRole } from "@/types/yuva";

const REGISTER_ACCOUNT_TYPES: Array<{
  value: "student" | "mentor" | "organiser" | "college" | "recruiter";
  label: string;
  hint: string;
  icon: typeof GraduationCap;
}> = [
  {
    value: "student",
    label: "Student",
    hint: "Skills, Digital Twin, Resume & Opportunities",
    icon: GraduationCap,
  },
  {
    value: "mentor",
    label: "Mentor",
    hint: "Review practice tasks & guide learners",
    icon: UserCheck,
  },
  {
    value: "organiser",
    label: "Organiser",
    hint: "Host hackathons, teams & evaluations",
    icon: Calendar,
  },
  {
    value: "college",
    label: "College Representative",
    hint: "Campus readiness, training & placements",
    icon: Users,
  },
  {
    value: "recruiter",
    label: "Recruiter / Business",
    hint: "Post openings & review consented evidence",
    icon: Building2,
  },
];

const COURSES = [
  "B.Tech / B.E.",
  "B.Sc / BCA",
  "B.Com / BBA",
  "B.A.",
  "M.Tech / M.E.",
  "M.Sc / MCA",
  "MBA",
  "Diploma / Polytechnic",
  "ITI / Vocational Certificate",
  "Other Degree / Programme",
];

const YEARS_OF_STUDY = [
  "1st Year",
  "2nd Year",
  "3rd Year",
  "4th Year / Final Year",
  "5th Year (Integrated / Dual)",
  "Recent Graduate",
];

const CAREER_INTERESTS = [
  "Full-Stack Product Engineering",
  "Frontend & Accessibility Engineering",
  "Data & Public Governance Analytics",
  "Cloud, DevOps & Cybersecurity",
  "Embedded Systems & Electronics",
  "Product Design & Research",
  "Public Administration & Policy Tech",
];

const ORG_TYPES = [
  "Campus Technical Society",
  "University Innovation Cell",
  "Non-Profit / Civic Tech Community",
  "Industry Association",
  "Hackathon & Competition Body",
];

const INDUSTRIES = [
  "Software & Digital Services",
  "Manufacturing & Engineering",
  "FinTech & Banking",
  "HealthTech & Biotech",
  "EdTech & Skilling",
  "Public Sector / GovTech Partner",
  "Consulting & Analytics",
  "Other Industry",
];

export default function RegisterPage() {
  const router = useRouter();
  const { setAuthenticatedUser, pushToast } = useYuva();

  const [accountType, setAccountType] = useState<
    "student" | "mentor" | "organiser" | "college" | "recruiter"
  >("student");

  // Common fields
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [state, setState] = useState("");
  const [district, setDistrict] = useState("");
  const [districts, setDistricts] = useState<string[]>([]);
  const [loadingDistricts, setLoadingDistricts] = useState(false);

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);

  // College directory selection (Student, Mentor, College)
  const [collegeId, setCollegeId] = useState("");
  const [collegeName, setCollegeName] = useState("");
  const [collegeLocation, setCollegeLocation] = useState("");
  const [collegeType, setCollegeType] = useState("");
  const [collegeAffiliation, setCollegeAffiliation] = useState("");
  const [collegeVerificationStatus, setCollegeVerificationStatus] = useState("");
  const [mentorAffilMode, setMentorAffilMode] = useState<"college" | "organisation">("college");

  // Student-specific
  const [course, setCourse] = useState(COURSES[0]);
  const [department, setDepartment] = useState("");
  const [yearOfStudy, setYearOfStudy] = useState(YEARS_OF_STUDY[2]);
  const [graduationYear, setGraduationYear] = useState("2027");
  const [careerInterest, setCareerInterest] = useState(CAREER_INTERESTS[0]);

  // Mentor-specific
  const [mentorOrganisation, setMentorOrganisation] = useState("");
  const [qualification, setQualification] = useState("");
  const [expertise, setExpertise] = useState("");
  const [experienceYears, setExperienceYears] = useState("");
  const [mentoringAreas, setMentoringAreas] = useState("");

  // Organiser-specific
  const [orgName, setOrgName] = useState("");
  const [orgType, setOrgType] = useState(ORG_TYPES[0]);
  const [eventInterests, setEventInterests] = useState("");

  // College Rep-specific
  const [designation, setDesignation] = useState("");
  const [collegeWebsite, setCollegeWebsite] = useState("");

  // Recruiter-specific
  const [companyName, setCompanyName] = useState("");
  const [industry, setIndustry] = useState(INDUSTRIES[0]);
  const [companyWebsite, setCompanyWebsite] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [redirecting, setRedirecting] = useState(false);
  const bottomErrorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const t = sp.get("type");
    if (
      t === "student" ||
      t === "mentor" ||
      t === "organiser" ||
      t === "college" ||
      t === "recruiter"
    ) {
      setAccountType(t);
    }
  }, []);

  useEffect(() => {
    if (!state) {
      setDistricts([]);
      return;
    }
    let cancelled = false;
    setLoadingDistricts(true);
    void fetchDistrictsByState(state).then((res) => {
      if (cancelled) return;
      setLoadingDistricts(false);
      if (res.ok && res.data) {
        setDistricts(res.data.districts);
      } else {
        setDistricts([]);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [state]);

  const stateOptions: SearchableOption[] = useMemo(
    () =>
      getStatesAndUTs().map((s) => ({
        value: s.name,
        label: s.name,
        subtitle: `${s.type} • ${s.districts.length} districts`,
      })),
    []
  );

  const districtOptions: SearchableOption[] = useMemo(
    () => districts.map((d) => ({ value: d, label: d })),
    [districts]
  );

  const clearSelectedCollege = () => {
    setCollegeId("");
    setCollegeName("");
    setCollegeLocation("");
    setCollegeType("");
    setCollegeAffiliation("");
    setCollegeVerificationStatus("");
  };

  const applySelectedCollege = (c: {
    id: string;
    name: string;
    location: string;
    collegeType: string;
    affiliation: string;
    verificationStatus: string;
  }) => {
    setCollegeId(c.id);
    setCollegeName(c.name);
    setCollegeLocation(c.location);
    setCollegeType(c.collegeType);
    setCollegeAffiliation(c.affiliation);
    setCollegeVerificationStatus(c.verificationStatus);
  };

  const handleStateChange = (nextState: string) => {
    setState(nextState);
    setDistrict("");
    clearSelectedCollege();
  };

  const handleDistrictChange = (nextDistrict: string) => {
    setDistrict(nextDistrict);
    clearSelectedCollege();
  };

  const failValidation = (
    message: string,
    fields: Record<string, string>,
    focusId?: string
  ) => {
    setError(message);
    setFieldErrors(fields);
    requestAnimationFrame(() => {
      if (focusId) {
        const el = document.getElementById(focusId);
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "center" });
          el.focus({ preventScroll: true });
          return;
        }
      }
      bottomErrorRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || redirecting) return;
    setError(null);
    setFieldErrors({});
    setSuccessMessage(null);

    if (name.trim().length < 2) {
      failValidation(
        "Please enter your full name (at least 2 characters).",
        { name: "Enter at least 2 characters." },
        "reg-name"
      );
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      failValidation(
        "Please enter a valid email address.",
        { email: "Enter a valid email address." },
        "reg-email"
      );
      return;
    }
    const cleanMobile = mobile
      .replace(/[\s()-]+/g, "")
      .replace(/^0([6-9]\d{9})$/, "$1");
    if (!/^(\+91)?[6-9]\d{9}$/.test(cleanMobile)) {
      failValidation(
        "Please enter a valid 10-digit Indian mobile number (starting with 6–9).",
        { mobile: "Enter a 10-digit mobile number starting with 6–9." },
        "reg-mobile"
      );
      return;
    }
    if (!state) {
      failValidation("Please select your State or Union Territory.", {
        state: "Select a State / UT.",
      });
      return;
    }
    if (!district) {
      failValidation("Please select your District / City.", {
        district: "Select a District / City.",
      });
      return;
    }

    if (accountType === "student") {
      if (!collegeName.trim()) {
        failValidation(
          "Please select your college from the directory or submit a college verification request.",
          { college: "Select your college or request verification above." }
        );
        return;
      }
      if (!department.trim()) {
        failValidation(
          "Please enter your academic department or branch (e.g., Computer Science & Engineering).",
          { department: "Enter your department / branch." },
          "stu-dept"
        );
        return;
      }
    } else if (accountType === "mentor") {
      const affil = mentorAffilMode === "college" ? collegeName : mentorOrganisation;
      if (!affil.trim()) {
        failValidation("Please select your college or enter your organisation.", {
          college: "College or organisation is required.",
        });
        return;
      }
      if (!qualification.trim() || !expertise.trim()) {
        failValidation(
          "Please provide your qualification and domain expertise.",
          { qualification: "Required", expertise: "Required" },
          "men-qual"
        );
        return;
      }
    } else if (accountType === "organiser") {
      if (!orgName.trim()) {
        failValidation(
          "Please enter your organisation name.",
          { orgName: "Organisation name is required." },
          "org-name"
        );
        return;
      }
    } else if (accountType === "college") {
      if (!collegeName.trim()) {
        failValidation("Please select or submit your college institution.", {
          college: "Select your college.",
        });
        return;
      }
      if (!designation.trim()) {
        failValidation(
          "Please enter your official campus designation.",
          { designation: "Designation is required." },
          "col-desig"
        );
        return;
      }
    } else if (accountType === "recruiter") {
      if (!companyName.trim()) {
        failValidation(
          "Please enter your company or employer name.",
          { companyName: "Company name is required." },
          "rec-comp"
        );
        return;
      }
    }

    if (password.length < 8) {
      failValidation(
        "Password must be at least 8 characters long.",
        { password: "Minimum 8 characters required." },
        "reg-pw"
      );
      return;
    }
    if (password !== confirmPassword) {
      failValidation(
        "Passwords do not match.",
        { confirmPassword: "Must match the password entered above." },
        "reg-cpw"
      );
      return;
    }
    if (!termsAccepted) {
      failValidation(
        "Please accept the Terms & Conditions and Privacy Policy to continue.",
        { termsAccepted: "Please tick the consent box below." },
        "reg-terms"
      );
      return;
    }

    const resolvedOrganisation =
      accountType === "student"
        ? collegeName.trim()
        : accountType === "mentor"
        ? (mentorAffilMode === "college" ? collegeName : mentorOrganisation).trim()
        : accountType === "organiser"
        ? orgName.trim()
        : accountType === "college"
        ? collegeName.trim()
        : companyName.trim();

    setSubmitting(true);
    try {
      const res = await registerAccountRequest({
        name: name.trim(),
        email: email.trim(),
        mobile: cleanMobile,
        password,
        confirmPassword,
        accountType: accountType as UserRole,
        termsAccepted,
        organisation: resolvedOrganisation,
        state,
        district,
        collegeId: collegeId || undefined,
        collegeName: collegeName || undefined,
        collegeLocation: collegeLocation || undefined,
        collegeType: collegeType || undefined,
        collegeAffiliation: collegeAffiliation || undefined,
        collegeVerificationStatus: collegeVerificationStatus || undefined,
        course: accountType === "student" ? course : undefined,
        department: accountType === "student" ? department.trim() : undefined,
        yearOfStudy: accountType === "student" ? yearOfStudy : undefined,
        graduationYear: accountType === "student" ? graduationYear : undefined,
        careerInterest: accountType === "student" ? careerInterest : undefined,
        qualification: accountType === "mentor" ? qualification.trim() : undefined,
        expertise: accountType === "mentor" ? expertise.trim() : undefined,
        experienceYears: accountType === "mentor" ? experienceYears.trim() : undefined,
        mentoringAreas: accountType === "mentor" ? mentoringAreas.trim() : undefined,
        orgType: accountType === "organiser" ? orgType : undefined,
        eventInterests: accountType === "organiser" ? eventInterests.trim() : undefined,
        designation: accountType === "college" ? designation.trim() : undefined,
        website:
          accountType === "college"
            ? collegeWebsite.trim()
            : accountType === "recruiter"
            ? companyWebsite.trim()
            : undefined,
        industry: accountType === "recruiter" ? industry : undefined,
        city: accountType === "recruiter" ? district : undefined,
      });

      if (!res.ok || !res.data) {
        setSubmitting(false);
        failValidation(res.error || "Registration could not be completed. Please try again.", {});
        return;
      }

      if (res.data.requiresEmailVerification) {
        setSubmitting(false);
        setRedirecting(true);
        setSuccessMessage(
          "Account created! Please verify your email address before signing in."
        );
        pushToast({
          title: "Email verification required",
          description: "Check your inbox to activate your account.",
          variant: "info",
        });
        router.replace(`/verify-email?email=${encodeURIComponent(res.data.user.email)}`);
        return;
      }

      setSubmitting(false);
      setRedirecting(true);
      const destination = res.data.redirectTo || `/portal/${res.data.user.role}`;
      setSuccessMessage(
        `Account created successfully for ${res.data.user.name}. Redirecting to your portal...`
      );
      setAuthenticatedUser(res.data.user);
      pushToast({
        title: "Account created & verified",
        description: `Redirecting to your ${res.data.user.role} portal.`,
        variant: "success",
      });
      router.replace(destination);
      setTimeout(() => {
        if (typeof window !== "undefined" && window.location.pathname === "/register") {
          window.location.assign(destination);
        }
      }, 450);
    } catch (err) {
      setSubmitting(false);
      failValidation(
        err instanceof Error
          ? err.message
          : "Network or server error while creating account. Please try again.",
        {}
      );
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F8FC] py-8 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl">
        {/* Header Bar */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <Link href="/">
            <BrandLogo variant="light" size="lg" showTagline />
          </Link>
          <div className="flex items-center gap-3 text-sm">
            <Link href="/" className="font-medium text-slate-600 hover:text-[#10283F]">
              Home
            </Link>
            <Link
              href={`/login/${accountType}`}
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#10283F] hover:bg-slate-50"
            >
              Sign In Instead
            </Link>
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {/* Navy Top Banner */}
          <div className="bg-[#10283F] px-6 py-7 text-white sm:px-8">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#64DFCD]">
              Create Yuva Bharath Account
            </p>
            <h1 className="mt-1 text-2xl font-bold text-white">
              Select Your Role & Complete Institutional Details
            </h1>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-300 sm:text-sm">
              Structured registration tailored for students, mentors, event organisers, campus
              representatives, and employers across India.
            </p>
          </div>

          <div className="p-6 sm:p-8">
            {/* Step 1: Account Type Cards */}
            <div>
              <span className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
                1. Choose Account Type
              </span>
              <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
                {REGISTER_ACCOUNT_TYPES.map((t) => {
                  const Icon = t.icon;
                  const active = accountType === t.value;
                  return (
                    <button
                      key={t.value}
                      type="button"
                      onClick={() => {
                        setAccountType(t.value);
                        setError(null);
                      }}
                      className={`flex flex-col items-start rounded-xl border p-3 text-left transition-colors ${
                        active
                          ? "border-[#215ABD] bg-[#215ABD]/5 ring-2 ring-[#215ABD]/15"
                          : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 ${active ? "text-[#215ABD]" : "text-slate-500"}`}
                      />
                      <span className="mt-2 text-xs font-bold text-[#10283F]">{t.label}</span>
                      <span className="mt-0.5 text-[11px] leading-snug text-slate-500">
                        {t.hint}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Governance Note */}
            <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <p>
                Government Official and Administrator accounts require authorised provisioning and
                cannot be requested through public registration. Newly registered organisations and
                submitted colleges remain <strong>Pending Verification</strong> until approved.
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="mt-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs font-medium text-red-800"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-6">
              {/* Section 2: Identity & Location */}
              <div className="space-y-4">
                <h2 className="border-b border-slate-100 pb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  2. Basic Contact & Indian Location
                </h2>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="reg-name" className="block text-sm font-medium text-[#10283F]">
                      {accountType === "college"
                        ? "Representative Name *"
                        : accountType === "recruiter"
                        ? "Contact Person Full Name *"
                        : "Full Name *"}
                    </label>
                    <input
                      id="reg-name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Enter full legal name"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-[#10283F]"
                    />
                  </div>

                  <div>
                    <label htmlFor="reg-email" className="block text-sm font-medium text-[#10283F]">
                      {accountType === "college"
                        ? "Official College Email *"
                        : accountType === "recruiter"
                        ? "Official Work Email *"
                        : "Email Address *"}
                    </label>
                    <input
                      id="reg-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={
                        accountType === "college" || accountType === "recruiter"
                          ? "name@organisation.edu.in"
                          : "you@example.in"
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-[#10283F]"
                    />
                  </div>

                  <div>
                    <label htmlFor="reg-mobile" className="block text-sm font-medium text-[#10283F]">
                      Mobile Number (India) *
                    </label>
                    <input
                      id="reg-mobile"
                      type="tel"
                      required
                      value={mobile}
                      onChange={(e) => setMobile(e.target.value)}
                      placeholder="98XXXXXXXX"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-[#10283F]"
                    />
                  </div>

                  <div className="hidden sm:block" />

                  <SearchableSelect
                    label="State / Union Territory"
                    required
                    value={state}
                    onChange={handleStateChange}
                    options={stateOptions}
                    placeholder="Select State or UT (36 total)"
                    searchPlaceholder="Search Indian states & UTs..."
                  />

                  <SearchableSelect
                    label={accountType === "recruiter" ? "City / District" : "District"}
                    required
                    value={district}
                    onChange={handleDistrictChange}
                    options={districtOptions}
                    disabled={!state}
                    loading={loadingDistricts}
                    placeholder={state ? `Select district in ${state}` : "Select State first"}
                    searchPlaceholder="Search districts..."
                  />
                </div>
              </div>

              {/* Section 3: Role-Specific Profile Details */}
              <div className="space-y-4">
                <h2 className="border-b border-slate-100 pb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  3. {REGISTER_ACCOUNT_TYPES.find((r) => r.value === accountType)?.label} Details
                </h2>

                {accountType === "student" && (
                  <div className="space-y-4">
                    <CollegeSelector
                      state={state}
                      district={district}
                      selectedCollegeId={collegeId}
                      selectedCollegeName={collegeName}
                      onSelectCollege={applySelectedCollege}
                      label="Select Your College"
                      required
                    />

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="stu-course"
                          className="block text-sm font-medium text-[#10283F]"
                        >
                          Course / Programme *
                        </label>
                        <select
                          id="stu-course"
                          value={course}
                          onChange={(e) => setCourse(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#10283F]"
                        >
                          {COURSES.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor="stu-dept"
                          className="block text-sm font-medium text-[#10283F]"
                        >
                          Department / Branch *
                        </label>
                        <input
                          id="stu-dept"
                          type="text"
                          required
                          value={department}
                          onChange={(e) => setDepartment(e.target.value)}
                          placeholder="e.g., Computer Science & Engineering"
                          className={`mt-1 w-full rounded-lg border px-3 py-2 text-sm text-[#10283F] ${
                            fieldErrors.department ? "border-red-400 bg-red-50/40" : "border-slate-300"
                          }`}
                        />
                        {fieldErrors.department && (
                          <p className="mt-1 text-xs font-medium text-red-700">
                            {fieldErrors.department}
                          </p>
                        )}
                      </div>

                      <div>
                        <label
                          htmlFor="stu-year"
                          className="block text-sm font-medium text-[#10283F]"
                        >
                          Current Year of Study *
                        </label>
                        <select
                          id="stu-year"
                          value={yearOfStudy}
                          onChange={(e) => setYearOfStudy(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#10283F]"
                        >
                          {YEARS_OF_STUDY.map((y) => (
                            <option key={y} value={y}>
                              {y}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor="stu-grad"
                          className="block text-sm font-medium text-[#10283F]"
                        >
                          Expected Graduation Year *
                        </label>
                        <select
                          id="stu-grad"
                          value={graduationYear}
                          onChange={(e) => setGraduationYear(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#10283F]"
                        >
                          {["2025", "2026", "2027", "2028", "2029", "2030"].map((yr) => (
                            <option key={yr} value={yr}>
                              {yr}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="sm:col-span-2">
                        <label
                          htmlFor="stu-career"
                          className="block text-sm font-medium text-[#10283F]"
                        >
                          Primary Career Interest *
                        </label>
                        <select
                          id="stu-career"
                          value={careerInterest}
                          onChange={(e) => setCareerInterest(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#10283F]"
                        >
                          {CAREER_INTERESTS.map((ci) => (
                            <option key={ci} value={ci}>
                              {ci}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                )}

                {accountType === "mentor" && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setMentorAffilMode("college")}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                          mentorAffilMode === "college"
                            ? "border-[#215ABD] bg-[#215ABD]/10 text-[#215ABD]"
                            : "border-slate-300 bg-white text-slate-600"
                        }`}
                      >
                        Select College from Directory
                      </button>
                      <button
                        type="button"
                        onClick={() => setMentorAffilMode("organisation")}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                          mentorAffilMode === "organisation"
                            ? "border-[#215ABD] bg-[#215ABD]/10 text-[#215ABD]"
                            : "border-slate-300 bg-white text-slate-600"
                        }`}
                      >
                        Enter Industry / Independent Organisation
                      </button>
                    </div>

                    {mentorAffilMode === "college" ? (
                      <CollegeSelector
                        state={state}
                        district={district}
                        selectedCollegeId={collegeId}
                        selectedCollegeName={collegeName}
                        onSelectCollege={applySelectedCollege}
                        label="Affiliated College"
                        required
                      />
                    ) : (
                      <div>
                        <label
                          htmlFor="men-org"
                          className="block text-sm font-medium text-[#10283F]"
                        >
                          Organisation / Company Name *
                        </label>
                        <input
                          id="men-org"
                          type="text"
                          value={mentorOrganisation}
                          onChange={(e) => setMentorOrganisation(e.target.value)}
                          placeholder="e.g., Independent Engineering Guild"
                          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-[#10283F]"
                        />
                      </div>
                    )}

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="men-qual"
                          className="block text-sm font-medium text-[#10283F]"
                        >
                          Highest Qualification *
                        </label>
                        <input
                          id="men-qual"
                          type="text"
                          value={qualification}
                          onChange={(e) => setQualification(e.target.value)}
                          placeholder="e.g., M.Tech / Ph.D / B.E."
                          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-[#10283F]"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="men-exp"
                          className="block text-sm font-medium text-[#10283F]"
                        >
                          Years of Experience
                        </label>
                        <input
                          id="men-exp"
                          type="text"
                          value={experienceYears}
                          onChange={(e) => setExperienceYears(e.target.value)}
                          placeholder="e.g., 6 years"
                          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-[#10283F]"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="men-expertise"
                          className="block text-sm font-medium text-[#10283F]"
                        >
                          Primary Expertise *
                        </label>
                        <input
                          id="men-expertise"
                          type="text"
                          value={expertise}
                          onChange={(e) => setExpertise(e.target.value)}
                          placeholder="e.g., Accessible Web Systems & APIs"
                          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-[#10283F]"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="men-areas"
                          className="block text-sm font-medium text-[#10283F]"
                        >
                          Areas of Mentoring
                        </label>
                        <input
                          id="men-areas"
                          type="text"
                          value={mentoringAreas}
                          onChange={(e) => setMentoringAreas(e.target.value)}
                          placeholder="e.g., Code reviews, portfolio, interview prep"
                          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-[#10283F]"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {accountType === "organiser" && (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="org-name"
                        className="block text-sm font-medium text-[#10283F]"
                      >
                        Organisation Name *
                      </label>
                      <input
                        id="org-name"
                        type="text"
                        value={orgName}
                        onChange={(e) => setOrgName(e.target.value)}
                        placeholder="e.g., Campus Innovation Forum"
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-[#10283F]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="org-type"
                        className="block text-sm font-medium text-[#10283F]"
                      >
                        Organisation Type *
                      </label>
                      <select
                        id="org-type"
                        value={orgType}
                        onChange={(e) => setOrgType(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#10283F]"
                      >
                        {ORG_TYPES.map((o) => (
                          <option key={o} value={o}>
                            {o}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <label
                        htmlFor="org-interests"
                        className="block text-sm font-medium text-[#10283F]"
                      >
                        Event / Competition Interests
                      </label>
                      <input
                        id="org-interests"
                        type="text"
                        value={eventInterests}
                        onChange={(e) => setEventInterests(e.target.value)}
                        placeholder="e.g., Civic Tech Hackathons, Data Design Challenges"
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-[#10283F]"
                      />
                    </div>
                  </div>
                )}

                {accountType === "college" && (
                  <div className="space-y-4">
                    <CollegeSelector
                      state={state}
                      district={district}
                      selectedCollegeId={collegeId}
                      selectedCollegeName={collegeName}
                      onSelectCollege={applySelectedCollege}
                      label="Select Institution Represented"
                      required
                    />
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="col-desig"
                          className="block text-sm font-medium text-[#10283F]"
                        >
                          Official Designation *
                        </label>
                        <input
                          id="col-desig"
                          type="text"
                          value={designation}
                          onChange={(e) => setDesignation(e.target.value)}
                          placeholder="e.g., Training & Placement Officer / Dean"
                          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-[#10283F]"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="col-web"
                          className="block text-sm font-medium text-[#10283F]"
                        >
                          Official College Website
                        </label>
                        <input
                          id="col-web"
                          type="url"
                          value={collegeWebsite}
                          onChange={(e) => setCollegeWebsite(e.target.value)}
                          placeholder="https://college-domain.edu.in"
                          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-[#10283F]"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {accountType === "recruiter" && (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="rec-comp"
                        className="block text-sm font-medium text-[#10283F]"
                      >
                        Company / Organisation Name *
                      </label>
                      <input
                        id="rec-comp"
                        type="text"
                        value={companyName}
                        onChange={(e) => setCompanyName(e.target.value)}
                        placeholder="Registered company name"
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-[#10283F]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="rec-ind"
                        className="block text-sm font-medium text-[#10283F]"
                      >
                        Industry *
                      </label>
                      <select
                        id="rec-ind"
                        value={industry}
                        onChange={(e) => setIndustry(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#10283F]"
                      >
                        {INDUSTRIES.map((ind) => (
                          <option key={ind} value={ind}>
                            {ind}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <label
                        htmlFor="rec-web"
                        className="block text-sm font-medium text-[#10283F]"
                      >
                        Official Company Website
                      </label>
                      <input
                        id="rec-web"
                        type="url"
                        value={companyWebsite}
                        onChange={(e) => setCompanyWebsite(e.target.value)}
                        placeholder="https://company-domain.in"
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-[#10283F]"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Section 4: Password & Terms */}
              <div className="space-y-4">
                <h2 className="border-b border-slate-100 pb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  4. Account Security & Consent
                </h2>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="reg-pw" className="block text-sm font-medium text-[#10283F]">
                      Password (min 8 characters) *
                    </label>
                    <div className="relative mt-1">
                      <input
                        id="reg-pw"
                        type={showPassword ? "text" : "password"}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 py-2 pl-3 pr-10 text-sm text-[#10283F]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="reg-cpw"
                      className="block text-sm font-medium text-[#10283F]"
                    >
                      Confirm Password *
                    </label>
                    <div className="relative mt-1">
                      <input
                        id="reg-cpw"
                        type={showConfirm ? "text" : "password"}
                        required
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 py-2 pl-3 pr-10 text-sm text-[#10283F]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirm((v) => !v)}
                        aria-label={showConfirm ? "Hide confirm password" : "Show confirm password"}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500"
                      >
                        {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                </div>

                <label
                  htmlFor="reg-terms"
                  className={`flex items-start gap-2.5 rounded-lg p-2 text-xs cursor-pointer ${
                    fieldErrors.termsAccepted
                      ? "border border-red-300 bg-red-50/60 text-red-900"
                      : "text-slate-600"
                  }`}
                >
                  <input
                    id="reg-terms"
                    type="checkbox"
                    checked={termsAccepted}
                    onChange={(e) => setTermsAccepted(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#00796B]"
                  />
                  <span>
                    I consent to Yuva Bharath&apos;s{" "}
                    <Link href="/terms" className="font-semibold text-[#215ABD] hover:underline">
                      Terms &amp; Conditions
                    </Link>{" "}
                    and{" "}
                    <Link href="/privacy" className="font-semibold text-[#215ABD] hover:underline">
                      Privacy Policy
                    </Link>
                    , and understand that organisations and new colleges undergo verification
                    review.
                  </span>
                </label>

                {error && (
                  <div
                    ref={bottomErrorRef}
                    role="alert"
                    className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs font-medium text-red-800"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                    <span>{error}</span>
                  </div>
                )}

                {successMessage && (
                  <div
                    role="status"
                    className="flex items-start gap-2.5 rounded-xl border border-[#00796B]/30 bg-[#00796B]/10 p-3.5 text-xs font-medium text-[#00796B]"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{successMessage}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting || redirecting}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#00796B] px-4 py-3 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#006357] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submitting || redirecting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      {redirecting ? "Redirecting to Portal..." : "Creating Verified Account..."}
                    </>
                  ) : (
                    <>
                      {`Create ${REGISTER_ACCOUNT_TYPES.find((r) => r.value === accountType)?.label} Account`}
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </div>
            </form>

            <p className="mt-6 border-t border-slate-100 pt-4 text-center text-sm text-slate-600">
              Already registered?{" "}
              <Link
                href={`/login/${accountType}`}
                className="font-semibold text-[#215ABD] hover:underline"
              >
                Sign in to your portal
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
