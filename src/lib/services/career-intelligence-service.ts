import {
  evaluateOpportunityMatches,
  generateCareerGuidance,
} from "@/lib/career-engine";
import { queryAll, queryOne } from "@/lib/db";
import { listOpportunities } from "./opportunity-service";
import type { PracticeTask, SkillEntry } from "@/types/yuva";

export interface RulesBasedRecommendationResult {
  engineMode: "rules-based";
  disclaimer: string;
  careerGoal: string;
  interestArea: string;
  paths: ReturnType<typeof generateCareerGuidance>["paths"];
  recommendedTasks: ReturnType<typeof generateCareerGuidance>["taskReasons"];
  skillsToExplore: Array<{ skill: string; reason: string }>;
  roadmap: Array<{ phase: string; title: string; skill: string; status: string }>;
  matchedOpportunities: ReturnType<typeof evaluateOpportunityMatches>;
}

/**
 * Transparent rules-based recommendation service.
 * Keeps self-reported, submitted, assessed, and verified skills separate,
 * and never treats an unlisted skill as proof that a student lacks it.
 */
export async function getCareerRecommendationsForStudent(
  studentId: string,
  overrideInterest?: string
): Promise<RulesBasedRecommendationResult> {
  const goalRow = await queryOne<{ goal_title: string; interest_area: string }>(
    `SELECT goal_title, interest_area FROM career_goals
     WHERE student_id = ? AND is_active = 1 ORDER BY updated_at DESC LIMIT 1`,
    [studentId]
  );

  const careerGoal = goalRow?.goal_title || "Full-Stack Product Engineer";
  const interestArea =
    overrideInterest || goalRow?.interest_area || "Civic & Public Digital Systems";

  const skillRows = await queryAll<{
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

  const skills: SkillEntry[] = skillRows.map((r) => ({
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
    `SELECT * FROM skill_tasks
     WHERE target_student_id IS NULL OR target_student_id = ?
     ORDER BY created_at DESC`,
    [studentId]
  );

  const tasks: PracticeTask[] = taskRows.map((t) => ({
    id: t.id,
    title: t.title,
    skillTarget: t.skill_target,
    difficulty: t.difficulty,
    estimatedMinutes: t.estimated_minutes,
    description: t.description,
    deliverableHint: t.deliverable_hint,
    status: t.status,
  }));

  const opportunities = await listOpportunities();

  const guidance = generateCareerGuidance(careerGoal, interestArea, skills, tasks);
  const matchedOpportunities = evaluateOpportunityMatches(opportunities, skills, careerGoal);

  const recordedNames = new Set(skills.map((s) => s.name.toLowerCase()));
  const exploreCandidates = [
    {
      skill: "Automated Accessibility Testing",
      reason: "Frequently paired with Frontend Engineering tracks; not yet evidenced on your profile.",
    },
    {
      skill: "System Security & OWASP Fundamentals",
      reason: "Strengthens REST API and backend engineering readiness.",
    },
    {
      skill: "Docker & Container Basics",
      reason: "Useful practical skill for reproducible deployment workflows.",
    },
  ].filter((c) => !recordedNames.has(c.skill.toLowerCase()));

  const roadmap = [
    {
      phase: "Phase 1 • Career Goal & Foundations",
      title: "Frontend Accessibility & Semantic UI",
      skill: "TypeScript & React UI",
      status: skills.some((s) => s.name === "TypeScript & React UI" && s.source !== "self_reported")
        ? "Evidenced"
        : "Recommended",
    },
    {
      phase: "Phase 2 • Data & API Integrity",
      title: "Relational Modelling & REST Clients",
      skill: "SQL & Relational Modelling",
      status: skills.some((s) => s.name === "SQL & Relational Modelling" && s.source !== "self_reported")
        ? "Evidenced"
        : "Recommended",
    },
    {
      phase: "Phase 3 • Practical Verification",
      title: "Submit Task Artifacts & Rubric Review",
      skill: "Technical Documentation",
      status: skills.some((s) => s.name === "Technical Documentation" && s.source === "verified")
        ? "Verified"
        : "In Progress",
    },
  ];

  return {
    engineMode: "rules-based",
    disclaimer:
      "Recommendations are generated deterministically by server-side rules (no external AI model). Unlisted skills are suggestions to explore, not proof that a student lacks them.",
    careerGoal,
    interestArea,
    paths: guidance.paths,
    recommendedTasks: guidance.taskReasons,
    skillsToExplore: exploreCandidates,
    roadmap,
    matchedOpportunities,
  };
}
