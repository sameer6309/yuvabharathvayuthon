-- Yuva Bharath Complete Career Platform Modules (Migration 0004)
-- Adds owner-scoped tables for Portfolio Generator, Cover Letter Generator, and Mock Interviews.

CREATE TABLE IF NOT EXISTS public.student_portfolios (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  slug TEXT NOT NULL UNIQUE,
  template TEXT NOT NULL DEFAULT 'modern' CHECK (template IN ('modern', 'minimal', 'executive')),
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  selected_project_ids_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  config_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.cover_letters (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  opportunity_id TEXT,
  company_name TEXT NOT NULL,
  job_role TEXT NOT NULL,
  template TEXT NOT NULL DEFAULT 'formal' CHECK (template IN ('formal', 'modern', 'concise')),
  job_description TEXT NOT NULL DEFAULT '',
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.mock_interviews (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  target_role TEXT NOT NULL,
  interview_type TEXT NOT NULL CHECK (interview_type IN ('HR', 'Technical', 'Behavioral', 'Coding')),
  questions_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  answers_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  feedback_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  overall_score INTEGER,
  duration_seconds INTEGER NOT NULL DEFAULT 0,
  recording_consent BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.student_portfolios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cover_letters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mock_interviews ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS portfolios_owner_all ON public.student_portfolios;
CREATE POLICY portfolios_owner_all ON public.student_portfolios
  FOR ALL USING (student_id = public.current_profile_id());

DROP POLICY IF EXISTS portfolios_public_read ON public.student_portfolios;
CREATE POLICY portfolios_public_read ON public.student_portfolios
  FOR SELECT USING (is_published = TRUE);

DROP POLICY IF EXISTS cover_letters_owner_all ON public.cover_letters;
CREATE POLICY cover_letters_owner_all ON public.cover_letters
  FOR ALL USING (student_id = public.current_profile_id());

DROP POLICY IF EXISTS mock_interviews_owner_all ON public.mock_interviews;
CREATE POLICY mock_interviews_owner_all ON public.mock_interviews
  FOR ALL USING (student_id = public.current_profile_id());
