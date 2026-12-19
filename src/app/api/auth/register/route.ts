import crypto from "node:crypto";
import { NextResponse } from "next/server";
import {
  buildSessionCookieConfig,
  PUBLIC_REGISTER_ROLES,
  registerPublicAccount,
  ROLE_PORTAL_MAP,
} from "@/lib/server-auth";
import { execute, newId } from "@/lib/db";
import { ConflictError, ForbiddenError, handleApiError } from "@/lib/services/errors";
import { enforceRateLimit } from "@/lib/services/rate-limit";
import { RegisterInputSchema } from "@/lib/services/validation";
import { recordAuditLog } from "@/lib/services/audit-service";
import type { UserRole } from "@/types/yuva";

export async function POST(request: Request) {
  try {
    const ip = request.headers.get("x-forwarded-for") || "local";
    enforceRateLimit(`auth:register:${ip}`, 15, 60_000);

    const json = await request.json();
    const parsed = RegisterInputSchema.parse(json);

    if (!PUBLIC_REGISTER_ROLES.includes(parsed.accountType)) {
      await recordAuditLog({
        actorId: parsed.email.toLowerCase(),
        actorRole: "guest",
        action: "PRIVILEGED_REGISTER_ATTEMPT",
        resource: parsed.accountType,
        outcome: "Blocked",
      });
      throw new ForbiddenError(
        "Government Official and Administrator accounts cannot be created via public registration and require authorised approval."
      );
    }

    const resolvedOrganisation =
      parsed.collegeName?.trim() || parsed.organisation?.trim() || "";

    const created = registerPublicAccount({
      name: parsed.name,
      email: parsed.email,
      mobile: parsed.mobile,
      password: parsed.password,
      role: parsed.accountType as UserRole,
      organisation: resolvedOrganisation,
      state: parsed.state,
      district: parsed.district || parsed.city,
    });

    if (!created.ok) {
      if (created.status === 409) throw new ConflictError(created.error);
      if (created.status === 403) throw new ForbiddenError(created.error);
      throw new Error(created.error);
    }

    // Sync newly created account into SQLite relational schema
    const salt = crypto.randomBytes(16).toString("hex");
    const hash = crypto.scryptSync(parsed.password, salt, 64).toString("hex");
    const metadataJson = JSON.stringify({
      collegeId: parsed.collegeId || null,
      collegeName: parsed.collegeName || null,
      collegeLocation: parsed.collegeLocation || null,
      collegeType: parsed.collegeType || null,
      collegeAffiliation: parsed.collegeAffiliation || null,
      collegeVerificationStatus: parsed.collegeVerificationStatus || null,
      course: parsed.course || null,
      department: parsed.department || null,
      yearOfStudy: parsed.yearOfStudy || null,
      graduationYear: parsed.graduationYear || null,
      careerInterest: parsed.careerInterest || null,
      qualification: parsed.qualification || null,
      expertise: parsed.expertise || null,
      experienceYears: parsed.experienceYears || null,
      mentoringAreas: parsed.mentoringAreas || null,
      orgType: parsed.orgType || null,
      eventInterests: parsed.eventInterests || null,
      designation: parsed.designation || null,
      website: parsed.website || null,
      industry: parsed.industry || null,
      city: parsed.city || null,
    });
    const resolvedLocation =
      [parsed.district || parsed.city, parsed.state].filter(Boolean).join(", ") || "";

    const resolvedBio =
      parsed.accountType === "student" && parsed.careerInterest
        ? `${parsed.course || "Student"} learner (${parsed.department || "General"}) exploring ${parsed.careerInterest}.`
        : "";

    await execute(
      `INSERT OR IGNORE INTO profiles
       (id, email, name, mobile, password_salt, password_hash, bio, location, institution, district, state, approved, email_verified, registration_metadata_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?)`,
      [
        created.user.id,
        created.user.email,
        created.user.name,
        parsed.mobile,
        salt,
        hash,
        resolvedBio,
        resolvedLocation,
        created.user.organisation || "",
        parsed.district || parsed.city || null,
        created.user.state || "Maharashtra",
        metadataJson,
      ]
    );

    await execute(
      `INSERT OR IGNORE INTO user_roles (id, profile_id, role, assigned_by)
       VALUES (?, ?, ?, 'public-register')`,
      [newId("ur"), created.user.id, created.user.role]
    );

    if (created.user.role === "student") {
      await execute(
        `INSERT OR IGNORE INTO career_goals (id, student_id, goal_title, interest_area, is_active)
         VALUES (?, ?, ?, ?, 1)`,
        [
          newId("cg"),
          created.user.id,
          parsed.careerInterest || "Full-Stack Product Engineer",
          parsed.department || "Civic & Public Digital Systems",
        ]
      );
      await execute(
        `INSERT OR IGNORE INTO evidence_shares (id, student_id) VALUES (?, ?)`,
        [newId("es"), created.user.id]
      );
      const educationSeed = [
        {
          id: newId("edu"),
          institution: parsed.collegeName || created.user.organisation || "",
          degree: [parsed.course, parsed.department].filter(Boolean).join(" — ") || "Undergraduate Programme",
          year: parsed.graduationYear ? `Expected ${parsed.graduationYear}` : parsed.yearOfStudy || "",
          grade: "",
          location: parsed.collegeLocation || resolvedLocation,
          affiliation: parsed.collegeAffiliation || "",
        },
      ];
      await execute(
        `INSERT OR IGNORE INTO resumes
         (id, student_id, full_name, headline, email, phone, location, summary, education_json, skills_json, projects_json, experience_json, certifications_json, privacy_json)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '[]', '[]', '[]', '[]', ?)`,
        [
          newId("res"),
          created.user.id,
          created.user.name,
          [parsed.course, parsed.department, parsed.collegeName].filter(Boolean).join(" • "),
          created.user.email,
          parsed.mobile,
          resolvedLocation,
          parsed.careerInterest
            ? `Student pursuing ${parsed.course || "studies"} focused on ${parsed.careerInterest}.`
            : "",
          JSON.stringify(educationSeed),
          JSON.stringify({
            showEmail: true,
            showPhone: false,
            showGrades: true,
            allowRecruiterDownload: true,
          }),
        ]
      );
    } else if (created.user.role === "mentor") {
      await execute(
        `INSERT OR IGNORE INTO mentors (id, profile_id, expertise, organisation)
         VALUES (?, ?, ?, ?)`,
        [
          newId("men"),
          created.user.id,
          parsed.expertise || parsed.mentoringAreas || "General Career Guidance",
          created.user.organisation || "Mentor Guild",
        ]
      );
    } else if (["recruiter", "organiser", "college"].includes(created.user.role)) {
      // Never auto-approve newly registered organisations; keep Pending for admin verification
      const orgName = created.user.organisation || `${created.user.name} Organisation`;
      const orgTypeMap: Record<string, string> = {
        recruiter: parsed.industry || "Employer / Business",
        organiser: parsed.orgType || "Event / Competition Organiser",
        college: "Higher Education Institution",
      };
      await execute(
        `INSERT OR IGNORE INTO organisations
         (id, name, org_type, domain, district, state, verification_status)
         VALUES (?, ?, ?, ?, ?, ?, 'Pending')`,
        [
          newId("org"),
          orgName,
          orgTypeMap[created.user.role] || "Organisation",
          parsed.website || "",
          parsed.district || parsed.city || null,
          created.user.state || null,
        ]
      );
    }

    await recordAuditLog({
      actorId: created.user.id,
      actorRole: created.user.role,
      action: "ACCOUNT_REGISTERED",
      resource: created.user.email,
      outcome: "Allowed",
    });

    const cookieCfg = buildSessionCookieConfig(created.user, false, request);
    const response = NextResponse.json(
      {
        ok: true,
        user: created.user,
        requiresEmailVerification: false,
        redirectTo: ROLE_PORTAL_MAP[created.user.role],
        message: "Registration verified. Redirecting to your portal.",
      },
      { status: 201 }
    );
    response.cookies.set(cookieCfg.name, cookieCfg.value, cookieCfg.options);
    return response;
  } catch (err) {
    return handleApiError(err);
  }
}
