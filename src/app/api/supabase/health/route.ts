import { NextResponse } from "next/server";
import { createSupabaseServerClient, getSupabasePublicEnv } from "@/lib/supabase/server";
import {
  getAuthStorageMode,
  getSupabaseServerClient,
  isProductionServerless,
} from "@/lib/supabase";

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

    // 1. Read-only inspection of existing exposed PostgREST tables (with 5s timeout)
    const schemaRes = await fetch(`${baseUrl}/rest/v1/`, {
      method: "GET",
      headers: {
        apikey: key,
        Accept: "application/openapi+json",
      },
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

    const authTablesCheck: Record<string, { accessible: boolean; rowCount?: number | null; error?: string }> = {};
    const adminClient = getSupabaseServerClient();
    const checkClient = adminClient ?? (await createSupabaseServerClient());

    for (const tbl of ["profiles", "user_roles"]) {
      const { count, error } = await checkClient
        .from(tbl)
        .select("*", { count: "exact", head: true });
      authTablesCheck[tbl] = error
        ? { accessible: false, error: error.message }
        : { accessible: true, rowCount: count ?? 0 };
    }

    const targetTable =
      requestedTable ||
      discoveredTables.find((t) =>
        ["profiles", "opportunities", "colleges", "career_goals"].includes(t)
      ) ||
      discoveredTables[0] ||
      null;

    if (!targetTable) {
      return NextResponse.json({
        ok: schemaRes.ok,
        configured: true,
        connected: schemaRes.ok,
        runtime,
        authStorageMode,
        supabaseHost: host,
        envCheck,
        authTablesCheck,
        discoveredTables,
        tableChecked: null,
        message: schemaRes.ok
          ? "Connected to Supabase project, but no public PostgREST tables are currently exposed for anonymous/publishable inspection."
          : `Unable to reach Supabase REST schema endpoint (HTTP ${schemaRes.status}).`,
      });
    }

    // 2. Safe read-only HEAD count query (no row PII returned)
    const { count, error } = await checkClient
      .from(targetTable)
      .select("*", { count: "exact", head: true });

    return NextResponse.json({
      ok: !error,
      configured: true,
      connected: !error,
      runtime,
      authStorageMode,
      supabaseHost: host,
      envCheck,
      authTablesCheck,
      discoveredTablesCount: discoveredTables.length,
      discoveredTables,
      tableChecked: targetTable,
      rowCount: error ? null : count ?? 0,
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
