import { NextResponse } from "next/server";
import { ZodError } from "zod";

export class AppError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(message: string, status = 400, code = "BAD_REQUEST", details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export class ValidationError extends AppError {
  constructor(message: string, details?: unknown) {
    super(message, 400, "VALIDATION_ERROR", details);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = "Authentication required.") {
    super(message, 401, "UNAUTHORIZED");
  }
}

export class ForbiddenError extends AppError {
  constructor(message = "Forbidden: insufficient role permissions.") {
    super(message, 403, "FORBIDDEN");
  }
}

export class NotFoundError extends AppError {
  constructor(message = "Resource not found.") {
    super(message, 404, "NOT_FOUND");
  }
}

export class ConflictError extends AppError {
  constructor(message = "Record already exists.") {
    super(message, 409, "CONFLICT");
  }
}

export class RateLimitError extends AppError {
  constructor(message = "Too many requests. Please wait before trying again.") {
    super(message, 429, "RATE_LIMITED");
  }
}

export class ServiceUnavailableError extends AppError {
  constructor(message = "Service is temporarily unavailable.") {
    super(message, 503, "SERVICE_UNAVAILABLE");
  }
}

export function handleApiError(err: unknown) {
  if (err instanceof AppError) {
    return NextResponse.json(
      {
        ok: false,
        message: err.message,
        error: { code: err.code, message: err.message, details: err.details },
      },
      { status: err.status }
    );
  }

  if (err instanceof ZodError) {
    const firstIssue = err.issues[0]?.message || "Invalid input payload.";
    return NextResponse.json(
      {
        ok: false,
        message: firstIssue,
        error: { code: "VALIDATION_ERROR", message: firstIssue, details: err.issues },
      },
      { status: 400 }
    );
  }

  const safeMsg = err instanceof Error ? err.message : "Internal server error";
  console.error("[YuvaBharath API Error]", safeMsg);
  return NextResponse.json(
    {
      ok: false,
      message: "An unexpected server error occurred.",
      error: { code: "INTERNAL_ERROR", message: "An unexpected server error occurred." },
    },
    { status: 500 }
  );
}
