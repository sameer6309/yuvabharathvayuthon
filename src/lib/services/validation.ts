import { z } from "zod";

export const UserRoleSchema = z.enum([
  "student",
  "recruiter",
  "organiser",
  "college",
  "mentor",
  "government",
  "admin",
]);

export const PublicRegisterRoleSchema = z.enum([
  "student",
  "recruiter",
  "organiser",
  "college",
  "mentor",
]);

export const OpportunityCategorySchema = z.enum([
  "private_job",
  "internship",
  "government_vacancy",
  "scholarship",
  "competition_hackathon",
  "higher_studies",
]);

export const ApplicationStatusSchema = z.enum([
  "Saved",
  "Ready to Apply",
  "Applied",
  "Under Review",
  "Interview",
  "Selected",
  "Rejected",
  "Withdrawn",
]);

export const LoginInputSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
  password: z.string().min(1, "Please enter your password."),
  rememberMe: z.boolean().optional().default(false),
});

export const RegisterInputSchema = z
  .object({
    name: z.string().trim().min(2, "Full name must be at least 2 characters.").max(120),
    email: z.string().trim().email("Please provide a valid email address."),
    mobile: z
      .string()
      .transform((v) => v.replace(/[\s()-]+/g, "").replace(/^0([6-9]\d{9})$/, "$1"))
      .refine((v) => /^(\+91)?[6-9]\d{9}$/.test(v), {
        message: "Please enter a valid 10-digit Indian mobile number.",
      }),
    password: z.string().min(8, "Password must be at least 8 characters long.").max(128),
    confirmPassword: z.string().min(1),
    accountType: UserRoleSchema.default("student"),
    termsAccepted: z.literal(true, {
      error: "You must accept the Terms & Privacy consent to register.",
    }),
    organisation: z.string().trim().max(160).optional(),
    state: z.string().trim().max(100).optional(),
    district: z.string().trim().max(100).optional(),
    collegeId: z.string().trim().max(80).optional(),
    collegeName: z.string().trim().max(200).optional(),
    collegeLocation: z.string().trim().max(160).optional(),
    collegeType: z.string().trim().max(100).optional(),
    collegeAffiliation: z.string().trim().max(180).optional(),
    collegeVerificationStatus: z.string().trim().max(40).optional(),
    course: z.string().trim().max(120).optional(),
    department: z.string().trim().max(120).optional(),
    yearOfStudy: z.string().trim().max(60).optional(),
    graduationYear: z.string().trim().max(10).optional(),
    careerInterest: z.string().trim().max(160).optional(),
    qualification: z.string().trim().max(160).optional(),
    expertise: z.string().trim().max(200).optional(),
    experienceYears: z.string().trim().max(40).optional(),
    mentoringAreas: z.string().trim().max(200).optional(),
    orgType: z.string().trim().max(100).optional(),
    eventInterests: z.string().trim().max(200).optional(),
    designation: z.string().trim().max(120).optional(),
    website: z.string().trim().max(240).optional(),
    industry: z.string().trim().max(120).optional(),
    city: z.string().trim().max(100).optional(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export const ProfilePatchSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  bio: z.string().trim().max(1000).optional(),
  location: z.string().trim().min(2).max(120).optional(),
  institution: z.string().trim().min(2).max(160).optional(),
  district: z.string().trim().max(80).optional(),
  state: z.string().trim().max(80).optional(),
});

export const CareerGoalInputSchema = z.object({
  goalTitle: z.string().trim().min(2).max(120),
  interestArea: z.string().trim().min(2).max(120).optional(),
});

export const AddSkillInputSchema = z.object({
  name: z.string().trim().min(2, "Skill name is required.").max(100),
  category: z.string().trim().min(2).max(80).default("Software Engineering"),
  level: z.enum(["Beginner", "Intermediate", "Advanced"]).default("Beginner"),
});

export const TaskSubmissionInputSchema = z.object({
  taskId: z.string().trim().min(1),
  submissionUrl: z
    .string()
    .trim()
    .url("Please provide a valid http:// or https:// artifact URL."),
  notes: z.string().trim().max(1500).default(""),
});

export const AssessmentActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("submit"),
    rubricId: z.string().trim().min(1),
    answers: z.record(z.string(), z.string()),
    handsOnUrl: z.string().trim().url("Please provide a valid deliverable URL."),
    requestHumanReview: z.boolean().default(true),
  }),
  z.object({
    action: z.literal("retest"),
    assessmentResultId: z.string().trim().min(1),
  }),
  z.object({
    action: z.literal("appeal"),
    assessmentResultId: z.string().trim().min(1),
    reason: z.string().trim().min(10, "Please explain your appeal reason (min 10 chars).").max(800),
  }),
]);

export const ResumeSaveSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  headline: z.string().trim().max(200),
  email: z.string().trim().email().or(z.literal("")),
  phone: z.string().trim().max(40),
  location: z.string().trim().max(120),
  linkedin: z.string().trim().max(200).default(""),
  github: z.string().trim().max(200).default(""),
  summary: z.string().trim().max(2000),
  education: z.array(z.record(z.string(), z.unknown())),
  skills: z.array(z.string()),
  projects: z.array(z.record(z.string(), z.unknown())),
  experience: z.array(z.record(z.string(), z.unknown())),
  certifications: z.array(z.record(z.string(), z.unknown())),
  privacy: z.object({
    showEmail: z.boolean(),
    showPhone: z.boolean(),
    showGrades: z.boolean(),
    allowRecruiterDownload: z.boolean(),
  }),
});

export const PrivacySharesPatchSchema = z.object({
  shareEmailWithRecruiters: z.boolean().optional(),
  sharePhoneWithRecruiters: z.boolean().optional(),
  shareLocationWithRecruiters: z.boolean().optional(),
  shareAcademicMarks: z.boolean().optional(),
  shareSelfReportedSkills: z.boolean().optional(),
  shareAssessedSkills: z.boolean().optional(),
  sharePracticeEvidence: z.boolean().optional(),
  shareResumeWithRecruiters: z.boolean().optional(),
  shareProgressWithCollege: z.boolean().optional(),
  shareProgressWithMentor: z.boolean().optional(),
});

export const CreateOpportunitySchema = z.object({
  title: z.string().trim().min(3).max(160),
  category: OpportunityCategorySchema,
  location: z.string().trim().min(2).max(120),
  mode: z.enum(["Remote", "On-site", "Hybrid"]),
  stipendOrSalary: z.string().trim().max(160).default("Demo Data — Terms not specified"),
  deadline: z.string().trim().max(40).optional(),
  eligibility: z.string().trim().min(3).max(300),
  requiredSkills: z.array(z.string().trim().min(1)).default([]),
  description: z.string().trim().min(10).max(2000),
  applicationUrl: z.string().trim().max(500).optional(),
  destinationUrl: z.string().trim().max(300).optional(),
  isDemoContent: z.boolean().default(true),
});

export const ApplicationCreateSchema = z.object({
  opportunityId: z.string().trim().min(1),
  sharedFields: z.array(z.string()).default([]),
  studentConfirmed: z.boolean().default(false),
  status: ApplicationStatusSchema.optional(),
  draftPayload: z.record(z.string(), z.unknown()).optional(),
});

export const ApplicationPatchSchema = z.object({
  applicationId: z.string().trim().min(1),
  status: ApplicationStatusSchema,
  recruiterNote: z.string().trim().max(800).optional(),
  interviewSlot: z.string().trim().max(120).optional(),
});
