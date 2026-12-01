import { useState } from "react";
import type { ApiKeyProvider, ApiProviderStatusDTO } from "@job-aggregator/shared";
import {
  CheckCircle2,
  KeyRound,
  RefreshCw,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import {
  COUNTRY_FILTER_OPTIONS,
  EXPERIENCE_FILTER_OPTIONS,
  type CountryFilter,
  type ExperienceFilter,
  type JobFilters,
  type LocationPill,
  type PlatformFilter,
  type SyncStatus,
} from "../types.js";
import { ApiKeyControls } from "./ApiKeyControls.js";

interface TopFilterBarProps {
  filters: JobFilters;
  availableSkills: string[];
  totalCount: number;
  filteredCount: number;
  syncStatus: SyncStatus;
  providers: ApiProviderStatusDTO[];
  updatingProvider: ApiKeyProvider | null;
  onChangeFilters: (updater: (prev: JobFilters) => JobFilters) => void;
  onResetFilters: () => void;
  onSync: (secretOverride?: string) => void;
  onDismissSyncStatus: () => void;
  onToggleProvider: (provider: ApiKeyProvider, enabled: boolean) => void;
  onResetProviderUsage: (provider: ApiKeyProvider) => void;
}

const LOCATION_PILLS: Array<{ key: LocationPill; label: string }> = [
  { key: "remote", label: "Remote" },
  { key: "hyderabad", label: "Hyderabad" },
  { key: "bengaluru", label: "Bengaluru" },
];

const PLATFORM_PILLS: Array<{ key: PlatformFilter; label: string }> = [
  { key: "all", label: "All Platforms" },
  { key: "linkedin", label: "LinkedIn" },
  { key: "naukri", label: "Naukri" },
  { key: "ats", label: "Direct Career (ATS)" },
  { key: "other", label: "Indeed / Other" },
];

export function TopFilterBar({
  filters,
  availableSkills,
  totalCount,
  filteredCount,
  syncStatus,
  providers,
  updatingProvider,
  onChangeFilters,
  onResetFilters,
  onSync,
  onDismissSyncStatus,
  onToggleProvider,
  onResetProviderUsage,
}: TopFilterBarProps) {
  const [secretInput, setSecretInput] = useState("");

  const hasActiveFilters =
    filters.search.trim() !== "" ||
    filters.last24h ||
    filters.directOnly ||
    filters.minMatch60 ||
    filters.locations.length > 0 ||
    filters.skill !== "" ||
    filters.platform !== "all" ||
    filters.experience !== "all" ||
    filters.country !== "all";

  function toggleLocation(loc: LocationPill) {
    onChangeFilters((prev) => {
      const exists = prev.locations.includes(loc);
      return {
        ...prev,
        locations: exists
          ? prev.locations.filter((item) => item !== loc)
          : [...prev.locations, loc],
      };
    });
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/80">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        {/* Search input */}
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={filters.search}
            onChange={(e) =>
              onChangeFilters((prev) => ({ ...prev, search: e.target.value }))
            }
            placeholder="Search role title or company..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pr-9 pl-10 text-sm text-slate-900 placeholder-slate-400 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder-slate-500"
          />
          {filters.search && (
            <button
              type="button"
              onClick={() =>
                onChangeFilters((prev) => ({ ...prev, search: "" }))
              }
              aria-label="Clear search"
              className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Country, Experience & Skill dropdowns + Sync button */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by country"
            value={filters.country}
            onChange={(e) =>
              onChangeFilters((prev) => ({
                ...prev,
                country: e.target.value as CountryFilter,
              }))
            }
            className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-800 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            {COUNTRY_FILTER_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by experience level"
            value={filters.experience}
            onChange={(e) =>
              onChangeFilters((prev) => ({
                ...prev,
                experience: e.target.value as ExperienceFilter,
              }))
            }
            className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-800 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            {EXPERIENCE_FILTER_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by skill"
            value={filters.skill}
            onChange={(e) =>
              onChangeFilters((prev) => ({ ...prev, skill: e.target.value }))
            }
            className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-800 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            <option value="">All Skills</option>
            {availableSkills.map((skill) => (
              <option key={skill} value={skill}>
                {skill}
              </option>
            ))}
          </select>

          {/* Sync New Jobs button */}
          <button
            type="button"
            disabled={syncStatus.state === "loading"}
            onClick={() => onSync()}
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <RefreshCw
              className={`h-4 w-4 ${
                syncStatus.state === "loading" ? "animate-spin" : ""
              }`}
            />
            {syncStatus.state === "loading" ? "Syncing..." : "Sync New Jobs"}
          </button>
        </div>
      </div>

      {/* Quick toggle pills */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800/80">
        <div className="flex flex-wrap items-center gap-2">
          <FilterPill
            active={filters.last24h}
            onClick={() =>
              onChangeFilters((prev) => ({ ...prev, last24h: !prev.last24h }))
            }
            label="Posted Last 24h"
          />
          <FilterPill
            active={filters.directOnly}
            onClick={() =>
              onChangeFilters((prev) => ({
                ...prev,
                directOnly: !prev.directOnly,
              }))
            }
            label="Direct Career Page Only"
          />
          <FilterPill
            active={filters.minMatch60}
            onClick={() =>
              onChangeFilters((prev) => ({
                ...prev,
                minMatch60: !prev.minMatch60,
              }))
            }
            label="Match >= 60%"
          />

          <span className="mx-0.5 hidden h-4 w-px bg-slate-200 sm:inline-block dark:bg-slate-700" />

          <FilterPill
            active={filters.country === "india"}
            onClick={() =>
              onChangeFilters((prev) => ({
                ...prev,
                country: prev.country === "india" ? "all" : "india",
              }))
            }
            label="India"
          />
          {LOCATION_PILLS.map((pill) => (
            <FilterPill
              key={pill.key}
              active={filters.locations.includes(pill.key)}
              onClick={() => toggleLocation(pill.key)}
              label={pill.label}
            />
          ))}

          {hasActiveFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="ml-1 text-xs font-medium text-slate-500 underline-offset-2 hover:text-slate-900 hover:underline dark:text-slate-400 dark:hover:text-slate-200"
            >
              Reset
            </button>
          )}
        </div>

        <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
          Showing {filteredCount} of {totalCount} jobs
        </p>
      </div>

      {/* Platform Source filter row */}
      <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2.5 dark:border-slate-800/80">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Platform:
        </span>
        {PLATFORM_PILLS.map((pill) => (
          <FilterPill
            key={pill.key}
            active={filters.platform === pill.key}
            onClick={() =>
              onChangeFilters((prev) => ({ ...prev, platform: pill.key }))
            }
            label={pill.label}
          />
        ))}
      </div>

      {/* API Key Quota & Sync Toggles */}
      <ApiKeyControls
        providers={providers}
        updatingProvider={updatingProvider}
        onToggleProvider={onToggleProvider}
        onResetUsage={onResetProviderUsage}
      />

      {/* Sync status feedback */}
      {syncStatus.state === "success" && (
        <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-200">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span>
              <strong>
                +{syncStatus.summary.insertedCount} new job
                {syncStatus.summary.insertedCount === 1 ? "" : "s"} added
              </strong>{" "}
              ({syncStatus.summary.fetchedCount} fetched,{" "}
              {syncStatus.summary.relevantCount} relevant,{" "}
              {syncStatus.summary.duplicatesSkipped} duplicates skipped).
            </span>
          </div>
          <button
            type="button"
            onClick={onDismissSyncStatus}
            className="rounded p-0.5 hover:bg-emerald-200/50 dark:hover:bg-emerald-900/50"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {syncStatus.state === "needs-secret" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (secretInput.trim()) {
              onSync(secretInput.trim());
            }
          }}
          className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200"
        >
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 shrink-0" />
            <span>Enter CRON_SECRET to authorize job sync:</span>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="password"
              value={secretInput}
              onChange={(e) => setSecretInput(e.target.value)}
              placeholder="CRON_SECRET"
              className="rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-xs text-slate-900 outline-none focus:border-indigo-500 dark:border-amber-700 dark:bg-slate-950 dark:text-slate-100"
            />
            <button
              type="submit"
              className="rounded-lg bg-indigo-600 px-3 py-1 font-semibold text-white hover:bg-indigo-500"
            >
              Unlock &amp; Sync
            </button>
            <button
              type="button"
              onClick={onDismissSyncStatus}
              className="rounded p-1 hover:bg-amber-200/40 dark:hover:bg-amber-900/40"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </form>
      )}

      {syncStatus.state === "error" && (
        <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-200">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 shrink-0" />
            <span>Sync failed: {syncStatus.message}</span>
          </div>
          <button
            type="button"
            onClick={onDismissSyncStatus}
            className="rounded p-0.5 hover:bg-rose-200/40 dark:hover:bg-rose-900/40"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </section>
  );
}

function FilterPill({
  active,
  label,
  onClick,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
        active
          ? "border-indigo-500 bg-indigo-600 text-white shadow-xs dark:border-indigo-400 dark:bg-indigo-500"
          : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:border-slate-600 dark:hover:bg-slate-800"
      }`}
    >
      {label}
    </button>
  );
}
