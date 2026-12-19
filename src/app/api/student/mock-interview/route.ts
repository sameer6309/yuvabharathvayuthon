import { NextResponse } from "next/server";
import { z } from "zod";
import { execute, newId, queryAll } from "@/lib/db";
import { requireRole } from "@/lib/services/authz-service";
import { recordAuditLog } from "@/lib/services/audit-service";
import { handleApiError } from "@/lib/services/errors";
import { getStudentResume, listStudentSkills } from "@/lib/services/student-service";

const InterviewTypeSchema = z.enum(["HR", "Technical", "Behavioral", "Coding"]);

const GenerateSchema = z.object({
  action: z.literal("generate"),
  targetRole: z.string().trim().min(2).max(120),
  interviewType: InterviewTypeSchema,
});

const EvaluateSchema = z.object({
  action: z.literal("evaluate"),
  targetRole: z.string().trim().min(2).max(120),
  interviewType: InterviewTypeSchema,
  questions: z.array(z.string().min(1)).min(1),
  answers: z.array(z.string()),
  durationSeconds: z.number().int().min(0).max(7200).default(0),
  recordingConsent: z.boolean().default(false),
});

function buildQuestions(
  role: string,
  type: z.infer<typeof InterviewTypeSchema>,
  studentSkills: string[]
): string[] {
  const topSkill = studentSkills[0] || "your primary technical skill";
  const secondSkill = studentSkills[1] || "databases and APIs";

  if (type === "HR") {
    return [
      `Tell me about yourself and why you are pursuing the ${role} path.`,
      `What strengths from your academic projects or ${topSkill} prepare you for this role?`,
      `Describe a time you adapted quickly to feedback or changing priorities.`,
      `Where do you see yourself growing professionally over the next two years?`,
      `What motivates you to contribute to a collaborative engineering or public-impact team?`,
    ];
  }
  if (type === "Behavioral") {
    return [
      `Tell me about a challenging problem you solved while working with ${topSkill}. Use Situation, Task, Action, and Result.`,
      `Describe a time you disagreed with a teammate on a technical or project decision. How did you resolve it?`,
      `Share an example where you missed or nearly missed a deadline and how you handled communication.`,
      `Tell me about a skill you taught yourself recently to complete a project.`,
      `Describe a moment you took ownership of quality or accessibility without being asked.`,
    ];
  }
  if (type === "Coding") {
    return [
      `Explain how you would validate and sanitize user input safely for a ${role} application before storing it.`,
      `Given a list of opportunities with deadlines and skill tags, describe an efficient algorithm to rank and filter the top matches.`,
      `How would you design pagination and caching for a large API endpoint returning thousands of records?`,
      `Walk through debugging a slow query or UI re-render issue using ${secondSkill}.`,
      `Describe how you write unit tests covering happy paths, empty states, and boundary failures.`,
    ];
  }
  return [
    `Walk me through your strongest project involving ${topSkill} and the key architectural decisions you made.`,
    `How do you structure error handling and API resilience when working with ${secondSkill}?`,
    `What trade-offs do you consider between performance, security, and maintainability for a ${role}?`,
    `How do you verify that your solution is accessible, responsive, and safe for sensitive user data?`,
    `Explain one technical limitation in a past project and how you would redesign it today.`,
  ];
}

function evaluateAnswers(
  type: z.infer<typeof InterviewTypeSchema>,
  questions: string[],
  answers: string[],
  skills: string[]
) {
  const starKeywords = /\b(situation|task|action|result|outcome|impact|team|learned|resolved)\b/i;
  const techKeywords = /\b(api|database|sql|query|index|test|security|auth|validation|cache|async|error|component|state|algorithm|complexity|schema|docker|git|rest)\b/i;
  const skillRegexes = skills
    .slice(0, 12)
    .map((s) => s.replace(/\s*\([^)]*\)/g, "").trim())
    .filter((s) => s.length >= 2);

  let totalScore = 0;
  const perQuestion = questions.map((question, idx) => {
    const answer = (answers[idx] || "").trim();
    const words = answer ? answer.split(/\s+/).length : 0;

    if (!answer) {
      return {
        question,
        score: 0,
        wordCount: 0,
        strengths: [],
        improvement: "No answer provided. Aim for a clear 60–120 word structured response.",
      };
    }

    let score = 30;
    const strengths: string[] = [];
    const improvements: string[] = [];

    if (words >= 45) {
      score += 25;
      strengths.push("Good response depth");
    } else if (words >= 20) {
      score += 15;
      improvements.push("Expand your answer with a concrete example or measurable outcome.");
    } else {
      improvements.push("Answer is very brief — elaborate on your reasoning and steps taken.");
    }

    if (type === "Behavioral" || type === "HR") {
      if (starKeywords.test(answer)) {
        score += 25;
        strengths.push("Clear outcome/structure cues");
      } else {
        improvements.push("Structure responses using STAR (Situation, Task, Action, Result).");
      }
    } else {
      if (techKeywords.test(answer)) {
        score += 25;
        strengths.push("Relevant technical terminology");
      } else {
        improvements.push("Include concrete technical terms, trade-offs, or validation details.");
      }
    }

    const mentionedSkill = skillRegexes.some((sk) => answer.toLowerCase().includes(sk.toLowerCase()));
    if (mentionedSkill) {
      score += 20;
      strengths.push("Referenced your actual skill experience");
    } else {
      score += 8;
      improvements.push("Tie your explanation directly to one of your projects or demonstrated skills.");
    }

    const capped = Math.min(score, 100);
    totalScore += capped;
    return {
      question,
      score: capped,
      wordCount: words,
      strengths,
      improvement:
        improvements.join(" ") || "Strong, well-structured answer. Add metrics where possible.",
    };
  });

  const overallScore = Math.round(totalScore / Math.max(questions.length, 1));
  const answeredCount = answers.filter((a) => (a || "").trim().length > 0).length;

  return {
    evaluationMode: "transparent-rubric",
    disclaimer:
      "Scores reflect answer length, structure, and technical relevance only. No facial expression or emotion analysis is performed.",
    overallScore,
    answeredCount,
    totalQuestions: questions.length,
    communicationSummary:
      overallScore >= 75
        ? "Clear, structured responses with strong depth and relevance."
        : overallScore >= 50
        ? "Solid foundation. Add concrete examples, metrics, and clearer structure."
        : "Focus on completing each question with specific project outcomes and technical detail.",
    technicalSummary:
      type === "Technical" || type === "Coding"
        ? "Evaluated on trade-offs, technical terminology, edge cases, and practical grounding."
        : "Evaluated on relevance to the target role, clarity, and STAR reflection.",
    perQuestion,
    nextActions: [
      answeredCount < questions.length
        ? "Re-attempt unanswered questions to build consistent pacing."
        : "Practice summarizing answers crisply within 60–90 seconds.",
      "Review missing skills in Skill Gap Analysis before your next mock round.",
      "Link concrete metrics from My Projects inside your answers.",
    ],
  };
}

export async function GET() {
  try {
    const user = await requireRole(["student"], "/api/student/mock-interview");
    const rows = await queryAll<{
      id: string;
      target_role: string;
      interview_type: string;
      overall_score: number | null;
      duration_seconds: number;
      feedback_json: string;
      created_at: string;
    }>(
      `SELECT id, target_role, interview_type, overall_score, duration_seconds, feedback_json, created_at
       FROM mock_interviews WHERE student_id = ? ORDER BY created_at DESC LIMIT 10`,
      [user.id]
    );
    return NextResponse.json({
      ok: true,
      history: rows.map((r) => ({
        id: r.id,
        targetRole: r.target_role,
        interviewType: r.interview_type,
        overallScore: r.overall_score,
        durationSeconds: r.duration_seconds,
        feedback: JSON.parse(r.feedback_json || "{}"),
        createdAt: r.created_at,
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireRole(["student"], "/api/student/mock-interview");
    const json = await request.json();
    const action = json?.action;

    const [resume, skills] = await Promise.all([
      getStudentResume(user.id),
      listStudentSkills(user.id),
    ]);
    const combinedSkills = Array.from(
      new Set([
        ...skills.map((s) => s.name),
        ...resume.skills.map((s) => s.replace(/\s*\([^)]*\)/g, "").trim()),
      ].filter(Boolean))
    );

    if (action === "generate") {
      const parsed = GenerateSchema.parse(json);
      const questions = buildQuestions(parsed.targetRole, parsed.interviewType, combinedSkills);
      return NextResponse.json({ ok: true, questions });
    }

    const parsed = EvaluateSchema.parse(json);
    const feedback = evaluateAnswers(
      parsed.interviewType,
      parsed.questions,
      parsed.answers,
      combinedSkills
    );

    const id = newId("mi");
    await execute(
      `INSERT INTO mock_interviews
       (id, student_id, target_role, interview_type, questions_json, answers_json,
        feedback_json, overall_score, duration_seconds, recording_consent)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        user.id,
        parsed.targetRole,
        parsed.interviewType,
        JSON.stringify(parsed.questions),
        JSON.stringify(parsed.answers),
        JSON.stringify(feedback),
        feedback.overallScore,
        parsed.durationSeconds,
        parsed.recordingConsent ? 1 : 0,
      ]
    );

    await recordAuditLog({
      actorId: user.id,
      actorRole: "student",
      action: "MOCK_INTERVIEW_COMPLETED",
      resource: `${parsed.interviewType} (${parsed.targetRole}) score=${feedback.overallScore}`,
      outcome: "Allowed",
    });

    return NextResponse.json({ ok: true, id, feedback });
  } catch (err) {
    return handleApiError(err);
  }
}
