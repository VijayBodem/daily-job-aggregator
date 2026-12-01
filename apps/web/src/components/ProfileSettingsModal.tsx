import { useEffect, useState } from "react";
import type { UserProfileDTO } from "@job-aggregator/shared";
import { Plus, RefreshCw, Settings2, X } from "lucide-react";

interface ProfileSettingsModalProps {
  open: boolean;
  profile: UserProfileDTO | null;
  onClose: () => void;
  onSave: (payload: {
    targetRoles: string[];
    skills: string[];
    preferredLocations: string[];
  }) => Promise<number>;
}

export function ProfileSettingsModal({
  open,
  profile,
  onClose,
  onSave,
}: ProfileSettingsModalProps) {
  const [skills, setSkills] = useState<string[]>([]);
  const [targetRoles, setTargetRoles] = useState<string[]>([]);
  const [preferredLocations, setPreferredLocations] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setSkills(profile?.skills ?? []);
    setTargetRoles(profile?.targetRoles ?? []);
    setPreferredLocations(profile?.preferredLocations ?? []);
    setSaveMessage(null);
    setSaveError(null);
  }, [open, profile]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !saving) onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, saving, onClose]);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSaveError(null);
    setSaveMessage(null);
    try {
      const recalculatedCount = await onSave({
        skills,
        targetRoles,
        preferredLocations,
      });
      setSaveMessage(
        `Profile saved. Recalculated match scores for ${recalculatedCount} existing job${recalculatedCount === 1 ? "" : "s"}.`
      );
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : "Failed to save profile"
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs"
      onClick={() => {
        if (!saving) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Profile Settings"
    >
      <form
        onSubmit={(e) => void handleSubmit(e)}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-950"
      >
        <header className="flex items-center justify-between gap-4 border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <Settings2 className="h-5 w-5 text-indigo-500 dark:text-indigo-400" />
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Profile Settings
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Saving updates your profile and automatically recalculates match
                scores for existing jobs
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Close profile settings"
            className="rounded-xl border border-slate-200 p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-900 dark:hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
          {saveMessage && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800 dark:border-emerald-800/70 dark:bg-emerald-950/50 dark:text-emerald-200">
              {saveMessage}
            </div>
          )}

          {saveError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800 dark:border-rose-800/70 dark:bg-rose-950/50 dark:text-rose-200">
              {saveError}
            </div>
          )}

          <TagListEditor
            label="Skills"
            hint="Matched case-insensitively against job descriptions (supports comma-separated entry)"
            placeholder="Add skill (e.g., GraphQL, Go, Kubernetes)"
            items={skills}
            tone="emerald"
            onChange={setSkills}
          />

          <TagListEditor
            label="Target Roles"
            hint="Used by the job ingestion relevance filter"
            placeholder="Add target role (e.g., Staff Frontend Engineer)"
            items={targetRoles}
            tone="indigo"
            onChange={setTargetRoles}
          />

          <TagListEditor
            label="Preferred Locations"
            hint="Cities or work modes you prioritize"
            placeholder="Add location (e.g., Pune, Remote)"
            items={preferredLocations}
            tone="slate"
            onChange={setPreferredLocations}
          />
        </div>

        <footer className="flex items-center justify-end gap-2.5 border-t border-slate-200 bg-slate-50 px-6 py-4 dark:border-slate-800 dark:bg-slate-900/60">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Close
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-500 disabled:opacity-60"
          >
            {saving && <RefreshCw className="h-3.5 w-3.5 animate-spin" />}
            {saving ? "Saving & Recalculating..." : "Save & Recalculate Scores"}
          </button>
        </footer>
      </form>
    </div>
  );
}

function TagListEditor({
  label,
  hint,
  placeholder,
  items,
  tone,
  onChange,
}: {
  label: string;
  hint: string;
  placeholder: string;
  items: string[];
  tone: "emerald" | "indigo" | "slate";
  onChange: (next: string[]) => void;
}) {
  const [draft, setDraft] = useState("");

  function addItemsFromDraft() {
    const candidates = draft
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (candidates.length === 0) return;

    const seen = new Set(items.map((item) => item.toLowerCase()));
    const next = [...items];
    for (const candidate of candidates) {
      const key = candidate.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        next.push(candidate);
      }
    }
    onChange(next);
    setDraft("");
  }

  function removeItem(target: string) {
    onChange(items.filter((item) => item !== target));
  }

  const badgeStyle =
    tone === "emerald"
      ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300"
      : tone === "indigo"
        ? "border-indigo-200 bg-indigo-50 text-indigo-800 dark:border-indigo-800/60 dark:bg-indigo-950/50 dark:text-indigo-200"
        : "border-slate-200 bg-slate-100 text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200";

  return (
    <section>
      <div className="flex items-baseline justify-between gap-2">
        <label className="text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
          {label} ({items.length})
        </label>
        <span className="text-[11px] text-slate-500 dark:text-slate-400">
          {hint}
        </span>
      </div>

      <div className="mt-2 flex gap-2">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              addItemsFromDraft();
            }
          }}
          placeholder={placeholder}
          className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder-slate-400 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder-slate-500"
        />
        <button
          type="button"
          onClick={addItemsFromDraft}
          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          <Plus className="h-3.5 w-3.5" />
          Add
        </button>
      </div>

      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {items.map((item) => (
          <span
            key={item}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium ${badgeStyle}`}
          >
            {item}
            <button
              type="button"
              onClick={() => removeItem(item)}
              aria-label={`Remove ${item}`}
              className="rounded p-0.5 opacity-70 transition hover:bg-black/10 hover:opacity-100 dark:hover:bg-white/10"
            >
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
      </div>
    </section>
  );
}
