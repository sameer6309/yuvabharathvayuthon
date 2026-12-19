import { execute, newId, queryAll, queryOne } from "@/lib/db";
import { updateAccountRoleInStore } from "@/lib/server-auth";
import type { UserRole } from "@/types/yuva";
import { NotFoundError } from "./errors";
import { recordAuditLog } from "./audit-service";
import { createNotification } from "./notification-service";
import { getStudentPrivacy, getStudentResume, listStudentSkills } from "./student-service";

export async function getRecruiterWorkspace(recruiterId: string) {
  const listings = await queryAll<{
    id: string;
    title: string;
    category: string;
    location: string;
    deadline: string | null;
    moderation_status: string;
  }>(
    `SELECT id, title, category, location, deadline, moderation_status
     FROM opportunities WHERE posted_by_role = 'recruiter' OR posted_by_id = ?
     ORDER BY created_at DESC`,
    [recruiterId]
  );

  const applications = await queryAll<{
    id: string;
    opportunity_id: string;
    opportunity_title: string;
    student_id: string;
    student_name: string;
    status: string;
    shared_fields_json: string;
    interview_slot: string | null;
    recruiter_note: string | null;
    applied_at: string;
  }>(
    `SELECT a.id, a.opportunity_id, o.title AS opportunity_title, a.student_id,
            p.name AS student_name, a.status, a.shared_fields_json,
            a.interview_slot, a.recruiter_note, a.applied_at
     FROM applications a
     JOIN opportunities o ON o.id = a.opportunity_id
     JOIN profiles p ON p.id = a.student_id
     ORDER BY a.updated_at DESC`
  );

  // Strict consent-filtered candidate views: never expose private fields student disabled
  const studentRows = await queryAll<{ id: string; name: string; email: string; location: string }>(
    `SELECT p.id, p.name, p.email, p.location
     FROM profiles p
     JOIN user_roles ur ON ur.profile_id = p.id
     WHERE ur.role = 'student'`
  );

  const candidates = [];
  for (const st of studentRows) {
    const [privacy, skills, resume] = await Promise.all([
      getStudentPrivacy(st.id),
      listStudentSkills(st.id),
      getStudentResume(st.id),
    ]);

    const permittedSkills = skills.filter((sk) =>
      sk.source === "self_reported" ? privacy.shareSelfReportedSkills : privacy.shareAssessedSkills
    );

    const evidenceRows = privacy.sharePracticeEvidence
      ? await queryAll<{ id: string; task_title: string; notes: string; status: string }>(
          `SELECT ts.id, st.title AS task_title, ts.notes, ts.status
           FROM task_submissions ts
           JOIN skill_tasks st ON st.id = ts.task_id
           WHERE ts.student_id = ?`,
          [st.id]
        )
      : [];

    candidates.push({
      id: st.id,
      name: st.name,
      email: privacy.shareEmailWithRecruiters ? st.email : "Hidden by Student Privacy",
      phone: privacy.sharePhoneWithRecruiters ? resume.phone : "Hidden by Student Privacy",
      location: privacy.shareLocationWithRecruiters ? st.location : "Hidden by Student Privacy",
      resumeHeadline: privacy.shareResumeWithRecruiters
        ? resume.headline
        : "Hidden by Student Privacy",
      permittedSkills,
      evidence: evidenceRows,
    });
  }

  return { listings, applications, candidates };
}

export async function getOrganiserWorkspace() {
  const competitions = await queryAll<{
    id: string;
    title: string;
    theme: string;
    mode: string;
    deadline: string;
    team_size_limit: string;
    status: string;
    moderation_status: string;
  }>(`SELECT * FROM competitions ORDER BY created_at DESC`);

  const teams = await queryAll<{
    id: string;
    competition_id: string;
    team_name: string;
    members_json: string;
    submission_title: string;
    submission_status: string;
    rubric_score: number | null;
    rank_note: string | null;
  }>(`SELECT * FROM teams ORDER BY created_at DESC`);

  return {
    competitions,
    teams: teams.map((t) => ({
      ...t,
      members: JSON.parse(t.members_json || "[]") as string[],
    })),
  };
}

export async function createCompetitionRecord(
  organiserId: string,
  input: {
    title: string;
    theme: string;
    mode: "Online" | "Hybrid" | "In-Person";
    deadline: string;
    teamSizeLimit: string;
  }
) {
  const id = newId("evt");
  await execute(
    `INSERT INTO competitions (id, title, theme, mode, deadline, team_size_limit, status, moderation_status, organiser_id, is_demo)
     VALUES (?, ?, ?, ?, ?, ?, 'Open', 'pending', ?, 1)`,
    [id, input.title, input.theme, input.mode, input.deadline, input.teamSizeLimit, organiserId]
  );
  await recordAuditLog({
    actorId: organiserId,
    actorRole: "organiser",
    action: "CREATE_COMPETITION",
    resource: id,
    outcome: "Allowed",
  });
  return { id, status: "Open", moderationStatus: "pending" };
}

export async function scoreCompetitionTeam(
  organiserId: string,
  teamId: string,
  rubricScore: number,
  rankNote: string
) {
  const existing = await queryOne<{ id: string }>(`SELECT id FROM teams WHERE id = ?`, [teamId]);
  if (!existing) throw new NotFoundError("Team not found.");
  await execute(
    `UPDATE teams SET rubric_score = ?, rank_note = ?, updated_at = datetime('now') WHERE id = ?`,
    [rubricScore, rankNote, teamId]
  );
  await recordAuditLog({
    actorId: organiserId,
    actorRole: "organiser",
    action: "SCORE_TEAM",
    resource: `${teamId} -> ${rubricScore}`,
    outcome: "Allowed",
  });
  return { teamId, rubricScore, rankNote };
}

export async function getCollegeWorkspace() {
  const students = await queryAll<{
    id: string;
    name: string;
    institution: string;
    state: string | null;
  }>(
    `SELECT p.id, p.name, p.institution, p.state
     FROM profiles p
     JOIN user_roles ur ON ur.profile_id = p.id
     WHERE ur.role = 'student'`
  );

  const assignments = await queryAll<{
    student_id: string;
    mentor_name: string;
  }>(
    `SELECT ma.student_id, p.name AS mentor_name
     FROM mentor_assignments ma
     JOIN mentors m ON m.id = ma.mentor_id
     JOIN profiles p ON p.id = m.profile_id
     WHERE ma.status = 'Active'`
  );

  const programmes = await queryAll<{
    id: string;
    title: string;
    provider: string;
    district: string;
    enrolled_count: number;
    completion_rate_percent: number | null;
    suppressed: number;
    status: string;
  }>(`SELECT * FROM training_programmes ORDER BY created_at DESC`);

  const mentors = await queryAll<{
    id: string;
    profile_id: string;
    name: string;
    expertise: string;
    organisation: string;
  }>(
    `SELECT m.id, m.profile_id, p.name, m.expertise, m.organisation
     FROM mentors m
     JOIN profiles p ON p.id = m.profile_id
     ORDER BY p.name`
  );

  return { students, assignments, programmes, mentors };
}

export async function assignMentorInCollege(
  collegeActorId: string,
  studentId: string,
  mentorId: string
) {
  const studentRow = await queryOne<{ id: string }>(`SELECT id FROM profiles WHERE id = ?`, [
    studentId,
  ]);
  if (!studentRow) throw new NotFoundError("Student profile not found.");

  let resolvedMentorId = mentorId;
  if (mentorId !== "unassigned") {
    const mentorRow = await queryOne<{ id: string }>(
      `SELECT id FROM mentors WHERE id = ? OR profile_id = ?`,
      [mentorId, mentorId]
    );
    if (!mentorRow) throw new NotFoundError("Mentor record not found.");
    resolvedMentorId = mentorRow.id;
  }

  await execute(`DELETE FROM mentor_assignments WHERE student_id = ?`, [studentId]);
  if (mentorId !== "unassigned") {
    await execute(
      `INSERT INTO mentor_assignments (id, mentor_id, student_id, assigned_by, status)
       VALUES (?, ?, ?, ?, 'Active')`,
      [newId("ma"), resolvedMentorId, studentId, collegeActorId]
    );
  }
  await recordAuditLog({
    actorId: collegeActorId,
    actorRole: "college",
    action: "ASSIGN_MENTOR",
    resource: `${studentId} -> ${resolvedMentorId}`,
    outcome: "Allowed",
  });
  return { studentId, mentorId: resolvedMentorId };
}

export async function createTrainingProgrammeRecord(
  actorId: string,
  actorRole: UserRole,
  input: { title: string; provider: string; district: string; enrolledCount: number }
) {
  const suppressed = input.enrolledCount < 5 ? 1 : 0;
  const id = newId("tp");
  await execute(
    `INSERT INTO training_programmes (id, title, provider, district, enrolled_count, completion_rate_percent, suppressed, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'Active')`,
    [id, input.title, input.provider, input.district, input.enrolledCount, suppressed ? null : 80, suppressed]
  );
  await recordAuditLog({
    actorId,
    actorRole,
    action: "CREATE_TRAINING_PROGRAMME",
    resource: `${id} (suppressed=${suppressed})`,
    outcome: "Allowed",
  });
  return { id, suppressed: suppressed === 1 };
}

export async function getMentorWorkspace(mentorProfileId: string) {
  const submissions = await queryAll<{
    id: string;
    task_id: string;
    task_title: string;
    skill_target: string;
    student_id: string;
    student_name: string;
    submission_url: string;
    notes: string;
    status: string;
    submitted_at: string;
  }>(
    `SELECT ts.id, ts.task_id, st.title AS task_title, st.skill_target, ts.student_id,
            p.name AS student_name, ts.submission_url, ts.notes, ts.status, ts.submitted_at
     FROM task_submissions ts
     JOIN skill_tasks st ON st.id = ts.task_id
     JOIN profiles p ON p.id = ts.student_id
     ORDER BY ts.submitted_at DESC`
  );

  const assigned = await queryAll<{
    student_id: string;
    student_name: string;
    institution: string;
  }>(
    `SELECT ma.student_id, p.name AS student_name, p.institution
     FROM mentor_assignments ma
     JOIN mentors m ON m.id = ma.mentor_id
     JOIN profiles p ON p.id = ma.student_id
     WHERE m.profile_id = ? AND ma.status = 'Active'`,
    [mentorProfileId]
  );

  return { submissions, assignedStudents: assigned };
}

export async function mentorAssignTask(
  mentorId: string,
  input: {
    title: string;
    skillTarget: string;
    difficulty: "Beginner" | "Intermediate" | "Advanced";
    description: string;
    targetStudentId?: string;
  }
) {
  const id = newId("task");
  await execute(
    `INSERT INTO skill_tasks
     (id, title, skill_target, difficulty, estimated_minutes, description, deliverable_hint, assigned_by_mentor_id, target_student_id, status)
     VALUES (?, ?, ?, ?, 45, ?, 'Repository or artifact URL', ?, ?, 'recommended')`,
    [
      id,
      input.title,
      input.skillTarget,
      input.difficulty,
      input.description,
      mentorId,
      input.targetStudentId || null,
    ]
  );

  await createNotification({
    recipientId: input.targetStudentId || null,
    targetRole: "student",
    title: "New Practice Task Assigned",
    message: `Mentor recommended "${input.title}" for ${input.skillTarget}.`,
    type: "info",
  });

  return { id };
}

export async function mentorReviewSubmission(
  mentorId: string,
  input: {
    submissionId: string;
    comment: string;
    score: number;
    verifySkill: boolean;
  }
) {
  const sub = await queryOne<{
    id: string;
    student_id: string;
    task_id: string;
    task_title: string;
    skill_target: string;
  }>(
    `SELECT ts.id, ts.student_id, ts.task_id, st.title AS task_title, st.skill_target
     FROM task_submissions ts
     JOIN skill_tasks st ON st.id = ts.task_id
     WHERE ts.id = ?`,
    [input.submissionId]
  );
  if (!sub) throw new NotFoundError("Submission not found.");

  const nextStatus = input.verifySkill ? "Verified" : "Feedback Provided";
  await execute(
    `UPDATE task_submissions SET status = ?, updated_at = datetime('now') WHERE id = ?`,
    [nextStatus, sub.id]
  );
  await execute(
    `INSERT INTO feedback (id, target_type, target_id, author_id, student_id, comment, score)
     VALUES (?, 'submission', ?, ?, ?, ?, ?)`,
    [newId("fb"), sub.id, mentorId, sub.student_id, input.comment, input.score]
  );

  if (input.verifySkill) {
    await execute(
      `INSERT INTO verified_skills (id, student_id, skill_name, submission_id, verified_by, evidence_title, score)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(student_id, skill_name) DO UPDATE SET
        submission_id = excluded.submission_id,
        verified_by = excluded.verified_by,
        evidence_title = excluded.evidence_title,
        score = excluded.score,
        verified_at = datetime('now')`,
      [newId("vs"), sub.student_id, sub.skill_target, sub.id, "Mentor Review", sub.task_title, input.score]
    );

    await execute(
      `INSERT INTO student_skills (id, student_id, name, category, level, source, score, evidence_title, verified_by, assessed_date)
       VALUES (?, ?, ?, 'Verified Practice', 'Intermediate', 'verified', ?, ?, 'Mentor Review', date('now'))
       ON CONFLICT(student_id, name) DO UPDATE SET
        source = 'verified',
        score = excluded.score,
        evidence_title = excluded.evidence_title,
        verified_by = excluded.verified_by,
        assessed_date = excluded.assessed_date,
        updated_at = datetime('now')`,
      [newId("sk"), sub.student_id, sub.skill_target, input.score, sub.task_title]
    );
  }

  await createNotification({
    recipientId: sub.student_id,
    targetRole: "student",
    title: input.verifySkill ? "Practice Evidence Verified" : "Mentor Feedback Received",
    message: `Mentor reviewed "${sub.task_title}" (${input.score}/100).`,
    type: "success",
  });

  await recordAuditLog({
    actorId: mentorId,
    actorRole: "mentor",
    action: input.verifySkill ? "VERIFY_SUBMISSION_SKILL" : "PROVIDE_SUBMISSION_FEEDBACK",
    resource: sub.id,
    outcome: "Allowed",
  });

  return { submissionId: sub.id, status: nextStatus, verified: input.verifySkill };
}

export async function getGovernmentRegionalReport(actorId: string) {
  const rows = await queryAll<{
    id: string;
    district: string;
    state: string;
    focus_sector: string;
    cohort_size: number;
    suppressed: number;
    assessed_readiness_avg: number | null;
    active_opportunities: number;
    training_programmes: number;
  }>(`SELECT * FROM regional_aggregates ORDER BY district`);

  // Strictly suppress small cohorts (< 5) so identifiable data is never exposed
  const districts = rows.map((r) => {
    const isSuppressed = r.suppressed === 1 || r.cohort_size < 5;
    return {
      id: r.id,
      district: r.district,
      state: r.state,
      focusSector: r.focus_sector,
      cohortSize: isSuppressed ? null : r.cohort_size,
      suppressed: isSuppressed,
      assessedReadinessAvg: isSuppressed ? null : r.assessed_readiness_avg,
      statusLabel: isSuppressed ? "Insufficient assessed evidence" : "Aggregated Cohort",
      activeOpportunities: r.active_opportunities,
      trainingProgrammes: r.training_programmes,
    };
  });

  const programmes = await queryAll<{
    id: string;
    title: string;
    provider: string;
    district: string;
    enrolled_count: number;
    completion_rate_percent: number | null;
    suppressed: number;
    status: string;
  }>(`SELECT * FROM training_programmes ORDER BY created_at DESC`);

  await recordAuditLog({
    actorId,
    actorRole: "government",
    action: "VIEW_REGIONAL_AGGREGATES",
    resource: `${districts.length} districts (small-group suppressed)`,
    outcome: "Allowed",
  });

  return {
    districts,
    trainingProgrammes: programmes.map((tp) => ({
      ...tp,
      suppressed: tp.suppressed === 1 || tp.enrolled_count < 5,
      completionRatePercent:
        tp.suppressed === 1 || tp.enrolled_count < 5 ? null : tp.completion_rate_percent,
    })),
  };
}

export async function getAdminWorkspace() {
  const users = await queryAll<{
    id: string;
    email: string;
    name: string;
    institution: string;
    approved: number;
    role: UserRole;
  }>(
    `SELECT p.id, p.email, p.name, p.institution, p.approved, ur.role
     FROM profiles p
     JOIN user_roles ur ON ur.profile_id = p.id
     ORDER BY p.created_at DESC`
  );

  const organisations = await queryAll<{
    id: string;
    name: string;
    org_type: string;
    domain: string;
    verification_status: string;
  }>(`SELECT id, name, org_type, domain, verification_status FROM organisations ORDER BY created_at DESC`);

  const colleges = await queryAll<{
    id: string;
    name: string;
    state: string;
    district: string;
    college_type: string;
    affiliation: string;
    website: string;
    verification_status: "verified" | "pending" | "rejected";
    submitted_by: string;
  }>(
    `SELECT id, name, state, district, college_type, affiliation, website, verification_status, submitted_by
     FROM colleges
     ORDER BY CASE WHEN verification_status = 'pending' THEN 0 ELSE 1 END, name ASC`
  );

  const auditLogs = await queryAll<{
    id: string;
    actor_id: string;
    actor_role: UserRole;
    action: string;
    resource: string;
    outcome: string;
    created_at: string;
  }>(`SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 100`);

  return { users, organisations, colleges, auditLogs };
}

export async function adminAssignUserRole(
  adminId: string,
  targetProfileId: string,
  newRole: UserRole
) {
  const target = await queryOne<{ id: string }>(`SELECT id FROM profiles WHERE id = ?`, [
    targetProfileId,
  ]);
  if (!target) throw new NotFoundError("Target user profile not found.");

  await execute(`DELETE FROM user_roles WHERE profile_id = ?`, [targetProfileId]);
  await execute(
    `INSERT INTO user_roles (id, profile_id, role, assigned_by) VALUES (?, ?, ?, ?)`,
    [newId("ur"), targetProfileId, newRole, adminId]
  );
  updateAccountRoleInStore(targetProfileId, newRole);
  await recordAuditLog({
    actorId: adminId,
    actorRole: "admin",
    action: "ADMIN_ROLE_APPROVAL",
    resource: `${targetProfileId} -> ${newRole}`,
    outcome: "Allowed",
  });
  return { profileId: targetProfileId, role: newRole };
}

export async function adminVerifyOrganisation(
  adminId: string,
  orgId: string,
  status: "Approved" | "Verified" | "Flagged"
) {
  const org = await queryOne<{ id: string }>(`SELECT id FROM organisations WHERE id = ?`, [orgId]);
  if (!org) throw new NotFoundError("Organisation not found.");
  await execute(
    `UPDATE organisations SET verification_status = ?, verified_by = ?, updated_at = datetime('now') WHERE id = ?`,
    [status, adminId, orgId]
  );
  await recordAuditLog({
    actorId: adminId,
    actorRole: "admin",
    action: "ORGANISATION_VERIFICATION",
    resource: `${orgId} -> ${status}`,
    outcome: status === "Flagged" ? "Flagged" : "Allowed",
  });
  return { orgId, status };
}

export async function adminVerifyCollege(
  adminId: string,
  collegeId: string,
  status: "verified" | "rejected" | "pending"
) {
  const col = await queryOne<{ id: string; name: string }>(`SELECT id, name FROM colleges WHERE id = ?`, [
    collegeId,
  ]);
  if (!col) throw new NotFoundError("College directory record not found.");

  await execute(
    `UPDATE colleges SET verification_status = ?, verified_by = ?, updated_at = datetime('now') WHERE id = ?`,
    [status, adminId, collegeId]
  );
  await recordAuditLog({
    actorId: adminId,
    actorRole: "admin",
    action: "COLLEGE_DIRECTORY_VERIFICATION",
    resource: `${col.name} (${collegeId}) -> ${status}`,
    outcome: status === "rejected" ? "Flagged" : "Allowed",
  });
  return { collegeId, verificationStatus: status };
}

export async function adminModerateOpportunity(
  adminId: string,
  opportunityId: string,
  moderationStatus: "approved" | "flagged"
) {
  const opp = await queryOne<{ id: string }>(`SELECT id FROM opportunities WHERE id = ?`, [
    opportunityId,
  ]);
  if (!opp) throw new NotFoundError("Opportunity not found.");
  await execute(
    `UPDATE opportunities SET moderation_status = ?, updated_at = datetime('now') WHERE id = ?`,
    [moderationStatus, opportunityId]
  );
  await recordAuditLog({
    actorId: adminId,
    actorRole: "admin",
    action: "MODERATE_OPPORTUNITY",
    resource: `${opportunityId} -> ${moderationStatus}`,
    outcome: moderationStatus === "flagged" ? "Flagged" : "Allowed",
  });
  return { opportunityId, moderationStatus };
}

export async function adminModerateCompetition(
  adminId: string,
  competitionId: string,
  moderationStatus: "approved" | "pending"
) {
  const comp = await queryOne<{ id: string }>(`SELECT id FROM competitions WHERE id = ?`, [
    competitionId,
  ]);
  if (!comp) throw new NotFoundError("Competition not found.");
  await execute(
    `UPDATE competitions SET moderation_status = ?, updated_at = datetime('now') WHERE id = ?`,
    [moderationStatus, competitionId]
  );
  await recordAuditLog({
    actorId: adminId,
    actorRole: "admin",
    action: "MODERATE_COMPETITION",
    resource: `${competitionId} -> ${moderationStatus}`,
    outcome: "Allowed",
  });
  return { competitionId, moderationStatus };
}
