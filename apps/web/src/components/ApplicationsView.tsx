import { useMemo, useState } from "react";
import type { ApplicationDTO, ApplicationStatus } from "@job-aggregator/shared";
import { APPLICATION_STATUSES } from "@job-aggregator/shared";
import {
  Check,
  ExternalLink,
  FileText,
  Save,
  TrendingUp,
} from "lucide-react";
import { CopyReferralButton } from "./CopyReferralButton.js";
import { JdSnapshotModal } from "./JdSnapshotModal.js";

interface ApplicationsViewProps {
  applications: ApplicationDTO[];
  profileSkills: string[];
  onUpdateApplication: (
    id: string,
    patch: {
      status?: ApplicationStatus;
      notes?: string | null;
      referralContact?: string | null;
    }
  ) => Promise<void>;
}

const STATUS_BADGE_CLASSES: Record<ApplicationStatus, string> = {
  SAVED:
    "border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200",
  APPLIED:
    "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-300",
  INTERVIEWING:
    "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
  REJECTED:
    "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300",
  OFFER:
    "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300",
};

function isSameLocalDay(isoDate: string, reference = new Date()): boolean {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return false;
  return (
    date.getFullYear() === reference.getFullYear() &&
    date.getMonth() === reference.getMonth() &&
    date.getDate() === reference.getDate()
  );
}

export function ApplicationsView({
  applications,
  profileSkills,
  onUpdateApplication,
}: ApplicationsViewProps) {
  const [statusFilter, setStatusFilter] = useState<ApplicationStatus | "ALL">(
    "ALL"
  );
  const [snapshotApp, setSnapshotApp] = useState<ApplicationDTO | null>(null);
  const [draftNotes, setDraftNotes] = useState<Record<string, string>>({});
  const [draftReferral, setDraftReferral] = useState<Record<string, string>>(
    {}
  );
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);

  const stats = useMemo(() => {
    const appliedApps = applications.filter((app) => app.status !== "SAVED");
    const appliedToday = appliedApps.filter((app) =>
      isSameLocalDay(app.appliedAt)
    ).length;
    const totalApplied = appliedApps.length;
    const interviewing = applications.filter(
      (app) => app.status === "INTERVIEWING"
    ).length;
    const offers = applications.filter((app) => app.status === "OFFER").length;
    const conversionRate =
      totalApplied > 0
        ? Math.round(((interviewing + offers) / totalApplied) * 100)
        : 0;

    return {
      appliedToday,
      totalApplied,
      interviewing,
      offers,
      conversionRate,
      savedCount: applications.length - totalApplied,
    };
  }, [applications]);

  const visible =
    statusFilter === "ALL"
      ? applications
      : applications.filter((app) => app.status === statusFilter);

  async function handleSaveMeta(app: ApplicationDTO) {
    setSavingId(app.id);
    try {
      await onUpdateApplication(app.id, {
        notes: (draftNotes[app.id] ?? app.notes ?? "").trim() || null,
        referralContact:
          (draftReferral[app.id] ?? app.referralContact ?? "").trim() || null,
      });
      setSavedId(app.id);
      window.setTimeout(() => {
        setSavedId((curr) => (curr === app.id ? null : curr));
      }, 2000);
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div className="space-y-5">
      {/* Pipeline Stats */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Applied Today"
          value={String(stats.appliedToday)}
          subtext="Since midnight local time"
        />
        <StatCard
          label="Total Applied"
          value={String(stats.totalApplied)}
          subtext={
            stats.savedCount > 0
              ? `+ ${stats.savedCount} saved`
              : "Active & closed pipeline"
          }
        />
        <StatCard
          label="Interviewing"
          value={String(stats.interviewing)}
          subtext={
            stats.offers > 0
              ? `${stats.offers} offer${stats.offers === 1 ? "" : "s"} received`
              : "In active interview loops"
          }
          accent="amber"
        />
        <StatCard
          label="Conversion Rate"
          value={`${stats.conversionRate}%`}
          subtext="(Interviewing + Offers) / Applied"
          accent="emerald"
        />
      </section>

      {/* Status Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setStatusFilter("ALL")}
          className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
            statusFilter === "ALL"
              ? "border-indigo-500 bg-indigo-600 text-white"
              : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
          }`}
        >
          All ({applications.length})
        </button>
        {APPLICATION_STATUSES.map((status) => {
          const count = applications.filter((a) => a.status === status).length;
          return (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                statusFilter === status
                  ? "border-indigo-500 bg-indigo-600 text-white"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
              }`}
            >
              {status} ({count})
            </button>
          );
        })}
      </div>

      {/* Application List */}
      {visible.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900/40 dark:text-slate-400">
          {applications.length === 0
            ? 'No tracked applications yet. Click "Apply ↗" on any job card to start tracking.'
            : "No applications match this status filter."}
        </div>
      ) : (
        <div className="grid gap-3.5">
          {visible.map((app) => {
            const noteValue = draftNotes[app.id] ?? app.notes ?? "";
            const referralValue =
              draftReferral[app.id] ?? app.referralContact ?? "";
            const isDirty =
              (draftNotes[app.id] !== undefined &&
                draftNotes[app.id] !== (app.notes ?? "")) ||
              (draftReferral[app.id] !== undefined &&
                draftReferral[app.id] !== (app.referralContact ?? ""));

            return (
              <article
                key={app.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/70"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-semibold text-slate-700 dark:text-slate-300">
                        {app.job?.company ?? "Unknown Company"}
                      </span>
                      {app.job?.location && <span>· {app.job.location}</span>}
                      <span className="font-mono">
                        · {new Date(app.appliedAt).toLocaleDateString()}
                      </span>
                    </div>
                    <h3 className="mt-1 text-base font-semibold text-slate-900 dark:text-white">
                      {app.job?.title ?? app.jobId}
                    </h3>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <CopyReferralButton
                      title={app.job?.title ?? "Software Role"}
                      company={app.job?.company ?? "your company"}
                      applyUrl={app.job?.applyUrl ?? ""}
                      externalId={app.job?.externalId}
                      matchedSkills={app.job?.matchedSkills}
                      profileSkills={profileSkills}
                    />

                    <button
                      type="button"
                      onClick={() => setSnapshotApp(app)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      View Saved JD Snapshot
                    </button>

                    {app.job?.applyUrl && (
                      <a
                        href={app.job.applyUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                      >
                        Posting <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}

                    <select
                      aria-label="Application status"
                      value={app.status}
                      onChange={(e) =>
                        void onUpdateApplication(app.id, {
                          status: e.target.value as ApplicationStatus,
                        })
                      }
                      className={`rounded-xl border px-3 py-1.5 text-xs font-semibold outline-none ${
                        STATUS_BADGE_CLASSES[app.status]
                      }`}
                    >
                      {APPLICATION_STATUSES.map((status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Inline editable Referral Contact & Notes */}
                <div className="mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-[1fr_1.4fr_auto] sm:items-end dark:border-slate-800/80">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Referral Contact
                    </label>
                    <input
                      type="text"
                      value={referralValue}
                      onChange={(e) =>
                        setDraftReferral((prev) => ({
                          ...prev,
                          [app.id]: e.target.value,
                        }))
                      }
                      placeholder="Name, LinkedIn URL, or email..."
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder-slate-400 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder-slate-500"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Notes
                    </label>
                    <input
                      type="text"
                      value={noteValue}
                      onChange={(e) =>
                        setDraftNotes((prev) => ({
                          ...prev,
                          [app.id]: e.target.value,
                        }))
                      }
                      placeholder="Interview rounds, recruiter feedback, follow-ups..."
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder-slate-400 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder-slate-500"
                    />
                  </div>

                  <button
                    type="button"
                    disabled={savingId === app.id || (!isDirty && savedId !== app.id)}
                    onClick={() => void handleSaveMeta(app)}
                    className={`inline-flex h-[34px] items-center justify-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold transition ${
                      savedId === app.id
                        ? "border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                        : isDirty
                          ? "bg-indigo-600 text-white hover:bg-indigo-500"
                          : "border border-slate-200 bg-slate-100 text-slate-400 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-500"
                    }`}
                  >
                    {savedId === app.id ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        Saved
                      </>
                    ) : (
                      <>
                        <Save className="h-3.5 w-3.5" />
                        {savingId === app.id ? "Saving..." : "Save"}
                      </>
                    )}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <JdSnapshotModal
        application={snapshotApp}
        onClose={() => setSnapshotApp(null)}
      />
    </div>
  );
}

function StatCard({
  label,
  value,
  subtext,
  accent = "default",
}: {
  label: string;
  value: string;
  subtext: string;
  accent?: "default" | "amber" | "emerald";
}) {
  const valueClass =
    accent === "emerald"
      ? "text-emerald-600 dark:text-emerald-400"
      : accent === "amber"
        ? "text-amber-600 dark:text-amber-400"
        : "text-slate-900 dark:text-white";

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900/70">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
          {label}
        </span>
        {accent === "emerald" && (
          <TrendingUp className="h-3.5 w-3.5 text-emerald-500" />
        )}
      </div>
      <p className={`mt-1.5 font-mono text-2xl font-bold ${valueClass}`}>
        {value}
      </p>
      <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
        {subtext}
      </p>
    </div>
  );
}
