import type { Opportunity, PracticeTask, SkillEntry } from "@/types/yuva";

export interface OpportunityMatchInsight {
  opportunity: Opportunity;
  matchPercent: number;
  demonstratedSkills: string[];
  skillsToExplore: string[];
  reason: string;
}

export interface CareerPathRecommendation {
  path: string;
  fitPercent: number;
  matchedEvidence: string[];
  nextFocusSkill: string;
  rationale: string;
}

export function evaluateOpportunityMatches(
  opportunities: Opportunity[],
  skills: SkillEntry[],
  careerGoal: string
): OpportunityMatchInsight[] {
  const verifiedOrAssessed = new Set(
    skills
      .filter((s) => s.source === "verified" || s.source === "assessed")
      .map((s) => s.name.toLowerCase())
  );
  const allSkillNames = new Set(skills.map((s) => s.name.toLowerCase()));

  return opportunities
    .map((opp) => {
      const demonstratedSkills: string[] = [];
      const skillsToExplore: string[] = [];

      for (const req of opp.requiredSkills) {
        const lower = req.toLowerCase();
        if (verifiedOrAssessed.has(lower)) {
          demonstratedSkills.push(req);
        } else {
          skillsToExplore.push(req);
        }
      }

      const reqCount = Math.max(1, opp.requiredSkills.length);
      const verifiedRatio = demonstratedSkills.length / reqCount;
      const selfBonus = opp.requiredSkills.some(
        (r) => allSkillNames.has(r.toLowerCase()) && !verifiedOrAssessed.has(r.toLowerCase())
      )
        ? 10
        : 0;
      const goalBonus = opp.title.toLowerCase().includes("frontend") &&
        careerGoal.toLowerCase().includes("full-stack")
        ? 12
        : opp.requiredSkills.some((r) => careerGoal.toLowerCase().includes("data") && r.toLowerCase().includes("sql"))
        ? 12
        : 5;

      const matchPercent = Math.min(96, Math.max(35, Math.round(verifiedRatio * 75 + selfBonus + goalBonus)));

      const reason =
        demonstratedSkills.length > 0
          ? `Matched because you already hold verified/assessed evidence in ${demonstratedSkills.join(
              ", "
            )}${
              skillsToExplore.length > 0
                ? `; practising ${skillsToExplore[0]} would strengthen this application.`
                : ", meeting all listed technical requirements."
            }`
          : `Recommended for goal alignment (${careerGoal}). Start with ${
              skillsToExplore[0] || "foundational practice tasks"
            } to build verified evidence.`;

      return {
        opportunity: opp,
        matchPercent,
        demonstratedSkills,
        skillsToExplore,
        reason,
      };
    })
    .sort((a, b) => b.matchPercent - a.matchPercent);
}

export function generateCareerGuidance(
  careerGoal: string,
  interestArea: string,
  skills: SkillEntry[],
  tasks: PracticeTask[]
): {
  paths: CareerPathRecommendation[];
  taskReasons: Array<{ task: PracticeTask; whyRecommended: string }>;
} {
  const verifiedNames = skills
    .filter((s) => s.source === "verified" || s.source === "assessed")
    .map((s) => s.name);

  const hasReact = verifiedNames.some((n) => n.toLowerCase().includes("react"));
  const hasSql = verifiedNames.some((n) => n.toLowerCase().includes("sql"));
  const hasApi = verifiedNames.some((n) => n.toLowerCase().includes("api"));

  const paths: CareerPathRecommendation[] = [
    {
      path: "Full-Stack Product Engineer",
      fitPercent: (hasReact ? 32 : 12) + (hasApi ? 28 : 10) + (hasSql ? 24 : 10) + (careerGoal.includes("Full-Stack") ? 8 : 0),
      matchedEvidence: verifiedNames.filter((n) =>
        ["TypeScript & React UI", "REST API Integration", "SQL & Relational Modelling"].includes(n)
      ),
      nextFocusSkill: "Automated Accessibility Testing",
      rationale: `Generated from your ${verifiedNames.length} assessed/verified skills and active goal (${careerGoal}) with focus on ${interestArea}.`,
    },
    {
      path: "Data & Governance Analyst",
      fitPercent: (hasSql ? 44 : 14) + (interestArea.includes("Data") ? 20 : 8) + 12,
      matchedEvidence: verifiedNames.filter((n) => n.includes("SQL")),
      nextFocusSkill: "Python Data Analysis (Verified Evidence)",
      rationale: `SQL schema evidence is already assessed; verifying Python data hygiene unlocks analyst roles and civic data challenges.`,
    },
    {
      path: "Civic & Accessibility UI Specialist",
      fitPercent: (hasReact ? 46 : 16) + (interestArea.includes("Civic") ? 24 : 10) + 10,
      matchedEvidence: verifiedNames.filter((n) => n.includes("React") || n.includes("API")),
      nextFocusSkill: "WCAG 2.2 Keyboard & Form Audits",
      rationale: `Your accessible health portal evidence directly supports public digital infrastructure and inclusive frontend engineering.`,
    },
  ].sort((a, b) => b.fitPercent - a.fitPercent);

  const taskReasons = tasks.map((task) => {
    const targetLower = task.skillTarget.toLowerCase();
    const existing = skills.find((s) => s.name.toLowerCase() === targetLower);
    const whyRecommended = !existing
      ? `Addresses a missing competency ("${task.skillTarget}") frequently requested in matched internship listings.`
      : existing.source === "self_reported"
      ? `Upgrades "${existing.name}" from Self-Reported to Mentor-Verified evidence on your Career Digital Twin.`
      : `Reinforces your existing "${existing.name}" evidence with applied ${task.difficulty.toLowerCase()} deliverables.`;
    return { task, whyRecommended };
  });

  return { paths, taskReasons };
}
