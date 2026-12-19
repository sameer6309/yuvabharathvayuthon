import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getSupabasePublicEnv } from "@/lib/supabase/server";

export type AuthStorageMode = "supabase" | "local" | "unconfigured";

export function isProductionServerless(): boolean {
  return Boolean(
    process.env.VERCEL ||
      process.env.AWS_LAMBDA_FUNCTION_NAME ||
      process.env.NETLIFY
  );
}

export function isSupabaseConfigured(): boolean {
  const { url, key } = getSupabasePublicEnv();
  return Boolean(url && key);
}

export function isSupabaseAdminConfigured(): boolean {
  const env = process.env;
  const url = (env["SUPABASE_URL"] || env["NEXT_PUBLIC_SUPABASE_URL"])?.trim();
  const serviceKey = env["SUPABASE_SERVICE_ROLE_KEY"]?.trim();
  return Boolean(url && serviceKey);
}

/**
 * Determines which persistent store handles authentication:
 * - "supabase": Persistent hosted Supabase PostgreSQL (required on Vercel/serverless)
 * - "local": Local SQLite + auth-store.json (local development or explicit ALLOW_EPHEMERAL_AUTH=true)
 * - "unconfigured": Production serverless runtime without Supabase env vars (fail loudly with 503)
 */
export function getAuthStorageMode(): AuthStorageMode {
  if (isSupabaseConfigured()) return "supabase";
  if (!isProductionServerless() || process.env.ALLOW_EPHEMERAL_AUTH === "true") {
    return "local";
  }
  return "unconfigured";
}

export function getMissingSupabaseEnvNames(): string[] {
  const env = process.env;
  const missing: string[] = [];
  if (!(env["SUPABASE_URL"] || env["NEXT_PUBLIC_SUPABASE_URL"])?.trim()) {
    missing.push("NEXT_PUBLIC_SUPABASE_URL");
  }
  if (
    !(
      env["SUPABASE_PUBLISHABLE_KEY"] ||
      env["NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"] ||
      env["SUPABASE_ANON_KEY"] ||
      env["NEXT_PUBLIC_SUPABASE_ANON_KEY"]
    )?.trim()
  ) {
    missing.push("NEXT_PUBLIC_SUPABASE_ANON_KEY (or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)");
  }
  return missing;
}

export function getRequestOrigin(request: Request): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) return configured.replace(/\/+$/, "");

  const proto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const host =
    request.headers.get("x-forwarded-host")?.split(",")[0]?.trim() ||
    request.headers.get("host")?.trim();
  if (host) {
    const resolvedProto = proto || (host.startsWith("localhost") || host.startsWith("127.0.0.1") ? "http" : "https");
    return `${resolvedProto}://${host}`;
  }
  try {
    return new URL(request.url).origin;
  } catch {
    return "http://localhost:3000";
  }
}

/**
 * Server-only Supabase admin client (uses SUPABASE_SERVICE_ROLE_KEY when set).
 * For standard user/SSR queries, use createSupabaseServerClient() from "@/lib/supabase/server".
 */
export function getSupabaseServerClient(): SupabaseClient | null {
  const env = process.env;
  const url = (env["SUPABASE_URL"] || env["NEXT_PUBLIC_SUPABASE_URL"])?.trim();
  const serviceKey = env["SUPABASE_SERVICE_ROLE_KEY"]?.trim();
  if (!url || !serviceKey) return null;

  return createClient(url, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
