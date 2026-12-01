import { useState } from "react";
import { Check, Copy } from "lucide-react";
import {
  buildReferralMessage,
  copyTextToClipboard,
  type ReferralMessageInput,
} from "../utils/referral.js";

interface CopyReferralButtonProps extends ReferralMessageInput {
  className?: string;
}

export function CopyReferralButton({
  title,
  company,
  applyUrl,
  externalId,
  matchedSkills,
  profileSkills,
  className = "",
}: CopyReferralButtonProps) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    const message = buildReferralMessage({
      title,
      company,
      applyUrl,
      externalId,
      matchedSkills,
      profileSkills,
    });
    const ok = await copyTextToClipboard(message);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  }

  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      title="Copy pre-filled LinkedIn referral message"
      className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
        copied
          ? "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
          : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
      } ${className}`}
    >
      {copied ? (
        <>
          <Check className="h-3.5 w-3.5" />
          Copied ✓
        </>
      ) : (
        <>
          <Copy className="h-3.5 w-3.5" />
          Copy Referral Note
        </>
      )}
    </button>
  );
}
