"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Building2, CheckCircle2, Clock, ExternalLink, MapPin, PlusCircle } from "lucide-react";
import {
  fetchCollegeDirectory,
  requestCollegeVerification,
  type DirectoryCollegeItem,
} from "@/lib/api-client";
import { COLLEGE_TYPES } from "@/lib/data/colleges-directory";
import { matchesCollegeSearch } from "@/lib/data/college-search";
import { getDistrictsForState, getStatesAndUTs } from "@/lib/data/india-locations";
import { SearchableSelect, type SearchableOption } from "@/components/ui/SearchableSelect";

export interface SelectedCollegeDetails {
  id: string;
  name: string;
  location: string;
  collegeType: string;
  affiliation: string;
  verificationStatus: string;
}

export function CollegeSelector({
  state,
  district,
  selectedCollegeId,
  selectedCollegeName,
  onSelectCollege,
  label = "College / Institution",
  required = true,
}: {
  state: string;
  district: string;
  selectedCollegeId: string;
  selectedCollegeName: string;
  onSelectCollege: (college: SelectedCollegeDetails) => void;
  label?: string;
  required?: boolean;
}) {
  const [collegeTypeFilter, setCollegeTypeFilter] = useState<string>("all");
  const [searchWholeState, setSearchWholeState] = useState(false);
  const [colleges, setColleges] = useState<DirectoryCollegeItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [liveQuery, setLiveQuery] = useState("");

  // "Can't find your college?" inline request state
  const [showRequestForm, setShowRequestForm] = useState(false);
  const [reqName, setReqName] = useState("");
  const [reqLocation, setReqLocation] = useState("");
  const [reqState, setReqState] = useState(state);
  const [reqDistrict, setReqDistrict] = useState(district);
  const [reqType, setReqType] = useState<string>(COLLEGE_TYPES[4]);
  const [reqAffiliation, setReqAffiliation] = useState("");
  const [reqWebsite, setReqWebsite] = useState("");
  const [reqError, setReqError] = useState<string | null>(null);
  const [reqSubmitting, setReqSubmitting] = useState(false);

  useEffect(() => {
    setReqState(state);
    setSearchWholeState(false);
  }, [state]);

  useEffect(() => {
    setReqDistrict(district);
    setSearchWholeState(false);
  }, [district]);

  const loadColleges = useCallback(() => {
    let cancelled = false;
    setLoading(true);
    setFetchError(null);

    void fetchCollegeDirectory({
      state: state || undefined,
      district: !searchWholeState && district ? district : undefined,
      type: collegeTypeFilter !== "all" ? collegeTypeFilter : undefined,
    }).then((res) => {
      if (cancelled) return;
      setLoading(false);
      if (!res.ok || !res.data) {
        setFetchError(res.error || "Unable to load college directory.");
        setColleges([]);
        return;
      }
      setColleges(res.data.colleges);
    });

    return () => {
      cancelled = true;
    };
  }, [state, district, collegeTypeFilter, searchWholeState]);

  useEffect(() => {
    return loadColleges();
  }, [loadColleges]);

  const collegeOptions: SearchableOption[] = useMemo(
    () =>
      colleges.map((c) => {
        const displayLoc = c.location || `${c.district}, ${c.state}`;
        const aliasesText = (c.aliases || []).join(" ");
        return {
          value: c.id,
          label: c.name,
          subtitle: `${displayLoc} • ${c.collegeType}${c.affiliation ? ` • ${c.affiliation}` : ""}`,
          searchText: `${c.name} ${displayLoc} ${c.district} ${c.state} ${c.affiliation} ${aliasesText}`,
          badge: c.verificationStatus === "verified" ? "Verified" : "Pending Verification",
          badgeTone: c.verificationStatus === "verified" ? "teal" : "amber",
        };
      }),
    [colleges]
  );

  const selectedObj = useMemo(
    () => colleges.find((c) => c.id === selectedCollegeId) || null,
    [colleges, selectedCollegeId]
  );

  const stateOptions: SearchableOption[] = useMemo(
    () =>
      getStatesAndUTs().map((s) => ({
        value: s.name,
        label: s.name,
        subtitle: `${s.type} (${s.districts.length} districts)`,
      })),
    []
  );

  const reqDistrictOptions: SearchableOption[] = useMemo(
    () => getDistrictsForState(reqState).map((d) => ({ value: d, label: d })),
    [reqState]
  );

  const openVerificationForm = (prefillName?: string) => {
    if (prefillName && prefillName.trim().length > 0) {
      setReqName(prefillName.trim());
    }
    setShowRequestForm(true);
  };

  const handleRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setReqError(null);

    if (reqName.trim().length < 3) {
      setReqError("Please enter the full college or institution name.");
      return;
    }
    if (!reqState || !reqDistrict) {
      setReqError("Please select both State and District for your institution.");
      return;
    }

    setReqSubmitting(true);
    const res = await requestCollegeVerification({
      name: reqName.trim(),
      location: reqLocation.trim(),
      state: reqState,
      district: reqDistrict,
      collegeType: reqType,
      affiliation: reqAffiliation.trim(),
      website: reqWebsite.trim(),
    });
    setReqSubmitting(false);

    if (!res.ok || !res.data) {
      setReqError(res.error || "Unable to submit verification request.");
      return;
    }

    const created = res.data.college;
    setColleges((prev) => [created, ...prev]);
    onSelectCollege({
      id: created.id,
      name: created.name,
      location: created.location || `${created.district}, ${created.state}`,
      collegeType: created.collegeType,
      affiliation: created.affiliation,
      verificationStatus: created.verificationStatus,
    });
    setShowRequestForm(false);
    setReqName("");
    setReqLocation("");
    setReqAffiliation("");
    setReqWebsite("");
  };

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-[#F5F8FC]/70 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Building2 className="h-4 w-4 text-[#215ABD]" />
          <span className="text-xs font-semibold uppercase tracking-wider text-[#10283F]">
            College Directory Selection
          </span>
        </div>
        <select
          aria-label="Filter by college type"
          value={collegeTypeFilter}
          onChange={(e) => setCollegeTypeFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs text-[#10283F]"
        >
          <option value="all">All Institution Types</option>
          {COLLEGE_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </div>

      <SearchableSelect
        label={label}
        required={required}
        value={selectedCollegeId}
        onChange={(val) => {
          const found = colleges.find((c) => c.id === val);
          if (found) {
            onSelectCollege({
              id: found.id,
              name: found.name,
              location: found.location || `${found.district}, ${found.state}`,
              collegeType: found.collegeType,
              affiliation: found.affiliation,
              verificationStatus: found.verificationStatus,
            });
          } else {
            onSelectCollege({
              id: "",
              name: "",
              location: "",
              collegeType: "",
              affiliation: "",
              verificationStatus: "",
            });
          }
        }}
        options={collegeOptions}
        loading={loading}
        errorMessage={fetchError}
        onRetry={() => loadColleges()}
        onQueryChange={setLiveQuery}
        customFilter={(opt, q) =>
          matchesCollegeSearch([opt.label, opt.subtitle, opt.searchText], q, opt.label)
        }
        placeholder={
          !state
            ? "Select State above first or search across India"
            : !searchWholeState && district
            ? `Search colleges in ${district}, ${state}`
            : `Search colleges across ${state}`
        }
        searchPlaceholder="Search by college name, abbreviation (e.g. CIET), or locality..."
        emptyMessage={(q) => {
          if (q.trim()) {
            return `No colleges matching "${q.trim()}" in ${
              !searchWholeState && district ? `${district}, ` : ""
            }${state || "India"}.`;
          }
          return district && !searchWholeState
            ? `No directory entries currently match ${district}, ${state}. Try searching all of ${state} or request verification below.`
            : "No matching college found. Submit a verification request below.";
        }}
        footerAction={(q, close) => (
          <div className="space-y-1.5">
            {state && district && !searchWholeState && (
              <button
                type="button"
                onClick={() => setSearchWholeState(true)}
                className="flex w-full items-center justify-center rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-[#10283F] hover:bg-slate-50"
              >
                Expand search across all districts in {state}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                close();
                openVerificationForm(q);
              }}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-[#215ABD]/40 bg-white px-3 py-1.5 text-xs font-semibold text-[#215ABD] hover:bg-[#215ABD]/5"
            >
              <PlusCircle className="h-3.5 w-3.5" />
              Can&apos;t find your college? Request Verification
            </button>
          </div>
        )}
      />

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="text-slate-500">
          {loading
            ? "Loading matching institutions..."
            : `Showing ${colleges.length} institution${colleges.length === 1 ? "" : "s"}${
                state
                  ? ` in ${!searchWholeState && district ? `${district}, ` : ""}${state}`
                  : " across India"
              }.`}
        </span>
        <div className="flex items-center gap-3">
          {state && district && searchWholeState && (
            <button
              type="button"
              onClick={() => setSearchWholeState(false)}
              className="font-medium text-slate-600 hover:underline"
            >
              Limit to {district}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              if (showRequestForm) setShowRequestForm(false);
              else openVerificationForm(liveQuery);
            }}
            className="font-semibold text-[#215ABD] hover:underline"
          >
            {showRequestForm ? "Hide verification request form" : "Can't find your college?"}
          </button>
        </div>
      </div>

      {/* Selected College Confirmation Details */}
      {selectedCollegeName && (
        <div className="rounded-lg border border-slate-200 bg-white p-3 text-xs">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="font-semibold text-[#10283F]">{selectedCollegeName}</p>
              {selectedObj && (
                <p className="mt-0.5 flex flex-wrap items-center gap-1 text-slate-600">
                  <MapPin className="h-3 w-3 shrink-0 text-[#00796B]" />
                  <span>
                    {selectedObj.location || `${selectedObj.district}, ${selectedObj.state}`} •{" "}
                    {selectedObj.collegeType}
                    {selectedObj.affiliation ? ` • ${selectedObj.affiliation}` : ""}
                  </span>
                </p>
              )}
            </div>
            {selectedObj?.verificationStatus === "pending" ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                <Clock className="h-3 w-3" />
                Pending Verification
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#00796B]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#00796B]">
                <CheckCircle2 className="h-3 w-3" />
                Verified Directory
              </span>
            )}
          </div>
          {selectedObj?.website && (
            <a
              href={selectedObj.website}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-[#215ABD] hover:underline"
            >
              {selectedObj.website}
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>
      )}

      {/* Request New College Form */}
      {showRequestForm && (
        <div className="rounded-xl border border-amber-300 bg-white p-4 space-y-3">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#10283F]">
              Request New College Verification
            </h3>
            <p className="mt-0.5 text-xs text-slate-600">
              Submitted colleges are saved as <strong>Pending Verification</strong> until reviewed by
              an administrator.
            </p>
          </div>

          {reqError && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800"
            >
              {reqError}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="req-col-name" className="block text-xs font-medium text-[#10283F]">
                Official College Name *
              </label>
              <input
                id="req-col-name"
                type="text"
                value={reqName}
                onChange={(e) => setReqName(e.target.value)}
                placeholder="e.g., Chalapathi Institute of Engineering and Technology"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-[#10283F]"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="req-col-loc" className="block text-xs font-medium text-[#10283F]">
                Campus Locality / Town (optional)
              </label>
              <input
                id="req-col-loc"
                type="text"
                value={reqLocation}
                onChange={(e) => setReqLocation(e.target.value)}
                placeholder="e.g., Lam, Guntur"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-[#10283F]"
              />
            </div>

            <SearchableSelect
              label="State / UT"
              required
              value={reqState}
              onChange={(val) => {
                setReqState(val);
                setReqDistrict("");
              }}
              options={stateOptions}
              placeholder="Select state"
            />

            <SearchableSelect
              label="District"
              required
              value={reqDistrict}
              onChange={setReqDistrict}
              options={reqDistrictOptions}
              disabled={!reqState}
              placeholder={reqState ? "Select district" : "Select state first"}
            />

            <div>
              <label htmlFor="req-col-type" className="block text-xs font-medium text-[#10283F]">
                Institution Type
              </label>
              <select
                id="req-col-type"
                value={reqType}
                onChange={(e) => setReqType(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-[#10283F]"
              >
                {COLLEGE_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="req-col-aff" className="block text-xs font-medium text-[#10283F]">
                University Affiliation (optional)
              </label>
              <input
                id="req-col-aff"
                type="text"
                value={reqAffiliation}
                onChange={(e) => setReqAffiliation(e.target.value)}
                placeholder="Affiliating University"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-[#10283F]"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="req-col-web" className="block text-xs font-medium text-[#10283F]">
                Official Website (optional)
              </label>
              <input
                id="req-col-web"
                type="url"
                value={reqWebsite}
                onChange={(e) => setReqWebsite(e.target.value)}
                placeholder="https://www.college-example.edu.in"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-[#10283F]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowRequestForm(false)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={reqSubmitting}
              onClick={(e) => void handleRequestSubmit(e)}
              className="rounded-lg bg-[#00796B] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#006357] disabled:opacity-60"
            >
              {reqSubmitting ? "Submitting..." : "Submit Verification Request"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
