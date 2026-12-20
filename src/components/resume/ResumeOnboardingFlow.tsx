"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  FileText,
  FileUp,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  UploadCloud,
} from "lucide-react";
import { useYuva } from "@/context/YuvaContext";
import { extractApiErrorMessage } from "@/lib/api-error-message";
import { extractResumeFileText } from "@/lib/resume-ocr";
import { parseResumeText } from "@/lib/resume-parser";
import { Badge } from "@/components/ui/Badge";
import type {
  ExtractedResumeDraft,
  ResumeData,
  ResumeExtractionMethod,
  ResumeUploadMetadata,
} from "@/types/yuva";

const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["application/pdf", "image/jpeg", "image/png"]);
const ALLOWED_EXTENSIONS = [".pdf", ".jpg", ".jpeg", ".png"];

const METHOD_LABELS: Record<ResumeExtractionMethod, string> = {
  pdfjs_text: "PDF Text (PDF.js)",
  pdfjs_tesseract_ocr: "Scanned PDF OCR (Tesseract.js)",
  tesseract_image_ocr: "Image OCR (Tesseract.js)",
  manual: "Manual Entry",
};

function formatFileSize(bytes?: number | null): string {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function splitCommaList(value: string): string[] {
  return value
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export function ResumeOnboardingFlow({
  welcomeMode = false,
  onSkip,
  onSaved,
}: {
  welcomeMode?: boolean;
  onSkip?: () => void;
  onSaved?: () => void;
}) {
  const { resumeUpload, setResumeUpload, setResume, pushToast } = useYuva();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [consent, setConsent] = useState(Boolean(resumeUpload?.processingConsentAt));
  const [validationError, setValidationError] = useState<string | null>(null);

  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [extracting, setExtracting] = useState(false);
  const [ocrProgress, setOcrProgress] = useState(0);
  const [ocrMessage, setOcrMessage] = useState("");
  const [saving, setSaving] = useState(false);

  const [showRawText, setShowRawText] = useState(false);
  const [previewNonce, setPreviewNonce] = useState(0);
  const [showReupload, setShowReupload] = useState(!resumeUpload?.hasUploadedResume);
  const [savedSuccess, setSavedSuccess] = useState(false);

  const [draft, setDraft] = useState<ExtractedResumeDraft | null>(() => {
    if (resumeUpload?.extractedText) {
      return parseResumeText(
        resumeUpload.extractedText,
        resumeUpload.extractionMethod || "manual"
      );
    }
    return null;
  });

  const validateSelectedFile = (file: File): string | null => {
    const ext = file.name.toLowerCase().slice(file.name.lastIndexOf("."));
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      return "Only PDF (.pdf), JPG (.jpg/.jpeg), and PNG (.png) files are supported.";
    }
    if (file.type && file.type !== "application/octet-stream" && !ALLOWED_TYPES.has(file.type)) {
      return "Unsupported MIME type. Please upload a PDF, JPG, or PNG file.";
    }
    if (file.size === 0) {
      return "The selected file appears to be empty.";
    }
    if (file.size > MAX_BYTES) {
      return "File size exceeds 10 MB limit. Please upload a smaller file.";
    }
    return null;
  };

  const uploadWithProgress = (file: File): Promise<ResumeUploadMetadata> => {
    return new Promise((resolve, reject) => {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("consent", "true");

      const xhr = new XMLHttpRequest();
      xhr.open("POST", "/api/student/resume-upload", true);
      xhr.withCredentials = true;

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) {
          setUploadProgress(Math.round((event.loaded / event.total) * 100));
        }
      };

      xhr.onload = () => {
        try {
          const json = JSON.parse(xhr.responseText || "{}");
          if (xhr.status >= 200 && xhr.status < 300 && json.ok && json.resumeUpload) {
            resolve(json.resumeUpload as ResumeUploadMetadata);
          } else {
            reject(
              new Error(extractApiErrorMessage(json, `Upload failed (HTTP ${xhr.status}).`))
            );
          }
        } catch {
          reject(new Error("Invalid response received from upload endpoint."));
        }
      };

      xhr.onerror = () => reject(new Error("Network error during resume upload."));
      xhr.send(formData);
    });
  };

  const processFile = async (file: File) => {
    setValidationError(null);
    setSavedSuccess(false);

    if (!consent) {
      setValidationError(
        "Please tick the consent box below before uploading and processing your resume."
      );
      return;
    }

    const err = validateSelectedFile(file);
    if (err) {
      setValidationError(err);
      return;
    }

    try {
      // 1. Secure private upload with real progress
      setUploading(true);
      setUploadProgress(5);
      const uploadedMeta = await uploadWithProgress(file);
      setUploadProgress(100);
      setResumeUpload(uploadedMeta);
      setPreviewNonce((n) => n + 1);
      setUploading(false);

      // 2. Real text extraction / OCR via PDF.js + Tesseract.js
      setExtracting(true);
      setOcrProgress(5);
      setOcrMessage("Starting document text extraction...");

      const extraction = await extractResumeFileText(file, (update) => {
        setOcrProgress(update.progress);
        setOcrMessage(update.message);
      });

      const parsed = parseResumeText(extraction.text, extraction.method);
      setDraft(parsed);
      setShowReupload(false);

      if (!extraction.text.trim()) {
        setValidationError(
          "No readable text could be extracted from this file. Please try a clearer image/PDF or fill in your details below before saving."
        );
      } else {
        pushToast({
          title: "Resume uploaded & text extracted",
          description: `Processed via ${METHOD_LABELS[extraction.method]}. Review and confirm below.`,
          variant: "success",
        });
      }
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Could not process resume.";
      setValidationError(msg);
      pushToast({ title: "Resume processing failed", description: msg, variant: "error" });
    } finally {
      setUploading(false);
      setExtracting(false);
    }
  };

  const handleSaveProfile = async () => {
    if (!draft) return;
    if (!consent) {
      setValidationError("Consent is required before saving extracted resume information.");
      return;
    }

    setSaving(true);
    setValidationError(null);

    try {
      const res = await fetch("/api/student/resume-extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ ...draft, consent: true }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        error?: unknown;
        resumeUpload?: ResumeUploadMetadata;
        resume?: ResumeData;
      };

      if (!res.ok || !json.ok) {
        throw new Error(extractApiErrorMessage(json, "Failed to save reviewed resume details."));
      }

      if (json.resumeUpload) setResumeUpload(json.resumeUpload);
      if (json.resume) setResume(json.resume);
      setSavedSuccess(true);

      pushToast({
        title: "Resume profile saved",
        description: "Your reviewed resume details are stored securely under your account.",
        variant: "success",
      });
      onSaved?.();
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Unable to save resume details.";
      setValidationError(msg);
      pushToast({ title: "Save failed", description: msg, variant: "error" });
    } finally {
      setSaving(false);
    }
  };

  const previewUrl = `/api/student/resume-file?v=${previewNonce}`;
  const isPdf =
    resumeUpload?.mimeType === "application/pdf" ||
    Boolean(resumeUpload?.fileName?.toLowerCase().endsWith(".pdf"));
  const isBusy = uploading || extracting || saving;

  return (
    <div className="space-y-6">
      {/* Welcome header (for first-time onboarding) */}
      {welcomeMode && (
        <div className="enterprise-card border-[#215ABD]/25 bg-gradient-to-br from-white via-[#F5F8FC] to-[#EBF4F2] p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-2xl space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="blue">First-Time Setup</Badge>
                <Badge variant="teal">Private & Encrypted Storage</Badge>
              </div>
              <h2 className="text-xl font-bold text-[#10283F] sm:text-2xl">
                Welcome! Upload Your Resume to Get Started
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Upload your resume as a <strong>PDF, JPG, or PNG</strong>. Yuva Bharath extracts
                your skills, education, projects, and experience using PDF.js &amp; Tesseract.js
                OCR so you can review and edit everything before saving.
              </p>
            </div>
            {onSkip && (
              <button
                type="button"
                onClick={onSkip}
                className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Skip for now
              </button>
            )}
          </div>
        </div>
      )}

      {/* Privacy & Consent Notice */}
      <div className="rounded-xl border border-[#00796B]/25 bg-[#00796B]/5 p-4">
        <label className="flex cursor-pointer items-start gap-3 text-xs text-slate-700">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => {
              setConsent(e.target.checked);
              if (e.target.checked) setValidationError(null);
            }}
            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#00796B] focus:ring-[#00796B]"
          />
          <span>
            <span className="inline-flex items-center gap-1 font-semibold text-[#10283F]">
              <ShieldCheck className="h-4 w-4 text-[#00796B]" />
              Consent to Private Resume Storage &amp; Extraction
            </span>
            <br />
            I consent to securely storing my resume privately under my authenticated student
            account and extracting text solely for my review and career preparation. My file is
            never made public, and I can replace or edit my details at any time.
          </span>
        </label>
      </div>

      {/* Validation / Extraction Notice */}
      {validationError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <span>{validationError}</span>
        </div>
      )}

      {/* 1. Upload Resume / Re-upload Resume */}
      {(showReupload || !resumeUpload?.hasUploadedResume) && (
        <section className="enterprise-card p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-[#10283F]">
                {resumeUpload?.hasUploadedResume ? "Re-upload Resume" : "Upload Resume"}
              </h3>
              <p className="text-xs text-slate-600">
                Supported formats: PDF, JPG, PNG • Maximum file size: 10 MB
              </p>
            </div>
            {resumeUpload?.hasUploadedResume && (
              <button
                type="button"
                onClick={() => setShowReupload(false)}
                className="text-xs font-semibold text-slate-500 hover:text-[#10283F]"
              >
                Cancel Replace
              </button>
            )}
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              const dropped = e.dataTransfer.files?.[0];
              if (dropped) void processFile(dropped);
            }}
            className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-colors ${
              dragging
                ? "border-[#215ABD] bg-[#215ABD]/5"
                : "border-slate-300 bg-[#F5F8FC] hover:border-[#215ABD]/60"
            }`}
          >
            <UploadCloud className="h-10 w-10 text-[#215ABD]" />
            <p className="mt-3 text-sm font-semibold text-[#10283F]">
              Drag and drop your resume here
            </p>
            <p className="mt-1 text-xs text-slate-500">
              PDF documents, scanned PDFs, JPG, or PNG images
            </p>

            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
              className="sr-only"
              onChange={(e) => {
                const picked = e.target.files?.[0];
                if (picked) void processFile(picked);
                e.target.value = "";
              }}
            />
            <button
              type="button"
              disabled={isBusy}
              onClick={() => fileInputRef.current?.click()}
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#215ABD] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1a499b] disabled:opacity-60"
            >
              {isBusy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <FileUp className="h-4 w-4" />
              )}
              Browse Files
            </button>
          </div>
        </section>
      )}

      {/* Progress Bars (Upload + OCR Extraction) */}
      {(uploading || extracting) && (
        <section className="enterprise-card p-5 space-y-4">
          {uploading && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-semibold text-[#10283F]">
                <span className="inline-flex items-center gap-1.5">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#215ABD]" />
                  Uploading securely to private storage...
                </span>
                <span>{uploadProgress}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-[#215ABD] transition-all"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          )}

          {extracting && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-semibold text-[#10283F]">
                <span className="inline-flex items-center gap-1.5">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#00796B]" />
                  {ocrMessage || "Extracting text with PDF.js / Tesseract.js..."}
                </span>
                <span>{ocrProgress}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-[#00796B] transition-all"
                  style={{ width: `${ocrProgress}%` }}
                />
              </div>
            </div>
          )}
        </section>
      )}

      {/* 2. Resume Preview (Secure Authenticated Stream) */}
      {resumeUpload?.hasUploadedResume && (
        <section className="enterprise-card p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <FileText className="h-5 w-5 text-[#215ABD]" />
              <div>
                <h3 className="text-base font-bold text-[#10283F]">Resume Preview</h3>
                <p className="text-xs text-slate-600">
                  {resumeUpload.fileName} • {formatFileSize(resumeUpload.fileSize)} • Private
                  Storage ({resumeUpload.storageProvider === "supabase" ? "Supabase" : "Private Vault"})
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {resumeUpload.extractionMethod && (
                <Badge variant="teal">{METHOD_LABELS[resumeUpload.extractionMethod]}</Badge>
              )}
              <button
                type="button"
                onClick={() => setShowReupload(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#10283F] hover:bg-slate-50"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Re-upload Resume
              </button>
              <a
                href={previewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#10283F] hover:bg-slate-50"
              >
                <Eye className="h-3.5 w-3.5" />
                Open Preview
              </a>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
            {isPdf ? (
              <iframe
                src={previewUrl}
                title="Uploaded Resume Preview"
                className="h-96 w-full bg-white"
              />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewUrl}
                alt="Uploaded Resume Preview"
                className="mx-auto max-h-96 object-contain p-2"
              />
            )}
          </div>
        </section>
      )}

      {/* 3. Extracted Information & 4. Edit Resume Details */}
      {draft && (
        <section className="enterprise-card p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-bold text-[#10283F]">
                  Extracted Information &amp; Edit Resume Details
                </h3>
                <Badge variant="blue">{METHOD_LABELS[draft.extractionMethod]}</Badge>
              </div>
              <p className="mt-1 text-xs text-slate-600">
                Review and correct any OCR or parsing mistakes before saving. Missing fields are
                left blank — nothing is invented.
              </p>
            </div>
          </div>

          {/* Core Identity & Education */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-[#10283F]">Full Name</label>
              <input
                type="text"
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                placeholder="Enter full name if missing"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#10283F]">Email</label>
              <input
                type="email"
                value={draft.email}
                onChange={(e) => setDraft({ ...draft, email: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#10283F]">Phone</label>
              <input
                type="text"
                value={draft.phone}
                onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#10283F]">College / Institution</label>
              <input
                type="text"
                value={draft.college}
                onChange={(e) => setDraft({ ...draft, college: e.target.value })}
                placeholder="College or university name"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#10283F]">Degree</label>
              <input
                type="text"
                value={draft.degree}
                onChange={(e) => setDraft({ ...draft, degree: e.target.value })}
                placeholder="e.g. B.Tech Computer Science"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#10283F]">Graduation Year</label>
              <input
                type="text"
                value={draft.graduationYear}
                onChange={(e) => setDraft({ ...draft, graduationYear: e.target.value })}
                placeholder="e.g. 2027"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          {/* Skills & Programming Languages */}
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-[#10283F]">
                Technical Skills (comma-separated)
              </label>
              <textarea
                rows={2}
                value={draft.technicalSkills.join(", ")}
                onChange={(e) =>
                  setDraft({ ...draft, technicalSkills: splitCommaList(e.target.value) })
                }
                placeholder="React, Node.js, PostgreSQL, Docker"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#10283F]">
                Programming Languages (comma-separated)
              </label>
              <textarea
                rows={2}
                value={draft.programmingLanguages.join(", ")}
                onChange={(e) =>
                  setDraft({ ...draft, programmingLanguages: splitCommaList(e.target.value) })
                }
                placeholder="Python, JavaScript, TypeScript, Java"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          {/* Projects, Certifications, Internships, Work Experience Summaries */}
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-[#F5F8FC] p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#10283F]">
                  Projects ({draft.projects.length})
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      projects: [...draft.projects, { title: "", techStack: "", description: "" }],
                    })
                  }
                  className="text-xs font-semibold text-[#215ABD] hover:underline"
                >
                  + Add
                </button>
              </div>
              {draft.projects.length === 0 ? (
                <p className="text-xs text-slate-500">No projects detected. Add manually if needed.</p>
              ) : (
                draft.projects.map((p, idx) => (
                  <div key={idx} className="space-y-1.5 rounded-lg border border-slate-200 bg-white p-2.5">
                    <input
                      type="text"
                      value={p.title}
                      placeholder="Project title"
                      onChange={(e) => {
                        const next = [...draft.projects];
                        next[idx] = { ...p, title: e.target.value };
                        setDraft({ ...draft, projects: next });
                      }}
                      className="w-full rounded border border-slate-200 px-2 py-1 text-xs font-semibold"
                    />
                    <input
                      type="text"
                      value={p.techStack}
                      placeholder="Tech stack"
                      onChange={(e) => {
                        const next = [...draft.projects];
                        next[idx] = { ...p, techStack: e.target.value };
                        setDraft({ ...draft, projects: next });
                      }}
                      className="w-full rounded border border-slate-200 px-2 py-1 text-xs"
                    />
                    <textarea
                      rows={2}
                      value={p.description}
                      placeholder="Description"
                      onChange={(e) => {
                        const next = [...draft.projects];
                        next[idx] = { ...p, description: e.target.value };
                        setDraft({ ...draft, projects: next });
                      }}
                      className="w-full rounded border border-slate-200 px-2 py-1 text-xs"
                    />
                  </div>
                ))
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-[#F5F8FC] p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#10283F]">
                  Certifications ({draft.certifications.length})
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      certifications: [...draft.certifications, { name: "", issuer: "", year: "" }],
                    })
                  }
                  className="text-xs font-semibold text-[#215ABD] hover:underline"
                >
                  + Add
                </button>
              </div>
              {draft.certifications.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No certifications detected. Add manually if needed.
                </p>
              ) : (
                draft.certifications.map((c, idx) => (
                  <div key={idx} className="grid gap-1.5 rounded-lg border border-slate-200 bg-white p-2.5 sm:grid-cols-3">
                    <input
                      type="text"
                      value={c.name}
                      placeholder="Certification name"
                      onChange={(e) => {
                        const next = [...draft.certifications];
                        next[idx] = { ...c, name: e.target.value };
                        setDraft({ ...draft, certifications: next });
                      }}
                      className="sm:col-span-2 rounded border border-slate-200 px-2 py-1 text-xs font-semibold"
                    />
                    <input
                      type="text"
                      value={c.year}
                      placeholder="Year"
                      onChange={(e) => {
                        const next = [...draft.certifications];
                        next[idx] = { ...c, year: e.target.value };
                        setDraft({ ...draft, certifications: next });
                      }}
                      className="rounded border border-slate-200 px-2 py-1 text-xs"
                    />
                    <input
                      type="text"
                      value={c.issuer}
                      placeholder="Issuer"
                      onChange={(e) => {
                        const next = [...draft.certifications];
                        next[idx] = { ...c, issuer: e.target.value };
                        setDraft({ ...draft, certifications: next });
                      }}
                      className="sm:col-span-3 rounded border border-slate-200 px-2 py-1 text-xs"
                    />
                  </div>
                ))
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-[#F5F8FC] p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#10283F]">
                  Internships ({draft.internships.length})
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      internships: [
                        ...draft.internships,
                        { role: "", organisation: "", duration: "", highlights: "" },
                      ],
                    })
                  }
                  className="text-xs font-semibold text-[#215ABD] hover:underline"
                >
                  + Add
                </button>
              </div>
              {draft.internships.length === 0 ? (
                <p className="text-xs text-slate-500">No internships detected.</p>
              ) : (
                draft.internships.map((item, idx) => (
                  <div key={idx} className="space-y-1.5 rounded-lg border border-slate-200 bg-white p-2.5">
                    <div className="grid gap-1.5 sm:grid-cols-2">
                      <input
                        type="text"
                        value={item.role}
                        placeholder="Role"
                        onChange={(e) => {
                          const next = [...draft.internships];
                          next[idx] = { ...item, role: e.target.value };
                          setDraft({ ...draft, internships: next });
                        }}
                        className="rounded border border-slate-200 px-2 py-1 text-xs font-semibold"
                      />
                      <input
                        type="text"
                        value={item.organisation}
                        placeholder="Organisation"
                        onChange={(e) => {
                          const next = [...draft.internships];
                          next[idx] = { ...item, organisation: e.target.value };
                          setDraft({ ...draft, internships: next });
                        }}
                        className="rounded border border-slate-200 px-2 py-1 text-xs"
                      />
                    </div>
                    <input
                      type="text"
                      value={item.duration}
                      placeholder="Duration"
                      onChange={(e) => {
                        const next = [...draft.internships];
                        next[idx] = { ...item, duration: e.target.value };
                        setDraft({ ...draft, internships: next });
                      }}
                      className="w-full rounded border border-slate-200 px-2 py-1 text-xs"
                    />
                  </div>
                ))
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-[#F5F8FC] p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#10283F]">
                  Work Experience ({draft.workExperience.length})
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      workExperience: [
                        ...draft.workExperience,
                        { role: "", organisation: "", duration: "", highlights: "" },
                      ],
                    })
                  }
                  className="text-xs font-semibold text-[#215ABD] hover:underline"
                >
                  + Add
                </button>
              </div>
              {draft.workExperience.length === 0 ? (
                <p className="text-xs text-slate-500">No work experience detected.</p>
              ) : (
                draft.workExperience.map((item, idx) => (
                  <div key={idx} className="space-y-1.5 rounded-lg border border-slate-200 bg-white p-2.5">
                    <div className="grid gap-1.5 sm:grid-cols-2">
                      <input
                        type="text"
                        value={item.role}
                        placeholder="Role"
                        onChange={(e) => {
                          const next = [...draft.workExperience];
                          next[idx] = { ...item, role: e.target.value };
                          setDraft({ ...draft, workExperience: next });
                        }}
                        className="rounded border border-slate-200 px-2 py-1 text-xs font-semibold"
                      />
                      <input
                        type="text"
                        value={item.organisation}
                        placeholder="Organisation"
                        onChange={(e) => {
                          const next = [...draft.workExperience];
                          next[idx] = { ...item, organisation: e.target.value };
                          setDraft({ ...draft, workExperience: next });
                        }}
                        className="rounded border border-slate-200 px-2 py-1 text-xs"
                      />
                    </div>
                    <input
                      type="text"
                      value={item.duration}
                      placeholder="Duration"
                      onChange={(e) => {
                        const next = [...draft.workExperience];
                        next[idx] = { ...item, duration: e.target.value };
                        setDraft({ ...draft, workExperience: next });
                      }}
                      className="w-full rounded border border-slate-200 px-2 py-1 text-xs"
                    />
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Collapsible Raw Extracted Text */}
          <div className="rounded-xl border border-slate-200 bg-white">
            <button
              type="button"
              onClick={() => setShowRawText((v) => !v)}
              className="flex w-full items-center justify-between px-4 py-2.5 text-xs font-semibold text-[#10283F]"
            >
              <span>Inspect Raw Extracted Text ({draft.rawText.length} characters)</span>
              {showRawText ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>
            {showRawText && (
              <pre className="max-h-60 overflow-auto border-t border-slate-100 bg-slate-50 p-4 text-[11px] leading-relaxed text-slate-700 whitespace-pre-wrap">
                {draft.rawText || "No text extracted."}
              </pre>
            )}
          </div>

          {/* Action Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <div className="flex items-center gap-2 text-xs text-[#00796B]">
              {savedSuccess && (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  <span className="font-semibold">Resume profile saved!</span>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSaveProfile()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#00796B] px-5 py-2 text-xs font-semibold text-white hover:bg-[#006357] disabled:opacity-60"
              >
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-4 w-4" />
                )}
                Save Reviewed Resume Profile
              </button>
              <Link
                href="/portal/student/resume-analyzer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#215ABD] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1a499b]"
              >
                <Sparkles className="h-4 w-4" />
                Continue to AI Career Analysis
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
