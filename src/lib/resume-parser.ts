import type { ExtractedResumeDraft, ResumeExtractionMethod } from "@/types/yuva";

const PROGRAMMING_LANGUAGES = [
  "JavaScript",
  "TypeScript",
  "Python",
  "Java",
  "C++",
  "C#",
  "C",
  "Go",
  "Golang",
  "Rust",
  "Kotlin",
  "Swift",
  "PHP",
  "Ruby",
  "Scala",
  "Dart",
  "R",
  "SQL",
  "MATLAB",
  "Bash",
  "Shell",
  "HTML",
  "CSS",
];

const TECHNICAL_SKILLS = [
  "React",
  "Next.js",
  "Angular",
  "Vue.js",
  "Node.js",
  "Express.js",
  "Django",
  "Flask",
  "FastAPI",
  "Spring Boot",
  "ASP.NET",
  "REST API",
  "GraphQL",
  "PostgreSQL",
  "MySQL",
  "SQLite",
  "MongoDB",
  "Redis",
  "Supabase",
  "Firebase",
  "Docker",
  "Kubernetes",
  "AWS",
  "Azure",
  "GCP",
  "Google Cloud",
  "Git",
  "GitHub",
  "GitLab",
  "CI/CD",
  "Linux",
  "Tailwind CSS",
  "Bootstrap",
  "TensorFlow",
  "PyTorch",
  "Scikit-learn",
  "Pandas",
  "NumPy",
  "Machine Learning",
  "Deep Learning",
  "Data Analysis",
  "Power BI",
  "Tableau",
  "Excel",
  "Figma",
  "Flutter",
  "React Native",
  "Android",
  "iOS",
  "Selenium",
  "Jest",
  "Cypress",
  "Cybersecurity",
  "Blockchain",
  "NLP",
  "OpenCV",
  "Kafka",
  "Microservices",
  "Agile",
  "Scrum",
  "Data Structures",
  "Algorithms",
  "OOP",
  "DBMS",
  "Operating Systems",
  "Computer Networks",
];

type SectionKey =
  | "header"
  | "summary"
  | "education"
  | "skills"
  | "projects"
  | "certifications"
  | "internships"
  | "experience"
  | "other";

const SECTION_PATTERNS: Array<[SectionKey, RegExp]> = [
  ["internships", /^(internships?|industrial training|summer training)\b/i],
  ["experience", /^(work experience|experience|employment|professional experience|career history)\b/i],
  ["education", /^(education|academic background|academic qualifications?|academics|qualifications?)\b/i],
  ["skills", /^(technical skills?|skills?|core competencies|key skills|tools?\s*&\s*technologies|technologies|programming languages)\b/i],
  ["projects", /^(projects?|academic projects?|personal projects?|key projects?|notable projects?)\b/i],
  ["certifications", /^(certifications?|certificates?|licenses?\s*&\s*certifications?|courses?\s*&\s*certifications?|online courses?)\b/i],
  ["summary", /^(summary|profile|objective|career objective|about me|professional summary)\b/i],
  ["other", /^(achievements?|awards?|honors?|publications?|languages?|interests?|hobbies?|references?|declaration|extra-?curricular|volunteer|positions? of responsibility)\b/i],
];

const DEGREE_REGEX =
  /\b(B\.?\s?Tech|M\.?\s?Tech|B\.?\s?E\.?|M\.?\s?E\.?|B\.?\s?Sc|M\.?\s?Sc|B\.?\s?Com|M\.?\s?Com|B\.?\s?A\.?|M\.?\s?A\.?|BCA|MCA|BBA|MBA|Ph\.?\s?D\.?|Diploma|Bachelor(?:'s)?(?:\s+of\s+[A-Za-z\s]+)?|Master(?:'s)?(?:\s+of\s+[A-Za-z\s]+)?|High School|Intermediate|XII|Class\s*12|12th|HSC|SSC)\b/i;

const COLLEGE_REGEX =
  /\b(university|institute|college|school|iit|nit|iiit|bits|vit|srm|academy|polytechnic|vidyapeeth|vidyalaya)\b/i;

const YEAR_RANGE_REGEX = /\b((?:19|20)\d{2})\s*(?:[-–—to]+\s*((?:19|20)\d{2}|present|current|expected))?\b/i;

const GRADE_REGEX =
  /\b(?:cgpa|gpa|percentage|percent|marks|score)\s*[:\-]?\s*(\d{1,2}(?:\.\d{1,2})?\s*(?:\/\s*\d{1,2}|%)?)|(\d{1,2}\.\d{1,2}\s*\/\s*(?:10|4)(?:\.0)?)|(\d{2}(?:\.\d{1,2})?\s*%)/i;

const DATE_RANGE_REGEX =
  /\b((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+\d{4}|\d{4})\s*[-–—to]+\s*((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+\d{4}|\d{4}|Present|Current|Ongoing)\b/i;

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function matchKeywords(text: string, dictionary: string[]): string[] {
  const found: string[] = [];
  for (const term of dictionary) {
    const escaped = escapeRegex(term);
    // Use non-alphanumeric boundaries so C++, C#, .NET, Next.js match cleanly
    const pattern = new RegExp(`(^|[^A-Za-z0-9])${escaped}([^A-Za-z0-9]|$)`, "i");
    if (pattern.test(text)) {
      // Avoid matching standalone "C" when only "C++" or "C#" appeared
      if (term === "C" && /(?:^|[^A-Za-z0-9])C(?:\+\+|#)/.test(text)) {
        const withoutCpp = text.replace(/C(?:\+\+|#)/g, "");
        if (!/(^|[^A-Za-z0-9])C([^A-Za-z0-9]|$)/.test(withoutCpp)) continue;
      }
      if (term === "R" && !/(?:^|[,;\s/|(])R(?:[,;\s/|)]|$)/.test(text)) {
        continue;
      }
      if (!found.some((f) => f.toLowerCase() === term.toLowerCase())) {
        found.push(term);
      }
    }
  }
  return found;
}

function classifyHeading(line: string): SectionKey | null {
  const cleaned = line
    .replace(/^[\s•●▪◦\-*#_=]+/, "")
    .replace(/[:\-–—_=]+$/, "")
    .trim();
  if (!cleaned || cleaned.length > 48) return null;
  // Headings rarely contain sentence punctuation or emails
  if (cleaned.includes("@") || cleaned.includes(".com") || cleaned.split(/\s+/).length > 5) {
    return null;
  }
  for (const [key, pattern] of SECTION_PATTERNS) {
    if (pattern.test(cleaned)) {
      return key;
    }
  }
  return null;
}

function detectName(headerLines: string[]): string {
  for (const rawLine of headerLines.slice(0, 6)) {
    const line = rawLine.trim();
    if (!line) continue;
    if (/@|http|linkedin|github|\+?\d[\d\s\-]{7,}|resume|curriculum\s*vitae|\bcv\b/i.test(line)) {
      continue;
    }
    const stripped = line.replace(/[^A-Za-z.\s'-]/g, "").trim();
    const words = stripped.split(/\s+/).filter(Boolean);
    if (words.length >= 1 && words.length <= 4 && stripped.length >= 3 && stripped.length <= 60) {
      if (DEGREE_REGEX.test(stripped) || COLLEGE_REGEX.test(stripped)) continue;
      return stripped;
    }
  }
  return "";
}

function parseEducationEntries(lines: string[]): ExtractedResumeDraft["education"] {
  const entries: ExtractedResumeDraft["education"] = [];
  const cleanedLines = lines.map((l) => l.replace(/^[•●▪◦\-*]\s*/, "").trim()).filter(Boolean);
  if (cleanedLines.length === 0) return entries;

  let current: { college: string; degree: string; graduationYear: string; grade: string } | null = null;

  const flush = () => {
    if (current && (current.college || current.degree || current.graduationYear)) {
      entries.push(current);
    }
    current = null;
  };

  for (const line of cleanedLines) {
    const degreeMatch = line.match(DEGREE_REGEX);
    const hasCollege = COLLEGE_REGEX.test(line);
    const yearMatch = line.match(YEAR_RANGE_REGEX);
    const gradeMatch = line.match(GRADE_REGEX);

    if (degreeMatch || hasCollege) {
      // Start a new entry when we already have both degree & college or see a new matching primary line
      if (current && ((current.degree && degreeMatch) || (current.college && hasCollege))) {
        flush();
      }
      if (!current) {
        current = { college: "", degree: "", graduationYear: "", grade: "" };
      }
      if (degreeMatch && !current.degree) {
        current.degree = line.length <= 120 ? line : degreeMatch[0];
      }
      if (hasCollege && !current.college) {
        current.college = line.replace(/\s*\|\s*.*$/, "").trim().slice(0, 140);
      }
    }

    if (current) {
      if (yearMatch && !current.graduationYear) {
        current.graduationYear = yearMatch[2] || yearMatch[1] || "";
      }
      if (gradeMatch && !current.grade) {
        current.grade = (gradeMatch[1] || gradeMatch[2] || gradeMatch[3] || "").trim();
      }
    }
  }
  flush();

  return entries;
}

function parseProjects(lines: string[]): ExtractedResumeDraft["projects"] {
  const cleaned = lines.map((l) => l.trim()).filter(Boolean);
  if (cleaned.length === 0) return [];

  const projects: ExtractedResumeDraft["projects"] = [];
  let current: { title: string; techStack: string; description: string } | null = null;

  const flush = () => {
    if (current && current.title) {
      projects.push(current);
    }
    current = null;
  };

  for (const line of cleaned) {
    const isBullet = /^[•●▪◦\-*]\s+/.test(line);
    const text = line.replace(/^[•●▪◦\-*]\s*/, "").trim();
    if (!text) continue;

    if (!isBullet && text.length <= 95 && (!current || current.description.length > 0)) {
      flush();
      const parts = text.split(/\s*[|—–]\s*/);
      const detectedStack = matchKeywords(text, [...TECHNICAL_SKILLS, ...PROGRAMMING_LANGUAGES]);
      current = {
        title: parts[0].trim(),
        techStack: parts.length > 1 ? parts.slice(1).join(", ") : detectedStack.join(", "),
        description: "",
      };
    } else if (current) {
      current.description = current.description ? `${current.description} ${text}` : text;
      if (!current.techStack) {
        const stack = matchKeywords(text, [...TECHNICAL_SKILLS, ...PROGRAMMING_LANGUAGES]);
        if (stack.length > 0) current.techStack = stack.join(", ");
      }
    }
  }
  flush();
  return projects.slice(0, 8);
}

function parseCertifications(lines: string[]): ExtractedResumeDraft["certifications"] {
  const cleaned = lines
    .map((l) => l.replace(/^[•●▪◦\-*]\s*/, "").trim())
    .filter((l) => l.length >= 3);

  return cleaned.slice(0, 10).map((line) => {
    const yearMatch = line.match(/\b((?:19|20)\d{2})\b/);
    const parts = line.split(/\s*(?:\||—|–|-\s+)\s*/);
    return {
      name: (parts[0] || line).trim(),
      issuer: parts[1] ? parts[1].replace(/\b(?:19|20)\d{2}\b/, "").trim() : "",
      year: yearMatch ? yearMatch[1] : "",
    };
  });
}

function parseExperienceEntries(
  lines: string[]
): ExtractedResumeDraft["workExperience"] {
  const cleaned = lines.map((l) => l.trim()).filter(Boolean);
  if (cleaned.length === 0) return [];

  const entries: ExtractedResumeDraft["workExperience"] = [];
  let current: { role: string; organisation: string; duration: string; highlights: string } | null = null;

  const flush = () => {
    if (current && (current.role || current.organisation)) {
      entries.push(current);
    }
    current = null;
  };

  for (const line of cleaned) {
    const isBullet = /^[•●▪◦\-*]\s+/.test(line);
    const text = line.replace(/^[•●▪◦\-*]\s*/, "").trim();
    if (!text) continue;

    const dateMatch = text.match(DATE_RANGE_REGEX);
    if (!isBullet && (dateMatch || text.includes("|") || text.includes(" at ") || !current)) {
      if (current && (current.highlights || dateMatch)) {
        flush();
      }
      if (!current) {
        const cleanWithoutDate = dateMatch ? text.replace(dateMatch[0], "").trim() : text;
        const parts = cleanWithoutDate.split(/\s*(?:\||—|–|\bat\b|,\s*)\s*/i).filter(Boolean);
        current = {
          role: parts[0] || cleanWithoutDate || text,
          organisation: parts[1] || "",
          duration: dateMatch ? dateMatch[0].trim() : "",
          highlights: "",
        };
      } else if (dateMatch && !current.duration) {
        current.duration = dateMatch[0].trim();
      }
    } else if (current) {
      if (dateMatch && !current.duration) {
        current.duration = dateMatch[0].trim();
      } else {
        current.highlights = current.highlights ? `${current.highlights} ${text}` : text;
      }
    }
  }
  flush();
  return entries.slice(0, 8);
}

/**
 * Deterministically parses extracted resume text into structured editable fields.
 * STRICT RULE: Never invents missing information — unextracted fields stay empty.
 */
export function parseResumeText(
  rawText: string,
  extractionMethod: ResumeExtractionMethod
): ExtractedResumeDraft {
  const normalized = rawText.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const lines = normalized.split("\n").map((l) => l.trim());

  const sections: Record<SectionKey, string[]> = {
    header: [],
    summary: [],
    education: [],
    skills: [],
    projects: [],
    certifications: [],
    internships: [],
    experience: [],
    other: [],
  };

  let currentSection: SectionKey = "header";
  for (const line of lines) {
    if (!line) continue;
    const heading = classifyHeading(line);
    if (heading) {
      currentSection = heading;
      continue;
    }
    sections[currentSection].push(line);
  }

  const emailMatch = normalized.match(/[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}/);
  const phoneMatch = normalized.match(/(?:\+91[\s\-]?)?[6-9]\d{4}[\s\-]?\d{5}|\+?\d[\d\s\-()]{8,16}\d/);
  const linkedinMatch = normalized.match(/(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[A-Za-z0-9\-_%]+/i);
  const githubMatch = normalized.match(/(?:https?:\/\/)?(?:www\.)?github\.com\/[A-Za-z0-9\-_]+/i);

  const headerText = sections.header.join(" ");
  let location = "";
  const locationMatch = headerText.match(
    /\b(Hyderabad|Bengaluru|Bangalore|Chennai|Mumbai|Pune|New Delhi|Delhi|Kolkata|Noida|Gurugram|Gurgaon|Jaipur|Ahmedabad|Kochi|Visakhapatnam|Vijayawada|Coimbatore|Mysuru|Indore|Bhopal|Lucknow|Nagpur|Chandigarh|Thiruvananthapuram|Bhubaneswar|India)(?:,\s*[A-Za-z\s]+)?\b/i
  );
  if (locationMatch) {
    location = locationMatch[0].trim();
  }

  const name = detectName(sections.header);
  const education = parseEducationEntries(sections.education);
  const primaryEdu = education[0];

  const skillSearchScope =
    sections.skills.length > 0 ? `${sections.skills.join(" \n ")} \n ${normalized}` : normalized;
  const programmingLanguages = matchKeywords(skillSearchScope, PROGRAMMING_LANGUAGES);
  const technicalSkills = matchKeywords(skillSearchScope, TECHNICAL_SKILLS);

  // Separate internships vs general work experience cleanly
  const explicitInternships = parseExperienceEntries(sections.internships);
  const allExperience = parseExperienceEntries(sections.experience);
  const inferredInternships = allExperience.filter((e) => /\bintern\b/i.test(e.role));
  const workExperience = allExperience.filter((e) => !/\bintern\b/i.test(e.role));
  const internships = [...explicitInternships, ...inferredInternships];

  const projects = parseProjects(sections.projects);
  const certifications = parseCertifications(sections.certifications);

  return {
    name,
    email: emailMatch ? emailMatch[0] : "",
    phone: phoneMatch ? phoneMatch[0].trim() : "",
    location,
    linkedin: linkedinMatch ? linkedinMatch[0] : "",
    github: githubMatch ? githubMatch[0] : "",
    college: primaryEdu?.college || "",
    degree: primaryEdu?.degree || "",
    graduationYear: primaryEdu?.graduationYear || "",
    education,
    technicalSkills,
    programmingLanguages,
    projects,
    certifications,
    internships,
    workExperience,
    rawText: normalized.trim(),
    extractionMethod,
  };
}
