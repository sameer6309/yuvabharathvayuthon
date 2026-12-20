-- =============================================================================
-- Migration 0007: Permanent Domain Tables, UUID Alignment & RLS
-- - Strictly additive: ZERO DROP, TRUNCATE, DELETE, or ALTER COLUMN TYPE
-- - Preserves all 9 existing live tables (including 7 profiles + 7 user_roles rows)
-- - All user FKs use UUID referencing public.profiles(id) (= auth.users.id)
-- - Non-recursive SECURITY DEFINER role helpers prevent PostgreSQL 42P17 errors
-- - NOT executed automatically — review and run manually in Supabase SQL Editor
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. Non-recursive role helper functions (pure UUID = UUID comparisons)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.has_app_role(target_role TEXT)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE profile_id = auth.uid()
      AND role = target_role
  );
$$;

-- -----------------------------------------------------------------------------
-- 2. Safe additive columns on EXISTING live tables (never modifies existing rows)
-- -----------------------------------------------------------------------------
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS bio TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS location TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS institution TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS district TEXT,
  ADD COLUMN IF NOT EXISTS state TEXT,
  ADD COLUMN IF NOT EXISTS approved BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE public.student_skills
  ADD COLUMN IF NOT EXISTS name TEXT,
  ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'Software Engineering',
  ADD COLUMN IF NOT EXISTS level TEXT NOT NULL DEFAULT 'Beginner',
  ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'self_reported',
  ADD COLUMN IF NOT EXISTS score INTEGER,
  ADD COLUMN IF NOT EXISTS evidence_title TEXT,
  ADD COLUMN IF NOT EXISTS verified_by TEXT,
  ADD COLUMN IF NOT EXISTS assessed_date TEXT,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE public.opportunities
  ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'Official Portal',
  ADD COLUMN IF NOT EXISTS organisation_id TEXT,
  ADD COLUMN IF NOT EXISTS organisation_name TEXT,
  ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'private_job',
  ADD COLUMN IF NOT EXISTS eligibility TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS mode TEXT NOT NULL DEFAULT 'Hybrid',
  ADD COLUMN IF NOT EXISTS stipend_or_terms TEXT NOT NULL DEFAULT 'Not specified',
  ADD COLUMN IF NOT EXISTS destination_url TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS required_skills_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS is_demo_content BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS verification_status TEXT NOT NULL DEFAULT 'verified',
  ADD COLUMN IF NOT EXISTS moderation_status TEXT NOT NULL DEFAULT 'approved',
  ADD COLUMN IF NOT EXISTS posted_by_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS posted_by_role TEXT NOT NULL DEFAULT 'admin',
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE public.applications
  ADD COLUMN IF NOT EXISTS shared_fields_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS student_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS interview_slot TEXT,
  ADD COLUMN IF NOT EXISTS recruiter_note TEXT,
  ADD COLUMN IF NOT EXISTS draft_payload_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- -----------------------------------------------------------------------------
-- 3. Create missing domain tables (UUID FKs matching public.profiles(id))
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.organisations (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  org_type TEXT NOT NULL,
  domain TEXT NOT NULL DEFAULT '',
  district TEXT,
  state TEXT,
  verification_status TEXT NOT NULL DEFAULT 'Pending'
    CHECK (verification_status IN ('Pending', 'Approved', 'Verified', 'Flagged')),
  verified_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.career_goals (
  id TEXT PRIMARY KEY,
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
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
  deliverable_hint TEXT NOT NULL DEFAULT '',
  assigned_by_mentor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  target_student_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'recommended'
    CHECK (status IN ('recommended', 'in_progress', 'submitted', 'reviewed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.task_submissions (
  id TEXT PRIMARY KEY,
  task_id TEXT NOT NULL REFERENCES public.skill_tasks(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  submission_url TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Pending Review'
    CHECK (status IN ('Pending Review', 'Feedback Provided', 'Verified')),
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
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  submission_id TEXT REFERENCES public.task_submissions(id) ON DELETE SET NULL,
  score INTEGER NOT NULL,
  max_score INTEGER NOT NULL DEFAULT 100,
  status TEXT NOT NULL DEFAULT 'Completed'
    CHECK (status IN ('Completed', 'In Progress', 'Retest Requested', 'Appeal Requested')),
  assessor TEXT NOT NULL,
  reviewer_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  feedback_summary TEXT NOT NULL DEFAULT '',
  appeal_reason TEXT,
  evaluated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.verified_skills (
  id TEXT PRIMARY KEY,
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  skill_name TEXT NOT NULL,
  assessment_result_id TEXT REFERENCES public.assessment_results(id) ON DELETE SET NULL,
  submission_id TEXT REFERENCES public.task_submissions(id) ON DELETE SET NULL,
  verified_by TEXT NOT NULL,
  evidence_title TEXT NOT NULL,
  score INTEGER NOT NULL,
  verified_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (student_id, skill_name)
);

CREATE TABLE IF NOT EXISTS public.resumes (
  id TEXT PRIMARY KEY,
  student_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT '',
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
  -- Onboarding, private storage & analysis fields (from Migration 0003)
  resume_file_path TEXT,
  resume_file_name TEXT,
  resume_mime_type TEXT,
  resume_file_size INTEGER,
  resume_storage_provider TEXT,
  extracted_text TEXT,
  extraction_method TEXT,
  processing_consent_at TIMESTAMPTZ,
  onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE,
  resume_uploaded_at TIMESTAMPTZ,
  analysis_json JSONB,
  roadmap_progress_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  analyzed_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.evidence_shares (
  id TEXT PRIMARY KEY,
  student_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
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

CREATE TABLE IF NOT EXISTS public.saved_opportunities (
  id TEXT PRIMARY KEY,
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  opportunity_id UUID NOT NULL REFERENCES public.opportunities(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (student_id, opportunity_id)
);

CREATE TABLE IF NOT EXISTS public.competitions (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  theme TEXT NOT NULL,
  mode TEXT NOT NULL CHECK (mode IN ('Online', 'Hybrid', 'In-Person')),
  deadline TEXT NOT NULL,
  team_size_limit TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Open'
    CHECK (status IN ('Open', 'Judging', 'Results Published', 'Draft')),
  moderation_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (moderation_status IN ('approved', 'pending')),
  organiser_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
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
  submission_status TEXT NOT NULL DEFAULT 'In Progress'
    CHECK (submission_status IN ('Submitted', 'In Progress')),
  rubric_score INTEGER,
  rank_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.mentors (
  id TEXT PRIMARY KEY,
  profile_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  expertise TEXT NOT NULL DEFAULT '',
  organisation TEXT NOT NULL DEFAULT '',
  max_mentees INTEGER NOT NULL DEFAULT 15,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.mentor_assignments (
  id TEXT PRIMARY KEY,
  mentor_id TEXT NOT NULL REFERENCES public.mentors(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  assigned_by TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Active'
    CHECK (status IN ('Active', 'Completed', 'Paused')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (mentor_id, student_id)
);

CREATE TABLE IF NOT EXISTS public.feedback (
  id TEXT PRIMARY KEY,
  target_type TEXT NOT NULL
    CHECK (target_type IN ('submission', 'assessment', 'application', 'mentoring')),
  target_id TEXT NOT NULL,
  author_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  comment TEXT NOT NULL,
  score INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.notifications (
  id TEXT PRIMARY KEY,
  recipient_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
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
  college_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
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
  UNIQUE (district, state)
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

CREATE TABLE IF NOT EXISTS public.revoked_tokens (
  jti TEXT PRIMARY KEY,
  exp BIGINT NOT NULL,
  revoked_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.colleges (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  location TEXT NOT NULL DEFAULT '',
  state TEXT NOT NULL,
  district TEXT NOT NULL,
  college_type TEXT NOT NULL,
  affiliation TEXT NOT NULL DEFAULT '',
  website TEXT NOT NULL DEFAULT '',
  aliases_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  verification_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (verification_status IN ('verified', 'pending', 'rejected')),
  submitted_by TEXT NOT NULL DEFAULT 'system',
  verified_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (name, state, district)
);

CREATE TABLE IF NOT EXISTS public.student_portfolios (
  id TEXT PRIMARY KEY,
  student_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  slug TEXT NOT NULL UNIQUE,
  template TEXT NOT NULL DEFAULT 'modern'
    CHECK (template IN ('modern', 'minimal', 'executive')),
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  selected_project_ids_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  config_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.cover_letters (
  id TEXT PRIMARY KEY,
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  opportunity_id TEXT,
  company_name TEXT NOT NULL,
  job_role TEXT NOT NULL,
  template TEXT NOT NULL DEFAULT 'formal'
    CHECK (template IN ('formal', 'modern', 'concise')),
  job_description TEXT NOT NULL DEFAULT '',
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.mock_interviews (
  id TEXT PRIMARY KEY,
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  target_role TEXT NOT NULL,
  interview_type TEXT NOT NULL
    CHECK (interview_type IN ('HR', 'Technical', 'Behavioral', 'Coding')),
  questions_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  answers_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  feedback_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  overall_score INTEGER,
  duration_seconds INTEGER NOT NULL DEFAULT 0,
  recording_consent BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 4. Indexes for query performance
-- -----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_pg_career_goals_student ON public.career_goals (student_id);
CREATE INDEX IF NOT EXISTS idx_pg_task_submissions_student ON public.task_submissions (student_id);
CREATE INDEX IF NOT EXISTS idx_pg_assessment_results_student ON public.assessment_results (student_id);
CREATE INDEX IF NOT EXISTS idx_pg_saved_opps_student ON public.saved_opportunities (student_id);
CREATE INDEX IF NOT EXISTS idx_pg_notifications_recipient ON public.notifications (recipient_id, target_role);
CREATE INDEX IF NOT EXISTS idx_pg_audit_logs_created ON public.audit_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_pg_colleges_state_district ON public.colleges (state, district);
CREATE INDEX IF NOT EXISTS idx_pg_colleges_status ON public.colleges (verification_status);
CREATE INDEX IF NOT EXISTS idx_pg_cover_letters_student ON public.cover_letters (student_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_pg_mock_interviews_student ON public.mock_interviews (student_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_pg_opps_category ON public.opportunities (category);
CREATE INDEX IF NOT EXISTS idx_pg_opps_moderation ON public.opportunities (moderation_status);

-- -----------------------------------------------------------------------------
-- 5. Enable RLS & create owner/role-scoped policies on NEW tables ONLY
--    (Existing RLS policies on profiles & user_roles are untouched.)
-- -----------------------------------------------------------------------------
ALTER TABLE public.organisations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.career_goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skill_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.task_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessment_rubrics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessment_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.verified_skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resumes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.evidence_shares ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_opportunities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.competitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mentors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mentor_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.training_programmes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.regional_aggregates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.revoked_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.colleges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_portfolios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cover_letters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mock_interviews ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  -- Owner-only student tables
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='career_goals' AND policyname='career_goals_owner_all') THEN
    CREATE POLICY career_goals_owner_all ON public.career_goals
      FOR ALL USING (student_id = auth.uid()) WITH CHECK (student_id = auth.uid());
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='resumes' AND policyname='resumes_owner_all') THEN
    CREATE POLICY resumes_owner_all ON public.resumes
      FOR ALL USING (student_id = auth.uid()) WITH CHECK (student_id = auth.uid());
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='evidence_shares' AND policyname='evidence_shares_owner_all') THEN
    CREATE POLICY evidence_shares_owner_all ON public.evidence_shares
      FOR ALL USING (student_id = auth.uid()) WITH CHECK (student_id = auth.uid());
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='saved_opportunities' AND policyname='saved_opps_owner_all') THEN
    CREATE POLICY saved_opps_owner_all ON public.saved_opportunities
      FOR ALL USING (student_id = auth.uid()) WITH CHECK (student_id = auth.uid());
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='cover_letters' AND policyname='cover_letters_owner_all') THEN
    CREATE POLICY cover_letters_owner_all ON public.cover_letters
      FOR ALL USING (student_id = auth.uid()) WITH CHECK (student_id = auth.uid());
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='mock_interviews' AND policyname='mock_interviews_owner_all') THEN
    CREATE POLICY mock_interviews_owner_all ON public.mock_interviews
      FOR ALL USING (student_id = auth.uid()) WITH CHECK (student_id = auth.uid());
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='student_portfolios' AND policyname='portfolios_owner_all') THEN
    CREATE POLICY portfolios_owner_all ON public.student_portfolios
      FOR ALL USING (student_id = auth.uid()) WITH CHECK (student_id = auth.uid());
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='student_portfolios' AND policyname='portfolios_public_read') THEN
    CREATE POLICY portfolios_public_read ON public.student_portfolios
      FOR SELECT USING (is_published = TRUE);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='task_submissions' AND policyname='submissions_owner_or_mentor') THEN
    CREATE POLICY submissions_owner_or_mentor ON public.task_submissions
      FOR SELECT USING (student_id = auth.uid() OR public.has_app_role('mentor') OR public.has_app_role('admin'));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='task_submissions' AND policyname='submissions_owner_insert') THEN
    CREATE POLICY submissions_owner_insert ON public.task_submissions
      FOR INSERT WITH CHECK (student_id = auth.uid());
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='assessment_results' AND policyname='assessments_owner_or_staff') THEN
    CREATE POLICY assessments_owner_or_staff ON public.assessment_results
      FOR SELECT USING (student_id = auth.uid() OR public.has_app_role('mentor') OR public.has_app_role('admin'));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='verified_skills' AND policyname='verified_skills_owner_read') THEN
    CREATE POLICY verified_skills_owner_read ON public.verified_skills
      FOR SELECT USING (student_id = auth.uid() OR public.has_app_role('recruiter') OR public.has_app_role('college') OR public.has_app_role('admin'));
  END IF;

  -- Public / directory read policies
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='colleges' AND policyname='colleges_public_verified_read') THEN
    CREATE POLICY colleges_public_verified_read ON public.colleges
      FOR SELECT USING (verification_status = 'verified' OR public.has_app_role('admin'));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='assessment_rubrics' AND policyname='rubrics_auth_read') THEN
    CREATE POLICY rubrics_auth_read ON public.assessment_rubrics
      FOR SELECT USING (auth.uid() IS NOT NULL);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='skill_tasks' AND policyname='skill_tasks_read') THEN
    CREATE POLICY skill_tasks_read ON public.skill_tasks
      FOR SELECT USING (target_student_id IS NULL OR target_student_id = auth.uid() OR public.has_app_role('mentor') OR public.has_app_role('admin'));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='competitions' AND policyname='competitions_read') THEN
    CREATE POLICY competitions_read ON public.competitions
      FOR SELECT USING (moderation_status = 'approved' OR organiser_id = auth.uid() OR public.has_app_role('admin'));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='notifications' AND policyname='notifications_recipient_read') THEN
    CREATE POLICY notifications_recipient_read ON public.notifications
      FOR SELECT USING (recipient_id = auth.uid() OR target_role = 'all' OR public.has_app_role(target_role) OR public.has_app_role('admin'));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='regional_aggregates' AND policyname='regional_aggregates_gov_only') THEN
    CREATE POLICY regional_aggregates_gov_only ON public.regional_aggregates
      FOR SELECT USING ((public.has_app_role('government') AND suppressed = FALSE) OR public.has_app_role('admin'));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='audit_logs' AND policyname='audit_logs_admin_only') THEN
    CREATE POLICY audit_logs_admin_only ON public.audit_logs
      FOR SELECT USING (public.has_app_role('admin'));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='organisations' AND policyname='organisations_verified_read') THEN
    CREATE POLICY organisations_verified_read ON public.organisations
      FOR SELECT USING (verification_status IN ('Approved', 'Verified') OR public.has_app_role('admin'));
  END IF;
END $$;

-- -----------------------------------------------------------------------------
-- 6. Private Supabase Storage bucket for student resumes (public = FALSE)
-- -----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'resumes',
  'resumes',
  FALSE,
  10485760,
  ARRAY['application/pdf', 'image/jpeg', 'image/png']
)
ON CONFLICT (id) DO UPDATE SET
  public = FALSE,
  file_size_limit = 10485760,
  allowed_mime_types = ARRAY['application/pdf', 'image/jpeg', 'image/png'];

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname='resumes_storage_owner_select') THEN
    CREATE POLICY resumes_storage_owner_select ON storage.objects
      FOR SELECT USING (bucket_id = 'resumes' AND (storage.foldername(name))[1] = auth.uid()::text);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname='resumes_storage_owner_insert') THEN
    CREATE POLICY resumes_storage_owner_insert ON storage.objects
      FOR INSERT WITH CHECK (bucket_id = 'resumes' AND (storage.foldername(name))[1] = auth.uid()::text);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname='resumes_storage_owner_update') THEN
    CREATE POLICY resumes_storage_owner_update ON storage.objects
      FOR UPDATE USING (bucket_id = 'resumes' AND (storage.foldername(name))[1] = auth.uid()::text);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname='resumes_storage_owner_delete') THEN
    CREATE POLICY resumes_storage_owner_delete ON storage.objects
      FOR DELETE USING (bucket_id = 'resumes' AND (storage.foldername(name))[1] = auth.uid()::text);
  END IF;
END $$;

COMMIT;
