import { NextResponse } from "next/server";
import { z } from "zod";
import { execute, newId, queryAll, queryOne } from "@/lib/db";
import { getServerSession } from "@/lib/server-auth";
import { COLLEGE_TYPES } from "@/lib/data/colleges-directory";
import { matchesCollegeSearch } from "@/lib/data/college-search";
import { getDistrictsForState } from "@/lib/data/india-locations";
import { isSupabaseConfigured, getSupabaseServerClient } from "@/lib/supabase";
import { createSupabaseServerClientOrNull } from "@/lib/supabase/server";
import { ConflictError, handleApiError, ValidationError } from "@/lib/services/errors";
import { enforceRateLimit } from "@/lib/services/rate-limit";
import { recordAuditLog } from "@/lib/services/audit-service";
import { createNotification } from "@/lib/services/notification-service";

const CollegeRequestSchema = z.object({
  name: z.string().trim().min(3, "College name must be at least 3 characters.").max(200),
  location: z.string().trim().max(160).optional().default(""),
  state: z.string().trim().min(2, "State / UT is required.").max(100),
  district: z.string().trim().min(2, "District is required.").max(100),
  collegeType: z
    .string()
    .trim()
    .refine((v) => (COLLEGE_TYPES as string[]).includes(v), {
      message: "Select a valid institution type.",
    })
    .default("Autonomous / Affiliated College"),
  affiliation: z.string().trim().max(180).optional().default(""),
  website: z
    .string()
    .trim()
    .max(240)
    .optional()
    .default("")
    .refine((v) => !v || /^https?:\/\/.+/i.test(v), {
      message: "Official website must begin with http:// or https://",
    }),
});

interface MappedCollege {
  id: string;
  name: string;
  location: string;
  state: string;
  district: string;
  collegeType: string;
  affiliation: string;
  website: string;
  aliases: string[];
  verificationStatus: "verified" | "pending" | "rejected";
}

async function fetchSupabaseCollegesSafe(params: {
  state?: string;
  district?: string;
  collegeType?: string;
  includePending: boolean;
}): Promise<MappedCollege[]> {
  if (!isSupabaseConfigured()) return [];

  try {
    const supabase = await createSupabaseServerClientOrNull();
    if (!supabase) return [];

    let q = supabase
      .from("colleges")
      .select("*")
      .limit(200);

    if (params.includePending) {
      q = q.in("verification_status", ["verified", "pending"]);
    } else {
      q = q.eq("verification_status", "verified");
    }
    if (params.state && params.state !== "all") {
      q = q.ilike("state", params.state);
    }
    if (params.district && params.district !== "all") {
      q = q.ilike("district", params.district);
    }
    if (params.collegeType && params.collegeType !== "all") {
      q = q.eq("college_type", params.collegeType);
    }

    const result = await Promise.race([
      q,
      new Promise<{ data: null; error: Error }>((resolve) =>
        setTimeout(() => resolve({ data: null, error: new Error("timeout") }), 1500)
      ),
    ]);

    if (!result || result.error || !Array.isArray(result.data)) return [];

    return result.data.map((r: Record<string, unknown>) => ({
      id: String(r.id || newId("sb-col")),
      name: String(r.name || ""),
      location: String(r.location || `${r.district || ""}, ${r.state || ""}`),
      state: String(r.state || ""),
      district: String(r.district || ""),
      collegeType: String(r.college_type || "Autonomous / Affiliated College"),
      affiliation: String(r.affiliation || ""),
      website: String(r.website || ""),
      aliases: Array.isArray(r.aliases) ? r.aliases.map(String) : [],
      verificationStatus:
        r.verification_status === "verified" || r.verification_status === "rejected"
          ? r.verification_status
          : "pending",
    }));
  } catch {
    return [];
  }
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const state = searchParams.get("state")?.trim();
    const district = searchParams.get("district")?.trim();
    const collegeType = searchParams.get("type")?.trim();
    const search = searchParams.get("search")?.trim() || "";
    const includePending = searchParams.get("includePending") !== "false";

    const conditions: string[] = [];
    const params: (string | number)[] = [];

    if (includePending) {
      conditions.push("verification_status IN ('verified', 'pending')");
    } else {
      conditions.push("verification_status = 'verified'");
    }

    if (state && state !== "all") {
      conditions.push("LOWER(state) = LOWER(?)");
      params.push(state);
    }
    if (district && district !== "all") {
      conditions.push("LOWER(district) = LOWER(?)");
      params.push(district);
    }
    if (collegeType && collegeType !== "all") {
      conditions.push("college_type = ?");
      params.push(collegeType);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const rows = await queryAll<{
      id: string;
      name: string;
      location: string;
      state: string;
      district: string;
      college_type: string;
      affiliation: string;
      website: string;
      aliases_json: string;
      verification_status: "verified" | "pending" | "rejected";
    }>(
      `SELECT id, name, location, state, district, college_type, affiliation, website, aliases_json, verification_status
       FROM colleges ${whereClause}
       ORDER BY CASE WHEN verification_status = 'verified' THEN 0 ELSE 1 END, name ASC
       LIMIT 350`,
      params
    );

    const localMapped: MappedCollege[] = rows.map((r) => {
      let aliases: string[] = [];
      try {
        aliases = JSON.parse(r.aliases_json || "[]");
      } catch {
        aliases = [];
      }
      return {
        id: r.id,
        name: r.name,
        location: r.location || `${r.district}, ${r.state}`,
        state: r.state,
        district: r.district,
        collegeType: r.college_type,
        affiliation: r.affiliation,
        website: r.website,
        aliases,
        verificationStatus: r.verification_status,
      };
    });

    // Optional read-only merge from existing Supabase colleges table when reachable
    const remoteMapped = await fetchSupabaseCollegesSafe({
      state,
      district,
      collegeType,
      includePending,
    });

    const seenKeys = new Set(
      localMapped.map(
        (c) => `${c.name.toLowerCase()}|${c.state.toLowerCase()}|${c.district.toLowerCase()}`
      )
    );
    const merged = [...localMapped];
    for (const rc of remoteMapped) {
      if (!rc.name) continue;
      const key = `${rc.name.toLowerCase()}|${rc.state.toLowerCase()}|${rc.district.toLowerCase()}`;
      if (!seenKeys.has(key)) {
        seenKeys.add(key);
        merged.push(rc);
      }
    }

    const filtered = search
      ? merged.filter((c) =>
          matchesCollegeSearch(
            [c.name, c.location, c.district, c.state, c.affiliation, ...c.aliases],
            search,
            c.name
          )
        )
      : merged;

    return NextResponse.json({
      ok: true,
      colleges: filtered.slice(0, 250),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const ip = request.headers.get("x-forwarded-for") || "local";
    enforceRateLimit(`colleges:request:${ip}`, 15, 60_000);

    const json = await request.json();
    const parsed = CollegeRequestSchema.parse(json);

    const validDistricts = getDistrictsForState(parsed.state);
    if (validDistricts.length === 0) {
      throw new ValidationError("Please select a valid Indian State or Union Territory.");
    }
    const matchedDistrict = validDistricts.find(
      (d) => d.toLowerCase() === parsed.district.toLowerCase()
    );
    if (!matchedDistrict) {
      throw new ValidationError(
        `District "${parsed.district}" does not belong to ${parsed.state}.`
      );
    }

    const existing = await queryOne<{ id: string; verification_status: string }>(
      `SELECT id, verification_status FROM colleges
       WHERE LOWER(name) = LOWER(?) AND LOWER(state) = LOWER(?) AND LOWER(district) = LOWER(?)`,
      [parsed.name, parsed.state, matchedDistrict]
    );
    if (existing) {
      throw new ConflictError(
        `This institution is already listed (${existing.verification_status}).`
      );
    }

    const session = await getServerSession();
    const actorId = session.authenticated ? session.user.id : `guest:${ip}`;
    const actorRole = session.authenticated ? session.user.role : "guest";
    const id = newId("col-req");
    const resolvedLocation = parsed.location.trim() || `${matchedDistrict}, ${parsed.state}`;

    await execute(
      `INSERT INTO colleges
       (id, name, location, state, district, college_type, affiliation, website, aliases_json, verification_status, submitted_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, '[]', 'pending', ?)`,
      [
        id,
        parsed.name,
        resolvedLocation,
        parsed.state,
        matchedDistrict,
        parsed.collegeType,
        parsed.affiliation || "Pending Affiliation Review",
        parsed.website || "",
        actorId,
      ]
    );

    // Best-effort sync if Supabase service client is configured & reachable
    try {
      const sbAdmin = getSupabaseServerClient();
      if (sbAdmin) {
        await sbAdmin.from("colleges").insert({
          id,
          name: parsed.name,
          location: resolvedLocation,
          state: parsed.state,
          district: matchedDistrict,
          college_type: parsed.collegeType,
          affiliation: parsed.affiliation || "Pending Affiliation Review",
          website: parsed.website || "",
          verification_status: "pending",
          submitted_by: actorId,
        });
      }
    } catch {
      // Non-fatal when remote Supabase is offline or schema differs
    }

    await createNotification({
      targetRole: "admin",
      title: "New College Verification Request",
      message: `${parsed.name} (${resolvedLocation}) was submitted for directory verification.`,
      type: "info",
    });

    await recordAuditLog({
      actorId,
      actorRole,
      action: "COLLEGE_VERIFICATION_REQUEST",
      resource: `${id}: ${parsed.name} (${matchedDistrict}, ${parsed.state})`,
      outcome: "Allowed",
    });

    return NextResponse.json(
      {
        ok: true,
        college: {
          id,
          name: parsed.name,
          location: resolvedLocation,
          state: parsed.state,
          district: matchedDistrict,
          collegeType: parsed.collegeType,
          affiliation: parsed.affiliation || "Pending Affiliation Review",
          website: parsed.website || "",
          aliases: [],
          verificationStatus: "pending" as const,
        },
        message:
          "College submitted as Pending Verification. You may proceed while administrators verify the listing.",
      },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
