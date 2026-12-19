export type UserRole =
  | "student"
  | "recruiter"
  | "organiser"
  | "college"
  | "mentor"
  | "government"
  | "admin";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  organisation?: string;
  isDemo: boolean;
  district?: string;
  state?: string;
}

export type SkillSource = "self_reported" | "assessed" | "verified";

export interface SkillEntry {
  id: string;
  name: string;
  category: string;
  level: "Beginner" | "Intermediate" | "Advanced";
  score?: number;
  source: SkillSource;
  verifiedBy?: string;
  assessedDate?: string;
  evidenceTitle?: string;
}

export interface PracticeTask {
  id: string;
  title: string;
  skillTarget: string;
  difficulty: "Beginner" | "Intermediate" | "Advanced";
  estimatedMinutes: number;
  description: string;
  deliverableHint: string;
  status: "recommended" | "in_progress" | "submitted" | "reviewed";
}

export interface TaskSubmission {
  id: string;
  taskId: string;
  taskTitle: string;
  studentId: string;
  studentName: string;
  submissionUrl: string;
  notes: string;
  submittedAt: string;
  status: "Pending Review" | "Feedback Provided" | "Verified";
  mentorFeedback?: string;
  score?: number;
}

export interface AssessmentRecord {
  id: string;
  title: string;
  skillArea: string;
  date: string;
  score: number;
  maxScore: number;
  status: "Completed" | "In Progress";
  assessor: string;
}

export interface DigitalTwinTimelineItem {
  id: string;
  date: string;
  title: string;
  type: "goal" | "assessment" | "task" | "verification" | "application";
  detail: string;
}

export interface ResumeData {
  fullName: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  linkedin: string;
  github: string;
  summary: string;
  education: Array<{
    id: string;
    institution: string;
    degree: string;
    year: string;
    grade: string;
  }>;
  skills: string[];
  projects: Array<{
    id: string;
    title: string;
    techStack: string;
    description: string;
    link: string;
  }>;
  experience: Array<{
    id: string;
    role: string;
    organisation: string;
    duration: string;
    highlights: string;
  }>;
  certifications: Array<{
    id: string;
    name: string;
    issuer: string;
    year: string;
  }>;
  privacy: {
    showEmail: boolean;
    showPhone: boolean;
    showGrades: boolean;
    allowRecruiterDownload: boolean;
  };
}

export type ResumeExtractionMethod =
  | "pdfjs_text"
  | "pdfjs_tesseract_ocr"
  | "tesseract_image_ocr"
  | "manual";

export interface ResumeUploadMetadata {
  hasUploadedResume: boolean;
  fileName: string | null;
  mimeType: string | null;
  fileSize: number | null;
  storageProvider: "supabase" | "local_private" | null;
  uploadedAt: string | null;
  processingConsentAt: string | null;
  extractionMethod: ResumeExtractionMethod | null;
  extractedText: string | null;
  onboardingCompleted: boolean;
  updatedAt: string | null;
}

export interface ExtractedResumeDraft {
  name: string;
  email: string;
  phone: string;
  location: string;
  linkedin: string;
  github: string;
  college: string;
  degree: string;
  graduationYear: string;
  education: Array<{
    college: string;
    degree: string;
    graduationYear: string;
    grade: string;
  }>;
  technicalSkills: string[];
  programmingLanguages: string[];
  projects: Array<{
    title: string;
    techStack: string;
    description: string;
  }>;
  certifications: Array<{
    name: string;
    issuer: string;
    year: string;
  }>;
  internships: Array<{
    role: string;
    organisation: string;
    duration: string;
    highlights: string;
  }>;
  workExperience: Array<{
    role: string;
    organisation: string;
    duration: string;
    highlights: string;
  }>;
  rawText: string;
  extractionMethod: ResumeExtractionMethod;
}

export interface ResumeSkillItem {
  skill: string;
  source: "verified" | "assessed" | "self_reported" | "resume";
  reason: string;
  matchedOpportunities?: number;
  priority?: "High" | "Medium" | "Foundational";
}

export interface RecommendedCourseItem {
  title: string;
  provider: string;
  skill: string;
  url: string;
  level: "Beginner" | "Intermediate" | "Advanced";
  costLabel: string;
}

export interface RecommendedProjectItem {
  title: string;
  skills: string[];
  difficulty: "Beginner" | "Intermediate" | "Advanced";
  deliverable: string;
  description: string;
}

export interface PersonalizedRoadmapStep {
  id: string;
  phase: string;
  skill: string;
  priority: "High" | "Medium" | "Foundational";
  estimatedWeeks: number;
  actionTitle: string;
  milestone: string;
  resourceUrl?: string;
}

export interface ResumeSkillGapAnalysis {
  analyzedAt: string;
  careerGoal: string;
  targetOpportunityCount: number;
  resumeSkillsCount: number;
  readinessPercent: number;
  skillsAlreadyHave: ResumeSkillItem[];
  skillsMissing: ResumeSkillItem[];
  skillsToImprove: ResumeSkillItem[];
  recommendedCourses: RecommendedCourseItem[];
  recommendedProjects: RecommendedProjectItem[];
  personalizedRoadmap: PersonalizedRoadmapStep[];
  completedStepIds: string[];
}

export type OpportunityCategory =
  | "private_job"
  | "internship"
  | "government_vacancy"
  | "scholarship"
  | "competition_hackathon"
  | "higher_studies";

export interface Opportunity {
  id: string;
  title: string;
  organisation: string;
  category: OpportunityCategory;
  location: string;
  mode: "Remote" | "On-site" | "Hybrid";
  stipendOrSalary: string;
  deadline: string;
  eligibility: string;
  requiredSkills: string[];
  description: string;
  applicationUrl?: string | null;
  isDemoContent: boolean;
  moderationStatus: "approved" | "pending" | "flagged";
  postedByRole: "recruiter" | "organiser" | "college" | "government";
}

export type ApplicationStatus =
  | "Draft"
  | "Submitted (Demo)"
  | "Under Review"
  | "Shortlisted"
  | "Interview Scheduled"
  | "Withdrawn";

export interface ApplicationRecord {
  id: string;
  opportunityId: string;
  opportunityTitle: string;
  organisation: string;
  category: OpportunityCategory;
  studentId: string;
  studentName: string;
  appliedAt: string;
  status: ApplicationStatus;
  sharedFields: string[];
  interviewSlot?: string;
  recruiterNote?: string;
}

export interface DraftRecord {
  id: string;
  opportunityId: string;
  opportunityTitle: string;
  lastSavedAt: string;
  completionPercent: number;
  syncStatus: "Synced Locally" | "Offline Pending Sync" | "Recovered";
  missingFields: string[];
  inconsistencies: string[];
  expiryDate: string;
  payloadSummary: string;
}

export interface PrivacyPermissions {
  shareEmailWithRecruiters: boolean;
  sharePhoneWithRecruiters: boolean;
  shareLocationWithRecruiters: boolean;
  shareAcademicMarks: boolean;
  shareSelfReportedSkills: boolean;
  shareAssessedSkills: boolean;
  sharePracticeEvidence: boolean;
  shareResumeWithRecruiters: boolean;
  shareProgressWithCollege: boolean;
  shareProgressWithMentor: boolean;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  timestamp: string;
  type: "info" | "warning" | "success";
  read: boolean;
  targetRole: UserRole | "all";
}

export interface HackathonEvent {
  id: string;
  title: string;
  theme: string;
  mode: "Online" | "Hybrid" | "In-Person";
  deadline: string;
  teamSizeLimit: string;
  registeredCount: number;
  status: "Open" | "Judging" | "Results Published" | "Draft";
  moderationStatus: "approved" | "pending";
  isDemo: boolean;
}

export interface EventTeam {
  id: string;
  eventId: string;
  teamName: string;
  members: string[];
  submissionTitle: string;
  submissionStatus: "Submitted" | "In Progress";
  rubricScore?: number;
  rankNote?: string;
}

export interface CollegeStudentRecord {
  id: string;
  name: string;
  department: string;
  semester: string;
  readinessScore: number;
  careerGoal: string;
  assignedMentor: string;
  placementStage: "Skill Building" | "Applying" | "Interviewing" | "Offer Received";
  isDemo: boolean;
}

export interface TrainingProgramme {
  id: string;
  title: string;
  provider: string;
  district: string;
  enrolledCount: number;
  completionRatePercent: number | null;
  suppressed: boolean;
  status: "Active" | "Upcoming" | "Completed";
}

export interface MentorSession {
  id: string;
  studentId: string;
  studentName: string;
  topic: string;
  scheduledDate: string;
  status: "Scheduled" | "Completed";
  actionItem: string;
}

export interface RegionalAggregateStat {
  id: string;
  district: string;
  state: string;
  focusSector: string;
  cohortSize: number;
  suppressed: boolean;
  assessedReadinessAvg: number | null;
  activeOpportunities: number;
  trainingProgrammes: number;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actor: string;
  role: UserRole;
  action: string;
  resource: string;
  outcome: "Allowed" | "Blocked" | "Flagged";
}
