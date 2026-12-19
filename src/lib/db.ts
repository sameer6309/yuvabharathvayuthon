import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import initSqlJs, { type Database, type SqlValue } from "sql.js";
import {
  INITIAL_ASSESSMENTS,
  INITIAL_AUDIT_LOGS,
  INITIAL_EVENTS,
  INITIAL_OPPORTUNITIES,
  INITIAL_PRACTICE_TASKS,
  INITIAL_PRIVACY,
  INITIAL_REGIONAL_STATS,
  INITIAL_RESUME,
  INITIAL_SKILLS,
  INITIAL_SUBMISSIONS,
  INITIAL_TEAMS,
  INITIAL_TRAINING_PROGRAMMES,
} from "@/lib/demo-data";
import { INDIA_COLLEGES_SEED } from "@/lib/data/colleges-directory";
import type { UserRole } from "@/types/yuva";

const PRIMARY_DATA_DIR = path.join(process.cwd(), "data");
const TMP_DATA_DIR = path.join(os.tmpdir(), "yuva-bharath-data");

function resolveWritableDataDir(): string {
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

const DATA_DIR = resolveWritableDataDir();
const SQLITE_FILE = path.join(DATA_DIR, "yuva-bharath.sqlite");
const AUTH_JSON_FILE = path.join(DATA_DIR, "auth-store.json");
const MIGRATION_FILE = path.join(process.cwd(), "db", "migrations", "001_initial_schema.sql");

const CURRENT_SEED_VERSION = "007_career_platform_modules";

declare global {
  var __yuvaSqlDb: Database | undefined;
  var __yuvaSqlReady: Promise<Database> | undefined;
  var __yuvaSqlSeedVersion: string | undefined;
}

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function flushDatabase(db: Database) {
  try {
    ensureDataDir();
    const buf = Buffer.from(db.export());
    const tmp = `${SQLITE_FILE}.${process.pid}.${Date.now()}.tmp`;
    try {
      fs.writeFileSync(tmp, buf);
      for (let attempt = 0; attempt < 5; attempt++) {
        try {
          fs.renameSync(tmp, SQLITE_FILE);
          return;
        } catch (err) {
          const code = (err as NodeJS.ErrnoException)?.code;
          if (code !== "EPERM" && code !== "EBUSY" && code !== "EACCES") {
            throw err;
          }
          // Brief pause for Windows/OneDrive file-indexer release
          Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 15 * (attempt + 1));
        }
      }
      // Fallback in-place overwrite if rename target remains momentarily locked
      fs.writeFileSync(SQLITE_FILE, buf);
    } finally {
      try {
        if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
      } catch {
        // Ignore cleanup error on locked temp file
      }
    }
  } catch {
    // Non-fatal on read-only serverless filesystems; keep in-memory DB running
  }
}

function splitSqlStatements(sql: string): string[] {
  const statements: string[] = [];
  let current = "";
  let inSingleQuote = false;

  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    if (ch === "'" && sql[i - 1] !== "\\") {
      inSingleQuote = !inSingleQuote;
    }
    if (ch === ";" && !inSingleQuote) {
      const trimmed = current.trim();
      if (trimmed.length > 0) statements.push(trimmed);
      current = "";
    } else {
      current += ch;
    }
  }
  const tail = current.trim();
  if (tail.length > 0) statements.push(tail);
  return statements;
}

function runMigrationsAndSeed(db: Database) {
  db.run("PRAGMA foreign_keys = ON");

  const sql = fs.readFileSync(MIGRATION_FILE, "utf8");
  for (const stmt of splitSqlStatements(sql)) {
    const cleaned = stmt
      .split("\n")
      .filter((line) => !line.trim().startsWith("--"))
      .join("\n")
      .trim();
    if (cleaned) {
      db.run(cleaned);
    }
  }

  // Record migration idempotently
  db.run("INSERT OR IGNORE INTO schema_migrations (version) VALUES (?)", ["001_initial_schema"]);

  // Non-destructive column addition for extended role registration metadata
  const profileCols = db.exec("PRAGMA table_info(profiles)")[0]?.values || [];
  const hasRegMeta = profileCols.some((r) => String(r[1]) === "registration_metadata_json");
  if (!hasRegMeta) {
    db.run("ALTER TABLE profiles ADD COLUMN registration_metadata_json TEXT NOT NULL DEFAULT '{}'");
  }
  db.run("INSERT OR IGNORE INTO schema_migrations (version) VALUES (?)", ["002_directory_and_registration_fields"]);

  const collegeCols = db.exec("PRAGMA table_info(colleges)")[0]?.values || [];
  if (!collegeCols.some((r) => String(r[1]) === "location")) {
    db.run("ALTER TABLE colleges ADD COLUMN location TEXT NOT NULL DEFAULT ''");
  }
  if (!collegeCols.some((r) => String(r[1]) === "aliases_json")) {
    db.run("ALTER TABLE colleges ADD COLUMN aliases_json TEXT NOT NULL DEFAULT '[]'");
  }

  // Non-destructive column addition for official opportunity application_url
  const oppCols = db.exec("PRAGMA table_info(opportunities)")[0]?.values || [];
  if (!oppCols.some((r) => String(r[1]) === "application_url")) {
    db.run("ALTER TABLE opportunities ADD COLUMN application_url TEXT");
  }

  // Non-destructive column additions on existing `resumes` table for private upload & OCR
  const resumeCols = db.exec("PRAGMA table_info(resumes)")[0]?.values || [];
  const resumeColNames = new Set(resumeCols.map((r) => String(r[1])));
  const resumeNewCols: Array<[string, string]> = [
    ["resume_file_path", "TEXT"],
    ["resume_file_name", "TEXT"],
    ["resume_mime_type", "TEXT"],
    ["resume_file_size", "INTEGER"],
    ["resume_storage_provider", "TEXT"],
    ["extracted_text", "TEXT"],
    ["extraction_method", "TEXT"],
    ["processing_consent_at", "TEXT"],
    ["onboarding_completed", "INTEGER NOT NULL DEFAULT 0"],
    ["resume_uploaded_at", "TEXT"],
    ["analysis_json", "TEXT"],
    ["roadmap_progress_json", "TEXT NOT NULL DEFAULT '[]'"],
    ["analyzed_at", "TEXT"],
  ];
  for (const [col, def] of resumeNewCols) {
    if (!resumeColNames.has(col)) {
      db.run(`ALTER TABLE resumes ADD COLUMN ${col} ${def}`);
    }
  }

  // Seed Indian College Directory idempotently (preserving any existing user-submitted records)
  for (const col of INDIA_COLLEGES_SEED) {
    db.run(
      `INSERT OR IGNORE INTO colleges
       (id, name, location, state, district, college_type, affiliation, website, aliases_json, verification_status, submitted_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'system-directory')`,
      [
        col.id,
        col.name,
        col.location || `${col.district}, ${col.state}`,
        col.state,
        col.district,
        col.collegeType,
        col.affiliation,
        col.website || "",
        JSON.stringify(col.aliases || []),
        col.verificationStatus,
      ]
    );
    db.run(
      `UPDATE colleges
       SET location = CASE WHEN location = '' THEN ? ELSE location END,
           aliases_json = CASE WHEN aliases_json = '[]' THEN ? ELSE aliases_json END
       WHERE id = ?`,
      [
        col.location || `${col.district}, ${col.state}`,
        JSON.stringify(col.aliases || []),
        col.id,
      ]
    );
  }

  // 1. Preserve & migrate all existing accounts from data/auth-store.json
  if (fs.existsSync(AUTH_JSON_FILE)) {
    try {
      const raw = JSON.parse(fs.readFileSync(AUTH_JSON_FILE, "utf8")) as {
        accounts?: Array<{
          id: string;
          name: string;
          email: string;
          mobile?: string;
          role: UserRole;
          organisation?: string;
          district?: string;
          state?: string;
          passwordSalt: string;
          passwordHash: string;
          approved?: boolean;
        }>;
        revokedTokens?: Array<{ jti: string; exp: number }>;
      };

      for (const acc of raw.accounts || []) {
        db.run(
          `INSERT OR IGNORE INTO profiles
           (id, email, name, mobile, password_salt, password_hash, institution, district, state, approved)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            acc.id,
            acc.email.toLowerCase(),
            acc.name,
            acc.mobile || "",
            acc.passwordSalt,
            acc.passwordHash,
            acc.organisation || "",
            acc.district || null,
            acc.state || null,
            acc.approved === false ? 0 : 1,
          ]
        );
        db.run(
          `INSERT OR IGNORE INTO user_roles (id, profile_id, role, assigned_by)
           VALUES (?, ?, ?, ?)`,
          [`ur-${acc.id}-${acc.role}`, acc.id, acc.role, "migration-auth-store"]
        );
      }

      for (const rt of raw.revokedTokens || []) {
        db.run("INSERT OR IGNORE INTO revoked_tokens (jti, exp) VALUES (?, ?)", [rt.jti, rt.exp]);
      }
    } catch {
      // Non-fatal if JSON unreadable
    }
  }

  // 2. Seed student default profile data if student skills are empty
  const stuId = "usr-stu-01";
  const stuRow = db.exec("SELECT id FROM profiles WHERE id = ?", [stuId]);
  if (stuRow.length > 0 && stuRow[0].values.length > 0) {
    db.run(
      `UPDATE profiles SET bio = CASE WHEN bio = '' THEN ? ELSE bio END,
       location = CASE WHEN location = '' THEN ? ELSE location END
       WHERE id = ?`,
      [
        "Pre-final year Computer Science student focused on accessible web apps, REST APIs, and civic digital infrastructure.",
        "Pune, Maharashtra",
        stuId,
      ]
    );

    const existingGoal = db.exec("SELECT id FROM career_goals WHERE student_id = ?", [stuId]);
    if (existingGoal.length === 0 || existingGoal[0].values.length === 0) {
      db.run(
        `INSERT INTO career_goals (id, student_id, goal_title, interest_area, is_active)
         VALUES (?, ?, ?, ?, 1)`,
        ["cg-default-1", stuId, "Full-Stack Product Engineer", "Civic & Public Digital Systems"]
      );
    }

    const existingSkills = db.exec("SELECT id FROM student_skills WHERE student_id = ?", [stuId]);
    if (existingSkills.length === 0 || existingSkills[0].values.length === 0) {
      for (const sk of INITIAL_SKILLS) {
        db.run(
          `INSERT OR IGNORE INTO student_skills
           (id, student_id, name, category, level, source, score, evidence_title, verified_by, assessed_date)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            sk.id,
            stuId,
            sk.name,
            sk.category,
            sk.level,
            sk.source,
            sk.score ?? null,
            sk.evidenceTitle ?? null,
            sk.verifiedBy ?? null,
            sk.assessedDate ?? null,
          ]
        );
      }
    }

    db.run(
      `INSERT OR IGNORE INTO resumes
       (id, student_id, full_name, headline, email, phone, location, linkedin, github, summary,
        education_json, skills_json, projects_json, experience_json, certifications_json, privacy_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        "res-stu-01",
        stuId,
        INITIAL_RESUME.fullName,
        INITIAL_RESUME.headline,
        INITIAL_RESUME.email,
        INITIAL_RESUME.phone,
        INITIAL_RESUME.location,
        INITIAL_RESUME.linkedin,
        INITIAL_RESUME.github,
        INITIAL_RESUME.summary,
        JSON.stringify(INITIAL_RESUME.education),
        JSON.stringify(INITIAL_RESUME.skills),
        JSON.stringify(INITIAL_RESUME.projects),
        JSON.stringify(INITIAL_RESUME.experience),
        JSON.stringify(INITIAL_RESUME.certifications),
        JSON.stringify(INITIAL_RESUME.privacy),
      ]
    );

    db.run(
      `INSERT OR IGNORE INTO evidence_shares
       (id, student_id, share_email, share_phone, share_location, share_academic_marks,
        share_self_reported_skills, share_assessed_skills, share_practice_evidence,
        share_resume, share_college_progress, share_mentor_progress)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        "es-stu-01",
        stuId,
        INITIAL_PRIVACY.shareEmailWithRecruiters ? 1 : 0,
        INITIAL_PRIVACY.sharePhoneWithRecruiters ? 1 : 0,
        INITIAL_PRIVACY.shareLocationWithRecruiters ? 1 : 0,
        INITIAL_PRIVACY.shareAcademicMarks ? 1 : 0,
        INITIAL_PRIVACY.shareSelfReportedSkills ? 1 : 0,
        INITIAL_PRIVACY.shareAssessedSkills ? 1 : 0,
        INITIAL_PRIVACY.sharePracticeEvidence ? 1 : 0,
        INITIAL_PRIVACY.shareResumeWithRecruiters ? 1 : 0,
        INITIAL_PRIVACY.shareProgressWithCollege ? 1 : 0,
        INITIAL_PRIVACY.shareProgressWithMentor ? 1 : 0,
      ]
    );
  }

  // 3. Seed organisations
  const orgCount = db.exec("SELECT COUNT(*) FROM organisations")[0]?.values[0]?.[0] as number;
  if (orgCount === 0) {
    const orgSeeds = [
      ["org-1", "National Institute Demo Campus, Pune", "Higher Education Institution", "nidc.example", "Pune", "Maharashtra", "Approved"],
      ["org-2", "Sample Employer Organisation (Demo Data)", "Employer / Recruiter", "example.org", "Bengaluru", "Karnataka", "Verified"],
      ["org-3", "Sample Competition Organiser (Demo Data)", "Hackathon Organiser", "example.org", "New Delhi", "Delhi", "Approved"],
      ["org-4", "Sample Campus Technical Society (Demo Data)", "Campus Technical Society", "example.org", "Pune", "Maharashtra", "Pending"],
    ];
    for (const o of orgSeeds) {
      db.run(
        `INSERT OR IGNORE INTO organisations (id, name, org_type, domain, district, state, verification_status)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        o
      );
    }
  }

  // 4. Seed tasks & submissions
  const taskCount = db.exec("SELECT COUNT(*) FROM skill_tasks")[0]?.values[0]?.[0] as number;
  if (taskCount === 0) {
    for (const t of INITIAL_PRACTICE_TASKS) {
      db.run(
        `INSERT OR IGNORE INTO skill_tasks
         (id, title, skill_target, difficulty, estimated_minutes, description, deliverable_hint, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [t.id, t.title, t.skillTarget, t.difficulty, t.estimatedMinutes, t.description, t.deliverableHint, t.status]
      );
    }
    db.run(
      `INSERT OR IGNORE INTO skill_tasks
       (id, title, skill_target, difficulty, estimated_minutes, description, deliverable_hint, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        "task-prev-1",
        "Accessible District Health Portal Component",
        "TypeScript & React UI",
        "Intermediate",
        60,
        "Build accessible clinic lookup screens with WCAG AA contrast and keyboard focus.",
        "Repository link",
        "reviewed",
      ]
    );
    for (const sub of INITIAL_SUBMISSIONS) {
      db.run(
        `INSERT OR IGNORE INTO task_submissions (id, task_id, student_id, submission_url, notes, status, submitted_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [sub.id, sub.taskId, stuId, sub.submissionUrl, sub.notes, sub.status, sub.submittedAt]
      );
    }
  }

  // 5. Seed assessment rubrics & results
  const rubCount = db.exec("SELECT COUNT(*) FROM assessment_rubrics")[0]?.values[0]?.[0] as number;
  if (rubCount === 0) {
    const rubrics = [
      ["rub-1", "Frontend Accessibility & State Logic", "TypeScript & React UI", JSON.stringify(["Keyboard semantics (35%)", "Validation summaries (35%)", "Consent handling (30%)"])],
      ["rub-2", "Relational Schema & Privacy Queries", "SQL & Relational Modelling", JSON.stringify(["3NF schema (40%)", "Foreign keys (30%)", "Small-cohort suppression (30%)"])],
      ["rub-3", "REST API Client & Resilience", "REST API Integration", JSON.stringify(["Typed contracts (35%)", "Error handling (35%)", "Auth headers (30%)"])],
    ];
    for (const r of rubrics) {
      db.run(
        `INSERT OR IGNORE INTO assessment_rubrics (id, title, skill_area, criteria_json, max_score)
         VALUES (?, ?, ?, ?, 100)`,
        r
      );
    }
    INITIAL_ASSESSMENTS.forEach((a, idx) => {
      db.run(
        `INSERT OR IGNORE INTO assessment_results
         (id, rubric_id, student_id, score, max_score, status, assessor, evaluated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [a.id, `rub-${idx + 1}`, stuId, a.score, a.maxScore, a.status, a.assessor, a.date]
      );
    });
  }

  // 6. Hide legacy demo opportunities (preserving FK references in applications)
  //    and upsert verified official opportunities with real application_url values.
  db.run(
    `UPDATE opportunities
     SET is_demo_content = 1, moderation_status = 'flagged'
     WHERE id IN ('opp-1', 'opp-2', 'opp-3', 'opp-4', 'opp-5', 'opp-6', 'opp-7')
       AND (application_url IS NULL OR TRIM(application_url) = '')`
  );
  for (const o of INITIAL_OPPORTUNITIES) {
    const appUrl = (o.applicationUrl || "").trim();
    if (!appUrl) continue;
    db.run(
      `INSERT INTO opportunities
       (id, title, source, organisation_name, category, eligibility, location, mode,
        stipend_or_terms, deadline, application_url, destination_url, required_skills_json,
        description, is_demo_content, verification_status, moderation_status, posted_by_role)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'verified', ?, ?)
       ON CONFLICT(id) DO UPDATE SET
        title = excluded.title,
        source = excluded.source,
        organisation_name = excluded.organisation_name,
        category = excluded.category,
        eligibility = excluded.eligibility,
        location = excluded.location,
        mode = excluded.mode,
        stipend_or_terms = excluded.stipend_or_terms,
        deadline = excluded.deadline,
        application_url = excluded.application_url,
        destination_url = excluded.destination_url,
        required_skills_json = excluded.required_skills_json,
        description = excluded.description,
        is_demo_content = 0,
        verification_status = 'verified',
        moderation_status = excluded.moderation_status,
        posted_by_role = excluded.posted_by_role,
        updated_at = datetime('now')`,
      [
        o.id,
        o.title,
        "Official Portal Verified",
        o.organisation,
        o.category,
        o.eligibility,
        o.location,
        o.mode,
        o.stipendOrSalary,
        o.deadline,
        appUrl,
        appUrl,
        JSON.stringify(o.requiredSkills),
        o.description,
        o.moderationStatus,
        o.postedByRole,
      ]
    );
  }
  // Non-destructive tables for Portfolio Generator, Cover Letter Generator & Mock Interviews
  db.run(`
    CREATE TABLE IF NOT EXISTS student_portfolios (
      id TEXT PRIMARY KEY,
      student_id TEXT NOT NULL UNIQUE REFERENCES profiles(id) ON DELETE CASCADE,
      slug TEXT NOT NULL UNIQUE,
      template TEXT NOT NULL DEFAULT 'modern',
      is_published INTEGER NOT NULL DEFAULT 0,
      selected_project_ids_json TEXT NOT NULL DEFAULT '[]',
      config_json TEXT NOT NULL DEFAULT '{}',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);
  db.run(`
    CREATE TABLE IF NOT EXISTS cover_letters (
      id TEXT PRIMARY KEY,
      student_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      opportunity_id TEXT,
      company_name TEXT NOT NULL,
      job_role TEXT NOT NULL,
      template TEXT NOT NULL DEFAULT 'formal',
      job_description TEXT NOT NULL DEFAULT '',
      content TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);
  db.run(`
    CREATE TABLE IF NOT EXISTS mock_interviews (
      id TEXT PRIMARY KEY,
      student_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      target_role TEXT NOT NULL,
      interview_type TEXT NOT NULL,
      questions_json TEXT NOT NULL DEFAULT '[]',
      answers_json TEXT NOT NULL DEFAULT '[]',
      feedback_json TEXT NOT NULL DEFAULT '{}',
      overall_score INTEGER,
      duration_seconds INTEGER NOT NULL DEFAULT 0,
      recording_consent INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);

  db.run("INSERT OR IGNORE INTO schema_migrations (version) VALUES (?)", [
    CURRENT_SEED_VERSION,
  ]);

  // 7. Seed competitions & teams
  const compCount = db.exec("SELECT COUNT(*) FROM competitions")[0]?.values[0]?.[0] as number;
  if (compCount === 0) {
    for (const ev of INITIAL_EVENTS) {
      db.run(
        `INSERT OR IGNORE INTO competitions
         (id, title, theme, mode, deadline, team_size_limit, status, moderation_status, is_demo)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [ev.id, ev.title, ev.theme, ev.mode, ev.deadline, ev.teamSizeLimit, ev.status, ev.moderationStatus, ev.isDemo ? 1 : 0]
      );
    }
    for (const tm of INITIAL_TEAMS) {
      db.run(
        `INSERT OR IGNORE INTO teams
         (id, competition_id, team_name, members_json, submission_title, submission_status, rubric_score, rank_note)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          tm.id,
          tm.eventId,
          tm.teamName,
          JSON.stringify(tm.members),
          tm.submissionTitle,
          tm.submissionStatus,
          tm.rubricScore ?? null,
          tm.rankNote ?? null,
        ]
      );
    }
  }

  // 8. Seed mentors, training programmes, regional aggregates, notifications & audit logs
  const menRow = db.exec("SELECT id FROM profiles WHERE id = ?", ["usr-men-01"]);
  if (menRow.length > 0 && menRow[0].values.length > 0) {
    db.run(
      `INSERT OR IGNORE INTO mentors (id, profile_id, expertise, organisation, max_mentees)
       VALUES (?, ?, ?, ?, ?)`,
      ["men-1", "usr-men-01", "Accessible Frontend & API Engineering", "Industry Mentor Guild", 15]
    );
    if (stuRow.length > 0 && stuRow[0].values.length > 0) {
      db.run(
        `INSERT OR IGNORE INTO mentor_assignments (id, mentor_id, student_id, assigned_by, status)
         VALUES (?, ?, ?, ?, ?)`,
        ["ma-1", "men-1", stuId, "usr-col-01", "Active"]
      );
    }
  }

  const tpCount = db.exec("SELECT COUNT(*) FROM training_programmes")[0]?.values[0]?.[0] as number;
  if (tpCount === 0) {
    for (const tp of INITIAL_TRAINING_PROGRAMMES) {
      db.run(
        `INSERT OR IGNORE INTO training_programmes
         (id, title, provider, district, enrolled_count, completion_rate_percent, suppressed, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          tp.id,
          tp.title,
          tp.provider,
          tp.district,
          tp.enrolledCount,
          tp.completionRatePercent,
          tp.suppressed ? 1 : 0,
          tp.status,
        ]
      );
    }
  }

  const regCount = db.exec("SELECT COUNT(*) FROM regional_aggregates")[0]?.values[0]?.[0] as number;
  if (regCount === 0) {
    for (const r of INITIAL_REGIONAL_STATS) {
      db.run(
        `INSERT OR IGNORE INTO regional_aggregates
         (id, district, state, focus_sector, cohort_size, suppressed, assessed_readiness_avg, active_opportunities, training_programmes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          r.id,
          r.district,
          r.state,
          r.focusSector,
          r.cohortSize,
          r.suppressed ? 1 : 0,
          r.assessedReadinessAvg,
          r.activeOpportunities,
          r.trainingProgrammes,
        ]
      );
    }
  }

  const notifCount = db.exec("SELECT COUNT(*) FROM notifications")[0]?.values[0]?.[0] as number;
  if (notifCount === 0) {
    db.run(
      `INSERT INTO notifications (id, recipient_id, target_role, title, message, type, is_read)
       VALUES (?, ?, ?, ?, ?, ?, 0)`,
      [
        "notif-seed-1",
        stuId,
        "student",
        "Practice Feedback Available (Demo)",
        "Mentor review notes recorded for Accessible District Health Portal Component.",
        "success",
      ]
    );
    db.run(
      `INSERT INTO notifications (id, recipient_id, target_role, title, message, type, is_read)
       VALUES (?, ?, ?, ?, ?, ?, 0)`,
      [
        "notif-seed-2",
        "usr-men-01",
        "mentor",
        "Mentor Submission Pending (Demo)",
        "1 student practice submission is ready for rubric review.",
        "info",
      ]
    );
  }

  const audCount = db.exec("SELECT COUNT(*) FROM audit_logs")[0]?.values[0]?.[0] as number;
  if (audCount === 0) {
    for (const al of INITIAL_AUDIT_LOGS) {
      db.run(
        `INSERT OR IGNORE INTO audit_logs (id, actor_id, actor_role, action, resource, outcome)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [al.id, al.actor, al.role, al.action, al.resource, al.outcome]
      );
    }
  }

  flushDatabase(db);
}

export async function getDb(): Promise<Database> {
  if (globalThis.__yuvaSqlDb) {
    if (globalThis.__yuvaSqlSeedVersion !== CURRENT_SEED_VERSION) {
      runMigrationsAndSeed(globalThis.__yuvaSqlDb);
      globalThis.__yuvaSqlSeedVersion = CURRENT_SEED_VERSION;
    }
    return globalThis.__yuvaSqlDb;
  }
  if (!globalThis.__yuvaSqlReady) {
    globalThis.__yuvaSqlReady = (async () => {
      const SQL = await initSqlJs({
        locateFile: (file: string) => path.join(process.cwd(), "node_modules", "sql.js", "dist", file),
      });
      ensureDataDir();
      let db: Database;
      if (fs.existsSync(SQLITE_FILE)) {
        const bytes = fs.readFileSync(SQLITE_FILE);
        db = new SQL.Database(bytes);
      } else {
        db = new SQL.Database();
      }
      runMigrationsAndSeed(db);
      globalThis.__yuvaSqlDb = db;
      globalThis.__yuvaSqlSeedVersion = CURRENT_SEED_VERSION;
      return db;
    })();
  }
  return globalThis.__yuvaSqlReady;
}

export async function queryAll<T = Record<string, unknown>>(
  sql: string,
  params: SqlValue[] = []
): Promise<T[]> {
  const db = await getDb();
  const stmt = db.prepare(sql);
  try {
    stmt.bind(params);
    const rows: T[] = [];
    while (stmt.step()) {
      rows.push(stmt.getAsObject() as unknown as T);
    }
    return rows;
  } finally {
    stmt.free();
  }
}

export async function queryOne<T = Record<string, unknown>>(
  sql: string,
  params: SqlValue[] = []
): Promise<T | null> {
  const rows = await queryAll<T>(sql, params);
  return rows[0] ?? null;
}

export async function execute(sql: string, params: SqlValue[] = []): Promise<void> {
  const db = await getDb();
  db.run(sql, params);
  flushDatabase(db);
}

export async function withTransaction<T>(fn: (db: Database) => T): Promise<T> {
  const db = await getDb();
  db.run("BEGIN TRANSACTION");
  try {
    const result = fn(db);
    db.run("COMMIT");
    flushDatabase(db);
    return result;
  } catch (err) {
    db.run("ROLLBACK");
    throw err;
  }
}

export function newId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 12)}`;
}
