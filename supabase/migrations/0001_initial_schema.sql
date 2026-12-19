-- Yuva Bharath Hosted Supabase PostgreSQL Schema (Migration 0001)
-- Aligns 1:1 with local SQLite schema across all 24 domain tables

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS public.profiles (
  id TEXT PRIMARY KEY,
  auth_user_id UUID UNIQUE,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  mobile TEXT NOT NULL DEFAULT '',
  password_salt TEXT NOT NULL DEFAULT '',
  password_hash TEXT NOT NULL DEFAULT '',
  bio TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  institution TEXT NOT NULL DEFAULT '',
  district TEXT,
  state TEXT,
  approved BOOLEAN NOT NULL DEFAULT TRUE,
  email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.user_roles (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('student', 'recruiter', 'organiser', 'college', 'mentor', 'government', 'admin')),
  assigned_by TEXT NOT NULL DEFAULT 'system',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(profile_id, role)
);

CREATE TABLE IF NOT EXISTS public.organisations (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  org_type TEXT NOT NULL,
  domain TEXT NOT NULL DEFAULT '',
  district TEXT,
  state TEXT,
  verification_status TEXT NOT NULL DEFAULT 'Pending' CHECK (verification_status IN ('Pending', 'Approved', 'Verified', 'Flagged')),
  verified_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.student_skills (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  level TEXT NOT NULL CHECK (level IN ('Beginner', 'Intermediate', 'Advanced')),
  source TEXT NOT NULL CHECK (source IN ('self_reported', 'assessed', 'verified')),
  score INTEGER,
  evidence_title TEXT,
  verified_by TEXT,
  assessed_date TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(student_id, name)
);

CREATE TABLE IF NOT EXISTS public.career_goals (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  goal_title TEXT NOT NULL,
  interest_area TEXT NOT NULL DEFAULT 'Civic & Public Digital Systems',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.skill_tasks (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  skill_target TEXT NOT NULL,
  difficulty TEXT NOT NULL CHECK (difficulty IN ('Beginner', 'Intermediate', 'Advanced')),
  estimated_minutes INTEGER NOT NULL DEFAULT 45,
  description TEXT NOT NULL,
  deliverable_hint TEXT NOT NULL,
  assigned_by_mentor_id TEXT REFERENCES public.profiles(id) ON DELETE SET NULL,
  target_student_id TEXT REFERENCES public.profiles(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'recommended' CHECK (status IN ('recommended', 'in_progress', 'submitted', 'reviewed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.task_submissions (
  id TEXT PRIMARY KEY,
  task_id TEXT NOT NULL REFERENCES public.skill_tasks(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  submission_url TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Pending Review' CHECK (status IN ('Pending Review', 'Feedback Provided', 'Verified')),
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.assessment_rubrics (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  skill_area TEXT NOT NULL,
  criteria_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  max_score INTEGER NOT NULL DEFAULT 100,
  created_by TEXT NOT NULL DEFAULT 'system',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.assessment_results (
  id TEXT PRIMARY KEY,
  rubric_id TEXT NOT NULL REFERENCES public.assessment_rubrics(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  submission_id TEXT REFERENCES public.task_submissions(id) ON DELETE SET NULL,
  score INTEGER NOT NULL,
  max_score INTEGER NOT NULL DEFAULT 100,
  status TEXT NOT NULL DEFAULT 'Completed' CHECK (status IN ('Completed', 'In Progress', 'Retest Requested', 'Appeal Requested')),
  assessor TEXT NOT NULL,
  reviewer_id TEXT REFERENCES public.profiles(id) ON DELETE SET NULL,
  feedback_summary TEXT NOT NULL DEFAULT '',
  appeal_reason TEXT,
  evaluated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.verified_skills (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  skill_name TEXT NOT NULL,
  assessment_result_id TEXT REFERENCES public.assessment_results(id) ON DELETE SET NULL,
  submission_id TEXT REFERENCES public.task_submissions(id) ON DELETE SET NULL,
  verified_by TEXT NOT NULL,
  evidence_title TEXT NOT NULL,
  score INTEGER NOT NULL,
  verified_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(student_id, skill_name)
);

CREATE TABLE IF NOT EXISTS public.resumes (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  headline TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  linkedin TEXT NOT NULL DEFAULT '',
  github TEXT NOT NULL DEFAULT '',
  summary TEXT NOT NULL DEFAULT '',
  education_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  skills_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  projects_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  experience_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  certifications_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  privacy_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.evidence_shares (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  share_email BOOLEAN NOT NULL DEFAULT TRUE,
  share_phone BOOLEAN NOT NULL DEFAULT FALSE,
  share_location BOOLEAN NOT NULL DEFAULT TRUE,
  share_academic_marks BOOLEAN NOT NULL DEFAULT TRUE,
  share_self_reported_skills BOOLEAN NOT NULL DEFAULT TRUE,
  share_assessed_skills BOOLEAN NOT NULL DEFAULT TRUE,
  share_practice_evidence BOOLEAN NOT NULL DEFAULT TRUE,
  share_resume BOOLEAN NOT NULL DEFAULT TRUE,
  share_college_progress BOOLEAN NOT NULL DEFAULT TRUE,
  share_mentor_progress BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.opportunities (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'Platform Demo',
  organisation_id TEXT REFERENCES public.organisations(id) ON DELETE SET NULL,
  organisation_name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('private_job', 'internship', 'government_vacancy', 'scholarship', 'competition_hackathon', 'higher_studies')),
  eligibility TEXT NOT NULL,
  location TEXT NOT NULL,
  mode TEXT NOT NULL CHECK (mode IN ('Remote', 'On-site', 'Hybrid')),
  stipend_or_terms TEXT NOT NULL DEFAULT 'Demo Data — Not specified',
  deadline TEXT,
  application_url TEXT,
  destination_url TEXT NOT NULL DEFAULT '',
  required_skills_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  description TEXT NOT NULL,
  is_demo_content BOOLEAN NOT NULL DEFAULT TRUE,
  verification_status TEXT NOT NULL DEFAULT 'demo' CHECK (verification_status IN ('demo', 'pending', 'verified')),
  moderation_status TEXT NOT NULL DEFAULT 'pending' CHECK (moderation_status IN ('approved', 'pending', 'flagged')),
  posted_by_id TEXT REFERENCES public.profiles(id) ON DELETE SET NULL,
  posted_by_role TEXT NOT NULL CHECK (posted_by_role IN ('recruiter', 'organiser', 'college', 'government', 'admin')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.applications (
  id TEXT PRIMARY KEY,
  opportunity_id TEXT NOT NULL REFERENCES public.opportunities(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'Ready to Apply' CHECK (status IN ('Saved', 'Ready to Apply', 'Applied', 'Under Review', 'Interview', 'Selected', 'Rejected', 'Withdrawn')),
  shared_fields_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  student_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
  interview_slot TEXT,
  recruiter_note TEXT,
  draft_payload_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(opportunity_id, student_id)
);

CREATE TABLE IF NOT EXISTS public.saved_opportunities (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  opportunity_id TEXT NOT NULL REFERENCES public.opportunities(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(student_id, opportunity_id)
);

CREATE TABLE IF NOT EXISTS public.competitions (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  theme TEXT NOT NULL,
  mode TEXT NOT NULL CHECK (mode IN ('Online', 'Hybrid', 'In-Person')),
  deadline TEXT NOT NULL,
  team_size_limit TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Open' CHECK (status IN ('Open', 'Judging', 'Results Published', 'Draft')),
  moderation_status TEXT NOT NULL DEFAULT 'pending' CHECK (moderation_status IN ('approved', 'pending')),
  organiser_id TEXT REFERENCES public.profiles(id) ON DELETE SET NULL,
  is_demo BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.teams (
  id TEXT PRIMARY KEY,
  competition_id TEXT NOT NULL REFERENCES public.competitions(id) ON DELETE CASCADE,
  team_name TEXT NOT NULL,
  members_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  submission_title TEXT NOT NULL DEFAULT '',
  submission_url TEXT NOT NULL DEFAULT '',
  submission_status TEXT NOT NULL DEFAULT 'In Progress' CHECK (submission_status IN ('Submitted', 'In Progress')),
  rubric_score INTEGER,
  rank_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.mentors (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  expertise TEXT NOT NULL DEFAULT '',
  organisation TEXT NOT NULL DEFAULT '',
  max_mentees INTEGER NOT NULL DEFAULT 15,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.mentor_assignments (
  id TEXT PRIMARY KEY,
  mentor_id TEXT NOT NULL REFERENCES public.mentors(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  assigned_by TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Completed', 'Paused')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(mentor_id, student_id)
);

CREATE TABLE IF NOT EXISTS public.feedback (
  id TEXT PRIMARY KEY,
  target_type TEXT NOT NULL CHECK (target_type IN ('submission', 'assessment', 'application', 'mentoring')),
  target_id TEXT NOT NULL,
  author_id TEXT NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  comment TEXT NOT NULL,
  score INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.notifications (
  id TEXT PRIMARY KEY,
  recipient_id TEXT REFERENCES public.profiles(id) ON DELETE CASCADE,
  target_role TEXT NOT NULL DEFAULT 'all',
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'info' CHECK (type IN ('info', 'warning', 'success')),
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.training_programmes (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  provider TEXT NOT NULL,
  district TEXT NOT NULL,
  college_id TEXT REFERENCES public.profiles(id) ON DELETE SET NULL,
  enrolled_count INTEGER NOT NULL DEFAULT 0,
  completion_rate_percent INTEGER,
  suppressed BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Upcoming', 'Completed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.regional_aggregates (
  id TEXT PRIMARY KEY,
  district TEXT NOT NULL,
  state TEXT NOT NULL,
  focus_sector TEXT NOT NULL,
  cohort_size INTEGER NOT NULL DEFAULT 0,
  suppressed BOOLEAN NOT NULL DEFAULT TRUE,
  assessed_readiness_avg INTEGER,
  active_opportunities INTEGER NOT NULL DEFAULT 0,
  training_programmes INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(district, state)
);

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id TEXT PRIMARY KEY,
  actor_id TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  resource TEXT NOT NULL,
  outcome TEXT NOT NULL CHECK (outcome IN ('Allowed', 'Blocked', 'Flagged')),
  metadata_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pg_profiles_email ON public.profiles(email);
CREATE INDEX IF NOT EXISTS idx_pg_skills_student ON public.student_skills(student_id);
CREATE INDEX IF NOT EXISTS idx_pg_opps_cat ON public.opportunities(category);
CREATE INDEX IF NOT EXISTS idx_pg_apps_student ON public.applications(student_id);
CREATE INDEX IF NOT EXISTS idx_pg_audit_created ON public.audit_logs(created_at DESC);
