import { NextResponse } from "next/server";
import { requireRole } from "@/lib/services/authz-service";
import { handleApiError, ValidationError } from "@/lib/services/errors";
import {
  getResumeUploadMetadata,
  storePrivateStudentResume,
} from "@/lib/services/resume-storage-service";

export async function GET() {
  try {
    const user = await requireRole(["student"], "/api/student/resume-upload");
    const metadata = await getResumeUploadMetadata(user.id);
    return NextResponse.json({ ok: true, resumeUpload: metadata });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireRole(["student"], "/api/student/resume-upload");
    const formData = await request.formData();
    const file = formData.get("file");
    const consent = formData.get("consent") === "true";

    if (!(file instanceof File)) {
      throw new ValidationError("Please select a PDF, JPG, or PNG resume file to upload.");
    }

    const arrayBuffer = await file.arrayBuffer();
    const metadata = await storePrivateStudentResume({
      studentId: user.id,
      studentName: user.name,
      studentEmail: user.email,
      file,
      bytes: new Uint8Array(arrayBuffer),
      consentGiven: consent,
    });

    return NextResponse.json({ ok: true, resumeUpload: metadata }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
