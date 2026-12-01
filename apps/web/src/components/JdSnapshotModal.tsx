import { useEffect } from "react";
import type { ApplicationDTO } from "@job-aggregator/shared";
import { Building2, Calendar, ExternalLink, X } from "lucide-react";

interface JdSnapshotModalProps {
  application: ApplicationDTO | null;
  onClose: () => void;
}

export function JdSnapshotModal({
  application,
  onClose,
}: JdSnapshotModalProps) {
  useEffect(() => {
    if (!application) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [application, onClose]);

  if (!application) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Saved Job Description Snapshot"
    >
      <div
        className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-950"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-300">
                <Building2 className="h-3.5 w-3.5" />
                {application.job?.company ?? "Company"}
              </span>
              <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 font-semibold text-indigo-700 dark:border-indigo-800/70 dark:bg-indigo-950/60 dark:text-indigo-300">
                {application.status}
              </span>
              <span className="inline-flex items-center gap-1 font-mono">
                <Calendar className="h-3 w-3" />
                {new Date(application.appliedAt).toLocaleDateString()}
              </span>
            </div>
            <h2 className="mt-1.5 text-base font-semibold text-slate-900 dark:text-white">
              {application.job?.title ?? "Saved JD Snapshot"}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close snapshot modal"
            className="rounded-xl border border-slate-200 p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-900 dark:hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Archived JD Snapshot
          </p>
          <div className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700 dark:text-slate-300">
            {application.jdSnapshot || "No JD snapshot stored."}
          </div>
        </div>

        <footer className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-6 py-3.5 dark:border-slate-800 dark:bg-slate-900/60">
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Preserved locally even if the external job link expires
          </span>
          <div className="flex items-center gap-2">
            {application.job?.applyUrl && (
              <a
                href={application.job.applyUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                Original Link <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
            >
              Done
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
