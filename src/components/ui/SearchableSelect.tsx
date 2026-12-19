"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { AlertCircle, Check, ChevronDown, Loader2, RefreshCw, Search, X } from "lucide-react";

export interface SearchableOption {
  value: string;
  label: string;
  subtitle?: string;
  searchText?: string;
  badge?: string;
  badgeTone?: "teal" | "amber" | "blue";
}

export function SearchableSelect({
  label,
  required,
  value,
  onChange,
  options,
  placeholder = "Select an option",
  searchPlaceholder = "Type to search...",
  disabled = false,
  loading = false,
  errorMessage = null,
  onRetry,
  emptyMessage = "No matching options found.",
  customFilter,
  onQueryChange,
  footerAction,
}: {
  label: string;
  required?: boolean;
  value: string;
  onChange: (value: string) => void;
  options: SearchableOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  disabled?: boolean;
  loading?: boolean;
  errorMessage?: string | null;
  onRetry?: () => void;
  emptyMessage?: string | ((query: string) => string);
  customFilter?: (option: SearchableOption, query: string) => boolean;
  onQueryChange?: (query: string) => void;
  footerAction?: React.ReactNode | ((query: string, close: () => void) => React.ReactNode);
}) {
  const controlId = useId();
  const listboxId = `${controlId}-listbox`;
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  const selectedOption = useMemo(
    () => options.find((o) => o.value === value) || null,
    [options, value]
  );

  const handleQueryUpdate = (nextQ: string) => {
    setQuery(nextQ);
    onQueryChange?.(nextQ);
  };

  const filtered = useMemo(() => {
    const q = query.trim();
    if (!q) return options;
    if (customFilter) {
      return options.filter((o) => customFilter(o, q));
    }
    const lowerQ = q.toLowerCase();
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(lowerQ) ||
        (o.subtitle && o.subtitle.toLowerCase().includes(lowerQ)) ||
        (o.searchText && o.searchText.toLowerCase().includes(lowerQ)) ||
        (o.badge && o.badge.toLowerCase().includes(lowerQ))
    );
  }, [options, query, customFilter]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, options.length]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (ev: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(ev.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [open]);

  useEffect(() => {
    if (open) {
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (disabled) return;
    if (!open) {
      if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown") {
        e.preventDefault();
        setOpen(true);
      }
      return;
    }

    if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (filtered.length > 0 ? (prev + 1) % filtered.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) =>
        filtered.length > 0 ? (prev - 1 + filtered.length) % filtered.length : 0
      );
    } else if (e.key === "Enter" && filtered[activeIndex]) {
      e.preventDefault();
      onChange(filtered[activeIndex].value);
      setOpen(false);
      handleQueryUpdate("");
    }
  };

  const resolvedEmpty =
    typeof emptyMessage === "function" ? emptyMessage(query) : emptyMessage;

  return (
    <div ref={containerRef} className="relative">
      <label htmlFor={controlId} className="block text-sm font-medium text-[#10283F]">
        {label}
        {required && <span className="ml-0.5 text-amber-700">*</span>}
      </label>

      <div className="relative mt-1">
        <button
          id={controlId}
          type="button"
          disabled={disabled}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={listboxId}
          onClick={() => {
            if (!disabled) setOpen((v) => !v);
          }}
          onKeyDown={handleKeyDown}
          className={`flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-sm transition-colors focus:border-[#215ABD] focus:outline-none focus:ring-2 focus:ring-[#215ABD]/20 ${
            disabled
              ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400"
              : "border-slate-300 bg-white text-[#10283F] hover:border-slate-400"
          }`}
        >
          <span className="min-w-0 flex-1 truncate">
            {loading ? (
              <span className="inline-flex items-center gap-1.5 text-slate-500">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Loading options...
              </span>
            ) : selectedOption ? (
              selectedOption.label
            ) : (
              <span className="text-slate-400">{placeholder}</span>
            )}
          </span>

          <span className="flex shrink-0 items-center gap-1">
            {value && !disabled && (
              <span
                role="button"
                tabIndex={0}
                aria-label={`Clear ${label}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onChange("");
                  handleQueryUpdate("");
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    e.stopPropagation();
                    onChange("");
                    handleQueryUpdate("");
                  }
                }}
                className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-3.5 w-3.5" />
              </span>
            )}
            <ChevronDown
              className={`h-4 w-4 text-slate-500 transition-transform ${open ? "rotate-180" : ""}`}
            />
          </span>
        </button>

        {open && (
          <div
            className="absolute left-0 right-0 z-50 mt-1.5 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg"
            onKeyDown={handleKeyDown}
          >
            <div className="border-b border-slate-100 p-2">
              <div className="relative flex items-center">
                <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-400" />
                <input
                  ref={inputRef}
                  type="text"
                  value={query}
                  onChange={(e) => handleQueryUpdate(e.target.value)}
                  placeholder={searchPlaceholder}
                  aria-label={`Search ${label}`}
                  className="w-full rounded-lg border border-slate-200 bg-[#F5F8FC] py-1.5 pl-8 pr-7 text-xs text-[#10283F] placeholder:text-slate-400 focus:border-[#215ABD] focus:bg-white focus:outline-none"
                />
                {query && (
                  <button
                    type="button"
                    aria-label="Clear search filter"
                    onClick={() => handleQueryUpdate("")}
                    className="absolute right-2 text-slate-400 hover:text-slate-700"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            <ul
              id={listboxId}
              role="listbox"
              aria-label={label}
              className="max-h-60 overflow-y-auto py-1"
            >
              {loading ? (
                <li className="flex items-center justify-center gap-2 px-3 py-5 text-xs text-slate-500">
                  <Loader2 className="h-4 w-4 animate-spin text-[#215ABD]" />
                  Loading directory...
                </li>
              ) : errorMessage ? (
                <li className="px-3 py-4 text-center text-xs text-red-700">
                  <div className="flex items-center justify-center gap-1.5 font-medium">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{errorMessage}</span>
                  </div>
                  {onRetry && (
                    <button
                      type="button"
                      onClick={onRetry}
                      className="mt-2 inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#10283F] hover:bg-slate-50"
                    >
                      <RefreshCw className="h-3 w-3" /> Retry
                    </button>
                  )}
                </li>
              ) : filtered.length === 0 ? (
                <li className="px-3 py-4 text-center text-xs text-slate-500">{resolvedEmpty}</li>
              ) : (
                filtered.map((opt, idx) => {
                  const isSelected = opt.value === value;
                  const isHighlighted = idx === activeIndex;
                  return (
                    <li key={opt.value} role="option" aria-selected={isSelected}>
                      <button
                        type="button"
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => {
                          onChange(opt.value);
                          setOpen(false);
                          handleQueryUpdate("");
                        }}
                        className={`flex w-full items-start justify-between gap-2 px-3 py-2 text-left text-xs transition-colors ${
                          isSelected
                            ? "bg-[#215ABD]/10 font-semibold text-[#10283F]"
                            : isHighlighted
                            ? "bg-slate-100 text-[#10283F]"
                            : "text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="truncate">{opt.label}</span>
                            {opt.badge && (
                              <span
                                className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                  opt.badgeTone === "amber"
                                    ? "bg-amber-100 text-amber-800"
                                    : opt.badgeTone === "blue"
                                    ? "bg-[#215ABD]/10 text-[#215ABD]"
                                    : "bg-[#00796B]/10 text-[#00796B]"
                                }`}
                              >
                                {opt.badge}
                              </span>
                            )}
                          </div>
                          {opt.subtitle && (
                            <p className="mt-0.5 truncate text-[11px] font-normal text-slate-500">
                              {opt.subtitle}
                            </p>
                          )}
                        </div>
                        {isSelected && <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#00796B]" />}
                      </button>
                    </li>
                  );
                })
              )}
            </ul>

            {footerAction && (
              <div className="border-t border-slate-100 bg-[#F5F8FC] p-2">
                {typeof footerAction === "function"
                  ? footerAction(query, () => setOpen(false))
                  : footerAction}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
