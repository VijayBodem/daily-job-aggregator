import { useEffect, useMemo, useState } from "react";
import type {
  ApiKeyProvider,
  ApiProviderStatusDTO,
  ApplicationDTO,
  ApplicationStatus,
  JobDTO,
  UserProfileDTO,
} from "@job-aggregator/shared";
import { Briefcase, Moon, Settings2, Sun } from "lucide-react";
import {
  fetchApplications,
  fetchJobs,
  fetchProfile,
  fetchProviders,
  getStoredCronSecret,
  recordApplication,
  saveCronSecret,
  saveProfile,
  syncJobs,
  UnauthorizedSyncError,
  updateApplication,
  updateProvider,
} from "./api.js";
import { ApplicationsView } from "./components/ApplicationsView.js";
import { JobCard } from "./components/JobCard.js";
import { JobDrawer } from "./components/JobDrawer.js";
import { ProfileSettingsModal } from "./components/ProfileSettingsModal.js";
import { QuickPortalsBar } from "./components/QuickPortalsBar.js";
import { TopFilterBar } from "./components/TopFilterBar.js";
import {
  isPostedLast24h,
  type JobFilters,
  type SyncStatus,
  type ThemeMode,
} from "./types.js";
import { matchesCountryFilter } from "./utils/country.js";
import { matchesExperienceFilter } from "./utils/experience.js";

type Tab = "jobs" | "applications";

const THEME_STORAGE_KEY = "job_aggregator_theme";

const INITIAL_FILTERS: JobFilters = {
  search: "",
  last24h: false,
  directOnly: false,
  minMatch60: false,
  locations: [],
  skill: "",
  platform: "all",
  experience: "all",
  country: "all",
};

function getInitialTheme(): ThemeMode {
  if (typeof window === "undefined") return "dark";
  const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
  return stored === "light" ? "light" : "dark";
}

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme);
  const [activeTab, setActiveTab] = useState<Tab>("jobs");
  const [jobs, setJobs] = useState<JobDTO[]>([]);
  const [applications, setApplications] = useState<ApplicationDTO[]>([]);
  const [profile, setProfile] = useState<UserProfileDTO | null>(null);
  const [providers, setProviders] = useState<ApiProviderStatusDTO[]>([]);
  const [updatingProvider, setUpdatingProvider] =
    useState<ApiKeyProvider | null>(null);
  const [filters, setFilters] = useState<JobFilters>(INITIAL_FILTERS);
  const [selectedJob, setSelectedJob] = useState<JobDTO | null>(null);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [pendingApplyJobIds, setPendingApplyJobIds] = useState<
    Record<string, boolean>
  >({});
  const [applyingJobIds, setApplyingJobIds] = useState<Record<string, boolean>>(
    {}
  );
  const [syncStatus, setSyncStatus] = useState<SyncStatus>({ state: "idle" });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  }, [theme]);

  async function loadAllData() {
    setError(null);
    const [jobsData, appsData, profileData, providersData] = await Promise.all([
      fetchJobs(),
      fetchApplications(),
      fetchProfile(),
      fetchProviders(),
    ]);
    setJobs(jobsData);
    setApplications(appsData);
    setProfile(profileData);
    setProviders(providersData);
  }

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    loadAllData()
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to load data. Ensure API server & PostgreSQL are running."
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const profileSkills = profile?.skills ?? [];

  const availableSkills = useMemo(() => {
    const skillSet = new Set<string>(profileSkills);
    for (const job of jobs) {
      for (const skill of job.matchedSkills) skillSet.add(skill);
      for (const skill of job.missingSkills) skillSet.add(skill);
    }
    return Array.from(skillSet).sort((a, b) => a.localeCompare(b));
  }, [jobs, profileSkills]);

  const filteredJobs = useMemo(() => {
    const searchLower = filters.search.trim().toLowerCase();
    const skillLower = filters.skill.trim().toLowerCase();

    return jobs.filter((job) => {
      if (searchLower) {
        const matchesTitle = job.title.toLowerCase().includes(searchLower);
        const matchesCompany = job.company.toLowerCase().includes(searchLower);
        if (!matchesTitle && !matchesCompany) return false;
      }

      if (filters.last24h && !isPostedLast24h(job.postedAt)) {
        return false;
      }

      if (filters.directOnly && !job.isDirectCareerPage) {
        return false;
      }

      if (filters.minMatch60 && job.matchScore < 60) {
        return false;
      }

      if (filters.locations.length > 0) {
        const locLower = job.location.toLowerCase();
        const workModeLower = job.workMode.toLowerCase();
        const matchesLocation = filters.locations.some((pill) => {
          if (pill === "remote") {
            return workModeLower === "remote" || locLower.includes("remote");
          }
          if (pill === "bengaluru") {
            return (
              locLower.includes("bengaluru") || locLower.includes("bangalore")
            );
          }
          return locLower.includes(pill);
        });
        if (!matchesLocation) return false;
      }

      if (skillLower) {
        const hasMatched = job.matchedSkills.some(
          (s) => s.toLowerCase() === skillLower
        );
        const hasMissing = job.missingSkills.some(
          (s) => s.toLowerCase() === skillLower
        );
        if (!hasMatched && !hasMissing) return false;
      }

      if (filters.platform !== "all") {
        const sourceLower = job.source.toLowerCase();
        if (filters.platform === "linkedin" && !sourceLower.includes("linkedin")) {
          return false;
        }
        if (filters.platform === "naukri" && !sourceLower.includes("naukri")) {
          return false;
        }
        if (filters.platform === "ats" && !job.isDirectCareerPage) {
          return false;
        }
        if (
          filters.platform === "other" &&
          (job.isDirectCareerPage ||
            sourceLower.includes("linkedin") ||
            sourceLower.includes("naukri"))
        ) {
          return false;
        }
      }

      if (!matchesCountryFilter(job, filters.country)) {
        return false;
      }

      if (
        !matchesExperienceFilter(
          job.title,
          job.description,
          filters.experience
        )
      ) {
        return false;
      }

      return true;
    });
  }, [jobs, filters]);

  const recent24hCount = useMemo(
    () => jobs.filter((j) => isPostedLast24h(j.postedAt)).length,
    [jobs]
  );

  async function handleSync(secretOverride?: string) {
    const secret = secretOverride ?? getStoredCronSecret();
    setSyncStatus({ state: "loading" });

    const providerByKey = new Map(providers.map((p) => [p.provider, p]));
    const syncOptions =
      providers.length > 0
        ? {
            includeJSearch: providerByKey.get("jsearch")?.enabled ?? true,
            includeAdzuna: providerByKey.get("adzuna")?.enabled ?? true,
            includeJooble: providerByKey.get("jooble")?.enabled ?? true,
          }
        : undefined;

    try {
      const summary = await syncJobs(secret, syncOptions);
      if (secretOverride) {
        saveCronSecret(secretOverride);
      }
      setSyncStatus({ state: "success", summary });
      await loadAllData();
    } catch (err) {
      if (err instanceof UnauthorizedSyncError) {
        setSyncStatus({
          state: "needs-secret",
          message: err.message,
        });
      } else {
        setSyncStatus({
          state: "error",
          message: err instanceof Error ? err.message : "Sync failed",
        });
      }
    }
  }

  async function handleToggleProvider(
    provider: ApiKeyProvider,
    enabled: boolean
  ) {
    setUpdatingProvider(provider);
    setProviders((prev) =>
      prev.map((item) =>
        item.provider === provider ? { ...item, enabled } : item
      )
    );
    try {
      const updated = await updateProvider(provider, { enabled });
      setProviders((prev) =>
        prev.map((item) => (item.provider === provider ? updated : item))
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update provider toggle"
      );
      const refreshed = await fetchProviders().catch(() => null);
      if (refreshed) setProviders(refreshed);
    } finally {
      setUpdatingProvider(null);
    }
  }

  async function handleResetProviderUsage(provider: ApiKeyProvider) {
    setUpdatingProvider(provider);
    try {
      const updated = await updateProvider(provider, { resetUsage: true });
      setProviders((prev) =>
        prev.map((item) => (item.provider === provider ? updated : item))
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to reset usage counter"
      );
    } finally {
      setUpdatingProvider(null);
    }
  }

  function handleStartApply(job: JobDTO) {
    setPendingApplyJobIds((prev) => ({ ...prev, [job.id]: true }));
  }

  async function handleConfirmApply(job: JobDTO, didApply: boolean) {
    if (!didApply) {
      setPendingApplyJobIds((prev) => {
        const next = { ...prev };
        delete next[job.id];
        return next;
      });
      return;
    }

    setApplyingJobIds((prev) => ({ ...prev, [job.id]: true }));
    try {
      const saved = await recordApplication(job, "APPLIED");
      setJobs((prev) =>
        prev.map((item) =>
          item.id === job.id ? { ...item, application: saved } : item
        )
      );
      setSelectedJob((prev) =>
        prev && prev.id === job.id ? { ...prev, application: saved } : prev
      );
      setApplications((prev) => [
        saved,
        ...prev.filter((app) => app.jobId !== saved.jobId),
      ]);
      setPendingApplyJobIds((prev) => {
        const next = { ...prev };
        delete next[job.id];
        return next;
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? `Could not save application: ${err.message}`
          : "Could not save application"
      );
    } finally {
      setApplyingJobIds((prev) => ({ ...prev, [job.id]: false }));
    }
  }

  async function handleUpdateApplication(
    id: string,
    patch: {
      status?: ApplicationStatus;
      notes?: string | null;
      referralContact?: string | null;
    }
  ) {
    const updated = await updateApplication(id, patch);
    setApplications((prev) =>
      prev.map((app) => (app.id === id ? updated : app))
    );
    setJobs((prev) =>
      prev.map((job) =>
        job.id === updated.jobId ? { ...job, application: updated } : job
      )
    );
  }

  async function handleSaveProfile(payload: {
    targetRoles: string[];
    skills: string[];
    preferredLocations: string[];
  }): Promise<number> {
    const result = await saveProfile(payload);
    setProfile(result.profile);
    const updatedJobs = await fetchJobs();
    setJobs(updatedJobs);
    return result.recalculatedJobsCount;
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur dark:border-slate-800 dark:bg-slate-950/90">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs">
              <Briefcase className="h-4.5 w-4.5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
                  Daily Job Aggregator
                </h1>
                <span className="hidden rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-600 sm:inline-block dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
                  {recent24hCount} new 24h
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Developer job feed &amp; application tracker
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <nav className="flex items-center rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-900">
              <button
                type="button"
                onClick={() => setActiveTab("jobs")}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  activeTab === "jobs"
                    ? "bg-white text-slate-900 shadow-xs dark:bg-indigo-600 dark:text-white"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
                }`}
              >
                Job Feed ({jobs.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("applications")}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  activeTab === "applications"
                    ? "bg-white text-slate-900 shadow-xs dark:bg-indigo-600 dark:text-white"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
                }`}
              >
                Applied &amp; Pipeline ({applications.length})
              </button>
            </nav>

            <button
              type="button"
              onClick={() => setProfileModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Settings2 className="h-3.5 w-3.5" />
              Profile Settings
            </button>

            <button
              type="button"
              onClick={() =>
                setTheme((prev) => (prev === "dark" ? "light" : "dark"))
              }
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
              className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              {theme === "dark" ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6">
        {error && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200">
            {error}
          </div>
        )}

        {activeTab === "jobs" ? (
          <>
            <QuickPortalsBar searchQuery={filters.search} />
            <TopFilterBar
              filters={filters}
              availableSkills={availableSkills}
              totalCount={jobs.length}
              filteredCount={filteredJobs.length}
              syncStatus={syncStatus}
              providers={providers}
              updatingProvider={updatingProvider}
              onChangeFilters={(updater) => setFilters(updater)}
              onResetFilters={() => setFilters(INITIAL_FILTERS)}
              onSync={(secret) => void handleSync(secret)}
              onDismissSyncStatus={() => setSyncStatus({ state: "idle" })}
              onToggleProvider={(provider, enabled) =>
                void handleToggleProvider(provider, enabled)
              }
              onResetProviderUsage={(provider) =>
                void handleResetProviderUsage(provider)
              }
            />

            {loading ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-400">
                Loading job feed...
              </div>
            ) : filteredJobs.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center dark:border-slate-800 dark:bg-slate-900/30">
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                  {jobs.length === 0
                    ? "No jobs in your feed yet."
                    : "No jobs match your active filters."}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {jobs.length === 0
                    ? 'Click "Sync New Jobs" above to fetch roles from Greenhouse, Lever, Arbeitnow, and Remotive.'
                    : "Try clearing one or more filter pills or changing your search query."}
                </p>
              </div>
            ) : (
              <div className="grid gap-3.5">
                {filteredJobs.map((job) => (
                  <JobCard
                    key={job.id}
                    job={job}
                    profileSkills={profileSkills}
                    isPendingConfirm={Boolean(pendingApplyJobIds[job.id])}
                    isSavingApply={Boolean(applyingJobIds[job.id])}
                    onViewJd={setSelectedJob}
                    onStartApply={handleStartApply}
                    onConfirmApply={(j, didApply) =>
                      void handleConfirmApply(j, didApply)
                    }
                  />
                ))}
              </div>
            )}
          </>
        ) : (
          <ApplicationsView
            applications={applications}
            profileSkills={profileSkills}
            onUpdateApplication={handleUpdateApplication}
          />
        )}
      </main>

      <JobDrawer
        job={selectedJob}
        profileSkills={profileSkills}
        isPendingConfirm={Boolean(
          selectedJob && pendingApplyJobIds[selectedJob.id]
        )}
        isSavingApply={Boolean(selectedJob && applyingJobIds[selectedJob.id])}
        onClose={() => setSelectedJob(null)}
        onStartApply={handleStartApply}
        onConfirmApply={(j, didApply) => void handleConfirmApply(j, didApply)}
      />

      <ProfileSettingsModal
        open={profileModalOpen}
        profile={profile}
        onClose={() => setProfileModalOpen(false)}
        onSave={handleSaveProfile}
      />
    </div>
  );
}
