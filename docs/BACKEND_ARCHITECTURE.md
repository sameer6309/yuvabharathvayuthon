# Yuva Bharath — Backend Architecture, API & Security Reference

> **Core Journey:** Career Goal → Practice → Assessment → Evidence → Opportunity → Application → Feedback  
> **Local Runtime:** Next.js 16 App Router API Routes + TypeScript + Zod + WASM SQLite (`sql.js`)  
> **Hosted Readiness:** PostgreSQL + Row Level Security (RLS) migrations provided under `supabase/migrations/`

---

## 1. Database Architecture & Migrations

### Local Database (`sql.js` / SQLite)
- **Database file:** `data/yuva-bharath.sqlite` (written atomically via temp file + rename in `src/lib/db.ts`).
- **Migration script:** [`db/migrations/001_initial_schema.sql`](../db/migrations/001_initial_schema.sql).
- **Non-destructive Account Migration:** On startup (`getDb()`), existing accounts and active token revocations in `data/auth-store.json` are migrated via `INSERT OR IGNORE` into SQLite `profiles`, `user_roles`, and `revoked_tokens` without overwriting existing records or secrets.
- **Configured External Package:** `serverExternalPackages: ["sql.js"]` in [`next.config.ts`](../next.config.ts).

### 24 Core Domain Entities (+2 Operational Tables)
1. `profiles` — user identity, bio, location, institution, district, state, approval status, password salt/hash
2. `user_roles` — single active server-enforced role per user (`student`, `recruiter`, `organiser`, `college`, `mentor`, `government`, `admin`)
3. `organisations` — registered companies, colleges, organisers, and verification status (`Pending`, `Approved`, `Verified`, `Flagged`)
4. `student_skills` — separated by `source` (`self_reported`, `submitted`, `assessed`, `verified`)
5. `career_goals` — student selected career goal and interest area
6. `skill_tasks` — practical tasks (seeded + mentor-assigned)
7. `task_submissions` — student submitted evidence URLs, notes, and review state (`Pending Review`, `Feedback Provided`, `Verified`)
8. `assessment_rubrics` — structured assessment rubrics and evaluation criteria
9. `assessment_results` — scored results, assessor info, status (`In Progress`, `Completed`, `Retest Requested`, `Appeal Requested`), appeal reason
10. `verified_skills` — audit-linked verified skill badges tied to assessed evidence
11. `resumes` — structured JSON portfolio/resume sections and resume privacy flags
12. `evidence_shares` — explicit consent matrix controlling what students share with recruiters, colleges, and mentors
13. `opportunities` — 6 categories (`private_job`, `internship`, `government_vacancy`, `scholarship`, `competition_hackathon`, `higher_studies`), moderation state (`pending`, `approved`, `flagged`), demo content flag
14. `applications` — lifecycle statuses (`Saved`, `Ready to Apply`, `Applied`, `Under Review`, `Interview`, `Selected`, `Rejected`, `Withdrawn`), explicit `student_confirmed` flag, draft payload
15. `saved_opportunities` — student bookmarks
16. `competitions` — organiser hackathons & competitions with moderation state
17. `teams` — registered competition teams, submission status, rubric score, rank note
18. `mentors` — mentor expertise, capacity, organisation
19. `mentor_assignments` — college-allocated student–mentor links
20. `feedback` — mentor/assessor qualitative feedback and scores linked to submissions
21. `notifications` — role- and user-targeted inbox notifications
22. `training_programmes` — district skill programmes with small-cohort suppression (`enrolled_count < 5`)
23. `regional_aggregates` — privacy-protected district metrics (`cohort_size < 5` suppressed)
24. `audit_logs` — server security and governance action log
- Operational tables: `schema_migrations`, `revoked_tokens`.

### Hosted Supabase PostgreSQL Schema
- **DDL:** [`supabase/migrations/0001_initial_schema.sql`](../supabase/migrations/0001_initial_schema.sql)
- **Row Level Security:** [`supabase/migrations/0002_rls_policies.sql`](../supabase/migrations/0002_rls_policies.sql) enforcing owner-scoped access on student tables, privacy-checked evidence views, and privileged role gates.
- **Server Helper:** [`src/lib/supabase.ts`](../src/lib/supabase.ts) uses `SUPABASE_SERVICE_ROLE_KEY` exclusively on the server and never exposes it to client bundles.

---

## 2. Authentication & Session Security

- **Password Hashing:** Node `crypto.scryptSync` with 16-byte random salt and `crypto.timingSafeEqual` verification in [`src/lib/server-auth.ts`](../src/lib/server-auth.ts).
- **Session Cookie:** `yb_session` HTTP-only cookie (`SameSite=Lax`, `Secure` behind HTTPS / `AUTH_COOKIE_SECURE=true`), signed with HMAC-SHA256 using `AUTH_SECRET` (or persisted `data/auth-secret.key` in local dev).
- **Token Revocation:** `POST /api/auth/logout` clears the cookie and persists the JWT `jti` into `revoked_tokens` (both `data/auth-store.json` and SQLite) so replayed cookies are rejected.
- **Public Registration Guard:** `POST /api/auth/register` validates inputs with Zod (`RegisterInputSchema`) and rejects `government` or `admin` registration requests with `403 Forbidden`, recording a `PRIVILEGED_REGISTER_ATTEMPT` audit entry.
- **Route Protection:** [`src/proxy.ts`](../src/proxy.ts) guards `/portal/*` unauthenticated visitors (`-> /login` or `/session-expired`) and cross-role access (`-> /access-denied`). Every API route calls `requireAuth()` / `requireRole()` / `requireOwnerOrRole()` on the server.
- **Rate Limiting:** In-memory sliding-window throttling (`src/lib/services/rate-limit.ts`) protects `/api/auth/login`, `/api/auth/register`, and `/api/auth/forgot-password`.

---

## 3. Role & Permission Matrix

| Resource / Action | Student | Recruiter | Organiser | College | Mentor | Government | Admin |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `/api/auth/*` (login, register, session, logout) | Public/Self | Public/Self | Public/Self | Public/Self | Public/Self | Auth Login | Auth Login |
| `/api/profile` (`PATCH`) | Own | Own | Own | Own | Own | Own | Own |
| `/api/student`, `/api/career`, `/api/skills`, `/api/tasks`, `/api/assessments` | Own Only | — (`403`) | — (`403`) | — (`403`) | — (`403`) | — (`403`) | — (`403`) |
| `/api/opportunities` (`GET`) | Approved only | Approved + Own | Approved + Own | Approved + Own | Approved only | Approved only | All |
| `/api/opportunities` (`POST`) | — (`403`) | Create | Create | Create | — (`403`) | Create | Create |
| `/api/opportunities` (`PATCH` save toggle) | Own Only | — (`403`) | — (`403`) | — (`403`) | — (`403`) | — (`403`) | — (`403`) |
| `/api/applications` (`POST` draft / confirm) | Own Only | — (`403`) | — (`403`) | — (`403`) | — (`403`) | — (`403`) | — (`403`) |
| `/api/applications` (`PATCH` status update) | Withdraw only | Review/Interview/Select/Reject | — | — | — | — | Review/Override |
| `/api/recruiter` (consent-filtered profiles) | — (`403`) | Permitted fields | — (`403`) | — (`403`) | — (`403`) | — (`403`) | — (`403`) |
| `/api/organiser` (competitions & scoring) | — (`403`) | — (`403`) | Own / Events | — (`403`) | — (`403`) | — (`403`) | — (`403`) |
| `/api/college` (cohort programmes, mentor link) | — (`403`) | — (`403`) | — (`403`) | Authorised | — (`403`) | — (`403`) | — (`403`) |
| `/api/mentor` (assign tasks, review & verify) | — (`403`) | — (`403`) | — (`403`) | — (`403`) | Authorised | — (`403`) | — (`403`) |
| `/api/government` (aggregated, `n < 5` suppressed) | — (`403`) | — (`403`) | — (`403`) | — (`403`) | — (`403`) | Aggregates only | — (`403`) |
| `/api/admin` (roles, orgs, moderation, audit logs) | — (`403`) | — (`403`) | — (`403`) | — (`403`) | — (`403`) | — (`403`) | Full Governance |
| `/api/notifications` (`GET`, `PATCH`) | Own/Role | Own/Role | Own/Role | Own/Role | Own/Role | Own/Role | Own/Role |

---

## 4. API Endpoint Inventory

- **Auth (`/api/auth/*`):**
  - `POST /api/auth/login` — authenticates email/password via `scryptSync`, sets HTTP-only `yb_session` cookie.
  - `POST /api/auth/register` — registers `student | recruiter | organiser | college | mentor` (HTTP `201`), blocks privileged roles (`403`), duplicates (`409`).
  - `POST /api/auth/logout` — clears cookie & records `jti` revocation.
  - `GET /api/auth/session` — returns active authenticated user + `portalPath` or clears invalid/expired cookies.
  - `POST /api/auth/forgot-password` — rate-limited reset intake.
  - `POST /api/auth/reset-password` — requires signed action token from `createActionToken("reset", ...)` and syncs new password hash to both `auth-store.json` and SQLite.
  - `GET /api/auth/verify-email` — validates signed verification token (`?token=...`) or active session verification state.
- **Portal Check:**
  - `GET /api/portal/[role]` — verifies session & requested portal role authorization.
- **Student & Career Intelligence:**
  - `GET /api/student` — loads full student workspace (profile, skills, tasks, submissions, rubrics, assessments, resume, privacy, saved IDs, applications, opportunities, notifications, digital twin).
  - `PUT /api/student` — saves structured resume record (`ResumeSaveSchema`).
  - `PATCH /api/student` — updates `evidence_shares` recruiter/college/mentor visibility flags.
  - `PATCH /api/profile` — updates profile bio, location, institution, district, state.
  - `GET /api/career` — returns rules-based recommendations (`engineMode: "rules-based"`), career paths, next practice tasks, missing skills, roadmap, matched opportunities, and Digital Twin snapshot.
  - `POST /api/career` — updates selected `goalTitle` & `interestArea`.
  - `GET / POST / DELETE /api/skills` — manages `self_reported` skills; blocks duplicates (`409`) and prohibits deleting `assessed` or `verified` records (`403`).
  - `GET / POST /api/tasks` — lists practice tasks & submits artifact URLs (`Pending Review`).
  - `GET / POST /api/assessments` — handles rubric `submit`, `retest`, and `appeal` workflows.
- **Opportunities & Applications:**
  - `GET / POST / PATCH /api/opportunities` — filters by `category`, `location`, `mode`, `eligibility`, `search`; posts pending listings for authorised organisations; toggles saved bookmarks for students.
  - `GET / POST / PATCH /api/applications` — saves drafts (`Ready to Apply`), promotes drafts to `Applied` upon explicit `studentConfirmed: true`, prevents duplicate confirmed applications (`409`), enforces role-scoped status transitions.
- **Role Portals & Notifications:**
  - `GET / PATCH /api/recruiter` — lists consent-filtered candidate profiles (`Hidden by Student Privacy` when disabled) and updates application statuses.
  - `GET / POST / PATCH /api/organiser` — manages hackathons/competitions and scores registered teams.
  - `GET / POST / PATCH /api/college` — views cohort placements, creates training programmes (auto-suppressing cohorts `< 5`), and assigns mentors.
  - `GET / POST /api/mentor` — assigns targeted practice tasks, reviews submissions, issues feedback & skill verifications.
  - `GET /api/government` — serves district-level aggregates (`cohort_size < 5` suppressed as `"Insufficient assessed evidence"`, zero individual PII).
  - `GET / PATCH /api/admin` — manages user role approvals (syncing SQLite & `auth-store.json`), organisation verification, opportunity/competition moderation, and audit logs.
  - `GET / PATCH /api/notifications` — lists and marks user/role notifications as read.

---

## 5. Setup & Deployment Instructions

### Local Development (SQLite)
1. Copy `.env.example` to `.env.local` and set `AUTH_SECRET` (32+ random characters).
2. Install dependencies: `npm install`.
3. Start development server: `npm run dev` (or production build: `npm run typecheck`, `npm run build`, `npm start`).
4. SQLite initializes automatically at `data/yuva-bharath.sqlite` on the first request while preserving existing accounts in `data/auth-store.json`.

### Hosted Supabase Deployment
1. Create a Supabase project and configure `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, and `AUTH_COOKIE_SECURE=true` in deployment environment variables.
2. Apply SQL migrations in order:
   - `supabase/migrations/0001_initial_schema.sql`
   - `supabase/migrations/0002_rls_policies.sql`
3. Build and deploy Next.js server (`npm run build`).

---

## 6. Known Missing External Integrations (Clearly Disclosed)
- **Rules-Based Guidance Only:** `src/lib/services/career-intelligence-service.ts` runs deterministic rules (`engineMode: "rules-based"`). No external LLM / AI inference API is connected.
- **Transactional Email Delivery:** `POST /api/auth/forgot-password` validates and acknowledges reset requests without outbound SMTP/Resend delivery configured yet.
- **Live Opportunity Ingestion & External Auto-Apply:** Opportunities seeded/created in local SQLite are clearly labelled as demo data (`is_demo_content`); no live government portal, job-board API, or third-party auto-submission integration is connected.
- **Active Runtime Supabase Storage Adapter:** SQL migrations and `src/lib/supabase.ts` client helpers are prepared, while local execution persists directly to `data/yuva-bharath.sqlite`.
