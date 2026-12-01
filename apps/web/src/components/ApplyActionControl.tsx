import type { ApplicationStatus, JobDTO } from "@job-aggregator/shared";
import { Check, ExternalLink, X } from "lucide-react";

interface ApplyActionControlProps {
  job: JobDTO;
  isPendingConfirm: boolean;
  isSaving: boolean;
  onStartApply: (job: JobDTO) => void;
  onConfirmApply: (job: JobDTO, didApply: boolean) => void;
}

const TRACKED_BADGE: Record<
  ApplicationStatus,
  { label: string; classes: string }
> = {
  SAVED: {
    label: "Saved",
    classes:
      "border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200",
  },
  APPLIED: {
    label: "Applied ✓",
    classes:
      "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/70 dark:bg-emerald-950/60 dark:text-emerald-300",
  },
  INTERVIEWING: {
    label: "Interviewing ✓",
    classes:
      "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800/70 dark:bg-amber-950/60 dark:text-amber-300",
  },
  REJECTED: {
    label: "Rejected",
    classes:
      "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800/70 dark:bg-rose-950/60 dark:text-rose-300",
  },
  OFFER: {
    label: "Offer ✓",
    classes:
      "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/70 dark:bg-emerald-950/60 dark:text-emerald-300",
  },
};

export function ApplyActionControl({
  job,
  isPendingConfirm,
  isSaving,
  onStartApply,
  onConfirmApply,
}: ApplyActionControlProps) {
  const status = job.application?.status;

  if (isPendingConfirm) {
    return (
      <div className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs dark:border-indigo-800/70 dark:bg-indigo-950/60">
        <span className="font-medium text-indigo-900 dark:text-indigo-200">
          Did you apply?
        </span>
        <button
          type="button"
          disabled={isSaving}
          onClick={() => onConfirmApply(job, true)}
          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-60"
        >
          <Check className="h-3 w-3" />
          {isSaving ? "Saving..." : "Yes"}
        </button>
        <button
          type="button"
          disabled={isSaving}
          onClick={() => onConfirmApply(job, false)}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <X className="h-3 w-3" />
          No
        </button>
      </div>
    );
  }

  if (
    status === "APPLIED" ||
    status === "INTERVIEWING" ||
    status === "OFFER"
  ) {
    const badge = TRACKED_BADGE[status];
    return (
      <div className="flex items-center gap-1.5">
        <span
          className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold ${badge.classes}`}
        >
          {badge.label}
        </span>
        <a
          href={job.applyUrl}
          target="_blank"
          rel="noopener noreferrer"
          title="Open job posting again"
          className="inline-flex items-center rounded-xl border border-slate-200 p-1.5 text-slate-500 transition hover:bg-slate-50 hover:text-slate-800 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
        >
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>
    );
  }

  const secondaryBadge = status ? TRACKED_BADGE[status] : null;

  return (
    <div className="flex items-center gap-1.5">
      {secondaryBadge && (
        <span
          className={`inline-flex items-center rounded-xl border px-2.5 py-1.5 text-xs font-semibold ${secondaryBadge.classes}`}
        >
          {secondaryBadge.label}
        </span>
      )}
      <a
        href={job.applyUrl}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => onStartApply(job)}
        className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-500"
      >
        Apply ↗
      </a>
    </div>
  );
}
