-- Yuva Bharath Supabase Row Level Security Policies (Migration 0002)

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.career_goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.task_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessment_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.verified_skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resumes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.evidence_shares ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.opportunities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_opportunities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.regional_aggregates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Helper function returning authenticated profile id from auth.uid()
CREATE OR REPLACE FUNCTION public.current_profile_id()
RETURNS TEXT
LANGUAGE SQL
STABLE
AS $$
  SELECT id FROM public.profiles WHERE auth_user_id = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.has_role(target_role TEXT)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.profile_id = public.current_profile_id()
      AND ur.role = target_role
  );
$$;

-- Owner-scoped student policies
CREATE POLICY profiles_owner_select ON public.profiles
  FOR SELECT USING (id = public.current_profile_id() OR public.has_role('admin'));

CREATE POLICY profiles_owner_update ON public.profiles
  FOR UPDATE USING (id = public.current_profile_id());

CREATE POLICY skills_owner_all ON public.student_skills
  FOR ALL USING (student_id = public.current_profile_id());

CREATE POLICY goals_owner_all ON public.career_goals
  FOR ALL USING (student_id = public.current_profile_id());

CREATE POLICY resumes_owner_all ON public.resumes
  FOR ALL USING (student_id = public.current_profile_id());

CREATE POLICY evidence_shares_owner_all ON public.evidence_shares
  FOR ALL USING (student_id = public.current_profile_id());

CREATE POLICY saved_opps_owner_all ON public.saved_opportunities
  FOR ALL USING (student_id = public.current_profile_id());

CREATE POLICY applications_owner_select ON public.applications
  FOR SELECT USING (
    student_id = public.current_profile_id()
    OR public.has_role('recruiter')
    OR public.has_role('admin')
  );

CREATE POLICY applications_student_insert ON public.applications
  FOR INSERT WITH CHECK (student_id = public.current_profile_id());

CREATE POLICY opportunities_public_approved ON public.opportunities
  FOR SELECT USING (moderation_status = 'approved' OR public.has_role('admin') OR posted_by_id = public.current_profile_id());

CREATE POLICY regional_aggregates_gov_only ON public.regional_aggregates
  FOR SELECT USING ((public.has_role('government') AND suppressed = FALSE) OR public.has_role('admin'));

CREATE POLICY audit_logs_admin_only ON public.audit_logs
  FOR SELECT USING (public.has_role('admin'));
