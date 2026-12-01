import { useEffect } from "react";
import type { JobDTO } from "@job-aggregator/shared";
import { Briefcase, Building2, Clock, MapPin, X } from "lucide-react";
import { formatRelativeDate, isPostedLast24h } from "../types.js";
import { extractExperienceRequirement } from "../utils/experience.js";
import { ApplyActionControl } from "./ApplyActionControl.js";
import { CopyReferralButton } from "./CopyReferralButton.js";

interface JobDrawerProps {
  job: JobDTO | null;
  profileSkills: string[];
  isPendingConfirm: boolean;
  isSavingApply: boolean;
  onClose: () => void;
  onStartApply: (job: JobDTO) => void;
  onConfirmApply: (job: JobDTO, didApply: boolean) => void;
}

export function JobDrawer({
  job,
  profileSkills,
  isPendingConfirm,
  isSavingApply,
  onClose,
  onStartApply,
  onConfirmApply,
}: JobDrawerProps) {
  useEffect(() => {
    if (!job) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [job, onClose]);

  if (!job) return null;

  const isNew = isPostedLast24h(job.postedAt);
  const experience = extractExperienceRequirement(job.title, job.description);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/60 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={job.title}
    >
      <div
        className="flex h-full w-full max-w-2xl flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-950"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <header className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-5 dark:border-slate-800">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-300">
                <Building2 className="h-3.5 w-3.5 text-slate-400" />
                {job.company}
              </span>
              {job.isDirectCareerPage ? (
                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-medium text-emerald-700 dark:border-emerald-800/70 dark:bg-emerald-950/60 dark:text-emerald-300">
                  Direct Career · {job.source}
                </span>
              ) : (
                <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  Job Board · {job.source}
                </span>
              )}
              {isNew && (
                <span className="rounded-full border border-sky-200 bg-sky-50 px-2 py-0.5 font-semibold text-sky-700 dark:border-sky-800/70 dark:bg-sky-950/60 dark:text-sky-300">
                  New (24h)
                </span>
              )}
            </div>

            <h2 className="mt-2 text-lg font-semibold tracking-tight text-slate-900 dark:text-white">
              {job.title}
            </h2>

            <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" />
                {job.location} · {job.workMode}
              </span>
              {experience.label && (
                <span className="inline-flex items-center gap-1 font-medium text-violet-600 dark:text-violet-400">
                  <Briefcase className="h-3.5 w-3.5" />
                  {experience.label}
                </span>
              )}
              <span className="inline-flex items-center gap-1 font-mono">
                <Clock className="h-3.5 w-3.5" />
                {formatRelativeDate(job.postedAt)}
              </span>
              <span className="font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                {job.matchScore}% match
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close job description"
            className="rounded-xl border border-slate-200 p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-900 dark:hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {(job.matchedSkills.length > 0 || job.missingSkills.length > 0) && (
            <div className="mb-5 space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900/60">
              {job.matchedSkills.length > 0 && (
                <div>
                  <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Matched Skills ({job.matchedSkills.length})
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {job.matchedSkills.map((skill) => (
                      <span
                        key={skill}
                        className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-xs font-medium text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {job.missingSkills.length > 0 && (
                <div>
                  <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Missing / Unlisted Keywords ({job.missingSkills.length})
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {job.missingSkills.map((skill) => (
                      <span
                        key={skill}
                        className="rounded-md border border-amber-200/80 bg-amber-50/70 px-2 py-0.5 font-mono text-xs font-medium text-amber-700 dark:border-amber-800/40 dark:bg-amber-950/30 dark:text-amber-300/85"
                      >
                        + {skill}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          <div>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Job Description
            </h3>
            <div className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {job.description || "No job description available."}
            </div>
          </div>
        </div>

        {/* Footer */}
        <footer className="flex items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4 dark:border-slate-800 dark:bg-slate-900/60">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Close
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <CopyReferralButton
              title={job.title}
              company={job.company}
              applyUrl={job.applyUrl}
              externalId={job.externalId}
              matchedSkills={job.matchedSkills}
              profileSkills={profileSkills}
            />
            <ApplyActionControl
              job={job}
              isPendingConfirm={isPendingConfirm}
              isSaving={isSavingApply}
              onStartApply={onStartApply}
              onConfirmApply={onConfirmApply}
            />
          </div>
        </footer>
      </div>
    </div>
  );
}
