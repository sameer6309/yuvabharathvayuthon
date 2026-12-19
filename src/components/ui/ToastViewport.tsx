"use client";

import React from "react";
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from "lucide-react";
import { useYuva } from "@/context/YuvaContext";

export function ToastViewport() {
  const { toasts, dismissToast } = useYuva();

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="no-print fixed bottom-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0"
    >
      {toasts.map((toast) => {
        const styleMap = {
          success: "border-[#00796B]/30 bg-white text-[#10283F]",
          error: "border-red-300 bg-white text-[#10283F]",
          warning: "border-amber-300 bg-amber-50 text-[#10283F]",
          info: "border-[#215ABD]/30 bg-white text-[#10283F]",
        };
        const Icon =
          toast.variant === "success"
            ? CheckCircle2
            : toast.variant === "error"
            ? XCircle
            : toast.variant === "warning"
            ? AlertTriangle
            : Info;
        const iconColor =
          toast.variant === "success"
            ? "text-[#00796B]"
            : toast.variant === "error"
            ? "text-red-600"
            : toast.variant === "warning"
            ? "text-amber-600"
            : "text-[#215ABD]";

        return (
          <div
            key={toast.id}
            role="status"
            className={`flex items-start gap-3 rounded-xl border p-3.5 shadow-lg ${styleMap[toast.variant]}`}
          >
            <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${iconColor}`} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-[#10283F]">{toast.title}</p>
              {toast.description && (
                <p className="mt-0.5 text-xs text-slate-600">{toast.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
