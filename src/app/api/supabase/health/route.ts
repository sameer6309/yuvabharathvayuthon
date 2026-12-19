import { NextResponse } from "next/server";
import { createSupabaseServerClient, getSupabasePublicEnv } from "@/lib/supabase/server";
import {
  getAuthStorageMode,
  getSupabaseServerClient,
  isProductionServerless,
} from "@/lib/supabase";

function isMissingTableError(err: { code?: string | null; message?: string | null } | null): boolean {
  if (!err) return false;
  const code = String(err.code || "").toUpperCase();
  const msg = String(err.message || "").toLowerCase();
  return (
    code === "42P01" ||
    code === "PGRST205" ||
    msg.includes("does not exist") ||
    msg.includes("could not find the table")
  );
}

/**
 * Safe read-only Supabase connectivity and auth-configuration diagnostic.
 * Never creates tables and never returns row PII, passwords, tokens, or secret values.
 */
export async function GET(request: Request) {
  const { url, key } = getSupabasePublicEnv();
  const hasSupabaseUrl = Boolean(url);
  const hasPublicKey = Boolean(key);
  const hasServiceRoleKey = Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY?.trim());
  const hasAuthSecret = Boolean(
    process.env.AUTH_SECRET && process.env.AUTH_SECRET.trim().length >= 16
  );
  const runtime = isProductionServerless() ? "serverless" : "node";
  const authStorageMode = getAuthStorageMode();

  const envCheck = {
    hasSupabaseUrl,
    hasPublicKey,
    hasServiceRoleKey,
    hasAuthSecret,
  };

  if (!url || !key) {
    return NextResponse.json(
      {
        ok: false,
        configured: false,
        connected: false,
        runtime,
        authStorageMode,
        envCheck,
        message:
          "Supabase environment variables are not configured. Set NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY (or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY), SUPABASE_SERVICE_ROLE_KEY, and AUTH_SECRET in Vercel Project Settings.",
      },
      { status: 503 }
    );
  }

  try {
    const { searchParams } = new URL(request.url);
    const requestedTable = searchParams.get("table")?.trim();
    if (requestedTable && !/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(requestedTable)) {
      return NextResponse.json(
        {
          ok: false,
          configured: true,
          connected: false,
          runtime,
          authStorageMode,
          envCheck,
          message: "Invalid table identifier.",
        },
        { status: 400 }
      );
    }

    const baseUrl = url.replace(/\/+$/, "");
    let host = "";
    try {
      host = new URL(baseUrl).host;
    } catch {
      return NextResponse.json(
        {
          ok: false,
          configured: true,
          connected: false,
          runtime,
          authStorageMode,
          envCheck,
          message: "NEXT_PUBLIC_SUPABASE_URL is not a valid URL.",
        },
        { status: 500 }
      );
    }

    // 1. Verify public/anon/publishable key against GoTrue health endpoint
    //    (works for both new sb_publishable_* keys and legacy JWT anon keys; sb_publishable_*
    //    keys intentionally return 401 on /rest/v1/ OpenAPI schema introspection).
    const authHeaders: Record<string, string> = { apikey: key };
    if (key.startsWith("eyJ")) {
      authHeaders.Authorization = `Bearer ${key}`;
    }
    const authHealthRes = await fetch(`${baseUrl}/auth/v1/health`, {
      method: "GET",
      headers: authHeaders,
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    const publicKeyStatus = authHealthRes.ok
      ? "valid"
      : authHealthRes.status === 401
      ? "unauthorized_401"
      : `http_${authHealthRes.status}`;

    // Optional PostgREST OpenAPI table discovery (best-effort; skipped cleanly if 401 on publishable key)
    const schemaHeaders: Record<string, string> = {
      apikey: key,
      Accept: "application/openapi+json",
    };
    if (key.startsWith("eyJ")) {
      schemaHeaders.Authorization = `Bearer ${key}`;
    }
    const schemaRes = await fetch(`${baseUrl}/rest/v1/`, {
      method: "GET",
      headers: schemaHeaders,
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });

    let discoveredTables: string[] = [];
    if (schemaRes.ok) {
      const openapi = (await schemaRes.json().catch(() => null)) as {
        paths?: Record<string, unknown>;
      } | null;
      if (openapi?.paths) {
        discoveredTables = Object.keys(openapi.paths)
          .filter((p) => p.startsWith("/") && p.length > 1 && !p.startsWith("/rpc/"))
          .map((p) => p.slice(1))
          .sort();
      }
    }

    const authTablesCheck: Record<
      string,
      {
        status: "accessible" | "missing_table" | "error";
        accessible: boolean;
        rowCount?: number | null;
        error?: string;
      }
    > = {};
    const adminClient = getSupabaseServerClient();
    const checkClient = adminClient ?? (await createSupabaseServerClient());

    for (const tbl of ["profiles", "user_roles"]) {
      const { count, error } = await checkClient
        .from(tbl)
        .select("*", { count: "exact", head: true });
      if (!error) {
        authTablesCheck[tbl] = {
          status: "accessible",
          accessible: true,
          rowCount: count ?? 0,
        };
      } else if (isMissingTableError(error)) {
        authTablesCheck[tbl] = {
          status: "missing_table",
          accessible: false,
          error: error.message,
        };
      } else {
        authTablesCheck[tbl] = {
          status: "error",
          accessible: false,
          error: error.message,
        };
      }
    }

    const migration0006Required = authTablesCheck.user_roles?.status === "missing_table";

    const targetTable =
      requestedTable ||
      discoveredTables.find((t) =>
        ["profiles", "opportunities", "colleges", "career_goals"].includes(t)
      ) ||
      discoveredTables[0] ||
      null;

    if (!targetTable) {
      const isConnected = authHealthRes.ok || authTablesCheck.profiles?.accessible === true;
      return NextResponse.json({
        ok: isConnected && authHealthRes.ok && authTablesCheck.profiles?.accessible !== false,
        configured: true,
        connected: isConnected,
        runtime,
        authStorageMode,
        supabaseHost: host,
        envCheck: {
          ...envCheck,
          publicKeyStatus,
        },
        authTablesCheck,
        migration0006Required,
        discoveredTables,
        tableChecked: null,
        message: isConnected
          ? authHealthRes.ok
            ? "Connected to Supabase Auth and PostgreSQL successfully."
            : "PostgreSQL is accessible via service role, but public/anon key failed GoTrue health check."
          : `Unable to reach Supabase Auth health endpoint (HTTP ${authHealthRes.status}).`,
      });
    }

    // 2. Safe read-only HEAD count query (no row PII returned)
    const { count, error } = await checkClient
      .from(targetTable)
      .select("*", { count: "exact", head: true });

    return NextResponse.json({
      ok: !error && authTablesCheck.profiles?.accessible !== false,
      configured: true,
      connected: !error,
      runtime,
      authStorageMode,
      supabaseHost: host,
      envCheck: {
        ...envCheck,
        publicKeyStatus,
      },
      authTablesCheck,
      migration0006Required,
      discoveredTablesCount: discoveredTables.length,
      discoveredTables,
      tableChecked: targetTable,
      rowCount: error ? null : count ?? 0,
      ...(migration0006Required
        ? {
            warning:
              "public.user_roles does not exist yet; temporary app_metadata.role fallback is active until Migration 0006 is applied.",
          }
        : {}),
      ...(error ? { queryError: error.message } : {}),
    });
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : "Unable to connect to Supabase.";
    const causeCode =
      err instanceof Error && err.cause && typeof err.cause === "object" && "code" in err.cause
        ? String((err.cause as { code?: unknown }).code || "")
        : "";
    const isDnsError =
      causeCode === "ENOTFOUND" || rawMsg.toLowerCase().includes("fetch failed");

    console.error("[Supabase Health] Connection check failed.", {
      causeCode: causeCode || undefined,
      message: rawMsg,
    });

    return NextResponse.json(
      {
        ok: false,
        configured: true,
        connected: false,
        runtime,
        authStorageMode,
        envCheck,
        errorType: isDnsError ? "NETWORK_OR_DNS_UNREACHABLE" : "CONNECTION_ERROR",
        message: isDnsError
          ? "Unable to reach the configured Supabase host (DNS/network failure). Verify NEXT_PUBLIC_SUPABASE_URL points to an active Supabase project."
          : rawMsg,
      },
      { status: 500 }
    );
  }
}
