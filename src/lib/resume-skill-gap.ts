import type {
  Opportunity,
  PersonalizedRoadmapStep,
  RecommendedCourseItem,
  RecommendedProjectItem,
  ResumeSkillGapAnalysis,
  ResumeSkillItem,
  SkillEntry,
} from "@/types/yuva";

const CAREER_GOAL_CORE_SKILLS: Array<{ match: RegExp; skills: string[] }> = [
  {
    match: /full[- ]?stack|software|web|frontend|backend/i,
    skills: [
      "TypeScript & React UI",
      "REST API Integration",
      "SQL & Relational Modelling",
      "Git",
      "Automated Accessibility Testing",
      "Docker",
      "Technical Documentation",
    ],
  },
  {
    match: /data|analytics|ml|ai|machine learning|scientist/i,
    skills: [
      "Python Data Analysis",
      "SQL & Relational Modelling",
      "Statistics",
      "Data Visualization",
      "Machine Learning",
      "Git",
      "Technical Documentation",
    ],
  },
  {
    match: /cloud|devops|security|cyber/i,
    skills: [
      "Linux",
      "Docker",
      "REST API Integration",
      "CI/CD",
      "Cybersecurity",
      "Git",
      "Technical Documentation",
    ],
  },
  {
    match: /mobile|android|flutter/i,
    skills: [
      "REST API Integration",
      "Git",
      "TypeScript & React UI",
      "SQL & Relational Modelling",
      "Technical Documentation",
    ],
  },
];

const COURSE_CATALOG: Array<{
  keywords: RegExp;
  course: Omit<RecommendedCourseItem, "skill">;
}> = [
  {
    keywords: /typescript|react|frontend|ui/i,
    course: {
      title: "Frontend & Web Application Engineering (SWAYAM Plus)",
      provider: "Ministry of Education & IIT Madras",
      url: "https://swayamplus.education.gov.in/",
      level: "Intermediate",
      costLabel: "Free to audit",
    },
  },
  {
    keywords: /sql|database|dbms|relational|postgres|mysql/i,
    course: {
      title: "Database Management Systems (NPTEL / SWAYAM)",
      provider: "IIT Kharagpur via SWAYAM",
      url: "https://swayam.gov.in/",
      level: "Intermediate",
      costLabel: "Free learning",
    },
  },
  {
    keywords: /python|data analysis|pandas|numpy|statistics|machine learning/i,
    course: {
      title: "Programming, Data Structures & Data Science with Python (NPTEL)",
      provider: "IIT Madras via NPTEL",
      url: "https://nptel.ac.in/",
      level: "Beginner",
      costLabel: "Free learning",
    },
  },
  {
    keywords: /rest api|backend|node|express|api/i,
    course: {
      title: "Modern Web APIs & Backend Systems (SWAYAM)",
      provider: "Ministry of Education — SWAYAM",
      url: "https://swayam.gov.in/",
      level: "Intermediate",
      costLabel: "Free learning",
    },
  },
  {
    keywords: /docker|cloud|devops|ci\/cd|kubernetes|linux/i,
    course: {
      title: "Cloud Computing & Container Fundamentals (SWAYAM / NPTEL)",
      provider: "IIT Kharagpur via NPTEL",
      url: "https://nptel.ac.in/",
      level: "Intermediate",
      costLabel: "Free learning",
    },
  },
  {
    keywords: /accessibility|testing|qa|selenium|jest/i,
    course: {
      title: "Software Testing & Accessible UI Practices (SWAYAM Plus)",
      provider: "Ministry of Education & IIT Madras",
      url: "https://swayamplus.education.gov.in/",
      level: "Intermediate",
      costLabel: "Free to audit",
    },
  },
  {
    keywords: /cybersecurity|security/i,
    course: {
      title: "Introduction to Cyber Security (SWAYAM)",
      provider: "Ministry of Education — SWAYAM",
      url: "https://swayam.gov.in/",
      level: "Beginner",
      costLabel: "Free learning",
    },
  },
  {
    keywords: /documentation|communication/i,
    course: {
      title: "Technical English & Engineering Documentation (NPTEL)",
      provider: "IIT Madras via NPTEL",
      url: "https://nptel.ac.in/",
      level: "Beginner",
      costLabel: "Free learning",
    },
  },
];

const PROJECT_TEMPLATES: Array<{
  keywords: RegExp;
  project: RecommendedProjectItem;
}> = [
  {
    keywords: /typescript|react|accessibility|ui/i,
    project: {
      title: "Accessible Public Services Portal UI",
      skills: ["TypeScript & React UI", "Automated Accessibility Testing"],
      difficulty: "Intermediate",
      deliverable: "Deployed web app + Lighthouse accessibility report (95+)",
      description:
        "Build a keyboard-navigable directory with ARIA landmarks, screen-reader labels, and high-contrast form validation.",
    },
  },
  {
    keywords: /sql|database|dbms|relational/i,
    project: {
      title: "Scholarship Eligibility & Cohort Analytics Schema",
      skills: ["SQL & Relational Modelling", "Technical Documentation"],
      difficulty: "Intermediate",
      deliverable: "Normalized SQL schema + ER diagram + query benchmark notes",
      description:
        "Design normalized PostgreSQL tables with indexing, foreign keys, and privacy-safe aggregate reporting queries.",
    },
  },
  {
    keywords: /python|data analysis|machine learning|statistics/i,
    project: {
      title: "District Employment & Skill Gap Analysis Notebook",
      skills: ["Python Data Analysis", "Data Visualization"],
      difficulty: "Intermediate",
      deliverable: "Jupyter notebook + clean visual insights summary",
      description:
        "Clean, analyze, and visualize open Indian education or employment datasets with reproducible notebooks.",
    },
  },
  {
    keywords: /rest api|backend|docker|ci\/cd|git/i,
    project: {
      title: "Containerized REST API with Automated Tests",
      skills: ["REST API Integration", "Docker", "Git"],
      difficulty: "Intermediate",
      deliverable: "GitHub repository + Dockerfile + OpenAPI documentation",
      description:
        "Build a typed REST API with input validation, structured error responses, Dockerfile setup, and automated integration tests.",
    },
  },
  {
    keywords: /documentation|communication/i,
    project: {
      title: "Open-Source Developer Handbook & API Spec",
      skills: ["Technical Documentation", "Git"],
      difficulty: "Beginner",
      deliverable: "Markdown docs site + error code matrix + onboarding guide",
      description:
        "Write clear setup guides, troubleshooting checklists, and architecture diagrams for an existing project.",
    },
  },
];

function normalizeSkillToken(skill: string): string {
  return skill
    .toLowerCase()
    .replace(/\((verified|assessed|self-reported|beginner|intermediate|advanced)\)/gi, "")
    .replace(/[^a-z0-9+#.\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function skillsRoughlyMatch(a: string, b: string): boolean {
  const na = normalizeSkillToken(a);
  const nb = normalizeSkillToken(b);
  if (!na || !nb) return false;
  if (na === nb) return true;

  // Token overlap for descriptive labels like "TypeScript & React UI" vs "React"
  const tokensA = na.split(" ").filter((t) => t.length >= 2);
  const tokensB = nb.split(" ").filter((t) => t.length >= 2);
  if (tokensA.length === 0 || tokensB.length === 0) return false;

  const overlap = tokensA.filter((t) =>
    tokensB.some((u) => u === t || (t.length >= 4 && u.startsWith(t)) || (u.length >= 4 && t.startsWith(u)))
  );
  return overlap.length > 0 && (overlap.length >= Math.min(tokensA.length, tokensB.length, 2) || na.includes(nb) || nb.includes(na));
}

export function analyzeResumeSkillGap(params: {
  careerGoal: string;
  resumeSkills: string[];
  resumeRawText: string;
  profileSkills: SkillEntry[];
  opportunities: Opportunity[];
  existingCompletedStepIds?: string[];
}): ResumeSkillGapAnalysis {
  const {
    careerGoal,
    resumeSkills,
    resumeRawText,
    profileSkills,
    opportunities,
    existingCompletedStepIds = [],
  } = params;

  // 1. Collect all required skills from live opportunities + career goal baseline
  const goalTokens = normalizeSkillToken(careerGoal)
    .split(" ")
    .filter((t) => t.length >= 3);

  const relevantOpps = opportunities.filter((opp) => {
    if (goalTokens.length === 0) return true;
    const hay = `${opp.title} ${opp.description} ${opp.requiredSkills.join(" ")}`.toLowerCase();
    return goalTokens.some((t) => hay.includes(t)) || opp.category === "private_job" || opp.category === "internship";
  });

  const targetPool = relevantOpps.length > 0 ? relevantOpps : opportunities;

  const demandMap = new Map<string, number>();
  for (const opp of targetPool) {
    for (const sk of opp.requiredSkills) {
      const clean = sk.trim();
      if (!clean) continue;
      demandMap.set(clean, (demandMap.get(clean) || 0) + 1);
    }
  }

  for (const entry of CAREER_GOAL_CORE_SKILLS) {
    if (entry.match.test(careerGoal)) {
      for (const sk of entry.skills) {
        if (!demandMap.has(sk)) {
          demandMap.set(sk, 1);
        }
      }
    }
  }

  // Fallback baseline if career goal is custom and opportunities lack required skills
  if (demandMap.size === 0) {
    for (const sk of ["Technical Documentation", "Git", "SQL & Relational Modelling", "Python Data Analysis"]) {
      demandMap.set(sk, 1);
    }
  }

  // 2. Clean resume skills + text matches
  const cleanResumeSkills = Array.from(
    new Set(resumeSkills.map((s) => s.replace(/\s*\([^)]*\)\s*/g, "").trim()).filter(Boolean))
  );
  const rawLower = (resumeRawText || "").toLowerCase();

  const skillsAlreadyHave: ResumeSkillItem[] = [];
  const skillsMissing: ResumeSkillItem[] = [];
  const skillsToImprove: ResumeSkillItem[] = [];

  for (const [requiredSkill, demandCount] of Array.from(demandMap.entries()).sort((a, b) => b[1] - a[1])) {
    const profileMatch = profileSkills.find((ps) => skillsRoughlyMatch(ps.name, requiredSkill));
    const resumeSkillMatch = cleanResumeSkills.find((rs) => skillsRoughlyMatch(rs, requiredSkill));
    const mentionedInRawText =
      !resumeSkillMatch &&
      normalizeSkillToken(requiredSkill)
        .split(" ")
        .filter((t) => t.length >= 3)
        .some((t) => rawLower.includes(t));

    if (profileMatch && (profileMatch.source === "verified" || profileMatch.source === "assessed")) {
      skillsAlreadyHave.push({
        skill: requiredSkill,
        source: profileMatch.source,
        matchedOpportunities: demandCount,
        reason: `${profileMatch.source === "verified" ? "Verified" : "Assessed"} on your profile${
          profileMatch.score ? ` (${profileMatch.score}/100)` : ""
        }.`,
      });
    } else if (profileMatch && profileMatch.source === "self_reported") {
      skillsAlreadyHave.push({
        skill: requiredSkill,
        source: "self_reported",
        matchedOpportunities: demandCount,
        reason: "Listed in your profile as self-reported.",
      });
      skillsToImprove.push({
        skill: requiredSkill,
        source: "self_reported",
        matchedOpportunities: demandCount,
        priority: profileMatch.level === "Beginner" || demandCount >= 3 ? "High" : "Medium",
        reason: `Currently ${profileMatch.level} (self-reported). Add a practice task or assessment to build verified evidence.`,
      });
    } else if (resumeSkillMatch || mentionedInRawText) {
      skillsAlreadyHave.push({
        skill: requiredSkill,
        source: "resume",
        matchedOpportunities: demandCount,
        reason: resumeSkillMatch
          ? `Found in your resume ("${resumeSkillMatch}").`
          : "Referenced in your extracted resume text.",
      });
      skillsToImprove.push({
        skill: requiredSkill,
        source: "resume",
        matchedOpportunities: demandCount,
        priority: demandCount >= 3 ? "High" : "Medium",
        reason: "Present on your resume, but not yet assessed or verified in Yuva Bharath.",
      });
    } else {
      skillsMissing.push({
        skill: requiredSkill,
        source: "resume",
        matchedOpportunities: demandCount,
        priority: demandCount >= 4 ? "High" : demandCount >= 2 ? "Medium" : "Foundational",
        reason: `Required by ${demandCount} relevant opportunit${demandCount === 1 ? "y" : "ies"} for "${careerGoal}" and not found in your resume or profile.`,
      });
    }
  }

  // Also include extra resume skills that aren't in demandMap so students see everything extracted
  for (const rs of cleanResumeSkills) {
    if (!skillsAlreadyHave.some((h) => skillsRoughlyMatch(h.skill, rs))) {
      skillsAlreadyHave.push({
        skill: rs,
        source: "resume",
        reason: "Extracted from your uploaded resume.",
      });
    }
  }

  // Also flag any student self-reported Beginner skills not yet covered in Skills I Should Improve
  for (const ps of profileSkills) {
    if (
      ps.source === "self_reported" &&
      !skillsToImprove.some((t) => skillsRoughlyMatch(t.skill, ps.name))
    ) {
      skillsToImprove.push({
        skill: ps.name,
        source: "self_reported",
        priority: ps.level === "Beginner" ? "Medium" : "Foundational",
        reason: `Currently ${ps.level} (self-reported). Build a practice task or complete an assessment to verify it.`,
      });
    }
  }

  const totalTarget = Math.max(demandMap.size, 1);
  const coveredTargets = Math.max(totalTarget - skillsMissing.length, 0);
  const readinessPercent = Math.round((coveredTargets / totalTarget) * 100);

  // 3. Recommended Courses (strictly matched to missing + to-improve skills, verified real URLs)
  const gapTargets = [...skillsMissing, ...skillsToImprove];
  const recommendedCourses: RecommendedCourseItem[] = [];
  const seenCourseTitles = new Set<string>();

  for (const item of gapTargets) {
    const matched = COURSE_CATALOG.find((c) => c.keywords.test(item.skill));
    if (matched && !seenCourseTitles.has(matched.course.title)) {
      seenCourseTitles.add(matched.course.title);
      recommendedCourses.push({
        skill: item.skill,
        ...matched.course,
      });
    }
  }

  // 4. Recommended Projects (strictly matched to missing + to-improve skills)
  const recommendedProjects: RecommendedProjectItem[] = [];
  const seenProjectTitles = new Set<string>();

  for (const item of gapTargets) {
    const matched = PROJECT_TEMPLATES.find((p) => p.keywords.test(item.skill));
    if (matched && !seenProjectTitles.has(matched.project.title)) {
      seenProjectTitles.add(matched.project.title);
      recommendedProjects.push(matched.project);
    }
  }

  // 5. Personalized Learning Roadmap (generated directly from missing & to-improve skills)
  const roadmapCandidates = [
    ...skillsMissing.map((m) => ({
      skill: m.skill,
      priority: m.priority || "Medium",
      kind: "learn" as const,
    })),
    ...skillsToImprove.map((t) => ({
      skill: t.skill,
      priority: t.priority || "Medium",
      kind: "verify" as const,
    })),
  ];

  const personalizedRoadmap: PersonalizedRoadmapStep[] = roadmapCandidates
    .slice(0, 8)
    .map((candidate, index) => {
      const courseMatch = COURSE_CATALOG.find((c) => c.keywords.test(candidate.skill));
      const phaseNum = index < 2 ? 1 : index < 5 ? 2 : 3;
      const phaseLabel =
        phaseNum === 1
          ? "Phase 1 • Priority Gaps"
          : phaseNum === 2
          ? "Phase 2 • Core Competency Build"
          : "Phase 3 • Evidence & Verification";
      return {
        id: `step-${normalizeSkillToken(candidate.skill).replace(/\s+/g, "-")}-${candidate.kind}`,
        phase: phaseLabel,
        skill: candidate.skill,
        priority: candidate.priority,
        estimatedWeeks: candidate.kind === "learn" ? (candidate.priority === "High" ? 2 : 1) : 1,
        actionTitle:
          candidate.kind === "learn"
            ? `Build foundational competency in ${candidate.skill}`
            : `Verify & strengthen ${candidate.skill} with hands-on proof`,
        milestone:
          candidate.kind === "learn"
            ? "Complete a focused course module and build 1 small portfolio deliverable."
            : "Submit a practice task or complete a rubric assessment to move from resume/self-reported to verified.",
        resourceUrl: courseMatch?.course.url,
      };
    });

  const validStepIds = new Set(personalizedRoadmap.map((s) => s.id));
  const completedStepIds = existingCompletedStepIds.filter((id) => validStepIds.has(id));

  return {
    analyzedAt: new Date().toISOString(),
    careerGoal,
    targetOpportunityCount: targetPool.length,
    resumeSkillsCount: cleanResumeSkills.length,
    readinessPercent,
    skillsAlreadyHave,
    skillsMissing,
    skillsToImprove,
    recommendedCourses,
    recommendedProjects,
    personalizedRoadmap,
    completedStepIds,
  };
}
