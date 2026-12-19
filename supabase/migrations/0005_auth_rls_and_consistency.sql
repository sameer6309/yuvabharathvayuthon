-- Yuva Bharath Auth RLS & Consistency Patch (Migration 0005)
-- Additive-only migration: never drops tables, never deletes or resets existing users.

-- 1. Ensure required auth columns exist on public.profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS auth_user_id UUID UNIQUE,
  ADD COLUMN IF NOT EXISTS password_salt TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS password_hash TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS approved BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT FALSE;

-- 2. Speed up case-insensitive email lookups during login/registration
CREATE INDEX IF NOT EXISTS profiles_email_lower_idx
  ON public.profiles (LOWER(email));

-- 3. Fix missing SELECT policy on public.user_roles (RLS was enabled in 0002 with no policy,
--    which caused non-service-role clients to read [] and default every user to 'student')
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'user_roles'
      AND policyname = 'user_roles_owner_select'
  ) THEN
    CREATE POLICY user_roles_owner_select ON public.user_roles
      FOR SELECT USING (
        profile_id = public.current_profile_id()
        OR public.has_role('admin')
      );
  END IF;
END $$;
