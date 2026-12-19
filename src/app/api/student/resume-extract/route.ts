import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/services/authz-service";
import { handleApiError } from "@/lib/services/errors";
import { saveExtractedResumeDraft } from "@/lib/services/resume-storage-service";
import { getStudentResume } from "@/lib/services/student-service";

const ExtractedResumeSchema = z.object({
  consent: z.literal(true, {
    error: "Consent is required before saving extracted resume data.",
  }),
  name: z.string().trim().max(120).default(""),
  email: z.string().trim().max(160).default(""),
  phone: z.string().trim().max(60).default(""),
  location: z.string().trim().max(160).default(""),
  linkedin: z.string().trim().max(240).default(""),
  github: z.string().trim().max(240).default(""),
  college: z.string().trim().max(200).default(""),
  degree: z.string().trim().max(200).default(""),
  graduationYear: z.string().trim().max(30).default(""),
  education: z
    .array(
      z.object({
        college: z.string().trim().max(200).default(""),
        degree: z.string().trim().max(200).default(""),
        graduationYear: z.string().trim().max(30).default(""),
        grade: z.string().trim().max(40).default(""),
      })
    )
    .default([]),
  technicalSkills: z.array(z.string().trim().min(1).max(80)).default([]),
  programmingLanguages: z.array(z.string().trim().min(1).max(60)).default([]),
  projects: z
    .array(
      z.object({
        title: z.string().trim().max(200).default(""),
        techStack: z.string().trim().max(240).default(""),
        description: z.string().trim().max(1500).default(""),
      })
    )
    .default([]),
  certifications: z
    .array(
      z.object({
        name: z.string().trim().max(200).default(""),
        issuer: z.string().trim().max(160).default(""),
        year: z.string().trim().max(30).default(""),
      })
    )
    .default([]),
  internships: z
    .array(
      z.object({
        role: z.string().trim().max(160).default(""),
        organisation: z.string().trim().max(160).default(""),
        duration: z.string().trim().max(80).default(""),
        highlights: z.string().trim().max(1500).default(""),
      })
    )
    .default([]),
  workExperience: z
    .array(
      z.object({
        role: z.string().trim().max(160).default(""),
        organisation: z.string().trim().max(160).default(""),
        duration: z.string().trim().max(80).default(""),
        highlights: z.string().trim().max(1500).default(""),
      })
    )
    .default([]),
  rawText: z.string().max(100_000).default(""),
  extractionMethod: z
    .enum(["pdfjs_text", "pdfjs_tesseract_ocr", "tesseract_image_ocr", "manual"])
    .default("manual"),
});

export async function POST(request: Request) {
  try {
    const user = await requireRole(["student"], "/api/student/resume-extract");
    const json = await request.json();
    const parsed = ExtractedResumeSchema.parse(json);

    const metadata = await saveExtractedResumeDraft(user.id, user.email, parsed);
    const resume = await getStudentResume(user.id);

    return NextResponse.json({
      ok: true,
      resumeUpload: metadata,
      resume,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
