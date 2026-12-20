"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { X } from "lucide-react";

const INTRO_VIDEO_SRC = "/videos/yuva-bharath-logo-reveal.mp4";
const INTRO_SESSION_KEY = "yb_intro_seen_v1";
const FADE_DURATION_MS = 650;

export function CinematicIntro() {
  const [phase, setPhase] = useState<"idle" | "playing" | "fading" | "done">("idle");
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const dismissedRef = useRef(false);
  const fadeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const markSeen = () => {
    try {
      sessionStorage.setItem(INTRO_SESSION_KEY, "1");
    } catch {
      // Ignore storage access errors in strict private browsing modes
    }
  };

  const finishIntro = useCallback(() => {
    if (dismissedRef.current) return;
    dismissedRef.current = true;
    markSeen();
    setPhase("fading");

    if (videoRef.current) {
      try {
        videoRef.current.pause();
      } catch {
        // Ignore pause errors
      }
    }

    fadeTimerRef.current = setTimeout(() => {
      setPhase("done");
    }, FADE_DURATION_MS);
  }, []);

  useEffect(() => {
    let alreadySeen = false;
    try {
      alreadySeen = sessionStorage.getItem(INTRO_SESSION_KEY) === "1";
    } catch {
      alreadySeen = false;
    }

    if (alreadySeen) {
      setPhase("done");
      return;
    }

    setPhase("playing");

    return () => {
      if (fadeTimerRef.current) clearTimeout(fadeTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (phase !== "playing") return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const videoEl = videoRef.current;
    if (videoEl) {
      videoEl.muted = true;
      const playPromise = videoEl.play();
      if (playPromise && typeof playPromise.catch === "function") {
        playPromise.catch((err: unknown) => {
          const name = err && typeof err === "object" && "name" in err ? String((err as { name?: unknown }).name) : "";
          // Ignore benign AbortError from React Strict Mode double-invoke; dismiss if blocked/unsupported
          if (name === "AbortError") return;
          finishIntro();
        });
      }
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        finishIntro();
      }
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [phase, finishIntro]);

  // Also check if the video asset is missing or unplayable before React attaches onError
  const handleVideoError = useCallback(() => {
    finishIntro();
  }, [finishIntro]);

  if (phase === "idle" || phase === "done") {
    return null;
  }

  const isFading = phase === "fading";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Yuva Bharath opening intro"
      className={`fixed inset-0 z-50 flex items-center justify-center bg-[#07111c] transition-opacity duration-[650ms] ease-out ${
        isFading ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
    >
      {/* Original video preserved completely unaltered: full-screen viewport, original aspect ratio */}
      <video
        ref={videoRef}
        src={INTRO_VIDEO_SRC}
        autoPlay
        muted
        playsInline
        preload="auto"
        onEnded={finishIntro}
        onError={handleVideoError}
        className="h-full w-full object-contain"
      />

      {/* Subtle dark edge vignette to blend letterbox/pillarbox margins smoothly on wide/tall screens */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_58%,rgba(7,17,28,0.55)_100%)]"
      />

      {/* Visible Skip Intro control (accessible on mobile & desktop) */}
      <button
        type="button"
        onClick={finishIntro}
        className="absolute right-4 top-4 z-10 inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-[#07111c]/70 px-4 py-2 text-xs font-semibold tracking-wide text-white backdrop-blur-md transition-colors hover:border-white/50 hover:bg-white/15 focus:outline-none focus:ring-2 focus:ring-white/60 sm:right-6 sm:top-6 sm:px-5 sm:py-2.5 sm:text-sm"
      >
        Skip Intro
        <X className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
      </button>
    </div>
  );
}
