import type { RawFetchedJob } from "./types.js";

const POSITIVE_TITLE_PATTERNS: readonly RegExp[] = [
  /\bsoftware\b/i,
  /\bfront[\s-]?end\b/i,
  /\bfull[\s-]?stack\b/i,
  /\bback[\s-]?end\b/i,
  /\bweb\s+(?:developer|engineer)\b/i,
  /\bui\s+(?:developer|engineer)\b/i,
  /\bjavascript\b/i,
  /\btypescript\b/i,
  /\breact(?:\.js)?\b/i,
  /\bnode(?:\.js)?\b/i,
  /\bnext(?:\.js)?\b/i,
  /\bsde(?:[-\s]?(?:1|2|3|i|ii|iii))?\b/i,
  /\bswe\b/i,
  /\bmember of technical staff\b/i,
  /\bplatform engineer\b/i,
  /\bapplication engineer\b/i,
  /\bproduct engineer\b/i,
  /\bsystems engineer\b/i,
  /\bdeveloper\b/i,
  /\bprogrammer\b/i,
  /\bdevops\b/i,
  /\bsite reliability\b|\bsre\b/i,
];

const EXCLUDED_TITLE_PATTERNS: readonly RegExp[] = [
  /\brecruiter\b|\btalent acquisition\b/i,
  /\baccount executive\b|\bsales\b|\bbusiness development\b|\bbdr\b|\bsdr\b/i,
  /\bmarketing\b|\bgrowth manager\b|\bcontent writer\b|\bcopywriter\b/i,
  /\bhuman resources\b|\bpeople partner\b|\bhr\b/i,
  /\bfinance\b|\baccountant\b|\baccounting\b|\bpayroll\b|\btax\b/i,
  /\blegal\b|\bcounsel\b|\bcompliance\b/i,
  /\bcustomer support\b|\bcustomer success\b|\bsupport specialist\b/i,
  /\bgraphic designer\b|\bbrand designer\b/i,
  /\bmechanical\b|\bcivil\b|\belectrical\b|\bhardware\b|\bembedded\b/i,
  /\bintern\b|\binternship\b/i,
];

const STRONG_DEV_OVERRIDE =
  /\b(?:software|front[\s-]?end|full[\s-]?stack|back[\s-]?end|web|sde|swe|react|typescript|node\.?js|developer)\b/i;

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Filters fetched postings to software, frontend, and fullstack engineering roles.
 */
export function isRelevantSoftwareRole(
  job: Pick<RawFetchedJob, "title" | "department" | "tags">,
  targetRoles: readonly string[] = []
): boolean {
  const title = job.title.trim();
  if (!title) return false;

  const isExcluded = EXCLUDED_TITLE_PATTERNS.some((pattern) =>
    pattern.test(title)
  );
  if (isExcluded && !STRONG_DEV_OVERRIDE.test(title)) {
    return false;
  }

  if (POSITIVE_TITLE_PATTERNS.some((pattern) => pattern.test(title))) {
    return true;
  }

  if (
    targetRoles.some((role) => {
      const trimmed = role.trim();
      if (!trimmed) return false;
      return new RegExp(`\\b${escapeRegex(trimmed)}\\b`, "i").test(title);
    })
  ) {
    return true;
  }

  // Fallback for generic "Engineer" titles inside an Engineering department
  const isGenericEngineer = /\bengineer\b/i.test(title);
  const inEngineeringDept =
    Boolean(job.department && /\bengineering\b|\btech\b|\bproduct\b/i.test(job.department)) ||
    Boolean(
      job.tags?.some((tag) =>
        /\b(react|typescript|javascript|node|frontend|fullstack|software)\b/i.test(tag)
      )
    );

  return isGenericEngineer && inEngineeringDept;
}
