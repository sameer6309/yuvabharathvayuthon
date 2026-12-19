"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  INITIAL_APPLICATIONS,
  INITIAL_ASSESSMENTS,
  INITIAL_AUDIT_LOGS,
  INITIAL_COLLEGE_STUDENTS,
  INITIAL_DRAFTS,
  INITIAL_EVENTS,
  INITIAL_MENTOR_SESSIONS,
  INITIAL_NOTIFICATIONS,
  INITIAL_OPPORTUNITIES,
  INITIAL_PRACTICE_TASKS,
  INITIAL_PRIVACY,
  INITIAL_REGIONAL_STATS,
  INITIAL_RESUME,
  INITIAL_SKILLS,
  INITIAL_SUBMISSIONS,
  INITIAL_TEAMS,
  INITIAL_TIMELINE,
  INITIAL_TRAINING_PROGRAMMES,
} from "@/lib/demo-data";
import { apiRequest, fetchSession, logoutRequest } from "@/lib/api-client";
import type {
  ApplicationRecord,
  ApplicationStatus,
  AssessmentRecord,
  AuditLogEntry,
  AuthUser,
  CollegeStudentRecord,
  DigitalTwinTimelineItem,
  DraftRecord,
  EventTeam,
  HackathonEvent,
  MentorSession,
  NotificationItem,
  Opportunity,
  PracticeTask,
  PrivacyPermissions,
  RegionalAggregateStat,
  ResumeData,
  ResumeUploadMetadata,
  SkillEntry,
  TaskSubmission,
  TrainingProgramme,
  UserRole,
} from "@/types/yuva";

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant: "success" | "error" | "warning" | "info";
}

interface YuvaContextValue {
  user: AuthUser | null;
  hydrated: boolean;
  sessionExpired: boolean;
  refreshSession: () => Promise<void>;
  setAuthenticatedUser: (user: AuthUser | null) => void;
  logout: () => Promise<void>;
  isOfflineSimulated: boolean;
  setIsOfflineSimulated: (val: boolean) => void;

  // Student State
  careerGoal: string;
  setCareerGoal: (goal: string) => void;
  studentBio: string;
  setStudentBio: (bio: string) => void;
  studentLocation: string;
  setStudentLocation: (loc: string) => void;
  studentInstitution: string;
  setStudentInstitution: (inst: string) => void;
  skills: SkillEntry[];
  addSkill: (skill: Omit<SkillEntry, "id">) => void;
  removeSkill: (id: string) => void;
  practiceTasks: PracticeTask[];
  submissions: TaskSubmission[];
  submitPracticeTask: (taskId: string, submissionUrl: string, notes: string) => void;
  assessments: AssessmentRecord[];
  timeline: DigitalTwinTimelineItem[];
  resume: ResumeData;
  setResume: React.Dispatch<React.SetStateAction<ResumeData>>;
  resumeUpload: ResumeUploadMetadata | null;
  setResumeUpload: React.Dispatch<React.SetStateAction<ResumeUploadMetadata | null>>;
  privacy: PrivacyPermissions;
  updatePrivacy: (patch: Partial<PrivacyPermissions>) => void;

  // Opportunities & Applications
  opportunities: Opportunity[];
  savedOpportunityIds: string[];
  toggleSaveOpportunity: (id: string) => void;
  applications: ApplicationRecord[];
  submitApplication: (opportunity: Opportunity, sharedFields: string[]) => void;
  updateApplicationStatus: (
    appId: string,
    status: ApplicationStatus,
    note?: string,
    slot?: string
  ) => void;
  drafts: DraftRecord[];
  saveDraft: (draft: DraftRecord) => void;
  recoverDraft: (draftId: string) => void;
  syncOfflineDrafts: () => void;

  // Notifications
  notifications: NotificationItem[];
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;

  // Other portals
  createOpportunity: (opp: Omit<Opportunity, "id" | "isDemoContent" | "moderationStatus">) => void;
  moderateOpportunity: (id: string, status: "approved" | "flagged") => void;
  events: HackathonEvent[];
  createEvent: (
    ev: Omit<HackathonEvent, "id" | "isDemo" | "moderationStatus" | "registeredCount">
  ) => void;
  moderateEvent: (id: string, status: "approved" | "pending") => void;
  teams: EventTeam[];
  scoreTeam: (teamId: string, score: number, rankNote: string) => void;
  collegeStudents: CollegeStudentRecord[];
  assignMentorToStudent: (studentId: string, mentorName: string) => void;
  trainingProgrammes: TrainingProgramme[];
  addTrainingProgramme: (prog: Omit<TrainingProgramme, "id">) => void;
  mentorSessions: MentorSession[];
  addMentorSession: (session: Omit<MentorSession, "id">) => void;
  reviewSubmission: (
    submissionId: string,
    feedback: string,
    verifySkill: boolean,
    score: number
  ) => void;
  recommendPracticeTask: (task: Omit<PracticeTask, "id" | "status">) => void;
  regionalStats: RegionalAggregateStat[];
  auditLogs: AuditLogEntry[];
  addAuditLog: (action: string, resource: string, outcome: AuditLogEntry["outcome"]) => void;

  // Toasts
  toasts: ToastMessage[];
  pushToast: (toast: Omit<ToastMessage, "id">) => void;
  dismissToast: (id: string) => void;
}

const YuvaContext = createContext<YuvaContextValue | null>(null);

export function YuvaProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [isOfflineSimulated, setIsOfflineSimulated] = useState(false);

  const [careerGoal, setCareerGoalState] = useState("Full-Stack Product Engineer");
  const [studentBio, setStudentBio] = useState(
    "Pre-final year Computer Science student focused on accessible web apps, REST APIs, and civic digital infrastructure."
  );
  const [studentLocation, setStudentLocation] = useState("Pune, Maharashtra");
  const [studentInstitution, setStudentInstitution] = useState("National Institute Demo Campus, Pune");

  const [skills, setSkills] = useState<SkillEntry[]>(INITIAL_SKILLS);
  const [practiceTasks, setPracticeTasks] = useState<PracticeTask[]>(INITIAL_PRACTICE_TASKS);
  const [submissions, setSubmissions] = useState<TaskSubmission[]>(INITIAL_SUBMISSIONS);
  const [assessments, setAssessments] = useState<AssessmentRecord[]>(INITIAL_ASSESSMENTS);
  const [timeline, setTimeline] = useState<DigitalTwinTimelineItem[]>(INITIAL_TIMELINE);
  const [resume, setResumeState] = useState<ResumeData>(INITIAL_RESUME);
  const [resumeUpload, setResumeUpload] = useState<ResumeUploadMetadata | null>(null);
  const [privacy, setPrivacy] = useState<PrivacyPermissions>(INITIAL_PRIVACY);

  const [opportunities, setOpportunities] = useState<Opportunity[]>(INITIAL_OPPORTUNITIES);
  const [savedOpportunityIds, setSavedOpportunityIds] = useState<string[]>([]);
  const [applications, setApplications] = useState<ApplicationRecord[]>(INITIAL_APPLICATIONS);
  const [drafts, setDrafts] = useState<DraftRecord[]>(INITIAL_DRAFTS);
  const [notifications, setNotifications] = useState<NotificationItem[]>(INITIAL_NOTIFICATIONS);

  const [events, setEvents] = useState<HackathonEvent[]>(INITIAL_EVENTS);
  const [teams, setTeams] = useState<EventTeam[]>(INITIAL_TEAMS);
  const [collegeStudents, setCollegeStudents] = useState<CollegeStudentRecord[]>(
    INITIAL_COLLEGE_STUDENTS
  );
  const [trainingProgrammes, setTrainingProgrammes] = useState<TrainingProgramme[]>(
    INITIAL_TRAINING_PROGRAMMES
  );
  const [mentorSessions, setMentorSessions] = useState<MentorSession[]>(INITIAL_MENTOR_SESSIONS);
  const [regionalStats] = useState<RegionalAggregateStat[]>(INITIAL_REGIONAL_STATS);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(INITIAL_AUDIT_LOGS);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = (toast: Omit<ToastMessage, "id">) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { ...toast, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  };

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const hydrateForAuthenticatedUser = useCallback(async (authUser: AuthUser) => {
    // Load opportunities & notifications for any authenticated user
    const [oppsRes, notifsRes] = await Promise.all([
      apiRequest<{ opportunities?: Opportunity[]; savedIds?: string[] }>("/api/opportunities"),
      apiRequest<{ notifications?: NotificationItem[] }>("/api/notifications"),
    ]);

    if (oppsRes.ok && Array.isArray(oppsRes.data?.opportunities) && oppsRes.data.opportunities.length > 0) {
      setOpportunities(oppsRes.data.opportunities);
      if (oppsRes.data.savedIds) setSavedOpportunityIds(oppsRes.data.savedIds);
    } else if (oppsRes.ok && oppsRes.data?.savedIds) {
      setSavedOpportunityIds(oppsRes.data.savedIds);
    }
    if (notifsRes.ok && notifsRes.data?.notifications) {
      setNotifications(notifsRes.data.notifications);
    }

    if (authUser.role === "student") {
      const stuRes = await apiRequest<{
        profile?: {
          bio: string;
          location: string;
          institution: string;
          careerGoal: string;
        };
        skills?: SkillEntry[];
        tasks?: PracticeTask[];
        submissions?: TaskSubmission[];
        assessments?: AssessmentRecord[];
        resume?: ResumeData;
        resumeUpload?: ResumeUploadMetadata;
        privacy?: PrivacyPermissions;
        savedOpportunityIds?: string[];
        applications?: ApplicationRecord[];
      }>("/api/student");

      if (stuRes.ok && stuRes.data) {
        if (stuRes.data.profile) {
          setCareerGoalState(stuRes.data.profile.careerGoal);
          setStudentBio(stuRes.data.profile.bio);
          setStudentLocation(stuRes.data.profile.location);
          setStudentInstitution(stuRes.data.profile.institution);
        }
        if (stuRes.data.skills) setSkills(stuRes.data.skills);
        if (stuRes.data.tasks) setPracticeTasks(stuRes.data.tasks);
        if (stuRes.data.submissions) setSubmissions(stuRes.data.submissions);
        if (stuRes.data.assessments) setAssessments(stuRes.data.assessments);
        if (stuRes.data.resume) setResumeState(stuRes.data.resume);
        if (stuRes.data.resumeUpload) setResumeUpload(stuRes.data.resumeUpload);
        if (stuRes.data.privacy) setPrivacy(stuRes.data.privacy);
        if (stuRes.data.savedOpportunityIds)
          setSavedOpportunityIds(stuRes.data.savedOpportunityIds);
        if (stuRes.data.applications) setApplications(stuRes.data.applications);
      }
    } else if (authUser.role === "admin") {
      const admRes = await apiRequest<{
        auditLogs?: Array<{
          id: string;
          created_at: string;
          actor_id: string;
          actor_role: UserRole;
          action: string;
          resource: string;
          outcome: "Allowed" | "Blocked" | "Flagged";
        }>;
      }>("/api/admin");
      if (admRes.ok && admRes.data?.auditLogs) {
        setAuditLogs(
          admRes.data.auditLogs.map((a) => ({
            id: a.id,
            timestamp: a.created_at,
            actor: a.actor_id,
            role: a.actor_role,
            action: a.action,
            resource: a.resource,
            outcome: a.outcome,
          }))
        );
      }
    }
  }, []);

  const refreshSession = useCallback(async () => {
    const res = await fetchSession();
    if (res.ok && res.data?.authenticated && res.data.user) {
      setUser(res.data.user);
      setSessionExpired(false);
      await hydrateForAuthenticatedUser(res.data.user);
    } else {
      setUser(null);
      if (res.data?.reason === "expired") {
        setSessionExpired(true);
      }
      // Load public opportunities (including Supabase `application_url`) for guests too
      const oppsRes = await apiRequest<{ opportunities?: Opportunity[]; savedIds?: string[] }>(
        "/api/opportunities"
      );
      if (
        oppsRes.ok &&
        Array.isArray(oppsRes.data?.opportunities) &&
        oppsRes.data.opportunities.length > 0
      ) {
        setOpportunities(oppsRes.data.opportunities);
      }
    }
    setHydrated(true);
  }, [hydrateForAuthenticatedUser]);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  const setAuthenticatedUser = (nextUser: AuthUser | null) => {
    setUser(nextUser);
    setSessionExpired(false);
    setHydrated(true);
    if (nextUser) {
      void hydrateForAuthenticatedUser(nextUser);
    }
  };

  const logout = async () => {
    await logoutRequest();
    setUser(null);
    setResumeUpload(null);
    setSessionExpired(false);
    pushToast({
      title: "Signed out",
      description: "Your server session has been terminated.",
      variant: "info",
    });
  };

  const addAuditLog = (
    action: string,
    resource: string,
    outcome: AuditLogEntry["outcome"] = "Allowed"
  ) => {
    const entry: AuditLogEntry = {
      id: `aud-${Date.now()}`,
      timestamp: new Date().toLocaleString("en-IN", { hour12: false }) + " IST",
      actor: user?.id || "guest",
      role: user?.role || "student",
      action,
      resource,
      outcome,
    };
    setAuditLogs((prev) => [entry, ...prev]);
  };

  const setCareerGoal = (goal: string) => {
    setCareerGoalState(goal);
    void apiRequest("/api/career", {
      method: "POST",
      body: JSON.stringify({ goalTitle: goal }),
    }).then((res) => {
      if (!res.ok) {
        pushToast({
          title: "Failed to save career goal",
          description: res.error,
          variant: "error",
        });
      }
    });
  };

  const setResume: React.Dispatch<React.SetStateAction<ResumeData>> = (updater) => {
    setResumeState((prev) => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      if (user?.role === "student") {
        void apiRequest("/api/student", {
          method: "PUT",
          body: JSON.stringify(next),
        }).then((res) => {
          if (!res.ok) {
            pushToast({
              title: "Resume persistence failed",
              description: res.error,
              variant: "error",
            });
          }
        });
      }
      return next;
    });
  };

  const addSkill = (skill: Omit<SkillEntry, "id">) => {
    void apiRequest<{ skill: SkillEntry }>("/api/skills", {
      method: "POST",
      body: JSON.stringify({
        name: skill.name,
        category: skill.category,
        level: skill.level,
      }),
    }).then((res) => {
      if (!res.ok || !res.data?.skill) {
        pushToast({
          title: "Could not save skill",
          description: res.error || "API error saving skill.",
          variant: "error",
        });
        return;
      }
      setSkills((prev) => [res.data!.skill, ...prev]);
      pushToast({
        title: "Skill saved",
        description: `${res.data.skill.name} saved as self-reported.`,
        variant: "success",
      });
    });
  };

  const removeSkill = (id: string) => {
    void apiRequest(`/api/skills?id=${encodeURIComponent(id)}`, { method: "DELETE" }).then(
      (res) => {
        if (!res.ok) {
          pushToast({
            title: "Could not remove skill",
            description: res.error,
            variant: "error",
          });
          return;
        }
        setSkills((prev) => prev.filter((s) => s.id !== id));
      }
    );
  };

  const submitPracticeTask = (taskId: string, submissionUrl: string, notes: string) => {
    void apiRequest<{ submission: TaskSubmission }>("/api/tasks", {
      method: "POST",
      body: JSON.stringify({ taskId, submissionUrl, notes }),
    }).then((res) => {
      if (!res.ok || !res.data?.submission) {
        pushToast({
          title: "Task submission failed",
          description: res.error,
          variant: "error",
        });
        return;
      }
      const sub = res.data.submission;
      setPracticeTasks((prev) =>
        prev.map((t) => (t.id === taskId ? { ...t, status: "submitted" } : t))
      );
      setSubmissions((prev) => [sub, ...prev]);
      setTimeline((prev) => [
        {
          id: `tl-${Date.now()}`,
          date: sub.submittedAt,
          title: `Practice Task Submitted: ${sub.taskTitle}`,
          type: "task",
          detail: "Persisted in database and queued for mentor review.",
        },
        ...prev,
      ]);
      pushToast({
        title: "Practice task submitted",
        description: "Saved to database and queued for mentor review.",
        variant: "success",
      });
    });
  };

  const updatePrivacy = (patch: Partial<PrivacyPermissions>) => {
    setPrivacy((prev) => ({ ...prev, ...patch }));
    void apiRequest("/api/student", {
      method: "PATCH",
      body: JSON.stringify(patch),
    }).then((res) => {
      if (!res.ok) {
        pushToast({
          title: "Privacy update failed",
          description: res.error,
          variant: "error",
        });
        return;
      }
      pushToast({
        title: "Privacy permissions saved",
        description: "Server-side evidence sharing rules updated.",
        variant: "success",
      });
    });
  };

  const toggleSaveOpportunity = (id: string) => {
    if (user?.role === "student") {
      void apiRequest<{ savedIds: string[] }>("/api/opportunities", {
        method: "PATCH",
        body: JSON.stringify({ action: "toggle_save", opportunityId: id }),
      }).then((res) => {
        if (!res.ok || !res.data?.savedIds) {
          pushToast({ title: "Save failed", description: res.error, variant: "error" });
          return;
        }
        setSavedOpportunityIds(res.data.savedIds);
      });
      return;
    }
    setSavedOpportunityIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const submitApplication = (opportunity: Opportunity, sharedFields: string[]) => {
    // Avoid duplicate API call if already tracked for this opportunity
    if (applications.some((a) => a.opportunityId === opportunity.id)) {
      return;
    }
    void apiRequest<{ application: ApplicationRecord }>("/api/applications", {
      method: "POST",
      body: JSON.stringify({
        opportunityId: opportunity.id,
        sharedFields,
        studentConfirmed: true,
      }),
    }).then((res) => {
      if (!res.ok || !res.data?.application) {
        if (res.status !== 409) {
          pushToast({
            title: "Application could not be recorded",
            description: res.error,
            variant: "error",
          });
        }
        return;
      }
      const created = res.data.application;
      setApplications((prev) =>
        prev.some((a) => a.opportunityId === created.opportunityId) ? prev : [created, ...prev]
      );
      setTimeline((prev) => [
        {
          id: `tl-${Date.now()}`,
          date: new Date().toISOString().slice(0, 10),
          title: `Application Opened: ${opportunity.title}`,
          type: "application",
          detail: `Official portal opened in new tab`,
        },
        ...prev,
      ]);
      pushToast({
        title: "Recorded in Application Tracker",
        description: `${opportunity.title} opened in a new tab.`,
        variant: "success",
      });
    });
  };

  const updateApplicationStatus = (
    appId: string,
    status: ApplicationStatus,
    note?: string,
    slot?: string
  ) => {
    void apiRequest("/api/applications", {
      method: "PATCH",
      body: JSON.stringify({
        applicationId: appId,
        status,
        recruiterNote: note,
        interviewSlot: slot,
      }),
    }).then((res) => {
      if (!res.ok) {
        pushToast({
          title: "Failed to update application",
          description: res.error,
          variant: "error",
        });
        return;
      }
      setApplications((prev) =>
        prev.map((a) =>
          a.id === appId
            ? {
                ...a,
                status,
                recruiterNote: note ?? a.recruiterNote,
                interviewSlot: slot ?? a.interviewSlot,
              }
            : a
        )
      );
      pushToast({
        title: "Application updated",
        description: `Status updated to ${status}.`,
        variant: "success",
      });
    });
  };

  const saveDraft = (draft: DraftRecord) => {
    setDrafts((prev) => {
      const exists = prev.some((d) => d.id === draft.id);
      return exists ? prev.map((d) => (d.id === draft.id ? draft : d)) : [draft, ...prev];
    });
  };

  const recoverDraft = (draftId: string) => {
    setDrafts((prev) =>
      prev.map((d) =>
        d.id === draftId
          ? {
              ...d,
              syncStatus: isOfflineSimulated ? "Offline Pending Sync" : "Recovered",
              lastSavedAt:
                new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) +
                " IST",
            }
          : d
      )
    );
    pushToast({ title: "Draft recovered", variant: "success" });
  };

  const syncOfflineDrafts = () => {
    if (isOfflineSimulated) {
      pushToast({
        title: "Offline mode active",
        description: "Turn off simulated offline mode before syncing drafts.",
        variant: "warning",
      });
      return;
    }
    setDrafts((prev) =>
      prev.map((d) =>
        d.syncStatus === "Offline Pending Sync" ? { ...d, syncStatus: "Synced Locally" } : d
      )
    );
    pushToast({ title: "Drafts reconciled", variant: "info" });
  };

  const markNotificationRead = (id: string) => {
    void apiRequest("/api/notifications", {
      method: "PATCH",
      body: JSON.stringify({ notificationId: id }),
    }).then((res) => {
      if (res.ok) {
        setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
      }
    });
  };

  const markAllNotificationsRead = () => {
    void apiRequest("/api/notifications", {
      method: "PATCH",
      body: JSON.stringify({ markAll: true }),
    }).then((res) => {
      if (res.ok) {
        setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      }
    });
  };

  const createOpportunity = (
    opp: Omit<Opportunity, "id" | "isDemoContent" | "moderationStatus">
  ) => {
    void apiRequest<{ opportunity: { id: string; applicationUrl?: string | null } }>(
      "/api/opportunities",
      {
        method: "POST",
        body: JSON.stringify({
          title: opp.title,
          category: opp.category,
          location: opp.location,
          mode: opp.mode,
          stipendOrSalary: opp.stipendOrSalary,
          deadline: opp.deadline,
          eligibility: opp.eligibility,
          requiredSkills: opp.requiredSkills,
          description: opp.description,
          applicationUrl: opp.applicationUrl || undefined,
          isDemoContent: true,
        }),
      }
    ).then((res) => {
      if (!res.ok || !res.data?.opportunity) {
        pushToast({ title: "Failed to create listing", description: res.error, variant: "error" });
        return;
      }
      const created: Opportunity = {
        ...opp,
        id: res.data.opportunity.id,
        applicationUrl: res.data.opportunity.applicationUrl ?? opp.applicationUrl ?? null,
        isDemoContent: true,
        moderationStatus: "pending",
      };
      setOpportunities((prev) => [created, ...prev]);
      pushToast({
        title: "Listing saved to database",
        description: "Queued for Admin moderation.",
        variant: "success",
      });
    });
  };

  const moderateOpportunity = (id: string, status: "approved" | "flagged") => {
    void apiRequest("/api/admin", {
      method: "PATCH",
      body: JSON.stringify({
        action: "moderate_opportunity",
        opportunityId: id,
        moderationStatus: status,
      }),
    }).then((res) => {
      if (!res.ok) {
        pushToast({ title: "Moderation failed", description: res.error, variant: "error" });
        return;
      }
      setOpportunities((prev) =>
        prev.map((o) => (o.id === id ? { ...o, moderationStatus: status } : o))
      );
      pushToast({
        title: `Opportunity ${status}`,
        variant: status === "approved" ? "success" : "warning",
      });
    });
  };

  const createEvent = (
    ev: Omit<HackathonEvent, "id" | "isDemo" | "moderationStatus" | "registeredCount">
  ) => {
    void apiRequest<{ competition: { id: string } }>("/api/organiser", {
      method: "POST",
      body: JSON.stringify({
        title: ev.title,
        theme: ev.theme,
        mode: ev.mode,
        deadline: ev.deadline,
        teamSizeLimit: ev.teamSizeLimit,
      }),
    }).then((res) => {
      if (!res.ok || !res.data?.competition) {
        pushToast({ title: "Event creation failed", description: res.error, variant: "error" });
        return;
      }
      setEvents((prev) => [
        {
          ...ev,
          id: res.data!.competition.id,
          registeredCount: 0,
          moderationStatus: "pending",
          isDemo: true,
        },
        ...prev,
      ]);
      pushToast({ title: "Competition saved to database", variant: "success" });
    });
  };

  const moderateEvent = (id: string, status: "approved" | "pending") => {
    void apiRequest("/api/admin", {
      method: "PATCH",
      body: JSON.stringify({
        action: "moderate_competition",
        competitionId: id,
        moderationStatus: status,
      }),
    }).then((res) => {
      if (!res.ok) {
        pushToast({ title: "Event moderation failed", description: res.error, variant: "error" });
        return;
      }
      setEvents((prev) => prev.map((e) => (e.id === id ? { ...e, moderationStatus: status } : e)));
      pushToast({ title: `Event status set to ${status}`, variant: "info" });
    });
  };

  const scoreTeam = (teamId: string, score: number, rankNote: string) => {
    void apiRequest("/api/organiser", {
      method: "PATCH",
      body: JSON.stringify({ teamId, rubricScore: score, rankNote }),
    }).then((res) => {
      if (!res.ok) {
        pushToast({ title: "Score save failed", description: res.error, variant: "error" });
        return;
      }
      setTeams((prev) =>
        prev.map((t) => (t.id === teamId ? { ...t, rubricScore: score, rankNote } : t))
      );
      pushToast({ title: "Evaluation saved to database", variant: "success" });
    });
  };

  const assignMentorToStudent = (studentId: string, mentorName: string) => {
    const mentorId = mentorName === "Unassigned" ? "unassigned" : "men-1";
    void apiRequest("/api/college", {
      method: "PATCH",
      body: JSON.stringify({ studentId, mentorId }),
    }).then((res) => {
      if (!res.ok) {
        pushToast({ title: "Assignment failed", description: res.error, variant: "error" });
        return;
      }
      setCollegeStudents((prev) =>
        prev.map((s) => (s.id === studentId ? { ...s, assignedMentor: mentorName } : s))
      );
      pushToast({ title: `Assigned ${mentorName}`, variant: "success" });
    });
  };

  const addTrainingProgramme = (prog: Omit<TrainingProgramme, "id">) => {
    void apiRequest<{ programme: { id: string; suppressed: boolean } }>("/api/college", {
      method: "POST",
      body: JSON.stringify({
        title: prog.title,
        provider: prog.provider,
        district: prog.district,
        enrolledCount: prog.enrolledCount,
      }),
    }).then((res) => {
      if (!res.ok || !res.data?.programme) {
        pushToast({ title: "Programme creation failed", description: res.error, variant: "error" });
        return;
      }
      const suppressed = res.data.programme.suppressed;
      setTrainingProgrammes((prev) => [
        {
          ...prog,
          id: res.data!.programme.id,
          suppressed,
          completionRatePercent: suppressed ? null : prog.completionRatePercent,
        },
        ...prev,
      ]);
      pushToast({
        title: "Training programme saved",
        description: suppressed ? "Small cohort (< 5) automatically suppressed." : undefined,
        variant: "success",
      });
    });
  };

  const addMentorSession = (session: Omit<MentorSession, "id">) => {
    setMentorSessions((prev) => [{ ...session, id: `ms-${Date.now()}` }, ...prev]);
    pushToast({ title: "Mentoring session logged", variant: "success" });
  };

  const reviewSubmission = (
    submissionId: string,
    feedback: string,
    verifySkill: boolean,
    score: number
  ) => {
    void apiRequest("/api/mentor", {
      method: "POST",
      body: JSON.stringify({
        action: "review_submission",
        submissionId,
        comment: feedback,
        score,
        verifySkill,
      }),
    }).then((res) => {
      if (!res.ok) {
        pushToast({ title: "Review submission failed", description: res.error, variant: "error" });
        return;
      }
      setSubmissions((prev) =>
        prev.map((s) =>
          s.id === submissionId
            ? {
                ...s,
                mentorFeedback: feedback,
                score,
                status: verifySkill ? "Verified" : "Feedback Provided",
              }
            : s
        )
      );
      pushToast({
        title: verifySkill ? "Submission verified in database" : "Feedback saved",
        variant: "success",
      });
    });
  };

  const recommendPracticeTask = (task: Omit<PracticeTask, "id" | "status">) => {
    void apiRequest<{ task: { id: string } }>("/api/mentor", {
      method: "POST",
      body: JSON.stringify({
        action: "assign_task",
        title: task.title,
        skillTarget: task.skillTarget,
        difficulty: task.difficulty,
        description: task.description,
      }),
    }).then((res) => {
      if (!res.ok || !res.data?.task) {
        pushToast({ title: "Task assignment failed", description: res.error, variant: "error" });
        return;
      }
      setPracticeTasks((prev) => [
        { ...task, id: res.data!.task.id, status: "recommended" },
        ...prev,
      ]);
      pushToast({ title: "Practice task assigned in database", variant: "success" });
    });
  };

  return (
    <YuvaContext.Provider
      value={{
        user,
        hydrated,
        sessionExpired,
        refreshSession,
        setAuthenticatedUser,
        logout,
        isOfflineSimulated,
        setIsOfflineSimulated,
        careerGoal,
        setCareerGoal,
        studentBio,
        setStudentBio,
        studentLocation,
        setStudentLocation,
        studentInstitution,
        setStudentInstitution,
        skills,
        addSkill,
        removeSkill,
        practiceTasks,
        submissions,
        submitPracticeTask,
        assessments,
        timeline,
        resume,
        setResume,
        resumeUpload,
        setResumeUpload,
        privacy,
        updatePrivacy,
        opportunities,
        savedOpportunityIds,
        toggleSaveOpportunity,
        applications,
        submitApplication,
        updateApplicationStatus,
        drafts,
        saveDraft,
        recoverDraft,
        syncOfflineDrafts,
        notifications,
        markNotificationRead,
        markAllNotificationsRead,
        createOpportunity,
        moderateOpportunity,
        events,
        createEvent,
        moderateEvent,
        teams,
        scoreTeam,
        collegeStudents,
        assignMentorToStudent,
        trainingProgrammes,
        addTrainingProgramme,
        mentorSessions,
        addMentorSession,
        reviewSubmission,
        recommendPracticeTask,
        regionalStats,
        auditLogs,
        addAuditLog,
        toasts,
        pushToast,
        dismissToast,
      }}
    >
      {children}
    </YuvaContext.Provider>
  );
}

export function useYuva() {
  const ctx = useContext(YuvaContext);
  if (!ctx) throw new Error("useYuva must be used inside YuvaProvider");
  return ctx;
}
