import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { execute, newId, queryOne } from "@/lib/db";
import { getSupabaseServerClient, isSupabaseConfigured } from "@/lib/supabase";
import type {
  ExtractedResumeDraft,
  ResumeExtractionMethod,
  ResumeUploadMetadata,
} from "@/types/yuva";
import { recordAuditLog } from "./audit-service";
import { ValidationError } from "./errors";

export const MAX_RESUME_BYTES = 10 * 1024 * 1024; // 10 MB
export const ALLOWED_RESUME_MIME_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
]);
export const SUPABASE_RESUME_BUCKET = "resumes";

const PRIVATE_RESUMES_ROOT = path.join(process.cwd(), "data", "private-resumes");
const STORAGE_TIMEOUT_MS = 2_500;
const STORAGE_BACKOFF_MS = 60_000;
let storageBackoffUntil = 0;

function sanitizeSegment(input: string): string {
  return input.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 80) || "file";
}

function sanitizeFileName(fileName: string): string {
  const base = path.basename(fileName || "resume.pdf");
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, "_").replace(/_{2,}/g, "_");
  return cleaned.slice(0, 120) || "resume.pdf";
}

export function detectMimeFromBytes(bytes: Uint8Array): "application/pdf" | "image/jpeg" | "image/png" | null {
  if (bytes.length < 4) return null;
  // PDF: %PDF (25 50 44 46)
  if (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) {
    return "application/pdf";
  }
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }
  // PNG: 89 50 4E 47
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return "image/png";
  }
  return null;
}

export function validateResumeFile(file: File, bytes: Uint8Array): {
  mimeType: "application/pdf" | "image/jpeg" | "image/png";
  safeFileName: string;
} {
  if (bytes.byteLength === 0) {
    throw new ValidationError("The selected file is empty.");
  }
  if (bytes.byteLength > MAX_RESUME_BYTES) {
    throw new ValidationError("Resume file must be 10 MB or smaller.");
  }

  const ext = path.extname(file.name || "").toLowerCase();
  const validExt = [".pdf", ".jpg", ".jpeg", ".png"].includes(ext);
  const detectedMime = detectMimeFromBytes(bytes);

  if (!detectedMime || !ALLOWED_RESUME_MIME_TYPES.has(detectedMime)) {
    throw new ValidationError("Invalid file content. Only genuine PDF, JPG, and PNG files are allowed.");
  }
  if (!validExt) {
    throw new ValidationError("Only .pdf, .jpg, .jpeg, and .png files are supported.");
  }
  if (file.type && file.type !== "application/octet-stream" && !ALLOWED_RESUME_MIME_TYPES.has(file.type)) {
    throw new ValidationError("Unsupported file format. Please upload a PDF, JPG, or PNG file.");
  }

  return {
    mimeType: detectedMime,
    safeFileName: sanitizeFileName(file.name),
  };
}

function resolveLocalPrivatePath(storagePath: string): string {
  const resolvedRoot = path.resolve(PRIVATE_RESUMES_ROOT);
  const resolvedTarget = path.resolve(PRIVATE_RESUMES_ROOT, storagePath);
  if (!resolvedTarget.startsWith(`${resolvedRoot}${path.sep}`)) {
    throw new ValidationError("Invalid storage path.");
  }
  return resolvedTarget;
}

async function tryUploadToSupabaseStorage(
  storagePath: string,
  bytes: Uint8Array,
  mimeType: string
): Promise<boolean> {
  if (!isSupabaseConfigured() || Date.now() < storageBackoffUntil) return false;
  const supabase = getSupabaseServerClient();
  if (!supabase) return false;

  try {
    const uploadPromise = supabase.storage
      .from(SUPABASE_RESUME_BUCKET)
      .upload(storagePath, bytes, {
        contentType: mimeType,
        upsert: false,
      });

    const result = await Promise.race([
      uploadPromise,
      new Promise<{ error: Error }>((resolve) =>
        setTimeout(() => resolve({ error: new Error("timeout") }), STORAGE_TIMEOUT_MS)
      ),
    ]);

    if (result && "error" in result && result.error) {
      storageBackoffUntil = Date.now() + STORAGE_BACKOFF_MS;
      return false;
    }
    storageBackoffUntil = 0;
    return true;
  } catch {
    storageBackoffUntil = Date.now() + STORAGE_BACKOFF_MS;
    return false;
  }
}

async function tryDeletePreviousFile(
  provider: string | null,
  storagePath: string | null
): Promise<void> {
  if (!storagePath) return;
  if (provider === "supabase" && isSupabaseConfigured() && Date.now() >= storageBackoffUntil) {
    try {
      const supabase = getSupabaseServerClient();
      if (supabase) {
        await supabase.storage.from(SUPABASE_RESUME_BUCKET).remove([storagePath]);
      }
    } catch {
      // Non-fatal cleanup
    }
    return;
  }
  if (provider === "local_private") {
    try {
      const target = resolveLocalPrivatePath(storagePath);
      if (fs.existsSync(target)) fs.unlinkSync(target);
    } catch {
      // Non-fatal cleanup
    }
  }
}

export async function getResumeUploadMetadata(
  studentId: string
): Promise<ResumeUploadMetadata> {
  const row = await queryOne<{
    resume_file_path: string | null;
    resume_file_name: string | null;
    resume_mime_type: string | null;
    resume_file_size: number | null;
    resume_storage_provider: "supabase" | "local_private" | null;
    resume_uploaded_at: string | null;
    processing_consent_at: string | null;
    extraction_method: ResumeExtractionMethod | null;
    extracted_text: string | null;
    onboarding_completed: number | null;
    updated_at: string | null;
  }>(
    `SELECT resume_file_path, resume_file_name, resume_mime_type, resume_file_size,
            resume_storage_provider, resume_uploaded_at, processing_consent_at,
            extraction_method, extracted_text, onboarding_completed, updated_at
     FROM resumes WHERE student_id = ?`,
    [studentId]
  );

  if (!row || !row.resume_file_path) {
    return {
      hasUploadedResume: false,
      fileName: null,
      mimeType: null,
      fileSize: null,
      storageProvider: null,
      uploadedAt: null,
      processingConsentAt: null,
      extractionMethod: null,
      extractedText: null,
      onboardingCompleted: row?.onboarding_completed === 1,
      updatedAt: row?.updated_at ?? null,
    };
  }

  return {
    hasUploadedResume: true,
    fileName: row.resume_file_name,
    mimeType: row.resume_mime_type,
    fileSize: row.resume_file_size,
    storageProvider: row.resume_storage_provider,
    uploadedAt: row.resume_uploaded_at,
    processingConsentAt: row.processing_consent_at,
    extractionMethod: row.extraction_method,
    extractedText: row.extracted_text,
    onboardingCompleted: row.onboarding_completed === 1,
    updatedAt: row.updated_at,
  };
}

export async function storePrivateStudentResume(params: {
  studentId: string;
  studentName: string;
  studentEmail: string;
  file: File;
  bytes: Uint8Array;
  consentGiven: boolean;
}): Promise<ResumeUploadMetadata> {
  if (!params.consentGiven) {
    throw new ValidationError("Please provide consent before uploading and processing your resume.");
  }

  const { mimeType, safeFileName } = validateResumeFile(params.file, params.bytes);

  const previous = await queryOne<{
    resume_file_path: string | null;
    resume_storage_provider: string | null;
  }>(
    `SELECT resume_file_path, resume_storage_provider FROM resumes WHERE student_id = ?`,
    [params.studentId]
  );

  const uniqueSuffix = crypto.randomBytes(6).toString("hex");
  const safeStudentFolder = sanitizeSegment(params.studentId);
  const storagePath = `${safeStudentFolder}/${Date.now()}-${uniqueSuffix}-${safeFileName}`;

  let storageProvider: "supabase" | "local_private" = "local_private";
  const uploadedToSupabase = await tryUploadToSupabaseStorage(storagePath, params.bytes, mimeType);
  if (uploadedToSupabase) {
    storageProvider = "supabase";
  } else {
    const absTarget = resolveLocalPrivatePath(storagePath);
    fs.mkdirSync(path.dirname(absTarget), { recursive: true });
    fs.writeFileSync(absTarget, params.bytes);
  }

  const nowIso = new Date().toISOString();

  await execute(
    `INSERT INTO resumes
     (id, student_id, full_name, email, resume_file_path, resume_file_name, resume_mime_type,
      resume_file_size, resume_storage_provider, processing_consent_at, resume_uploaded_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
     ON CONFLICT(student_id) DO UPDATE SET
      resume_file_path = excluded.resume_file_path,
      resume_file_name = excluded.resume_file_name,
      resume_mime_type = excluded.resume_mime_type,
      resume_file_size = excluded.resume_file_size,
      resume_storage_provider = excluded.resume_storage_provider,
      processing_consent_at = excluded.processing_consent_at,
      resume_uploaded_at = excluded.resume_uploaded_at,
      updated_at = datetime('now')`,
    [
      newId("res"),
      params.studentId,
      params.studentName || "",
      params.studentEmail || "",
      storagePath,
      safeFileName,
      mimeType,
      params.bytes.byteLength,
      storageProvider,
      nowIso,
      nowIso,
    ]
  );

  // Remove old file only after new upload & DB update succeed
  if (previous?.resume_file_path && previous.resume_file_path !== storagePath) {
    await tryDeletePreviousFile(previous.resume_storage_provider, previous.resume_file_path);
  }

  await recordAuditLog({
    actorId: params.studentId,
    actorRole: "student",
    action: previous?.resume_file_path ? "RESUME_FILE_REPLACED" : "RESUME_FILE_UPLOADED",
    resource: `${storageProvider}:${safeFileName}`,
    outcome: "Allowed",
  });

  return getResumeUploadMetadata(params.studentId);
}

export async function readPrivateStudentResumeBytes(studentId: string): Promise<{
  bytes: Uint8Array;
  fileName: string;
  mimeType: string;
} | null> {
  const row = await queryOne<{
    resume_file_path: string | null;
    resume_file_name: string | null;
    resume_mime_type: string | null;
    resume_storage_provider: "supabase" | "local_private" | null;
  }>(
    `SELECT resume_file_path, resume_file_name, resume_mime_type, resume_storage_provider
     FROM resumes WHERE student_id = ?`,
    [studentId]
  );

  if (!row?.resume_file_path) return null;

  if (row.resume_storage_provider === "supabase" && isSupabaseConfigured()) {
    const supabase = getSupabaseServerClient();
    if (supabase) {
      const { data, error } = await supabase.storage
        .from(SUPABASE_RESUME_BUCKET)
        .download(row.resume_file_path);
      if (!error && data) {
        return {
          bytes: new Uint8Array(await data.arrayBuffer()),
          fileName: row.resume_file_name || "resume.pdf",
          mimeType: row.resume_mime_type || "application/pdf",
        };
      }
    }
    return null;
  }

  const absTarget = resolveLocalPrivatePath(row.resume_file_path);
  if (!fs.existsSync(absTarget)) return null;
  return {
    bytes: new Uint8Array(fs.readFileSync(absTarget)),
    fileName: row.resume_file_name || "resume.pdf",
    mimeType: row.resume_mime_type || "application/pdf",
  };
}

export async function saveExtractedResumeDraft(
  studentId: string,
  studentEmail: string,
  draft: ExtractedResumeDraft
): Promise<ResumeUploadMetadata> {
  const existing = await queryOne<{
    id: string;
    full_name: string;
    headline: string;
    email: string;
    phone: string;
    location: string;
    linkedin: string;
    github: string;
    summary: string;
  }>(
    `SELECT id, full_name, headline, email, phone, location, linkedin, github, summary
     FROM resumes WHERE student_id = ?`,
    [studentId]
  );

  const combinedSkills = Array.from(
    new Set(
      [...draft.programmingLanguages, ...draft.technicalSkills]
        .map((s) => s.trim())
        .filter(Boolean)
    )
  );

  const educationRows = (draft.education.length > 0
    ? draft.education
    : draft.college || draft.degree || draft.graduationYear
    ? [
        {
          college: draft.college,
          degree: draft.degree,
          graduationYear: draft.graduationYear,
          grade: "",
        },
      ]
    : []
  )
    .filter((e) => e.college || e.degree || e.graduationYear)
    .map((e, i) => ({
      id: `edu-${Date.now()}-${i}`,
      institution: e.college.trim(),
      degree: e.degree.trim(),
      year: e.graduationYear.trim(),
      grade: (e.grade || "").trim(),
    }));

  const projectRows = draft.projects
    .filter((p) => p.title.trim())
    .map((p, i) => ({
      id: `proj-${Date.now()}-${i}`,
      title: p.title.trim(),
      techStack: p.techStack.trim(),
      description: p.description.trim(),
      link: "",
    }));

  const certRows = draft.certifications
    .filter((c) => c.name.trim())
    .map((c, i) => ({
      id: `cert-${Date.now()}-${i}`,
      name: c.name.trim(),
      issuer: c.issuer.trim(),
      year: c.year.trim(),
    }));

  const expRows = [...draft.internships, ...draft.workExperience]
    .filter((e) => e.role.trim() || e.organisation.trim())
    .map((e, i) => ({
      id: `exp-${Date.now()}-${i}`,
      role: e.role.trim(),
      organisation: e.organisation.trim(),
      duration: e.duration.trim(),
      highlights: e.highlights.trim(),
    }));

  const resolvedName = draft.name.trim() || existing?.full_name || "";
  const resolvedEmail = draft.email.trim() || existing?.email || studentEmail || "";
  const resolvedPhone = draft.phone.trim() || existing?.phone || "";
  const resolvedLocation = draft.location.trim() || existing?.location || "";
  const resolvedLinkedin = draft.linkedin.trim() || existing?.linkedin || "";
  const resolvedGithub = draft.github.trim() || existing?.github || "";

  await execute(
    `INSERT INTO resumes
     (id, student_id, full_name, email, phone, location, linkedin, github,
      education_json, skills_json, projects_json, experience_json, certifications_json,
      extracted_text, extraction_method, onboarding_completed, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, datetime('now'))
     ON CONFLICT(student_id) DO UPDATE SET
      full_name = excluded.full_name,
      email = excluded.email,
      phone = excluded.phone,
      location = excluded.location,
      linkedin = excluded.linkedin,
      github = excluded.github,
      education_json = excluded.education_json,
      skills_json = excluded.skills_json,
      projects_json = excluded.projects_json,
      experience_json = excluded.experience_json,
      certifications_json = excluded.certifications_json,
      extracted_text = excluded.extracted_text,
      extraction_method = excluded.extraction_method,
      onboarding_completed = 1,
      updated_at = datetime('now')`,
    [
      existing?.id || newId("res"),
      studentId,
      resolvedName,
      resolvedEmail,
      resolvedPhone,
      resolvedLocation,
      resolvedLinkedin,
      resolvedGithub,
      JSON.stringify(educationRows),
      JSON.stringify(combinedSkills),
      JSON.stringify(projectRows),
      JSON.stringify(expRows),
      JSON.stringify(certRows),
      draft.rawText,
      draft.extractionMethod,
    ]
  );

  // Best-effort sync metadata & structured extraction to Supabase when configured & reachable
  if (isSupabaseConfigured() && Date.now() >= storageBackoffUntil) {
    try {
      const supabase = getSupabaseServerClient();
      if (supabase) {
        await supabase.from("resumes").upsert(
          {
            id: existing?.id || newId("res"),
            student_id: studentId,
            full_name: resolvedName,
            email: resolvedEmail,
            phone: resolvedPhone,
            location: resolvedLocation,
            linkedin: resolvedLinkedin,
            github: resolvedGithub,
            education_json: educationRows,
            skills_json: combinedSkills,
            projects_json: projectRows,
            experience_json: expRows,
            certifications_json: certRows,
            extracted_text: draft.rawText,
            extraction_method: draft.extractionMethod,
            onboarding_completed: true,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "student_id" }
        );
      }
    } catch {
      // Non-fatal when remote Supabase is offline
    }
  }

  await recordAuditLog({
    actorId: studentId,
    actorRole: "student",
    action: "RESUME_EXTRACTION_CONFIRMED",
    resource: `method=${draft.extractionMethod},skills=${combinedSkills.length}`,
    outcome: "Allowed",
  });

  return getResumeUploadMetadata(studentId);
}
