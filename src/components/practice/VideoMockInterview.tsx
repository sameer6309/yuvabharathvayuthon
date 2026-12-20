"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Camera,
  CameraOff,
  CheckCircle2,
  ChevronRight,
  Clock,
  Loader2,
  Mic,
  MicOff,
  Play,
  ShieldCheck,
  Square,
  Video,
} from "lucide-react";
import { useYuva } from "@/context/YuvaContext";
import { extractApiErrorMessage } from "@/lib/api-error-message";
import { DashboardCard } from "@/components/ui/DashboardCard";
import { Badge } from "@/components/ui/Badge";

type InterviewType = "HR" | "Technical" | "Behavioral" | "Coding";

interface InterviewFeedback {
  disclaimer: string;
  overallScore: number;
  answeredCount: number;
  totalQuestions: number;
  communicationSummary: string;
  technicalSummary: string;
  perQuestion: Array<{
    question: string;
    score: number;
    wordCount: number;
    strengths: string[];
    improvement: string;
  }>;
  nextActions: string[];
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((e: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function formatTimer(seconds: number): string {
  const m = String(Math.floor(seconds / 60)).padStart(2, "0");
  const s = String(seconds % 60).padStart(2, "0");
  return `${m}:${s}`;
}

export function VideoMockInterview() {
  const { careerGoal, pushToast } = useYuva();

  const [targetRole, setTargetRole] = useState(careerGoal || "Software Engineer");
  const [interviewType, setInterviewType] = useState<InterviewType>("Technical");
  const [questions, setQuestions] = useState<string[]>([]);
  const [answers, setAnswers] = useState<string[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [started, setStarted] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<InterviewFeedback | null>(null);

  // Real browser camera & microphone state
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  const [cameraOn, setCameraOn] = useState(false);
  const [micOn, setMicOn] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [recordingConsent, setRecordingConsent] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [dictating, setDictating] = useState(false);

  // Clean up tracks on unmount
  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      recognitionRef.current?.stop();
    };
  }, []);

  // Interview timer
  useEffect(() => {
    if (!started || feedback) return;
    const id = setInterval(() => setElapsedSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [started, feedback]);

  const startCamera = async () => {
    setMediaError(null);
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setMediaError("Browser camera access is unavailable in this environment.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setCameraOn(true);
      setMicOn(true);
    } catch (err) {
      setMediaError(
        err instanceof Error
          ? `Camera/Microphone permission denied or unavailable: ${err.message}`
          : "Unable to access camera or microphone."
      );
    }
  };

  const stopCamera = () => {
    if (isRecording) stopRecording();
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraOn(false);
    setMicOn(false);
  };

  const toggleCamera = () => {
    if (!streamRef.current) {
      void startCamera();
      return;
    }
    const next = !cameraOn;
    streamRef.current.getVideoTracks().forEach((t) => (t.enabled = next));
    setCameraOn(next);
  };

  const toggleMic = () => {
    if (!streamRef.current) {
      void startCamera();
      return;
    }
    const next = !micOn;
    streamRef.current.getAudioTracks().forEach((t) => (t.enabled = next));
    setMicOn(next);
  };

  const startRecording = () => {
    if (!recordingConsent) {
      pushToast({
        title: "Consent required",
        description: "Tick the recording consent box before recording.",
        variant: "warning",
      });
      return;
    }
    if (!streamRef.current) {
      pushToast({
        title: "Turn on Camera/Mic first",
        description: "Enable browser camera permissions before starting local recording.",
        variant: "warning",
      });
      return;
    }
    chunksRef.current = [];
    try {
      const rec = new MediaRecorder(streamRef.current);
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      rec.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: "video/webm" });
        if (recordedUrl) URL.revokeObjectURL(recordedUrl);
        setRecordedUrl(URL.createObjectURL(blob));
      };
      rec.start();
      recorderRef.current = rec;
      setIsRecording(true);
    } catch {
      pushToast({ title: "Recording not supported by this browser", variant: "error" });
    }
  };

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const toggleVoiceDictation = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      pushToast({
        title: "Voice dictation unavailable",
        description: "Use Chrome/Edge for speech-to-text, or type your answer directly.",
        variant: "warning",
      });
      return;
    }
    if (dictating && recognitionRef.current) {
      recognitionRef.current.stop();
      setDictating(false);
      return;
    }
    const rec = new SpeechRec();
    rec.continuous = true;
    rec.interimResults = false;
    rec.lang = "en-IN";
    rec.onresult = (e) => {
      const idx = e.results.length - 1;
      const chunk = e.results[idx]?.[0]?.transcript || "";
      if (chunk) {
        setAnswers((prev) => {
          const next = [...prev];
          next[currentIdx] = `${next[currentIdx] || ""} ${chunk}`.trim();
          return next;
        });
      }
    };
    rec.onerror = () => setDictating(false);
    rec.onend = () => setDictating(false);
    recognitionRef.current = rec;
    rec.start();
    setDictating(true);
  };

  const handleStartInterview = async () => {
    setLoading(true);
    setFeedback(null);
    setMediaError(null);
    try {
      const res = await fetch("/api/student/mock-interview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          action: "generate",
          targetRole: targetRole.trim() || careerGoal,
          interviewType,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        error?: unknown;
        questions?: string[];
      };
      if (!res.ok || !json.ok || !json.questions?.length) {
        throw new Error(extractApiErrorMessage(json, "Could not generate questions."));
      }
      setQuestions(json.questions);
      setAnswers(json.questions.map(() => ""));
      setCurrentIdx(0);
      setElapsedSeconds(0);
      setStarted(true);
    } catch (err) {
      pushToast({
        title: "Failed to start interview",
        description: err instanceof Error ? err.message : "Try again.",
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleFinishAndEvaluate = async () => {
    if (isRecording) stopRecording();
    if (dictating && recognitionRef.current) {
      recognitionRef.current.stop();
      setDictating(false);
    }
    setLoading(true);
    try {
      const res = await fetch("/api/student/mock-interview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          action: "evaluate",
          targetRole: targetRole.trim() || careerGoal,
          interviewType,
          questions,
          answers,
          durationSeconds: elapsedSeconds,
          recordingConsent,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        error?: unknown;
        feedback?: InterviewFeedback;
      };
      if (!res.ok || !json.ok || !json.feedback) {
        throw new Error(extractApiErrorMessage(json, "Could not evaluate interview."));
      }
      setFeedback(json.feedback);
      pushToast({
        title: "Interview report generated",
        description: `Overall Score: ${json.feedback.overallScore}/100`,
        variant: "success",
      });
    } catch (err) {
      pushToast({
        title: "Evaluation failed",
        description: err instanceof Error ? err.message : "Try again.",
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Setup Card */}
      {!started && (
        <DashboardCard
          title="AI Video Mock Interview Setup"
          subtitle="Real browser camera & microphone interview with consent-only local recording."
          action={<Video className="h-5 w-5 text-[#215ABD]" />}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="mi-role" className="block text-xs font-semibold text-[#10283F]">
                Target Role
              </label>
              <input
                id="mi-role"
                type="text"
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                placeholder="e.g. Full-Stack Product Engineer"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="mi-type" className="block text-xs font-semibold text-[#10283F]">
                Interview Type
              </label>
              <select
                id="mi-type"
                value={interviewType}
                onChange={(e) => setInterviewType(e.target.value as InterviewType)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="Technical">Technical</option>
                <option value="HR">HR</option>
                <option value="Behavioral">Behavioral</option>
                <option value="Coding">Coding</option>
              </select>
            </div>
          </div>

          <div className="mt-4 rounded-xl border border-[#00796B]/25 bg-[#00796B]/5 p-3.5 text-xs text-slate-700">
            <label className="flex cursor-pointer items-start gap-2.5">
              <input
                type="checkbox"
                checked={recordingConsent}
                onChange={(e) => setRecordingConsent(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#00796B]"
              />
              <span>
                <span className="inline-flex items-center gap-1 font-semibold text-[#10283F]">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#00796B]" /> Optional Local Recording Consent
                </span>
                <br />
                Allow local browser-only recording during this session (never uploaded automatically).
                No facial expression or emotion tracking is performed.
              </span>
            </label>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => void handleStartInterview()}
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#215ABD] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#1a499b] disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
            Start Mock Interview
          </button>
        </DashboardCard>
      )}

      {/* Live Interview Interface */}
      {started && !feedback && (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Camera Preview & Controls */}
          <div className="lg:col-span-5 space-y-3">
            <div className="enterprise-card p-4 space-y-3">
              <div className="flex items-center justify-between text-xs font-semibold text-[#10283F]">
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-[#215ABD]" /> {formatTimer(elapsedSeconds)}
                </span>
                <Badge variant={isRecording ? "amber" : "slate"}>
                  {isRecording ? "Recording Locally" : "Camera Standby"}
                </Badge>
              </div>

              <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-slate-900">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="h-full w-full object-cover"
                />
                {!cameraOn && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-300 text-xs">
                    <CameraOff className="h-8 w-8 mb-2 opacity-70" />
                    <span>Camera is OFF</span>
                  </div>
                )}
              </div>

              {mediaError && (
                <p className="rounded-lg bg-amber-50 border border-amber-200 p-2 text-[11px] text-amber-900">
                  {mediaError}
                </p>
              )}

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={toggleCamera}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                    cameraOn
                      ? "border-[#00796B] bg-[#00796B]/10 text-[#00796B]"
                      : "border-slate-300 bg-white text-[#10283F]"
                  }`}
                >
                  {cameraOn ? <Camera className="h-3.5 w-3.5" /> : <CameraOff className="h-3.5 w-3.5" />}
                  {cameraOn ? "Camera ON" : "Camera OFF"}
                </button>
                <button
                  type="button"
                  onClick={toggleMic}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                    micOn
                      ? "border-[#00796B] bg-[#00796B]/10 text-[#00796B]"
                      : "border-slate-300 bg-white text-[#10283F]"
                  }`}
                >
                  {micOn ? <Mic className="h-3.5 w-3.5" /> : <MicOff className="h-3.5 w-3.5" />}
                  {micOn ? "Mic ON" : "Mic OFF"}
                </button>
                {recordingConsent && (
                  <button
                    type="button"
                    onClick={isRecording ? stopRecording : startRecording}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-white ${
                      isRecording ? "bg-red-600" : "bg-[#10283F]"
                    }`}
                  >
                    <Square className="h-3 w-3" />
                    {isRecording ? "Stop Rec" : "Record"}
                  </button>
                )}
              </div>
              {cameraOn && (
                <button
                  type="button"
                  onClick={stopCamera}
                  className="text-[11px] font-semibold text-slate-500 hover:underline"
                >
                  Release Camera &amp; Mic Permissions
                </button>
              )}
            </div>
          </div>

          {/* Question & Text/Voice Answer */}
          <div className="lg:col-span-7">
            <DashboardCard
              title={`Question ${currentIdx + 1} of ${questions.length}`}
              subtitle={`${interviewType} Interview • ${targetRole}`}
            >
              <p className="rounded-xl bg-[#F5F8FC] border border-[#215ABD]/20 p-4 text-sm font-semibold text-[#10283F]">
                {questions[currentIdx]}
              </p>

              <div className="mt-4 space-y-2">
                <div className="flex items-center justify-between">
                  <label htmlFor="mi-ans" className="text-xs font-semibold text-[#10283F]">
                    Your Answer (Text or Voice)
                  </label>
                  <button
                    type="button"
                    onClick={toggleVoiceDictation}
                    className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-semibold ${
                      dictating
                        ? "border-red-400 bg-red-50 text-red-700"
                        : "border-slate-300 bg-white text-[#10283F]"
                    }`}
                  >
                    <Mic className="h-3 w-3" />
                    {dictating ? "Listening (Stop)" : "Voice Answer"}
                  </button>
                </div>
                <textarea
                  id="mi-ans"
                  rows={6}
                  value={answers[currentIdx] || ""}
                  onChange={(e) => {
                    const next = [...answers];
                    next[currentIdx] = e.target.value;
                    setAnswers(next);
                  }}
                  placeholder="Type your response here or use Voice Answer..."
                  className="w-full rounded-xl border border-slate-300 p-3 text-sm"
                />
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={currentIdx === 0}
                  onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                  className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-[#10283F] disabled:opacity-40"
                >
                  Previous
                </button>
                <div className="flex gap-2">
                  {currentIdx < questions.length - 1 ? (
                    <button
                      type="button"
                      onClick={() => setCurrentIdx((i) => i + 1)}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#215ABD] px-4 py-2 text-xs font-semibold text-white"
                    >
                      Next Question <ChevronRight className="h-4 w-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => void handleFinishAndEvaluate()}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#00796B] px-5 py-2 text-xs font-semibold text-white"
                    >
                      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                      Finish &amp; Generate Report
                    </button>
                  )}
                </div>
              </div>
            </DashboardCard>
          </div>
        </div>
      )}

      {/* Performance Report */}
      {feedback && (
        <DashboardCard
          title="Interview Performance Report"
          subtitle={`${interviewType} • ${targetRole} • Duration ${formatTimer(elapsedSeconds)}`}
          action={<Badge variant="teal">Score: {feedback.overallScore}/100</Badge>}
        >
          <p className="mb-4 rounded-lg border border-slate-200 bg-[#F5F8FC] p-3 text-xs text-slate-600">
            {feedback.disclaimer}
          </p>

          <div className="grid gap-4 sm:grid-cols-2 mb-4 text-xs">
            <div className="rounded-xl border border-slate-200 p-3.5">
              <p className="font-bold text-[#10283F]">Communication Feedback</p>
              <p className="mt-1 text-slate-600">{feedback.communicationSummary}</p>
            </div>
            <div className="rounded-xl border border-slate-200 p-3.5">
              <p className="font-bold text-[#10283F]">Technical / Role Depth</p>
              <p className="mt-1 text-slate-600">{feedback.technicalSummary}</p>
            </div>
          </div>

          {recordedUrl && (
            <div className="mb-4 rounded-xl border border-slate-200 p-3 text-xs">
              <p className="font-bold text-[#10283F] mb-2">Your Local Session Recording (Private)</p>
              <video src={recordedUrl} controls className="max-h-60 w-full rounded-lg bg-black" />
              <a
                href={recordedUrl}
                download={`yuva-mock-interview-${interviewType.toLowerCase()}.webm`}
                className="mt-2 inline-block font-semibold text-[#215ABD] hover:underline"
              >
                Download Local Recording
              </a>
            </div>
          )}

          <div className="space-y-3">
            {feedback.perQuestion.map((q, idx) => (
              <div key={idx} className="rounded-xl border border-slate-200 bg-white p-3.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-bold text-[#10283F]">
                    Q{idx + 1}. {q.question}
                  </p>
                  <Badge variant={q.score >= 70 ? "teal" : "amber"}>{q.score}/100</Badge>
                </div>
                <p className="mt-1 text-slate-600">
                  <strong>Suggestion:</strong> {q.improvement}
                </p>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              stopCamera();
              setStarted(false);
              setFeedback(null);
            }}
            className="mt-5 rounded-lg bg-[#215ABD] px-4 py-2 text-xs font-semibold text-white"
          >
            Start Another Mock Interview
          </button>
        </DashboardCard>
      )}
    </div>
  );
}
