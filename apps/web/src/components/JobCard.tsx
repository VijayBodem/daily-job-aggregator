import type { JobDTO } from "@job-aggregator/shared";
import {
  Briefcase,
  Building2,
  Clock,
  FileText,
  MapPin,
} from "lucide-react";
import { formatRelativeDate, isPostedLast24h } from "../types.js";
import { extractExperienceRequirement } from "../utils/experience.js";
import { ApplyActionControl } from "./ApplyActionControl.js";
import { CopyReferralButton } from "./CopyReferralButton.js";

interface JobCardProps {
  job: JobDTO;
  profileSkills: string[];
  isPendingConfirm: boolean;
  isSavingApply: boolean;
  onViewJd: (job: JobDTO) => void;
  onStartApply: (job: JobDTO) => void;
  onConfirmApply: (job: JobDTO, didApply: boolean) => void;
}

function getMatchTone(score: number): {
  pill: string;
  bar: string;
} {
  if (score >= 70) {
    return {
      pill: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/70 dark:bg-emerald-950/60 dark:text-emerald-300",
      bar: "bg-emerald-500",
    };
  }
  if (score >= 45) {
    return {
      pill: "border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-800/70 dark:bg-indigo-950/60 dark:text-indigo-300",
      bar: "bg-indigo-500",
    };
  }
  return {
    pill: "border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300",
    bar: "bg-slate-400",
  };
}

function renderSourceBadge(source: string, isDirectCareerPage: boolean) {
  if (isDirectCareerPage) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-medium text-emerald-700 dark:border-emerald-800/70 dark:bg-emerald-950/60 dark:text-emerald-300">
        Direct Career · {source}
      </span>
    );
  }

  const lower = source.toLowerCase();
  if (lower.includes("linkedin")) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 font-medium text-blue-700 dark:border-blue-800/70 dark:bg-blue-950/60 dark:text-blue-300">
        LinkedIn
      </span>
    );
  }
  if (lower.includes("naukri")) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-cyan-200 bg-cyan-50 px-2.5 py-0.5 font-medium text-cyan-700 dark:border-cyan-800/70 dark:bg-cyan-950/60 dark:text-cyan-300">
        Naukri
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
      Job Board · {source}
    </span>
  );
}

export function JobCard({
  job,
  profileSkills,
  isPendingConfirm,
  isSavingApply,
  onViewJd,
  onStartApply,
  onConfirmApply,
}: JobCardProps) {
  const isNew = isPostedLast24h(job.postedAt);
  const matchTone = getMatchTone(job.matchScore);
  const experience = extractExperienceRequirement(job.title, job.description);

  return (
    <article className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-slate-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900/70 dark:hover:border-slate-700">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        {/* Left: Company, Title, Badges */}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-300">
              <Building2 className="h-3.5 w-3.5 text-slate-400" />
              {job.company}
            </span>

            {/* Source badge */}
            {renderSourceBadge(job.source, job.isDirectCareerPage)}

            {isNew && (
              <span className="inline-flex items-center rounded-full border border-sky-200 bg-sky-50 px-2 py-0.5 font-semibold text-sky-700 dark:border-sky-800/70 dark:bg-sky-950/60 dark:text-sky-300">
                New (24h)
              </span>
            )}
          </div>

          <h2 className="mt-1.5 text-base font-semibold tracking-tight text-slate-900 dark:text-white">
            {job.title}
          </h2>

          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-slate-700 dark:border-slate-700/80 dark:bg-slate-800/70 dark:text-slate-300">
              <MapPin className="h-3 w-3 text-slate-400" />
              {job.location} · {job.workMode}
            </span>

            {experience.label && (
              <span className="inline-flex items-center gap-1 rounded-md border border-violet-200 bg-violet-50 px-2 py-0.5 font-medium text-violet-700 dark:border-violet-800/60 dark:bg-violet-950/50 dark:text-violet-300">
                <Briefcase className="h-3 w-3" />
                {experience.label}
              </span>
            )}

            <span className="inline-flex items-center gap-1 font-mono">
              <Clock className="h-3 w-3" />
              {formatRelativeDate(job.postedAt)}
            </span>
          </div>
        </div>

        {/* Right: Match % Progress Pill & Actions */}
        <div className="flex shrink-0 flex-col items-start gap-3 sm:items-end">
          {/* Match % progress pill */}
          <div
            className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold ${matchTone.pill}`}
          >
            <div className="h-1.5 w-14 overflow-hidden rounded-full bg-black/10 dark:bg-white/10">
              <div
                className={`h-full rounded-full transition-all ${matchTone.bar}`}
                style={{ width: `${Math.min(100, Math.max(0, job.matchScore))}%` }}
              />
            </div>
            <span className="font-mono">{job.matchScore}% match</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <CopyReferralButton
              title={job.title}
              company={job.company}
              applyUrl={job.applyUrl}
              externalId={job.externalId}
              matchedSkills={job.matchedSkills}
              profileSkills={profileSkills}
            />

            <button
              type="button"
              onClick={() => onViewJd(job)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <FileText className="h-3.5 w-3.5" />
              View JD
            </button>

            <ApplyActionControl
              job={job}
              isPendingConfirm={isPendingConfirm}
              isSaving={isSavingApply}
              onStartApply={onStartApply}
              onConfirmApply={onConfirmApply}
            />
          </div>
        </div>
      </div>

      {/* Skills row */}
      {(job.matchedSkills.length > 0 || job.missingSkills.length > 0) && (
        <div className="mt-4 flex flex-wrap gap-1.5 border-t border-slate-100 pt-3 dark:border-slate-800/80">
          {job.matchedSkills.map((skill) => (
            <span
              key={`match-${skill}`}
              className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-medium text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300"
            >
              {skill}
            </span>
          ))}
          {job.missingSkills.map((skill) => (
            <span
              key={`miss-${skill}`}
              className="rounded-md border border-amber-200/80 bg-amber-50/70 px-2 py-0.5 font-mono text-[11px] font-medium text-amber-700 dark:border-amber-800/40 dark:bg-amber-950/30 dark:text-amber-300/85"
            >
              + {skill}
            </span>
          ))}
        </div>
      )}
    </article>
  );
}
