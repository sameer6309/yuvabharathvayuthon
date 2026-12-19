import { NextResponse } from "next/server";
import { requireRole } from "@/lib/services/authz-service";
import { handleApiError, NotFoundError } from "@/lib/services/errors";
import { readPrivateStudentResumeBytes } from "@/lib/services/resume-storage-service";

export async function GET() {
  try {
    const user = await requireRole(["student"], "/api/student/resume-file");
    const fileData = await readPrivateStudentResumeBytes(user.id);
    if (!fileData) {
      throw new NotFoundError("No uploaded resume found for your account.");
    }

    const buffer = Buffer.from(fileData.bytes);
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": fileData.mimeType,
        "Content-Disposition": `inline; filename="${fileData.fileName.replace(/"/g, "")}"`,
        "Content-Length": String(buffer.byteLength),
        "Cache-Control": "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
