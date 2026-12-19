-- =============================================================================
-- Migration 0006: Minimal Safe Live Auth Alignment
-- - Matches existing public.profiles (id UUID, full_name, email, phone, education, created_at)
-- - Does NOT alter, drop, rename, truncate, or overwrite existing tables, rows, or RLS policies
-- - Does NOT reset passwords
-- - NOT executed automatically; review and run manually in Supabase SQL Editor
-- =============================================================================

BEGIN;

-- 1. Create public.user_roles only if it does not exist
--    profile_id is UUID to match public.profiles.id (which equals auth.users.id)
CREATE TABLE IF NOT EXISTS public.user_roles (
  id TEXT PRIMARY KEY,
  profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (
    role IN ('student', 'recruiter', 'organiser', 'college', 'mentor', 'government', 'admin')
  ),
  assigned_by TEXT NOT NULL DEFAULT 'system',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (profile_id, role)
);

-- 2. Helpful indexes (safe & non-destructive)
CREATE INDEX IF NOT EXISTS idx_pg_user_roles_profile_id
  ON public.user_roles (profile_id);

CREATE INDEX IF NOT EXISTS idx_pg_user_roles_role
  ON public.user_roles (role);

-- Case-insensitive email lookup index on public.profiles
-- Enforces uniqueness ONLY when zero duplicate case-insensitive emails exist
DO $$
DECLARE
  dup_emails INTEGER := 0;
BEGIN
  IF to_regclass('public.profiles_email_lower_uidx') IS NULL
     AND to_regclass('public.profiles_email_lower_idx') IS NULL THEN
    SELECT COUNT(*) INTO dup_emails
    FROM (
      SELECT LOWER(email)
      FROM public.profiles
      WHERE email IS NOT NULL
      GROUP BY LOWER(email)
      HAVING COUNT(*) > 1
    ) d;

    IF dup_emails = 0 THEN
      CREATE UNIQUE INDEX profiles_email_lower_uidx
        ON public.profiles (LOWER(email))
        WHERE email IS NOT NULL;
    ELSE
      CREATE INDEX profiles_email_lower_idx
        ON public.profiles (LOWER(email));
      RAISE NOTICE 'Found % duplicate case-insensitive email(s); created non-unique index only.', dup_emails;
    END IF;
  END IF;
END $$;

-- 3. Enable RLS on the NEW public.user_roles table ONLY
--    Existing RLS policies on public.profiles are NOT modified or dropped.
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- Non-recursive SECURITY DEFINER helper so RLS policy on user_roles never hits 42P17 recursion
CREATE OR REPLACE FUNCTION public.is_admin_user()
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
      AND role = 'admin'
  );
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'user_roles'
      AND policyname = 'user_roles_owner_select'
  ) THEN
    -- Pure UUID = UUID comparison (no uuid = text mismatch, no RLS recursion)
    CREATE POLICY user_roles_owner_select ON public.user_roles
      FOR SELECT USING (
        profile_id = auth.uid()
        OR public.is_admin_user()
      );
  END IF;
END $$;

COMMIT;

-- =============================================================================
-- Optional manual post-migration queries (read-only inspection first):
--
-- 1) Find existing profiles without a user_roles row:
--    SELECT p.id, p.email, p.full_name
--    FROM public.profiles p
--    LEFT JOIN public.user_roles ur ON ur.profile_id = p.id
--    WHERE ur.profile_id IS NULL;
--
-- 2) Safely assign a verified role to an existing profile (never overwrites):
--    INSERT INTO public.user_roles (id, profile_id, role, assigned_by)
--    VALUES ('ur-<PROFILE_UUID>-student', '<PROFILE_UUID>'::uuid, 'student', 'manual-backfill')
--    ON CONFLICT (profile_id, role) DO NOTHING;
-- =============================================================================
