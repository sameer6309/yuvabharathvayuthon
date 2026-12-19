import { execute, newId, queryAll, queryOne } from "@/lib/db";
import type {
  AssessmentRecord,
  PracticeTask,
  PrivacyPermissions,
  ResumeData,
  SkillEntry,
  TaskSubmission,
} from "@/types/yuva";
import { ConflictError, ForbiddenError, NotFoundError } from "./errors";
import { recordAuditLog } from "./audit-service";
import { createNotification } from "./notification-service";

export async function getStudentProfile(studentId: string) {
  const profile = await queryOne<{
    id: string;
    email: string;
    name: string;
    mobile: string;
    bio: string;
    location: string;
    institution: string;
    district: string | null;
    state: string | null;
  }>(
    `SELECT id, email, name, mobile, bio, location, institution, district, state
     FROM profiles WHERE id = ?`,
    [studentId]
  );
  if (!profile) throw new NotFoundError("Student profile not found.");

  const goal = await queryOne<{ goal_title: string; interest_area: string }>(
    `SELECT goal_title, interest_area FROM career_goals
     WHERE student_id = ? AND is_active = 1 ORDER BY updated_at DESC LIMIT 1`,
    [studentId]
  );

  return {
    ...profile,
    careerGoal: goal?.goal_title || "Full-Stack Product Engineer",
    interestArea: goal?.interest_area || "Civic & Public Digital Systems",
  };
}

export async function updateStudentProfile(
  studentId: string,
  patch: {
    name?: string;
    bio?: string;
    location?: string;
    institution?: string;
    district?: string;
    state?: string;
  }
) {
  const existing = await getStudentProfile(studentId);
  await execute(
    `UPDATE profiles
     SET name = ?, bio = ?, location = ?, institution = ?, district = ?, state = ?, updated_at = datetime('now')
     WHERE id = ?`,
    [
      patch.name ?? existing.name,
      patch.bio ?? existing.bio,
      patch.location ?? existing.location,
      patch.institution ?? existing.institution,
      patch.district ?? existing.district,
      patch.state ?? existing.state,
      studentId,
    ]
  );
  return getStudentProfile(studentId);
}

export async function setStudentCareerGoal(
  studentId: string,
  goalTitle: string,
  interestArea = "Civic & Public Digital Systems"
) {
  await execute(`UPDATE career_goals SET is_active = 0 WHERE student_id = ?`, [studentId]);
  const id = newId("cg");
  await execute(
    `INSERT INTO career_goals (id, student_id, goal_title, interest_area, is_active)
     VALUES (?, ?, ?, ?, 1)`,
    [id, studentId, goalTitle, interestArea]
  );
  await recordAuditLog({
    actorId: studentId,
    actorRole: "student",
    action: "UPDATE_CAREER_GOAL",
    resource: goalTitle,
    outcome: "Allowed",
  });
  return { id, goalTitle, interestArea };
}

export async function listStudentSkills(studentId: string): Promise<SkillEntry[]> {
  const rows = await queryAll<{
    id: string;
    name: string;
    category: string;
    level: "Beginner" | "Intermediate" | "Advanced";
    source: "self_reported" | "assessed" | "verified";
    score: number | null;
    verified_by: string | null;
    assessed_date: string | null;
    evidence_title: string | null;
  }>(`SELECT * FROM student_skills WHERE student_id = ? ORDER BY created_at DESC`, [studentId]);

  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    category: r.category,
    level: r.level,
    source: r.source,
    score: r.score ?? undefined,
    verifiedBy: r.verified_by ?? undefined,
    assessedDate: r.assessed_date ?? undefined,
    evidenceTitle: r.evidence_title ?? undefined,
  }));
}

export async function addSelfReportedSkill(
  studentId: string,
  input: { name: string; category: string; level: "Beginner" | "Intermediate" | "Advanced" }
): Promise<SkillEntry> {
  const dup = await queryOne<{ id: string }>(
    `SELECT id FROM student_skills WHERE student_id = ? AND LOWER(name) = LOWER(?)`,
    [studentId, input.name]
  );
  if (dup) {
    throw new ConflictError("This skill is already recorded on your profile.");
  }

  const id = newId("sk");
  // Self-reported skills are NEVER automatically issued as verified credentials
  await execute(
    `INSERT INTO student_skills (id, student_id, name, category, level, source)
     VALUES (?, ?, ?, ?, ?, 'self_reported')`,
    [id, studentId, input.name, input.category, input.level]
  );
  return {
    id,
    name: input.name,
    category: input.category,
    level: input.level,
    source: "self_reported",
  };
}

export async function deleteSelfReportedSkill(studentId: string, skillId: string): Promise<void> {
  const row = await queryOne<{ id: string; student_id: string; source: string }>(
    `SELECT id, student_id, source FROM student_skills WHERE id = ?`,
    [skillId]
  );
  if (!row) throw new NotFoundError("Skill record not found.");
  if (row.student_id !== studentId) {
    throw new ForbiddenError("You can only remove your own skills.");
  }
  if (row.source !== "self_reported") {
    throw new ForbiddenError("Assessed or verified skill records cannot be deleted directly.");
  }
  await execute(`DELETE FROM student_skills WHERE id = ? AND student_id = ?`, [skillId, studentId]);
}

export async function listTasksAndSubmissions(studentId: string): Promise<{
  tasks: PracticeTask[];
  submissions: TaskSubmission[];
}> {
  const taskRows = await queryAll<{
    id: string;
    title: string;
    skill_target: string;
    difficulty: "Beginner" | "Intermediate" | "Advanced";
    estimated_minutes: number;
    description: string;
    deliverable_hint: string;
    status: "recommended" | "in_progress" | "submitted" | "reviewed";
  }>(
    `SELECT * FROM skill_tasks WHERE target_student_id IS NULL OR target_student_id = ? ORDER BY created_at DESC`,
    [studentId]
  );

  const subRows = await queryAll<{
    id: string;
    task_id: string;
    task_title: string;
    student_id: string;
    student_name: string;
    submission_url: string;
    notes: string;
    status: "Pending Review" | "Feedback Provided" | "Verified";
    submitted_at: string;
  }>(
    `SELECT ts.id, ts.task_id, st.title AS task_title, ts.student_id, p.name AS student_name,
            ts.submission_url, ts.notes, ts.status, ts.submitted_at
     FROM task_submissions ts
     JOIN skill_tasks st ON st.id = ts.task_id
     JOIN profiles p ON p.id = ts.student_id
     WHERE ts.student_id = ?
     ORDER BY ts.submitted_at DESC`,
    [studentId]
  );

  const submissions: TaskSubmission[] = [];
  for (const s of subRows) {
    const fb = await queryOne<{ comment: string; score: number | null }>(
      `SELECT comment, score FROM feedback WHERE target_type = 'submission' AND target_id = ? ORDER BY created_at DESC LIMIT 1`,
      [s.id]
    );
    submissions.push({
      id: s.id,
      taskId: s.task_id,
      taskTitle: s.task_title,
      studentId: s.student_id,
      studentName: s.student_name,
      submissionUrl: s.submission_url,
      notes: s.notes,
      submittedAt: s.submitted_at.slice(0, 10),
      status: s.status,
      mentorFeedback: fb?.comment,
      score: fb?.score ?? undefined,
    });
  }

  return {
    tasks: taskRows.map((t) => ({
      id: t.id,
      title: t.title,
      skillTarget: t.skill_target,
      difficulty: t.difficulty,
      estimatedMinutes: t.estimated_minutes,
      description: t.description,
      deliverableHint: t.deliverable_hint,
      status: t.status,
    })),
    submissions,
  };
}

export async function submitTaskDeliverable(
  studentId: string,
  studentName: string,
  input: { taskId: string; submissionUrl: string; notes: string }
): Promise<TaskSubmission> {
  const task = await queryOne<{ id: string; title: string }>(
    `SELECT id, title FROM skill_tasks WHERE id = ?`,
    [input.taskId]
  );
  if (!task) throw new NotFoundError("Practice task not found.");

  const subId = newId("sub");
  await execute(
    `INSERT INTO task_submissions (id, task_id, student_id, submission_url, notes, status)
     VALUES (?, ?, ?, ?, ?, 'Pending Review')`,
    [subId, task.id, studentId, input.submissionUrl, input.notes]
  );
  await execute(`UPDATE skill_tasks SET status = 'submitted' WHERE id = ?`, [task.id]);

  await createNotification({
    targetRole: "mentor",
    title: "New Task Submission for Review",
    message: `${studentName} submitted evidence for "${task.title}".`,
    type: "info",
  });

  await recordAuditLog({
    actorId: studentId,
    actorRole: "student",
    action: "SUBMIT_PRACTICE_TASK",
    resource: `${task.id} (${subId})`,
    outcome: "Allowed",
  });

  return {
    id: subId,
    taskId: task.id,
    taskTitle: task.title,
    studentId,
    studentName,
    submissionUrl: input.submissionUrl,
    notes: input.notes,
    submittedAt: new Date().toISOString().slice(0, 10),
    status: "Pending Review",
  };
}

export async function listRubricsAndAssessments(studentId: string) {
  const rubrics = await queryAll<{
    id: string;
    title: string;
    skill_area: string;
    criteria_json: string;
    max_score: number;
  }>(`SELECT id, title, skill_area, criteria_json, max_score FROM assessment_rubrics ORDER BY id`);

  const results = await queryAll<{
    id: string;
    rubric_id: string;
    title: string;
    skill_area: string;
    score: number;
    max_score: number;
    status: AssessmentRecord["status"];
    assessor: string;
    feedback_summary: string;
    appeal_reason: string | null;
    evaluated_at: string;
  }>(
    `SELECT ar.id, ar.rubric_id, r.title, r.skill_area, ar.score, ar.max_score,
            ar.status, ar.assessor, ar.feedback_summary, ar.appeal_reason, ar.evaluated_at
     FROM assessment_results ar
     JOIN assessment_rubrics r ON r.id = ar.rubric_id
     WHERE ar.student_id = ?
     ORDER BY ar.evaluated_at DESC`,
    [studentId]
  );

  return {
    rubrics: rubrics.map((rb) => ({
      id: rb.id,
      title: rb.title,
      skillArea: rb.skill_area,
      criteria: JSON.parse(rb.criteria_json || "[]") as string[],
      maxScore: rb.max_score,
    })),
    assessments: results.map((a) => ({
      id: a.id,
      rubricId: a.rubric_id,
      title: a.title,
      skillArea: a.skill_area,
      date: a.evaluated_at.slice(0, 10),
      score: a.score,
      maxScore: a.max_score,
      status: a.status,
      assessor: a.assessor,
      feedbackSummary: a.feedback_summary,
      appealReason: a.appeal_reason,
    })),
  };
}

export async function evaluatePracticalAssessment(
  studentId: string,
  input: {
    rubricId: string;
    answers: Record<string, string>;
    handsOnUrl: string;
    requestHumanReview: boolean;
  }
) {
  const rubric = await queryOne<{ id: string; title: string; skill_area: string; max_score: number }>(
    `SELECT id, title, skill_area, max_score FROM assessment_rubrics WHERE id = ?`,
    [input.rubricId]
  );
  if (!rubric) throw new NotFoundError("Assessment rubric not found.");

  let score = 45;
  if (input.answers.q1 === "aria-describedby") score += 25;
  if (input.answers.q2 === "4.5:1") score += 20;
  if (input.handsOnUrl.startsWith("https://")) score += 5;

  const feedback =
    score >= 80
      ? "Strong practical understanding of rubric fundamentals."
      : "Baseline concepts recorded; review flagged rubric criteria before retesting.";

  const id = newId("asmt");
  await execute(
    `INSERT INTO assessment_results
     (id, rubric_id, student_id, score, max_score, status, assessor, feedback_summary)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      rubric.id,
      studentId,
      score,
      rubric.max_score,
      input.requestHumanReview ? "In Progress" : "Completed",
      input.requestHumanReview ? "Pending Human Mentor Review" : "Rules-Based Rubric Check",
      feedback,
    ]
  );

  if (input.requestHumanReview) {
    await createNotification({
      targetRole: "mentor",
      title: "Human Review Requested for Assessment",
      message: `Assessment "${rubric.title}" submitted for mentor verification (${input.handsOnUrl}).`,
      type: "info",
    });
  }

  return {
    id,
    rubricId: rubric.id,
    title: rubric.title,
    skillArea: rubric.skill_area,
    score,
    maxScore: rubric.max_score,
    feedback,
    humanReviewQueued: input.requestHumanReview,
  };
}

export async function requestAssessmentRetest(studentId: string, assessmentResultId: string) {
  const row = await queryOne<{ id: string; student_id: string }>(
    `SELECT id, student_id FROM assessment_results WHERE id = ?`,
    [assessmentResultId]
  );
  if (!row) throw new NotFoundError("Assessment result not found.");
  if (row.student_id !== studentId) throw new ForbiddenError("Owner access required.");
  await execute(`UPDATE assessment_results SET status = 'Retest Requested' WHERE id = ?`, [
    assessmentResultId,
  ]);
  return { id: assessmentResultId, status: "Retest Requested" };
}

export async function submitAssessmentAppeal(
  studentId: string,
  assessmentResultId: string,
  reason: string
) {
  const row = await queryOne<{ id: string; student_id: string }>(
    `SELECT id, student_id FROM assessment_results WHERE id = ?`,
    [assessmentResultId]
  );
  if (!row) throw new NotFoundError("Assessment result not found.");
  if (row.student_id !== studentId) throw new ForbiddenError("Owner access required.");
  await execute(
    `UPDATE assessment_results SET status = 'Appeal Requested', appeal_reason = ? WHERE id = ?`,
    [reason, assessmentResultId]
  );
  await createNotification({
    targetRole: "mentor",
    title: "Assessment Appeal Submitted",
    message: `Student requested review on assessment ${assessmentResultId}.`,
    type: "warning",
  });
  return { id: assessmentResultId, status: "Appeal Requested", reason };
}

export async function getStudentResume(studentId: string): Promise<ResumeData> {
  const row = await queryOne<{
    full_name: string;
    headline: string;
    email: string;
    phone: string;
    location: string;
    linkedin: string;
    github: string;
    summary: string;
    education_json: string;
    skills_json: string;
    projects_json: string;
    experience_json: string;
    certifications_json: string;
    privacy_json: string;
  }>(`SELECT * FROM resumes WHERE student_id = ?`, [studentId]);

  if (!row) {
    const profile = await getStudentProfile(studentId);
    return {
      fullName: profile.name,
      headline: `${profile.careerGoal} Learner`,
      email: profile.email,
      phone: "",
      location: profile.location,
      linkedin: "",
      github: "",
      summary: profile.bio,
      education: [],
      skills: [],
      projects: [],
      experience: [],
      certifications: [],
      privacy: {
        showEmail: true,
        showPhone: false,
        showGrades: true,
        allowRecruiterDownload: true,
      },
    };
  }

  return {
    fullName: row.full_name,
    headline: row.headline,
    email: row.email,
    phone: row.phone,
    location: row.location,
    linkedin: row.linkedin,
    github: row.github,
    summary: row.summary,
    education: JSON.parse(row.education_json || "[]"),
    skills: JSON.parse(row.skills_json || "[]"),
    projects: JSON.parse(row.projects_json || "[]"),
    experience: JSON.parse(row.experience_json || "[]"),
    certifications: JSON.parse(row.certifications_json || "[]"),
    privacy: {
      showEmail: true,
      showPhone: false,
      showGrades: true,
      allowRecruiterDownload: true,
      ...JSON.parse(row.privacy_json || "{}"),
    },
  };
}

export async function saveStudentResume(studentId: string, resume: ResumeData): Promise<ResumeData> {
  await execute(
    `INSERT INTO resumes
     (id, student_id, full_name, headline, email, phone, location, linkedin, github, summary,
      education_json, skills_json, projects_json, experience_json, certifications_json, privacy_json, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
     ON CONFLICT(student_id) DO UPDATE SET
      full_name = excluded.full_name,
      headline = excluded.headline,
      email = excluded.email,
      phone = excluded.phone,
      location = excluded.location,
      linkedin = excluded.linkedin,
      github = excluded.github,
      summary = excluded.summary,
      education_json = excluded.education_json,
      skills_json = excluded.skills_json,
      projects_json = excluded.projects_json,
      experience_json = excluded.experience_json,
      certifications_json = excluded.certifications_json,
      privacy_json = excluded.privacy_json,
      updated_at = datetime('now')`,
    [
      newId("res"),
      studentId,
      resume.fullName,
      resume.headline,
      resume.email,
      resume.phone,
      resume.location,
      resume.linkedin,
      resume.github,
      resume.summary,
      JSON.stringify(resume.education),
      JSON.stringify(resume.skills),
      JSON.stringify(resume.projects),
      JSON.stringify(resume.experience),
      JSON.stringify(resume.certifications),
      JSON.stringify(resume.privacy),
    ]
  );
  return getStudentResume(studentId);
}

export async function getStudentPrivacy(studentId: string): Promise<PrivacyPermissions> {
  const row = await queryOne<{
    share_email: number;
    share_phone: number;
    share_location: number;
    share_academic_marks: number;
    share_self_reported_skills: number;
    share_assessed_skills: number;
    share_practice_evidence: number;
    share_resume: number;
    share_college_progress: number;
    share_mentor_progress: number;
  }>(`SELECT * FROM evidence_shares WHERE student_id = ?`, [studentId]);

  if (!row) {
    return {
      shareEmailWithRecruiters: true,
      sharePhoneWithRecruiters: false,
      shareLocationWithRecruiters: true,
      shareAcademicMarks: true,
      shareSelfReportedSkills: true,
      shareAssessedSkills: true,
      sharePracticeEvidence: true,
      shareResumeWithRecruiters: true,
      shareProgressWithCollege: true,
      shareProgressWithMentor: true,
    };
  }

  return {
    shareEmailWithRecruiters: row.share_email === 1,
    sharePhoneWithRecruiters: row.share_phone === 1,
    shareLocationWithRecruiters: row.share_location === 1,
    shareAcademicMarks: row.share_academic_marks === 1,
    shareSelfReportedSkills: row.share_self_reported_skills === 1,
    shareAssessedSkills: row.share_assessed_skills === 1,
    sharePracticeEvidence: row.share_practice_evidence === 1,
    shareResumeWithRecruiters: row.share_resume === 1,
    shareProgressWithCollege: row.share_college_progress === 1,
    shareProgressWithMentor: row.share_mentor_progress === 1,
  };
}

export async function updateStudentPrivacy(
  studentId: string,
  patch: Partial<PrivacyPermissions>
): Promise<PrivacyPermissions> {
  const current = await getStudentPrivacy(studentId);
  const next = { ...current, ...patch };
  await execute(
    `INSERT INTO evidence_shares
     (id, student_id, share_email, share_phone, share_location, share_academic_marks,
      share_self_reported_skills, share_assessed_skills, share_practice_evidence,
      share_resume, share_college_progress, share_mentor_progress, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
     ON CONFLICT(student_id) DO UPDATE SET
      share_email = excluded.share_email,
      share_phone = excluded.share_phone,
      share_location = excluded.share_location,
      share_academic_marks = excluded.share_academic_marks,
      share_self_reported_skills = excluded.share_self_reported_skills,
      share_assessed_skills = excluded.share_assessed_skills,
      share_practice_evidence = excluded.share_practice_evidence,
      share_resume = excluded.share_resume,
      share_college_progress = excluded.share_college_progress,
      share_mentor_progress = excluded.share_mentor_progress,
      updated_at = datetime('now')`,
    [
      newId("es"),
      studentId,
      next.shareEmailWithRecruiters ? 1 : 0,
      next.sharePhoneWithRecruiters ? 1 : 0,
      next.shareLocationWithRecruiters ? 1 : 0,
      next.shareAcademicMarks ? 1 : 0,
      next.shareSelfReportedSkills ? 1 : 0,
      next.shareAssessedSkills ? 1 : 0,
      next.sharePracticeEvidence ? 1 : 0,
      next.shareResumeWithRecruiters ? 1 : 0,
      next.shareProgressWithCollege ? 1 : 0,
      next.shareProgressWithMentor ? 1 : 0,
    ]
  );

  await recordAuditLog({
    actorId: studentId,
    actorRole: "student",
    action: "UPDATE_EVIDENCE_SHARES",
    resource: "evidence_shares",
    outcome: "Allowed",
  });

  return next;
}

export async function getDigitalTwinSnapshot(studentId: string) {
  const [profile, skills, taskData, assessData, resume] = await Promise.all([
    getStudentProfile(studentId),
    listStudentSkills(studentId),
    listTasksAndSubmissions(studentId),
    listRubricsAndAssessments(studentId),
    getStudentResume(studentId),
  ]);

  const verifiedTableRows = await queryAll<{
    id: string;
    skill_name: string;
    verified_by: string;
    evidence_title: string;
    score: number;
    verified_at: string;
  }>(`SELECT * FROM verified_skills WHERE student_id = ? ORDER BY verified_at DESC`, [studentId]);

  return {
    profile,
    layers: {
      selfReportedSkills: skills.filter((s) => s.source === "self_reported"),
      submittedWork: taskData.submissions.filter((s) => s.status !== "Verified"),
      assessedSkills: skills.filter((s) => s.source === "assessed"),
      verifiedEvidence: {
        verifiedSkills: skills.filter((s) => s.source === "verified"),
        verifiedSubmissions: taskData.submissions.filter((s) => s.status === "Verified"),
        credentials: verifiedTableRows,
      },
    },
    assessments: assessData.assessments,
    projects: resume.projects,
  };
}
