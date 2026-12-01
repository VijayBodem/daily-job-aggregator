import type { ApiKeyProvider, ApiProviderStatusDTO } from "@job-aggregator/shared";
import { AlertTriangle, KeyRound, RotateCcw } from "lucide-react";

interface ApiKeyControlsProps {
  providers: ApiProviderStatusDTO[];
  updatingProvider: ApiKeyProvider | null;
  onToggleProvider: (provider: ApiKeyProvider, enabled: boolean) => void;
  onResetUsage: (provider: ApiKeyProvider) => void;
}

function getUsageBadgeClasses(
  used: number,
  limit: number | null,
  configured: boolean
): string {
  if (!configured) {
    return "border-slate-200 bg-slate-100 text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-500";
  }
  if (limit !== null && used >= limit) {
    return "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800/70 dark:bg-rose-950/60 dark:text-rose-300";
  }
  if (limit !== null && used / limit >= 0.75) {
    return "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800/70 dark:bg-amber-950/60 dark:text-amber-300";
  }
  return "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300";
}

export function ApiKeyControls({
  providers,
  updatingProvider,
  onToggleProvider,
  onResetUsage,
}: ApiKeyControlsProps) {
  if (providers.length === 0) return null;

  return (
    <div className="mt-3 border-t border-slate-100 pt-3 dark:border-slate-800/80">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          <KeyRound className="h-3.5 w-3.5 text-indigo-500 dark:text-indigo-400" />
          <span>API Key Quota &amp; Sync Toggles</span>
        </div>
        <span className="text-[11px] text-slate-400 dark:text-slate-500">
          Direct ATS &amp; free boards (Greenhouse, Lever, Ashby, SmartRecruiters, Arbeitnow, Remotive) always sync
        </span>
      </div>

      <div className="grid gap-2 sm:grid-cols-3">
        {providers.map((item) => {
          const isUpdating = updatingProvider === item.provider;
          const isActive = item.configured && item.enabled;
          const badgeClass = getUsageBadgeClasses(
            item.requestsUsed,
            item.requestLimit,
            item.configured
          );
          const usageText = !item.configured
            ? "No key"
            : item.requestLimit !== null
              ? `${item.requestsUsed} / ${item.requestLimit} reqs`
              : `${item.requestsUsed} reqs`;
          const atLimit =
            item.requestLimit !== null && item.requestsUsed >= item.requestLimit;

          return (
            <div
              key={item.provider}
              className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 transition ${
                isActive
                  ? "border-slate-200 bg-slate-50/90 dark:border-slate-700 dark:bg-slate-950/70"
                  : "border-slate-200/70 bg-slate-50/40 opacity-75 dark:border-slate-800/70 dark:bg-slate-950/30"
              }`}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                      !item.configured
                        ? "bg-slate-400"
                        : isActive
                          ? "bg-emerald-500"
                          : "bg-amber-500"
                    }`}
                  />
                  <span className="truncate text-xs font-semibold text-slate-800 dark:text-slate-200">
                    {item.label}
                  </span>
                  {item.lastError && item.configured && (
                    <span
                      title={`Last sync error: ${item.lastError}`}
                      className="text-amber-500"
                    >
                      <AlertTriangle className="h-3.5 w-3.5" />
                    </span>
                  )}
                </div>
                <p className="truncate text-[10px] text-slate-500 dark:text-slate-400">
                  {item.subtitle} · ~{item.callsPerSync} req/sync
                </p>
                {item.lastError && item.configured && (
                  <p
                    title={item.lastError}
                    className="mt-0.5 truncate text-[10px] font-medium text-amber-600 dark:text-amber-400"
                  >
                    {item.lastError.replace(/\s+from\s+https?:\/\/\S+/, "")}
                  </p>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                {/* Request usage badge */}
                <span
                  title={
                    atLimit
                      ? "Quota limit reached — toggle off or reset counter"
                      : `${item.requestsUsed} API requests used`
                  }
                  className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold ${badgeClass}`}
                >
                  {usageText}
                </span>

                {/* Reset usage counter button */}
                {item.configured && item.requestsUsed > 0 && (
                  <button
                    type="button"
                    disabled={isUpdating}
                    onClick={() => onResetUsage(item.provider)}
                    title="Reset request counter to 0"
                    aria-label={`Reset ${item.label} usage counter`}
                    className="rounded-md p-1 text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-700 disabled:opacity-40 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                  >
                    <RotateCcw className="h-3 w-3" />
                  </button>
                )}

                {/* Toggle switch */}
                <button
                  type="button"
                  role="switch"
                  aria-checked={isActive}
                  aria-label={`Toggle ${item.label}`}
                  disabled={!item.configured || isUpdating}
                  title={
                    !item.configured
                      ? "Add API key in .env to enable"
                      : isActive
                        ? `Disable ${item.label} for next sync`
                        : `Enable ${item.label} for next sync`
                  }
                  onClick={() => onToggleProvider(item.provider, !item.enabled)}
                  className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500/40 disabled:cursor-not-allowed disabled:opacity-40 ${
                    isActive
                      ? "bg-indigo-600 dark:bg-indigo-500"
                      : "bg-slate-300 dark:bg-slate-700"
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform ${
                      isActive ? "translate-x-4" : "translate-x-0.5"
                    }`}
                  />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
