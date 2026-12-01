import type { ExperienceFilter } from "../types.js";

export interface ExperienceRequirement {
  minYears: number | null;
  maxYears: number | null;
  label: string | null;
}

const FRESHER_TITLE_REGEX =
  /\b(?:fresher|entry[\s-]?level|new\s+grad|graduate|trainee|intern|internship|junior|jr\.?|associate\s+(?:software|developer|engineer)|sde[-\s]?1|l1)\b/i;

const MID_TITLE_REGEX =
  /\b(?:sde[-\s]?2|mid[\s-]?level|software\s+engineer\s+ii|developer\s+ii)\b/i;

const SENIOR_TITLE_REGEX =
  /\b(?:senior|sr\.?|staff|principal|lead|architect|sde[-\s]?3|software\s+engineer\s+iii|engineering\s+manager)\b/i;

function formatExperienceLabel(
  minYears: number | null,
  maxYears: number | null
): string | null {
  if (minYears === null) return null;
  if (maxYears !== null) {
    if (minYears === 0 && maxYears <= 1) return "Fresher (0–1 yr)";
    return `${minYears}–${maxYears} yrs`;
  }
  return `${minYears}+ yrs`;
}

/**
 * Extracts required years of experience from a job's title and plain-text description.
 */
export function extractExperienceRequirement(
  title: string,
  description: string
): ExperienceRequirement {
  const text = `${title}\n${description}`;
  const ranges: Array<{ min: number; max: number | null }> = [];

  // 1. Ranges like "0-2 years", "1 to 3 yrs", "2–4+ years of experience"
  const rangePattern =
    /\b(\d{1,2})\s*(?:-|to|–)\s*(\d{1,2})\+?\s*(?:years?|yrs?)\b(?:\s+(?:of\s+)?(?:experience|exp\b|working|building|in\b))?/gi;
  for (const match of text.matchAll(rangePattern)) {
    const min = Number.parseInt(match[1], 10);
    const max = Number.parseInt(match[2], 10);
    if (min >= 0 && max >= min && max <= 15) {
      ranges.push({ min, max });
    }
  }

  // 2. Minimums like "2+ years", "3+ yrs of experience"
  const plusPattern = /\b(\d{1,2})\s*\+\s*(?:years?|yrs?)\b/gi;
  for (const match of text.matchAll(plusPattern)) {
    const min = Number.parseInt(match[1], 10);
    if (min >= 0 && min <= 15) {
      ranges.push({ min, max: null });
    }
  }

  // 3. Explicit phrases like "minimum 2 years", "2 years of experience"
  const explicitPattern =
    /\b(?:minimum|at\s+least|min\.?)\s+(\d{1,2})\s*(?:years?|yrs?)\b|\b(\d{1,2})\s*(?:years?|yrs?)\s+(?:of\s+)?(?:experience|exp\b)/gi;
  for (const match of text.matchAll(explicitPattern)) {
    const raw = match[1] ?? match[2];
    if (!raw) continue;
    const min = Number.parseInt(raw, 10);
    if (min >= 0 && min <= 15) {
      ranges.push({ min, max: null });
    }
  }

  if (ranges.length > 0) {
    // Prefer an explicit range if present; otherwise pick the highest stated minimum
    const explicitRange = ranges.find((r) => r.max !== null);
    if (explicitRange) {
      return {
        minYears: explicitRange.min,
        maxYears: explicitRange.max,
        label: formatExperienceLabel(explicitRange.min, explicitRange.max),
      };
    }

    const highestMin = Math.max(...ranges.map((r) => r.min));
    return {
      minYears: highestMin,
      maxYears: null,
      label: formatExperienceLabel(highestMin, null),
    };
  }

  // Fallback to title seniority when no explicit year count appears
  if (FRESHER_TITLE_REGEX.test(title)) {
    return { minYears: 0, maxYears: 1, label: "Fresher / 0–1 yr" };
  }
  if (SENIOR_TITLE_REGEX.test(title)) {
    return { minYears: 4, maxYears: null, label: "Senior (4+ yrs)" };
  }
  if (MID_TITLE_REGEX.test(title)) {
    return { minYears: 2, maxYears: 4, label: "Mid (2–4 yrs)" };
  }

  return { minYears: null, maxYears: null, label: null };
}

export function matchesExperienceFilter(
  title: string,
  description: string,
  filter: ExperienceFilter
): boolean {
  if (filter === "all") return true;

  const { minYears, maxYears } = extractExperienceRequirement(
    title,
    description
  );

  if (filter === "fresher") {
    if (FRESHER_TITLE_REGEX.test(title) && (minYears === null || minYears <= 1)) {
      return true;
    }
    return minYears === 0 && (maxYears === null || maxYears <= 2);
  }

  if (minYears === null) return false;

  if (filter === "1yr") {
    return minYears <= 1 && (maxYears === null || maxYears >= 1);
  }
  if (filter === "2yrs") {
    return minYears <= 2 && (maxYears === null || maxYears >= 2);
  }
  if (filter === "3plus") {
    return minYears >= 3 || (maxYears !== null && maxYears >= 3);
  }
  if (filter === "5plus") {
    return minYears >= 5 || (maxYears !== null && maxYears >= 5);
  }

  return true;
}
