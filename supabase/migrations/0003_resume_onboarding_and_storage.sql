-- Yuva Bharath Resume Onboarding & Private Storage (Migration 0003)
-- Extends existing public.resumes table and configures private Storage bucket with owner-only RLS.

ALTER TABLE public.resumes
  ADD COLUMN IF NOT EXISTS resume_file_path TEXT,
  ADD COLUMN IF NOT EXISTS resume_file_name TEXT,
  ADD COLUMN IF NOT EXISTS resume_mime_type TEXT,
  ADD COLUMN IF NOT EXISTS resume_file_size INTEGER,
  ADD COLUMN IF NOT EXISTS resume_storage_provider TEXT,
  ADD COLUMN IF NOT EXISTS extracted_text TEXT,
  ADD COLUMN IF NOT EXISTS extraction_method TEXT,
  ADD COLUMN IF NOT EXISTS processing_consent_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS resume_uploaded_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS analysis_json JSONB,
  ADD COLUMN IF NOT EXISTS roadmap_progress_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS analyzed_at TIMESTAMPTZ;

-- Ensure RLS remains enabled on public.resumes (owner-only access)
ALTER TABLE public.resumes ENABLE ROW LEVEL SECURITY;

-- Private Supabase Storage bucket for student resumes (public = false)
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

-- Owner-only Storage RLS policies (folder prefix must equal authenticated profile id)
DROP POLICY IF EXISTS resumes_storage_owner_select ON storage.objects;
CREATE POLICY resumes_storage_owner_select ON storage.objects
  FOR SELECT USING (
    bucket_id = 'resumes'
    AND (storage.foldername(name))[1] = public.current_profile_id()
  );

DROP POLICY IF EXISTS resumes_storage_owner_insert ON storage.objects;
CREATE POLICY resumes_storage_owner_insert ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'resumes'
    AND (storage.foldername(name))[1] = public.current_profile_id()
  );

DROP POLICY IF EXISTS resumes_storage_owner_update ON storage.objects;
CREATE POLICY resumes_storage_owner_update ON storage.objects
  FOR UPDATE USING (
    bucket_id = 'resumes'
    AND (storage.foldername(name))[1] = public.current_profile_id()
  );

DROP POLICY IF EXISTS resumes_storage_owner_delete ON storage.objects;
CREATE POLICY resumes_storage_owner_delete ON storage.objects
  FOR DELETE USING (
    bucket_id = 'resumes'
    AND (storage.foldername(name))[1] = public.current_profile_id()
  );
