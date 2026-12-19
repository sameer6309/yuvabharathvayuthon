import type { AuthUser, UserRole } from "@/types/yuva";

const EXTERNAL_API_BASE = process.env.NEXT_PUBLIC_API_URL?.trim() || "";

function apiUrl(path: string): string {
  return EXTERNAL_API_BASE ? `${EXTERNAL_API_BASE}${path}` : path;
}

export interface ApiResult<T> {
  ok: boolean;
  status?: number;
  data?: T;
  error?: string;
}

export function isBackendConfigured(): boolean {
  return true;
}

export async function apiRequest<T>(
  path: string,
  options?: RequestInit
): Promise<ApiResult<T>> {
  try {
    const res = await fetch(apiUrl(path), {
      credentials: "include",
      cache: "no-store",
      ...options,
      headers: {
        ...(options?.body ? { "Content-Type": "application/json" } : {}),
        ...(options?.headers || {}),
      },
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        data: body as T,
        error: body.message || body.error?.message || `Request failed (${res.status})`,
      };
    }
    return { ok: true, status: res.status, data: body as T };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Network error contacting API.",
    };
  }
}

export async function fetchSession(): Promise<
  ApiResult<{ authenticated: boolean; user?: AuthUser; portalPath?: string; reason?: string }>
> {
  return apiRequest("/api/auth/session", { method: "GET" });
}

export async function loginRequest(
  email: string,
  password: string,
  rememberMe = false
): Promise<ApiResult<{ user: AuthUser; redirectTo: string }>> {
  return apiRequest("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password, rememberMe }),
  });
}

export async function registerAccountRequest(payload: {
  name: string;
  email: string;
  mobile: string;
  password: string;
  confirmPassword: string;
  accountType: UserRole;
  termsAccepted: boolean;
  organisation?: string;
  state?: string;
  district?: string;
  collegeId?: string;
  collegeName?: string;
  collegeLocation?: string;
  collegeType?: string;
  collegeAffiliation?: string;
  collegeVerificationStatus?: string;
  course?: string;
  department?: string;
  yearOfStudy?: string;
  graduationYear?: string;
  careerInterest?: string;
  qualification?: string;
  expertise?: string;
  experienceYears?: string;
  mentoringAreas?: string;
  orgType?: string;
  eventInterests?: string;
  designation?: string;
  website?: string;
  industry?: string;
  city?: string;
}): Promise<
  ApiResult<{
    user: AuthUser;
    redirectTo: string;
    message: string;
    requiresEmailVerification?: boolean;
  }>
> {
  return apiRequest("/api/auth/register", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function logoutRequest(): Promise<ApiResult<{ ok: boolean }>> {
  return apiRequest("/api/auth/logout", { method: "POST" });
}

export async function forgotPasswordRequest(
  email: string
): Promise<ApiResult<{ message: string }>> {
  return apiRequest("/api/auth/forgot-password", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}

export async function resetPasswordRequest(payload: {
  token: string;
  password: string;
  confirmPassword: string;
}): Promise<ApiResult<{ message: string }>> {
  return apiRequest("/api/auth/reset-password", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function checkEmailVerification(
  token?: string,
  code?: string
): Promise<ApiResult<{ verified: boolean; email?: string; message: string }>> {
  const params = new URLSearchParams();
  if (code) params.set("code", code);
  if (token) params.set("token", token);
  const q = params.toString() ? `?${params.toString()}` : "";
  return apiRequest(`/api/auth/verify-email${q}`, { method: "GET" });
}

export async function verifyPortalAccess(role: UserRole): Promise<ApiResult<{ role: UserRole }>> {
  return apiRequest(`/api/portal/${role}`, { method: "GET" });
}

export interface DirectoryCollegeItem {
  id: string;
  name: string;
  location?: string;
  state: string;
  district: string;
  collegeType: string;
  affiliation: string;
  website: string;
  aliases?: string[];
  verificationStatus: "verified" | "pending" | "rejected";
}

export async function fetchDistrictsByState(
  state: string
): Promise<ApiResult<{ state: string; districts: string[] }>> {
  return apiRequest(`/api/locations?state=${encodeURIComponent(state)}`, { method: "GET" });
}

export async function fetchCollegeDirectory(params: {
  state?: string;
  district?: string;
  type?: string;
  search?: string;
}): Promise<ApiResult<{ colleges: DirectoryCollegeItem[] }>> {
  const qs = new URLSearchParams();
  if (params.state) qs.set("state", params.state);
  if (params.district) qs.set("district", params.district);
  if (params.type && params.type !== "all") qs.set("type", params.type);
  if (params.search) qs.set("search", params.search);
  return apiRequest(`/api/colleges?${qs.toString()}`, { method: "GET" });
}

export async function requestCollegeVerification(payload: {
  name: string;
  location?: string;
  state: string;
  district: string;
  collegeType: string;
  affiliation?: string;
  website?: string;
}): Promise<ApiResult<{ college: DirectoryCollegeItem; message: string }>> {
  return apiRequest("/api/colleges", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function submitContactRequest(payload: {
  name: string;
  email: string;
  organisation: string;
  topic: string;
  message: string;
}): Promise<ApiResult<{ message: string }>> {
  if (!EXTERNAL_API_BASE) {
    return {
      ok: false,
      error: "Contact submission external mail endpoint is not configured in this workspace.",
    };
  }
  return apiRequest("/api/contact", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
