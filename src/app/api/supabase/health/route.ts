import { NextResponse } from "next/server";
import { createSupabaseServerClient, getSupabasePublicEnv } from "@/lib/supabase/server";

/**
 * Safe read-only Supabase connectivity check.
 * Uses NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.
 * Discovers existing public tables via PostgREST OpenAPI metadata (read-only)
 * and executes a single safe count-only SELECT against an existing table.
 * Never creates tables and never returns row PII or secrets.
 */
export async function GET(request: Request) {
  const { url, key } = getSupabasePublicEnv();
  if (!url || !key) {
    return NextResponse.json(
      {
        ok: false,
        configured: false,
        connected: false,
        message:
          "Supabase environment variables are not configured (NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY).",
      },
      { status: 503 }
    );
  }

  try {
    const { searchParams } = new URL(request.url);
    const requestedTable = searchParams.get("table")?.trim();
    if (requestedTable && !/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(requestedTable)) {
      return NextResponse.json(
        { ok: false, configured: true, connected: false, message: "Invalid table identifier." },
        { status: 400 }
      );
    }

    // 1. Read-only inspection of existing exposed PostgREST tables
    const schemaRes = await fetch(`${url.replace(/\/+$/, "")}/rest/v1/`, {
      method: "GET",
      headers: {
        apikey: key,
        Accept: "application/openapi+json",
      },
      cache: "no-store",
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
        discoveredTables,
        tableChecked: null,
        message: schemaRes.ok
          ? "Connected to Supabase project, but no public PostgREST tables are currently exposed for anonymous/publishable inspection."
          : `Unable to reach Supabase REST schema endpoint (HTTP ${schemaRes.status}).`,
      });
    }

    // 2. Safe read-only HEAD count query (no row PII returned)
    const supabase = await createSupabaseServerClient();
    const { count, error } = await supabase
      .from(targetTable)
      .select("*", { count: "exact", head: true });

    return NextResponse.json({
      ok: !error,
      configured: true,
      connected: !error,
      discoveredTablesCount: discoveredTables.length,
      discoveredTables,
      tableChecked: targetTable,
      rowCount: error ? null : count ?? 0,
      ...(error ? { queryError: error.message } : {}),
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        configured: true,
        connected: false,
        message: err instanceof Error ? err.message : "Unable to connect to Supabase.",
      },
      { status: 500 }
    );
  }
}
