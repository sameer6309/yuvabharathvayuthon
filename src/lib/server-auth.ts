import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { cookies } from "next/headers";
import type { AuthUser, UserRole } from "@/types/yuva";

export const SESSION_COOKIE_NAME = "yb_session";

export const ROLE_PORTAL_MAP: Record<UserRole, string> = {
  student: "/portal/student",
  recruiter: "/portal/recruiter",
  organiser: "/portal/organiser",
  college: "/portal/college",
  mentor: "/portal/mentor",
  government: "/portal/government",
  admin: "/portal/admin",
};

export const PUBLIC_REGISTER_ROLES: UserRole[] = [
  "student",
  "recruiter",
  "organiser",
  "college",
  "mentor",
];

interface StoredAccount {
  id: string;
  name: string;
  email: string;
  mobile: string;
  role: UserRole;
  organisation: string;
  district?: string;
  state?: string;
  passwordSalt: string;
  passwordHash: string;
  approved: boolean;
}

interface RevokedTokenEntry {
  jti: string;
  exp: number;
}

interface AuthStoreDisk {
  accounts: StoredAccount[];
  revokedTokens: RevokedTokenEntry[];
}

export interface SessionPayload {
  jti: string;
  sub: string;
  email: string;
  name: string;
  role: UserRole;
  organisation: string;
  district?: string;
  state?: string;
  iat: number;
  exp: number;
}

const PRIMARY_DATA_DIR = path.join(process.cwd(), "data");
const TMP_DATA_DIR = path.join(os.tmpdir(), "yuva-bharath-data");

function resolveAuthDataDir(): string {
  if (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.NETLIFY) {
    try {
      fs.mkdirSync(TMP_DATA_DIR, { recursive: true });
      return TMP_DATA_DIR;
    } catch {
      return PRIMARY_DATA_DIR;
    }
  }
  try {
    fs.mkdirSync(PRIMARY_DATA_DIR, { recursive: true });
    fs.accessSync(PRIMARY_DATA_DIR, fs.constants.W_OK);
    return PRIMARY_DATA_DIR;
  } catch {
    try {
      fs.mkdirSync(TMP_DATA_DIR, { recursive: true });
    } catch {
      // Ignore
    }
    return TMP_DATA_DIR;
  }
}

const DATA_DIR = resolveAuthDataDir();
const STORE_FILE = path.join(DATA_DIR, "auth-store.json");
const SECRET_FILE = path.join(DATA_DIR, "auth-secret.key");

declare global {
  var __yuvaAuthSecret: string | undefined;
  var __yuvaAuthSecretWarned: boolean | undefined;
  var __yuvaAuthAccounts: Map<string, StoredAccount> | undefined;
  var __yuvaRevokedTokens: RevokedTokenEntry[] | undefined;
}

function isServerlessRuntime(): boolean {
  return Boolean(
    process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.NETLIFY
  );
}

function ensureDataDir() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
  } catch {
    // Non-fatal on read-only environments
  }
}

function getSigningSecret(): string {
  if (process.env.AUTH_SECRET && process.env.AUTH_SECRET.length >= 16) {
    return process.env.AUTH_SECRET;
  }
  // Serverless-safe deterministic secret shared across instances when service role key is set
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (serviceKey && serviceKey.length >= 16) {
    return crypto
      .createHmac("sha256", "yuva-bharath-session-signing-v1")
      .update(serviceKey)
      .digest("hex");
  }
  if (isServerlessRuntime() && !globalThis.__yuvaAuthSecretWarned) {
    globalThis.__yuvaAuthSecretWarned = true;
    console.error(
      "[Auth WARN] Neither AUTH_SECRET (min 16 chars) nor SUPABASE_SERVICE_ROLE_KEY is configured in serverless production. Session cookies will not remain valid across serverless instances or cold starts."
    );
  }
  if (globalThis.__yuvaAuthSecret) {
    return globalThis.__yuvaAuthSecret;
  }
  try {
    ensureDataDir();
    if (fs.existsSync(SECRET_FILE)) {
      const saved = fs.readFileSync(SECRET_FILE, "utf8").trim();
      if (saved.length >= 32) {
        globalThis.__yuvaAuthSecret = saved;
        return saved;
      }
    }
    const generated = crypto.randomBytes(32).toString("hex");
    fs.writeFileSync(SECRET_FILE, generated, { encoding: "utf8", mode: 0o600 });
    globalThis.__yuvaAuthSecret = generated;
    return generated;
  } catch {
    const fallback = crypto.randomBytes(32).toString("hex");
    globalThis.__yuvaAuthSecret = fallback;
    return fallback;
  }
}

function hashPassword(password: string, salt?: string): { salt: string; hash: string } {
  const usedSalt = salt || crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, usedSalt, 64).toString("hex");
  return { salt: usedSalt, hash: derived };
}

export function hashPasswordWithSalt(
  password: string,
  salt?: string
): { salt: string; hash: string } {
  return hashPassword(password, salt);
}

function isTokenRevoked(jti: string): boolean {
  const now = Date.now();
  if (Array.isArray(globalThis.__yuvaRevokedTokens)) {
    return globalThis.__yuvaRevokedTokens.some((r) => r && r.jti === jti && r.exp > now);
  }
  // On serverless hosts, do not touch /tmp or trigger scrypt seeding during cookie verification
  if (isServerlessRuntime()) {
    globalThis.__yuvaRevokedTokens = [];
    return false;
  }
  try {
    if (fs.existsSync(STORE_FILE)) {
      const raw = fs.readFileSync(STORE_FILE, "utf8");
      const parsed = JSON.parse(raw) as Partial<AuthStoreDisk>;
      const list = Array.isArray(parsed.revokedTokens)
        ? parsed.revokedTokens.filter((r) => r && r.jti && r.exp > now)
        : [];
      globalThis.__yuvaRevokedTokens = list;
      return list.some((r) => r.jti === jti);
    }
  } catch {
    // Ignore read error
  }
  globalThis.__yuvaRevokedTokens = [];
  return false;
}

function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHash, "hex");
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function seedAccountIfMissing(
  accountsMap: Map<string, StoredAccount>,
  input: {
    id: string;
    name: string;
    email: string;
    mobile: string;
    role: UserRole;
    organisation: string;
    password: string;
    district?: string;
    state?: string;
  }
): boolean {
  const key = input.email.toLowerCase();
  if (accountsMap.has(key)) return false;
  const { salt, hash } = hashPassword(input.password);
  accountsMap.set(key, {
    id: input.id,
    name: input.name,
    email: key,
    mobile: input.mobile,
    role: input.role,
    organisation: input.organisation,
    district: input.district,
    state: input.state,
    passwordSalt: salt,
    passwordHash: hash,
    approved: true,
  });
  return true;
}

function readAuthStore(): {
  accounts: Map<string, StoredAccount>;
  revokedTokens: RevokedTokenEntry[];
} {
  const accounts = globalThis.__yuvaAuthAccounts ?? new Map<string, StoredAccount>();
  let revokedTokens: RevokedTokenEntry[] = globalThis.__yuvaRevokedTokens ?? [];

  try {
    ensureDataDir();
    if (fs.existsSync(STORE_FILE)) {
      const raw = fs.readFileSync(STORE_FILE, "utf8");
      const parsed = JSON.parse(raw) as Partial<AuthStoreDisk>;
      if (Array.isArray(parsed.accounts)) {
        for (const acc of parsed.accounts) {
          if (acc && acc.email) {
            accounts.set(acc.email.toLowerCase(), acc);
          }
        }
      }
      if (Array.isArray(parsed.revokedTokens)) {
        const now = Date.now();
        revokedTokens = parsed.revokedTokens.filter((r) => r && r.jti && r.exp > now);
      }
    }
  } catch {
    // Fall back to seeding missing default accounts cleanly
  }

  let changed = false;
  const seeds = [
    {
      id: "usr-stu-01",
      name: "Aarav Sharma",
      email: "student@yuvabharath.in",
      mobile: "9800000123",
      role: "student" as const,
      organisation: "National Institute Demo Campus, Pune",
      district: "Pune",
      state: "Maharashtra",
      password: process.env.YUVA_PILOT_STUDENT_PW || "Student@2027!",
    },
    {
      id: "usr-rec-01",
      name: "Meera Nair",
      email: "recruiter@yuvabharath.in",
      mobile: "9800000234",
      role: "recruiter" as const,
      organisation: "Sample Employer Partner (Demo)",
      state: "Karnataka",
      password: process.env.YUVA_PILOT_RECRUITER_PW || "Recruiter@2027!",
    },
    {
      id: "usr-org-01",
      name: "Rohan Verma",
      email: "organiser@yuvabharath.in",
      mobile: "9800000345",
      role: "organiser" as const,
      organisation: "Sample Competition Organiser (Demo)",
      state: "Delhi",
      password: process.env.YUVA_PILOT_ORGANISER_PW || "Organiser@2027!",
    },
    {
      id: "usr-col-01",
      name: "Dr. Kavita Iyer",
      email: "college@yuvabharath.in",
      mobile: "9800000456",
      role: "college" as const,
      organisation: "National Institute Demo Campus, Pune",
      district: "Pune",
      state: "Maharashtra",
      password: process.env.YUVA_PILOT_COLLEGE_PW || "College@2027!",
    },
    {
      id: "usr-men-01",
      name: "Siddharth Rao",
      email: "mentor@yuvabharath.in",
      mobile: "9800000567",
      role: "mentor" as const,
      organisation: "Industry Mentor Guild",
      state: "Telangana",
      password: process.env.YUVA_PILOT_MENTOR_PW || "Mentor@2027!",
    },
    {
      id: "usr-gov-01",
      name: "State Skill Directorate Official",
      email: process.env.YUVA_GOV_EMAIL || "official@yuvabharath.gov.in",
      mobile: "9800000678",
      role: "government" as const,
      organisation: "State Skill & Employment Directorate",
      state: "Maharashtra",
      password: process.env.YUVA_GOV_PASSWORD || "GovDirectorate@2027!",
    },
    {
      id: "usr-adm-01",
      name: "Platform Governance Administrator",
      email: process.env.YUVA_ADMIN_EMAIL || "admin@yuvabharath.in",
      mobile: "9800000789",
      role: "admin" as const,
      organisation: "Yuva Bharath Trust & Safety",
      password: process.env.YUVA_ADMIN_PASSWORD || "AdminGovernance@2027!",
    },
  ];

  for (const s of seeds) {
    if (seedAccountIfMissing(accounts, s)) {
      changed = true;
    }
  }

  globalThis.__yuvaAuthAccounts = accounts;
  globalThis.__yuvaRevokedTokens = revokedTokens;

  if (changed) {
    writeAuthStore(accounts, revokedTokens);
  }

  return { accounts, revokedTokens };
}

function writeAuthStore(
  accounts: Map<string, StoredAccount>,
  revokedTokens: RevokedTokenEntry[]
) {
  try {
    ensureDataDir();
    const now = Date.now();
    const payload: AuthStoreDisk = {
      accounts: Array.from(accounts.values()),
      revokedTokens: revokedTokens.filter((r) => r.exp > now),
    };
    const tmpFile = `${STORE_FILE}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(payload, null, 2), {
      encoding: "utf8",
      mode: 0o600,
    });
    try {
      for (let attempt = 0; attempt < 5; attempt++) {
        try {
          fs.renameSync(tmpFile, STORE_FILE);
          return;
        } catch (err) {
          const code = (err as NodeJS.ErrnoException)?.code;
          if (code !== "EPERM" && code !== "EBUSY" && code !== "EACCES") {
            throw err;
          }
          Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 15 * (attempt + 1));
        }
      }
      fs.writeFileSync(STORE_FILE, JSON.stringify(payload, null, 2), {
        encoding: "utf8",
        mode: 0o600,
      });
    } finally {
      try {
        if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
      } catch {
        // Ignore cleanup error
      }
    }
  } catch {
    // Ignore disk write errors only if filesystem is read-only
  }
}

export function signSessionToken(payload: SessionPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifySessionToken(
  token: string | undefined
):
  | { valid: true; payload: SessionPayload }
  | { valid: false; reason: "missing" | "invalid" | "expired" | "revoked" } {
  if (!token) return { valid: false, reason: "missing" };
  const parts = token.split(".");
  if (parts.length !== 2) return { valid: false, reason: "invalid" };
  const [encoded, sig] = parts;
  if (!encoded || !sig) return { valid: false, reason: "invalid" };

  const expectedSig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(encoded)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return { valid: false, reason: "invalid" };
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as SessionPayload;
    if (!parsed.sub || !parsed.role || !parsed.exp || !parsed.jti) {
      return { valid: false, reason: "invalid" };
    }
    if (Date.now() > parsed.exp) {
      return { valid: false, reason: "expired" };
    }
    if (isTokenRevoked(parsed.jti)) {
      return { valid: false, reason: "revoked" };
    }
    return { valid: true, payload: parsed };
  } catch {
    return { valid: false, reason: "invalid" };
  }
}

export function revokeSessionToken(token: string | undefined): void {
  if (!token) return;
  const check = verifySessionToken(token);
  if (!check.valid) return;
  const list = Array.isArray(globalThis.__yuvaRevokedTokens)
    ? globalThis.__yuvaRevokedTokens
    : [];
  if (!list.some((r) => r.jti === check.payload.jti)) {
    list.push({ jti: check.payload.jti, exp: check.payload.exp });
    globalThis.__yuvaRevokedTokens = list;
  }
  if (!isServerlessRuntime()) {
    const { accounts, revokedTokens } = readAuthStore();
    if (!revokedTokens.some((r) => r.jti === check.payload.jti)) {
      revokedTokens.push({ jti: check.payload.jti, exp: check.payload.exp });
      writeAuthStore(accounts, revokedTokens);
    }
  }
}

export function authenticateCredentials(
  email: string,
  password: string
): { ok: true; user: AuthUser } | { ok: false; error: string } {
  const { accounts } = readAuthStore();
  const account = accounts.get(email.trim().toLowerCase());
  if (!account) {
    return { ok: false, error: "Invalid email address or password." };
  }
  if (!account.approved) {
    return {
      ok: false,
      error: "This account is awaiting institutional verification and approval.",
    };
  }
  if (!verifyPassword(password, account.passwordSalt, account.passwordHash)) {
    return { ok: false, error: "Invalid email address or password." };
  }
  return {
    ok: true,
    user: {
      id: account.id,
      name: account.name,
      email: account.email,
      role: account.role,
      organisation: account.organisation,
      district: account.district,
      state: account.state,
      isDemo: false,
    },
  };
}

export function verifyPasswordHash(password: string, salt: string, expectedHash: string): boolean {
  if (!salt || !expectedHash) return false;
  try {
    return verifyPassword(password, salt, expectedHash);
  } catch {
    return false;
  }
}

export function cacheAuthenticatedAccount(input: {
  id: string;
  name: string;
  email: string;
  mobile: string;
  role: UserRole;
  organisation: string;
  district?: string;
  state?: string;
  passwordSalt: string;
  passwordHash: string;
  approved: boolean;
}) {
  const { accounts, revokedTokens } = readAuthStore();
  accounts.set(input.email.toLowerCase(), input);
  globalThis.__yuvaAuthAccounts = accounts;
  writeAuthStore(accounts, revokedTokens);
}

export function registerPublicAccount(input: {
  name: string;
  email: string;
  mobile: string;
  password: string;
  role: UserRole;
  organisation?: string;
  state?: string;
  district?: string;
}):
  | { ok: true; user: AuthUser; passwordSalt: string; passwordHash: string }
  | { ok: false; status: number; error: string } {
  if (!PUBLIC_REGISTER_ROLES.includes(input.role)) {
    return {
      ok: false,
      status: 403,
      error:
        "Government Official and Administrator accounts cannot be created via public registration and require authorised approval.",
    };
  }

  const { accounts, revokedTokens } = readAuthStore();
  const key = input.email.trim().toLowerCase();
  if (accounts.has(key)) {
    return {
      ok: false,
      status: 409,
      error: "An account with this email address already exists.",
    };
  }

  const { salt, hash } = hashPassword(input.password);
  const id = `usr-${input.role.slice(0, 3)}-${Date.now()}`;
  const organisation =
    input.organisation?.trim() ||
    (input.role === "student"
      ? "Registered Student Learner"
      : `${input.role.charAt(0).toUpperCase() + input.role.slice(1)} Organisation`);

  const created: StoredAccount = {
    id,
    name: input.name.trim(),
    email: key,
    mobile: input.mobile.trim(),
    role: input.role,
    organisation,
    district: input.district?.trim() || undefined,
    state: input.state || "Maharashtra",
    passwordSalt: salt,
    passwordHash: hash,
    approved: true,
  };
  accounts.set(key, created);
  writeAuthStore(accounts, revokedTokens);

  return {
    ok: true,
    passwordSalt: created.passwordSalt,
    passwordHash: created.passwordHash,
    user: {
      id: created.id,
      name: created.name,
      email: created.email,
      role: created.role,
      organisation: created.organisation,
      district: created.district,
      state: created.state,
      isDemo: false,
    },
  };
}

export async function getServerSession(): Promise<
  | { authenticated: true; user: AuthUser; payload: SessionPayload }
  | { authenticated: false; reason: "missing" | "invalid" | "expired" | "revoked" }
> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const check = verifySessionToken(token);
  if (!check.valid) {
    return { authenticated: false, reason: check.reason };
  }
  const { payload } = check;
  return {
    authenticated: true,
    payload,
    user: {
      id: payload.sub,
      name: payload.name,
      email: payload.email,
      role: payload.role,
      organisation: payload.organisation,
      district: payload.district,
      state: payload.state,
      isDemo: false,
    },
  };
}

export function isSecureCookieRequest(request?: Request): boolean {
  if (process.env.AUTH_COOKIE_SECURE === "true") return true;
  if (process.env.AUTH_COOKIE_SECURE === "false" && !process.env.VERCEL) return false;
  if (process.env.VERCEL === "1" || process.env.VERCEL === "true") return true;
  if (!request) return false;
  const proto = request.headers.get("x-forwarded-proto");
  if (proto) return proto.split(",")[0].trim() === "https";
  try {
    return new URL(request.url).protocol === "https:";
  } catch {
    return false;
  }
}

export function buildClearSessionCookieOptions(request?: Request) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    secure: isSecureCookieRequest(request),
    maxAge: 0,
  };
}

export function buildSessionCookieConfig(
  user: AuthUser,
  rememberMe: boolean,
  request?: Request
) {
  const now = Date.now();
  const ttlMs = rememberMe ? 1000 * 60 * 60 * 24 * 30 : 1000 * 60 * 60 * 8;
  const payload: SessionPayload = {
    jti: crypto.randomUUID(),
    sub: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    organisation: user.organisation || "",
    district: user.district,
    state: user.state,
    iat: now,
    exp: now + ttlMs,
  };
  const token = signSessionToken(payload);
  return {
    name: SESSION_COOKIE_NAME,
    value: token,
    options: {
      httpOnly: true,
      sameSite: "lax" as const,
      path: "/",
      secure: isSecureCookieRequest(request),
      ...(rememberMe ? { maxAge: 60 * 60 * 24 * 30 } : {}),
    },
  };
}

export function resetAccountPasswordWithToken(input: {
  email: string;
  newPassword: string;
}): { ok: true; salt: string; hash: string } | { ok: false; error: string } {
  const { accounts, revokedTokens } = readAuthStore();
  const key = input.email.trim().toLowerCase();
  const account = accounts.get(key);
  if (!account) {
    return {
      ok: false,
      error: "No matching active account was found for that password reset.",
    };
  }
  const { salt, hash } = hashPassword(input.newPassword);
  accounts.set(key, {
    ...account,
    passwordSalt: salt,
    passwordHash: hash,
  });
  writeAuthStore(accounts, revokedTokens);
  return { ok: true, salt, hash };
}

export function updateAccountRoleInStore(profileId: string, role: UserRole): boolean {
  const { accounts, revokedTokens } = readAuthStore();
  for (const [key, acc] of accounts.entries()) {
    if (acc.id === profileId) {
      accounts.set(key, { ...acc, role });
      writeAuthStore(accounts, revokedTokens);
      return true;
    }
  }
  return false;
}

export function createActionToken(purpose: "reset" | "verify", email: string): string {
  const payload = {
    purpose,
    email: email.trim().toLowerCase(),
    exp: Date.now() + 1000 * 60 * 30,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifyActionToken(
  token: string,
  expectedPurpose: "reset" | "verify"
): { valid: true; email: string } | { valid: false; error: string } {
  const parts = token.split(".");
  if (parts.length !== 2) return { valid: false, error: "Invalid verification token." };
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(encoded)
    .digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return { valid: false, error: "Verification token signature mismatch." };
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as {
      purpose: string;
      email: string;
      exp: number;
    };
    if (parsed.purpose !== expectedPurpose) {
      return { valid: false, error: "Token purpose mismatch." };
    }
    if (Date.now() > parsed.exp) {
      return { valid: false, error: "Verification token has expired." };
    }
    return { valid: true, email: parsed.email };
  } catch {
    return { valid: false, error: "Malformed verification token." };
  }
}
