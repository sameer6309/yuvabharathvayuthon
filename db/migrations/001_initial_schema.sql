-- Yuva Bharath Local SQLite Schema (Migration 001)
-- Covers all 24 core domain entities + token revocation + migrations tracking

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS schema_migrations (
  version TEXT PRIMARY KEY,
  applied_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS profiles (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  mobile TEXT NOT NULL DEFAULT '',
  password_salt TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  bio TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  institution TEXT NOT NULL DEFAULT '',
  district TEXT DEFAULT NULL,
  state TEXT DEFAULT NULL,
  approved INTEGER NOT NULL DEFAULT 1,
  email_verified INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS user_roles (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('student', 'recruiter', 'organiser', 'college', 'mentor', 'government', 'admin')),
  assigned_by TEXT NOT NULL DEFAULT 'system',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(profile_id, role)
);

CREATE TABLE IF NOT EXISTS organisations (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  org_type TEXT NOT NULL,
  domain TEXT NOT NULL DEFAULT '',
  district TEXT DEFAULT NULL,
  state TEXT DEFAULT NULL,
  verification_status TEXT NOT NULL DEFAULT 'Pending' CHECK (verification_status IN ('Pending', 'Approved', 'Verified', 'Flagged')),
  verified_by TEXT DEFAULT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS student_skills (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  level TEXT NOT NULL CHECK (level IN ('Beginner', 'Intermediate', 'Advanced')),
  source TEXT NOT NULL CHECK (source IN ('self_reported', 'assessed', 'verified')),
  score INTEGER DEFAULT NULL,
  evidence_title TEXT DEFAULT NULL,
  verified_by TEXT DEFAULT NULL,
  assessed_date TEXT DEFAULT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(student_id, name)
);

CREATE TABLE IF NOT EXISTS career_goals (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  goal_title TEXT NOT NULL,
  interest_area TEXT NOT NULL DEFAULT 'Civic & Public Digital Systems',
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS skill_tasks (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  skill_target TEXT NOT NULL,
  difficulty TEXT NOT NULL CHECK (difficulty IN ('Beginner', 'Intermediate', 'Advanced')),
  estimated_minutes INTEGER NOT NULL DEFAULT 45,
  description TEXT NOT NULL,
  deliverable_hint TEXT NOT NULL,
  assigned_by_mentor_id TEXT DEFAULT NULL REFERENCES profiles(id) ON DELETE SET NULL,
  target_student_id TEXT DEFAULT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'recommended' CHECK (status IN ('recommended', 'in_progress', 'submitted', 'reviewed')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS task_submissions (
  id TEXT PRIMARY KEY,
  task_id TEXT NOT NULL REFERENCES skill_tasks(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  submission_url TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Pending Review' CHECK (status IN ('Pending Review', 'Feedback Provided', 'Verified')),
  submitted_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS assessment_rubrics (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  skill_area TEXT NOT NULL,
  criteria_json TEXT NOT NULL,
  max_score INTEGER NOT NULL DEFAULT 100,
  created_by TEXT NOT NULL DEFAULT 'system',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS assessment_results (
  id TEXT PRIMARY KEY,
  rubric_id TEXT NOT NULL REFERENCES assessment_rubrics(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  submission_id TEXT DEFAULT NULL REFERENCES task_submissions(id) ON DELETE SET NULL,
  score INTEGER NOT NULL,
  max_score INTEGER NOT NULL DEFAULT 100,
  status TEXT NOT NULL DEFAULT 'Completed' CHECK (status IN ('Completed', 'In Progress', 'Retest Requested', 'Appeal Requested')),
  assessor TEXT NOT NULL,
  reviewer_id TEXT DEFAULT NULL REFERENCES profiles(id) ON DELETE SET NULL,
  feedback_summary TEXT NOT NULL DEFAULT '',
  appeal_reason TEXT DEFAULT NULL,
  evaluated_at TEXT NOT NULL DEFAULT (datetime('now')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS verified_skills (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  skill_name TEXT NOT NULL,
  assessment_result_id TEXT DEFAULT NULL REFERENCES assessment_results(id) ON DELETE SET NULL,
  submission_id TEXT DEFAULT NULL REFERENCES task_submissions(id) ON DELETE SET NULL,
  verified_by TEXT NOT NULL,
  evidence_title TEXT NOT NULL,
  score INTEGER NOT NULL,
  verified_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(student_id, skill_name)
);

CREATE TABLE IF NOT EXISTS resumes (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL UNIQUE REFERENCES profiles(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  headline TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  linkedin TEXT NOT NULL DEFAULT '',
  github TEXT NOT NULL DEFAULT '',
  summary TEXT NOT NULL DEFAULT '',
  education_json TEXT NOT NULL DEFAULT '[]',
  skills_json TEXT NOT NULL DEFAULT '[]',
  projects_json TEXT NOT NULL DEFAULT '[]',
  experience_json TEXT NOT NULL DEFAULT '[]',
  certifications_json TEXT NOT NULL DEFAULT '[]',
  privacy_json TEXT NOT NULL DEFAULT '{}',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS evidence_shares (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL UNIQUE REFERENCES profiles(id) ON DELETE CASCADE,
  share_email INTEGER NOT NULL DEFAULT 1,
  share_phone INTEGER NOT NULL DEFAULT 0,
  share_location INTEGER NOT NULL DEFAULT 1,
  share_academic_marks INTEGER NOT NULL DEFAULT 1,
  share_self_reported_skills INTEGER NOT NULL DEFAULT 1,
  share_assessed_skills INTEGER NOT NULL DEFAULT 1,
  share_practice_evidence INTEGER NOT NULL DEFAULT 1,
  share_resume INTEGER NOT NULL DEFAULT 1,
  share_college_progress INTEGER NOT NULL DEFAULT 1,
  share_mentor_progress INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS opportunities (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'Platform Demo',
  organisation_id TEXT DEFAULT NULL REFERENCES organisations(id) ON DELETE SET NULL,
  organisation_name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('private_job', 'internship', 'government_vacancy', 'scholarship', 'competition_hackathon', 'higher_studies')),
  eligibility TEXT NOT NULL,
  location TEXT NOT NULL,
  mode TEXT NOT NULL CHECK (mode IN ('Remote', 'On-site', 'Hybrid')),
  stipend_or_terms TEXT NOT NULL DEFAULT 'Demo Data — Not specified',
  deadline TEXT DEFAULT NULL,
  destination_url TEXT NOT NULL DEFAULT '',
  required_skills_json TEXT NOT NULL DEFAULT '[]',
  description TEXT NOT NULL,
  is_demo_content INTEGER NOT NULL DEFAULT 1,
  verification_status TEXT NOT NULL DEFAULT 'demo' CHECK (verification_status IN ('demo', 'pending', 'verified')),
  moderation_status TEXT NOT NULL DEFAULT 'pending' CHECK (moderation_status IN ('approved', 'pending', 'flagged')),
  posted_by_id TEXT DEFAULT NULL REFERENCES profiles(id) ON DELETE SET NULL,
  posted_by_role TEXT NOT NULL CHECK (posted_by_role IN ('recruiter', 'organiser', 'college', 'government', 'admin')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS applications (
  id TEXT PRIMARY KEY,
  opportunity_id TEXT NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'Ready to Apply' CHECK (status IN ('Saved', 'Ready to Apply', 'Applied', 'Under Review', 'Interview', 'Selected', 'Rejected', 'Withdrawn')),
  shared_fields_json TEXT NOT NULL DEFAULT '[]',
  student_confirmed INTEGER NOT NULL DEFAULT 0,
  interview_slot TEXT DEFAULT NULL,
  recruiter_note TEXT DEFAULT NULL,
  draft_payload_json TEXT NOT NULL DEFAULT '{}',
  applied_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(opportunity_id, student_id)
);

CREATE TABLE IF NOT EXISTS saved_opportunities (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  opportunity_id TEXT NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(student_id, opportunity_id)
);

CREATE TABLE IF NOT EXISTS competitions (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  theme TEXT NOT NULL,
  mode TEXT NOT NULL CHECK (mode IN ('Online', 'Hybrid', 'In-Person')),
  deadline TEXT NOT NULL,
  team_size_limit TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Open' CHECK (status IN ('Open', 'Judging', 'Results Published', 'Draft')),
  moderation_status TEXT NOT NULL DEFAULT 'pending' CHECK (moderation_status IN ('approved', 'pending')),
  organiser_id TEXT DEFAULT NULL REFERENCES profiles(id) ON DELETE SET NULL,
  is_demo INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS teams (
  id TEXT PRIMARY KEY,
  competition_id TEXT NOT NULL REFERENCES competitions(id) ON DELETE CASCADE,
  team_name TEXT NOT NULL,
  members_json TEXT NOT NULL DEFAULT '[]',
  submission_title TEXT NOT NULL DEFAULT '',
  submission_url TEXT NOT NULL DEFAULT '',
  submission_status TEXT NOT NULL DEFAULT 'In Progress' CHECK (submission_status IN ('Submitted', 'In Progress')),
  rubric_score INTEGER DEFAULT NULL,
  rank_note TEXT DEFAULT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS mentors (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL UNIQUE REFERENCES profiles(id) ON DELETE CASCADE,
  expertise TEXT NOT NULL DEFAULT '',
  organisation TEXT NOT NULL DEFAULT '',
  max_mentees INTEGER NOT NULL DEFAULT 15,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS mentor_assignments (
  id TEXT PRIMARY KEY,
  mentor_id TEXT NOT NULL REFERENCES mentors(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  assigned_by TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Completed', 'Paused')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(mentor_id, student_id)
);

CREATE TABLE IF NOT EXISTS feedback (
  id TEXT PRIMARY KEY,
  target_type TEXT NOT NULL CHECK (target_type IN ('submission', 'assessment', 'application', 'mentoring')),
  target_id TEXT NOT NULL,
  author_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  comment TEXT NOT NULL,
  score INTEGER DEFAULT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  recipient_id TEXT DEFAULT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  target_role TEXT NOT NULL DEFAULT 'all',
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'info' CHECK (type IN ('info', 'warning', 'success')),
  is_read INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS training_programmes (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  provider TEXT NOT NULL,
  district TEXT NOT NULL,
  college_id TEXT DEFAULT NULL REFERENCES profiles(id) ON DELETE SET NULL,
  enrolled_count INTEGER NOT NULL DEFAULT 0,
  completion_rate_percent INTEGER DEFAULT NULL,
  suppressed INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Upcoming', 'Completed')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS regional_aggregates (
  id TEXT PRIMARY KEY,
  district TEXT NOT NULL,
  state TEXT NOT NULL,
  focus_sector TEXT NOT NULL,
  cohort_size INTEGER NOT NULL DEFAULT 0,
  suppressed INTEGER NOT NULL DEFAULT 1,
  assessed_readiness_avg INTEGER DEFAULT NULL,
  active_opportunities INTEGER NOT NULL DEFAULT 0,
  training_programmes INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(district, state)
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  actor_id TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  resource TEXT NOT NULL,
  outcome TEXT NOT NULL CHECK (outcome IN ('Allowed', 'Blocked', 'Flagged')),
  metadata_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS revoked_tokens (
  jti TEXT PRIMARY KEY,
  exp INTEGER NOT NULL,
  revoked_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS colleges (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  location TEXT NOT NULL DEFAULT '',
  state TEXT NOT NULL,
  district TEXT NOT NULL,
  college_type TEXT NOT NULL,
  affiliation TEXT NOT NULL DEFAULT '',
  website TEXT NOT NULL DEFAULT '',
  aliases_json TEXT NOT NULL DEFAULT '[]',
  verification_status TEXT NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('verified', 'pending', 'rejected')),
  submitted_by TEXT NOT NULL DEFAULT 'system',
  verified_by TEXT DEFAULT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(name, state, district)
);

-- Indexes for query performance
CREATE INDEX IF NOT EXISTS idx_profiles_email ON profiles(email);
CREATE INDEX IF NOT EXISTS idx_user_roles_profile ON user_roles(profile_id);
CREATE INDEX IF NOT EXISTS idx_student_skills_student ON student_skills(student_id);
CREATE INDEX IF NOT EXISTS idx_task_submissions_student ON task_submissions(student_id);
CREATE INDEX IF NOT EXISTS idx_assessment_results_student ON assessment_results(student_id);
CREATE INDEX IF NOT EXISTS idx_opportunities_category ON opportunities(category);
CREATE INDEX IF NOT EXISTS idx_opportunities_mod ON opportunities(moderation_status);
CREATE INDEX IF NOT EXISTS idx_applications_student ON applications(student_id);
CREATE INDEX IF NOT EXISTS idx_applications_opp ON applications(opportunity_id);
CREATE INDEX IF NOT EXISTS idx_notifications_recipient ON notifications(recipient_id, target_role);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_colleges_state_district ON colleges(state, district);
CREATE INDEX IF NOT EXISTS idx_colleges_status ON colleges(verification_status);
