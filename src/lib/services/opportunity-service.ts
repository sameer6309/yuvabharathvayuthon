import { execute, newId, queryAll, queryOne } from "@/lib/db";
import { getSupabaseServerClient, isSupabaseConfigured } from "@/lib/supabase";
import { createSupabaseServerClientOrNull } from "@/lib/supabase/server";
import { validateOfficialApplicationUrl } from "@/lib/opportunity-url";
import type { Opportunity, OpportunityCategory } from "@/types/yuva";
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from "./errors";
import { recordAuditLog } from "./audit-service";
import { createNotification } from "./notification-service";

export type FullApplicationStatus =
  | "Saved"
  | "Ready to Apply"
  | "Applied"
  | "Under Review"
  | "Interview"
  | "Selected"
  | "Rejected"
  | "Withdrawn";

const VALID_CATEGORIES = new Set<OpportunityCategory>([
  "private_job",
  "internship",
  "government_vacancy",
  "scholarship",
  "competition_hackathon",
  "higher_studies",
]);

const VALID_MODES = new Set<Opportunity["mode"]>(["Remote", "On-site", "Hybrid"]);

const VALID_POSTER_ROLES = new Set<Opportunity["postedByRole"]>([
  "recruiter",
  "organiser",
  "college",
  "government",
]);

function parseSkillsList(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map((item) => String(item).trim()).filter(Boolean);
  }
  if (typeof value === "string" && value.trim()) {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) {
        return parsed.map((item) => String(item).trim()).filter(Boolean);
      }
    } catch {
      return value
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);
    }
  }
  return [];
}

function mapSupabaseOpportunityRow(row: Record<string, unknown>): Opportunity {
  const rawCategory = String(row.category || "private_job") as OpportunityCategory;
  const category: OpportunityCategory = VALID_CATEGORIES.has(rawCategory)
    ? rawCategory
    : "private_job";

  const rawMode = String(row.mode || "On-site") as Opportunity["mode"];
  const mode: Opportunity["mode"] = VALID_MODES.has(rawMode) ? rawMode : "On-site";

  const rawMod = String(row.moderation_status || "approved") as Opportunity["moderationStatus"];
  const moderationStatus: Opportunity["moderationStatus"] =
    rawMod === "pending" || rawMod === "flagged" ? rawMod : "approved";

  const rawPoster = String(row.posted_by_role || "government") as Opportunity["postedByRole"];
  const postedByRole: Opportunity["postedByRole"] = VALID_POSTER_ROLES.has(rawPoster)
    ? rawPoster
    : "government";

  // Read strictly from the existing `application_url` column (never substitute dummy URLs).
  const rawApplicationUrl =
    typeof row.application_url === "string" ? row.application_url.trim() : "";

  return {
    id: String(row.id || ""),
    title: String(row.title || ""),
    organisation: String(row.organisation_name || row.organisation || ""),
    category,
    location: String(row.location || "Pan-India"),
    mode,
    stipendOrSalary: String(
      row.stipend_or_terms || row.stipend_or_salary || row.stipend || "Not specified"
    ),
    deadline: row.deadline ? String(row.deadline) : "Rolling",
    eligibility: String(row.eligibility || "Refer to official notification"),
    requiredSkills: parseSkillsList(row.required_skills_json ?? row.required_skills),
    description: String(row.description || ""),
    applicationUrl: rawApplicationUrl || null,
    isDemoContent: row.is_demo_content === true || row.is_demo_content === 1,
    moderationStatus,
    postedByRole,
  };
}

function applyOpportunityFilters(
  items: Opportunity[],
  filters?: {
    category?: OpportunityCategory;
    location?: string;
    mode?: string;
    eligibility?: string;
    search?: string;
    includeUnapproved?: boolean;
  }
): Opportunity[] {
  return items.filter((opp) => {
    if (!filters?.includeUnapproved) {
      if (opp.moderationStatus !== "approved") return false;
      if (opp.isDemoContent) return false;
      if (!validateOfficialApplicationUrl(opp.applicationUrl).valid) return false;
    }
    if (filters?.category && opp.category !== filters.category) {
      return false;
    }
    if (
      filters?.location &&
      filters.location !== "all" &&
      !opp.location.toLowerCase().includes(filters.location.toLowerCase())
    ) {
      return false;
    }
    if (filters?.mode && filters.mode !== "all" && opp.mode !== filters.mode) {
      return false;
    }
    if (
      filters?.eligibility &&
      !opp.eligibility.toLowerCase().includes(filters.eligibility.toLowerCase())
    ) {
      return false;
    }
    if (filters?.search) {
      const q = filters.search.toLowerCase();
      const matches =
        opp.title.toLowerCase().includes(q) ||
        opp.organisation.toLowerCase().includes(q) ||
        opp.requiredSkills.some((s) => s.toLowerCase().includes(q));
      if (!matches) return false;
    }
    return true;
  });
}

const SUPABASE_BACKOFF_MS = 60_000;
const SUPABASE_TIMEOUT_MS = 2_000;

let supabaseBackoffUntil = 0;

function isSupabaseReachableWindowOpen(): boolean {
  return isSupabaseConfigured() && Date.now() >= supabaseBackoffUntil;
}

function markSupabaseUnreachable(): void {
  supabaseBackoffUntil = Date.now() + SUPABASE_BACKOFF_MS;
}

async function fetchOpportunitiesFromSupabase(filters?: {
  category?: OpportunityCategory;
  location?: string;
  mode?: string;
  eligibility?: string;
  search?: string;
  includeUnapproved?: boolean;
}): Promise<Opportunity[] | null> {
  if (!isSupabaseReachableWindowOpen()) return null;

  try {
    const supabase =
      getSupabaseServerClient() ?? (await createSupabaseServerClientOrNull());
    if (!supabase) return null;

    const queryPromise = supabase
      .from("opportunities")
      .select("*")
      .order("created_at", { ascending: false });

    const result = await Promise.race([
      queryPromise,
      new Promise<{ data: null; error: Error }>((resolve) =>
        setTimeout(() => resolve({ data: null, error: new Error("timeout") }), SUPABASE_TIMEOUT_MS)
      ),
    ]);

    if (!result || result.error || !Array.isArray(result.data)) {
      markSupabaseUnreachable();
      return null;
    }

    supabaseBackoffUntil = 0;
    const mapped = result.data
      .map((row) => mapSupabaseOpportunityRow(row as Record<string, unknown>))
      .filter((opp) => Boolean(opp.id));

    return applyOpportunityFilters(mapped, filters);
  } catch {
    markSupabaseUnreachable();
    return null;
  }
}

async function fetchOpportunityByIdFromSupabase(
  id: string,
  includeUnapproved?: boolean
): Promise<Opportunity | null> {
  if (!isSupabaseReachableWindowOpen()) return null;

  try {
    const supabase =
      getSupabaseServerClient() ?? (await createSupabaseServerClientOrNull());
    if (!supabase) return null;

    const queryPromise = supabase
      .from("opportunities")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    const result = await Promise.race([
      queryPromise,
      new Promise<{ data: null; error: Error }>((resolve) =>
        setTimeout(() => resolve({ data: null, error: new Error("timeout") }), SUPABASE_TIMEOUT_MS)
      ),
    ]);

    if (!result || result.error) {
      markSupabaseUnreachable();
      return null;
    }
    if (!result.data) {
      return null;
    }

    supabaseBackoffUntil = 0;
    const mapped = mapSupabaseOpportunityRow(result.data as Record<string, unknown>);
    if (!includeUnapproved) {
      if (mapped.moderationStatus !== "approved") return null;
      if (mapped.isDemoContent) return null;
      if (!validateOfficialApplicationUrl(mapped.applicationUrl).valid) return null;
    }
    return mapped;
  } catch {
    markSupabaseUnreachable();
    return null;
  }
}

export async function listOpportunities(filters?: {
  category?: OpportunityCategory;
  location?: string;
  mode?: string;
  eligibility?: string;
  search?: string;
  includeUnapproved?: boolean;
}): Promise<Opportunity[]> {
  const rawSupabase = isSupabaseConfigured()
    ? await fetchOpportunitiesFromSupabase(filters)
    : null;
  if (rawSupabase !== null && rawSupabase.length > 0) {
    return rawSupabase;
  }

  // Fallback: local SQLite store when Supabase is unconfigured, unreachable, or empty.
  const clauses: string[] = [];
  const params: Array<string | number> = [];

  if (!filters?.includeUnapproved) {
    clauses.push("moderation_status = 'approved'");
  }
  if (filters?.category) {
    clauses.push("category = ?");
    params.push(filters.category);
  }
  if (filters?.location && filters.location !== "all") {
    clauses.push("LOWER(location) LIKE ?");
    params.push(`%${filters.location.toLowerCase()}%`);
  }
  if (filters?.mode && filters.mode !== "all") {
    clauses.push("mode = ?");
    params.push(filters.mode);
  }
  if (filters?.eligibility) {
    clauses.push("LOWER(eligibility) LIKE ?");
    params.push(`%${filters.eligibility.toLowerCase()}%`);
  }
  if (filters?.search) {
    const q = `%${filters.search.toLowerCase()}%`;
    clauses.push("(LOWER(title) LIKE ? OR LOWER(organisation_name) LIKE ? OR LOWER(required_skills_json) LIKE ?)");
    params.push(q, q, q);
  }

  const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
  const rows = await queryAll<{
    id: string;
    title: string;
    organisation_name: string;
    category: OpportunityCategory;
    location: string;
    mode: Opportunity["mode"];
    stipend_or_terms: string;
    deadline: string | null;
    application_url?: string | null;
    destination_url?: string | null;
    eligibility: string;
    required_skills_json: string;
    description: string;
    is_demo_content: number;
    moderation_status: Opportunity["moderationStatus"];
    posted_by_role: "recruiter" | "organiser" | "college" | "government";
  }>(`SELECT * FROM opportunities ${where} ORDER BY created_at DESC`, params);

  const mapped = rows.map((o) => {
    const rawUrl = (o.application_url || o.destination_url || "").trim();
    return {
      id: o.id,
      title: o.title,
      organisation: o.organisation_name,
      category: o.category,
      location: o.location,
      mode: o.mode,
      stipendOrSalary: o.stipend_or_terms,
      deadline: o.deadline || "Rolling",
      eligibility: o.eligibility,
      requiredSkills: parseSkillsList(o.required_skills_json),
      description: o.description,
      applicationUrl: rawUrl || null,
      isDemoContent: o.is_demo_content === 1,
      moderationStatus: o.moderation_status,
      postedByRole: o.posted_by_role,
    };
  });

  if (filters?.includeUnapproved) {
    return mapped;
  }

  return mapped.filter(
    (opp) =>
      !opp.isDemoContent && validateOfficialApplicationUrl(opp.applicationUrl).valid
  );
}

export async function getOpportunityById(
  id: string,
  includeUnapproved = false
): Promise<Opportunity | null> {
  const fromSupabase = await fetchOpportunityByIdFromSupabase(id, includeUnapproved);
  if (fromSupabase) {
    return fromSupabase;
  }

  const clauses = ["id = ?"];
  const params: Array<string | number> = [id];
  if (!includeUnapproved) {
    clauses.push("moderation_status = 'approved'");
  }

  const row = await queryOne<{
    id: string;
    title: string;
    organisation_name: string;
    category: OpportunityCategory;
    location: string;
    mode: Opportunity["mode"];
    stipend_or_terms: string;
    deadline: string | null;
    application_url?: string | null;
    destination_url?: string | null;
    eligibility: string;
    required_skills_json: string;
    description: string;
    is_demo_content: number;
    moderation_status: Opportunity["moderationStatus"];
    posted_by_role: "recruiter" | "organiser" | "college" | "government";
  }>(`SELECT * FROM opportunities WHERE ${clauses.join(" AND ")}`, params);

  if (!row) return null;

  const rawUrl = (row.application_url || row.destination_url || "").trim();
  const mapped: Opportunity = {
    id: row.id,
    title: row.title,
    organisation: row.organisation_name,
    category: row.category,
    location: row.location,
    mode: row.mode,
    stipendOrSalary: row.stipend_or_terms,
    deadline: row.deadline || "Rolling",
    eligibility: row.eligibility,
    requiredSkills: parseSkillsList(row.required_skills_json),
    description: row.description,
    applicationUrl: rawUrl || null,
    isDemoContent: row.is_demo_content === 1,
    moderationStatus: row.moderation_status,
    postedByRole: row.posted_by_role,
  };

  if (
    !includeUnapproved &&
    (mapped.isDemoContent || !validateOfficialApplicationUrl(mapped.applicationUrl).valid)
  ) {
    return null;
  }

  return mapped;
}

export async function createOpportunityRecord(
  actor: { id: string; role: string; organisation?: string },
  input: {
    title: string;
    category: OpportunityCategory;
    location: string;
    mode: "Remote" | "On-site" | "Hybrid";
    stipendOrSalary: string;
    deadline?: string;
    eligibility: string;
    requiredSkills: string[];
    description: string;
    applicationUrl?: string;
    destinationUrl?: string;
    isDemoContent?: boolean;
  }
) {
  const rawApplicationUrl = (input.applicationUrl || input.destinationUrl || "").trim();
  let validatedApplicationUrl = "";
  if (rawApplicationUrl) {
    const check = validateOfficialApplicationUrl(rawApplicationUrl);
    if (!check.valid) {
      throw new ValidationError(
        "Official application URL must be a valid http:// or https:// website URL."
      );
    }
    validatedApplicationUrl = check.url;
  }

  const id = newId("opp");
  const orgName = actor.organisation || "Sample Organisation (Demo Data)";
  await execute(
    `INSERT INTO opportunities
     (id, title, source, organisation_name, category, eligibility, location, mode,
      stipend_or_terms, deadline, application_url, destination_url, required_skills_json, description,
      is_demo_content, verification_status, moderation_status, posted_by_id, posted_by_role)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)`,
    [
      id,
      input.title,
      actor.role === "admin" ? "Platform Admin" : "Portal Submission",
      orgName,
      input.category,
      input.eligibility,
      input.location,
      input.mode,
      input.stipendOrSalary,
      input.deadline || null,
      validatedApplicationUrl || null,
      validatedApplicationUrl || "",
      JSON.stringify(input.requiredSkills),
      input.description,
      input.isDemoContent === false ? 0 : 1,
      input.isDemoContent === false ? "pending" : "demo",
      actor.id,
      actor.role,
    ]
  );

  // Best-effort sync to Supabase when configured and reachable
  if (isSupabaseConfigured()) {
    try {
      const sbAdmin = getSupabaseServerClient();
      if (sbAdmin) {
        await sbAdmin.from("opportunities").insert({
          id,
          title: input.title,
          source: actor.role === "admin" ? "Platform Admin" : "Portal Submission",
          organisation_name: orgName,
          category: input.category,
          eligibility: input.eligibility,
          location: input.location,
          mode: input.mode,
          stipend_or_terms: input.stipendOrSalary,
          deadline: input.deadline || null,
          application_url: validatedApplicationUrl || null,
          destination_url: validatedApplicationUrl || "",
          required_skills_json: input.requiredSkills,
          description: input.description,
          is_demo_content: input.isDemoContent !== false,
          verification_status: input.isDemoContent === false ? "pending" : "demo",
          moderation_status: "pending",
          posted_by_id: actor.id,
          posted_by_role: actor.role,
        });
      }
    } catch {
      // Non-fatal when remote Supabase is offline or schema differs
    }
  }

  await recordAuditLog({
    actorId: actor.id,
    actorRole: actor.role as "recruiter",
    action: "CREATE_OPPORTUNITY",
    resource: `${id}: ${input.title}`,
    outcome: "Allowed",
  });

  return {
    id,
    applicationUrl: validatedApplicationUrl || null,
    moderationStatus: "pending" as const,
  };
}

export async function listSavedOpportunityIds(studentId: string): Promise<string[]> {
  const rows = await queryAll<{ opportunity_id: string }>(
    `SELECT opportunity_id FROM saved_opportunities WHERE student_id = ?`,
    [studentId]
  );
  return rows.map((r) => r.opportunity_id);
}

export async function toggleSavedOpportunity(
  studentId: string,
  opportunityId: string
): Promise<{ saved: boolean; savedIds: string[] }> {
  const opp = await queryOne<{ id: string }>(`SELECT id FROM opportunities WHERE id = ?`, [
    opportunityId,
  ]);
  if (!opp) throw new NotFoundError("Opportunity not found.");

  const existing = await queryOne<{ id: string }>(
    `SELECT id FROM saved_opportunities WHERE student_id = ? AND opportunity_id = ?`,
    [studentId, opportunityId]
  );

  let saved: boolean;
  if (existing) {
    await execute(`DELETE FROM saved_opportunities WHERE id = ?`, [existing.id]);
    saved = false;
  } else {
    await execute(
      `INSERT INTO saved_opportunities (id, student_id, opportunity_id) VALUES (?, ?, ?)`,
      [newId("sav"), studentId, opportunityId]
    );
    saved = true;
  }

  return { saved, savedIds: await listSavedOpportunityIds(studentId) };
}

export async function listApplicationsForStudent(studentId: string) {
  const rows = await queryAll<{
    id: string;
    opportunity_id: string;
    opportunity_title: string;
    organisation: string;
    category: OpportunityCategory;
    student_id: string;
    student_name: string;
    applied_at: string;
    status: FullApplicationStatus;
    shared_fields_json: string;
    student_confirmed: number;
    interview_slot: string | null;
    recruiter_note: string | null;
  }>(
    `SELECT a.id, a.opportunity_id, o.title AS opportunity_title, o.organisation_name AS organisation,
            o.category, a.student_id, p.name AS student_name, a.applied_at, a.status,
            a.shared_fields_json, a.student_confirmed, a.interview_slot, a.recruiter_note
     FROM applications a
     JOIN opportunities o ON o.id = a.opportunity_id
     JOIN profiles p ON p.id = a.student_id
     WHERE a.student_id = ?
     ORDER BY a.updated_at DESC`,
    [studentId]
  );

  return rows.map((r) => ({
    id: r.id,
    opportunityId: r.opportunity_id,
    opportunityTitle: r.opportunity_title,
    organisation: r.organisation,
    category: r.category,
    studentId: r.student_id,
    studentName: r.student_name,
    appliedAt: r.applied_at.slice(0, 10),
    status: r.status,
    sharedFields: JSON.parse(r.shared_fields_json || "[]") as string[],
    studentConfirmed: r.student_confirmed === 1,
    interviewSlot: r.interview_slot ?? undefined,
    recruiterNote: r.recruiter_note ?? undefined,
  }));
}

export async function createOrConfirmApplication(
  studentId: string,
  input: {
    opportunityId: string;
    sharedFields: string[];
    studentConfirmed: boolean;
    status?: FullApplicationStatus;
    draftPayload?: Record<string, unknown>;
  }
) {
  const opp = await queryOne<{ id: string; title: string; organisation_name: string; category: OpportunityCategory }>(
    `SELECT id, title, organisation_name, category FROM opportunities WHERE id = ?`,
    [input.opportunityId]
  );
  if (!opp) throw new NotFoundError("Opportunity not found.");

  // Only mark as Applied after explicit student confirmation
  const resolvedStatus: FullApplicationStatus = input.studentConfirmed
    ? "Applied"
    : input.status && input.status !== "Applied"
    ? input.status
    : "Ready to Apply";

  const existing = await queryOne<{ id: string; student_confirmed: number }>(
    `SELECT id, student_confirmed FROM applications WHERE opportunity_id = ? AND student_id = ?`,
    [input.opportunityId, studentId]
  );

  if (existing && existing.student_confirmed === 1 && input.studentConfirmed) {
    throw new ConflictError("You have already submitted an application for this opportunity.");
  }

  const appId = existing?.id || newId("app");
  if (existing) {
    await execute(
      `UPDATE applications
       SET status = ?, shared_fields_json = ?, student_confirmed = ?, draft_payload_json = ?, updated_at = datetime('now')
       WHERE id = ?`,
      [
        resolvedStatus,
        JSON.stringify(input.sharedFields),
        input.studentConfirmed ? 1 : 0,
        JSON.stringify(input.draftPayload || {}),
        appId,
      ]
    );
  } else {
    await execute(
      `INSERT INTO applications
       (id, opportunity_id, student_id, status, shared_fields_json, student_confirmed, draft_payload_json)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        appId,
        input.opportunityId,
        studentId,
        resolvedStatus,
        JSON.stringify(input.sharedFields),
        input.studentConfirmed ? 1 : 0,
        JSON.stringify(input.draftPayload || {}),
      ]
    );
  }

  if (input.studentConfirmed) {
    await createNotification({
      targetRole: "recruiter",
      title: "New Student Application Staged",
      message: `A student confirmed an application for "${opp.title}" with ${input.sharedFields.length} permitted field group(s).`,
      type: "info",
    });
  }

  await recordAuditLog({
    actorId: studentId,
    actorRole: "student",
    action: input.studentConfirmed ? "APPLICATION_CONFIRMED" : "APPLICATION_DRAFT_SAVED",
    resource: `${appId} (${opp.id})`,
    outcome: "Allowed",
  });

  return {
    id: appId,
    opportunityId: opp.id,
    opportunityTitle: opp.title,
    organisation: opp.organisation_name,
    category: opp.category,
    status: resolvedStatus,
    sharedFields: input.sharedFields,
    studentConfirmed: input.studentConfirmed,
  };
}

export async function updateApplicationStatusByActor(
  actor: { id: string; role: string },
  input: {
    applicationId: string;
    status: FullApplicationStatus;
    recruiterNote?: string;
    interviewSlot?: string;
  }
) {
  const app = await queryOne<{ id: string; student_id: string; status: string }>(
    `SELECT id, student_id, status FROM applications WHERE id = ?`,
    [input.applicationId]
  );
  if (!app) throw new NotFoundError("Application not found.");

  if (actor.role === "student") {
    if (app.student_id !== actor.id) {
      throw new ForbiddenError("You can only modify your own applications.");
    }
    if (!["Withdrawn", "Ready to Apply", "Applied"].includes(input.status)) {
      throw new ForbiddenError("Students cannot assign recruiter evaluation statuses.");
    }
  } else if (!["recruiter", "admin"].includes(actor.role)) {
    throw new ForbiddenError("Insufficient permissions to update application status.");
  }

  await execute(
    `UPDATE applications
     SET status = ?, recruiter_note = COALESCE(?, recruiter_note),
         interview_slot = COALESCE(?, interview_slot), updated_at = datetime('now')
     WHERE id = ?`,
    [input.status, input.recruiterNote ?? null, input.interviewSlot ?? null, input.applicationId]
  );

  await createNotification({
    recipientId: app.student_id,
    targetRole: "student",
    title: "Application Status Updated",
    message: `Your application status changed to "${input.status}".`,
    type: "info",
  });

  await recordAuditLog({
    actorId: actor.id,
    actorRole: actor.role as "recruiter",
    action: "UPDATE_APPLICATION_STATUS",
    resource: `${input.applicationId} -> ${input.status}`,
    outcome: "Allowed",
  });

  return { id: input.applicationId, status: input.status };
}
