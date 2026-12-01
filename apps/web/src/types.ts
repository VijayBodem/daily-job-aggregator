import type { IngestSummary } from "@job-aggregator/shared";

export type LocationPill = "remote" | "hyderabad" | "bengaluru";

export type PlatformFilter = "all" | "linkedin" | "naukri" | "ats" | "other";

export type CountryFilter = "all" | "india" | "india-remote" | "global";

export const COUNTRY_FILTER_OPTIONS: Array<{
  value: CountryFilter;
  label: string;
}> = [
  { value: "all", label: "All Countries" },
  { value: "india", label: "India" },
  { value: "india-remote", label: "India + Global Remote" },
  { value: "global", label: "Outside India" },
];

export type ExperienceFilter =
  | "all"
  | "fresher"
  | "1yr"
  | "2yrs"
  | "3plus"
  | "5plus";

export const EXPERIENCE_FILTER_OPTIONS: Array<{
  value: ExperienceFilter;
  label: string;
}> = [
  { value: "all", label: "All Experience" },
  { value: "fresher", label: "Fresher (0–1 yr)" },
  { value: "1yr", label: "1 yr" },
  { value: "2yrs", label: "2 yrs" },
  { value: "3plus", label: "3+ yrs" },
  { value: "5plus", label: "5+ yrs" },
];

export interface JobFilters {
  search: string;
  last24h: boolean;
  directOnly: boolean;
  minMatch60: boolean;
  locations: LocationPill[];
  skill: string;
  platform: PlatformFilter;
  experience: ExperienceFilter;
  country: CountryFilter;
}

export type SyncStatus =
  | { state: "idle" }
  | { state: "loading" }
  | { state: "success"; summary: IngestSummary }
  | { state: "needs-secret"; message: string }
  | { state: "error"; message: string };

export type ThemeMode = "dark" | "light";

const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

export function isPostedLast24h(postedAt: string): boolean {
  const timestamp = new Date(postedAt).getTime();
  if (Number.isNaN(timestamp)) return false;
  const age = Date.now() - timestamp;
  return age >= 0 && age <= TWENTY_FOUR_HOURS_MS;
}

export function formatRelativeDate(isoDate: string): string {
  const timestamp = new Date(isoDate).getTime();
  if (Number.isNaN(timestamp)) return "Unknown";
  const diffHours = Math.floor((Date.now() - timestamp) / (1000 * 60 * 60));
  if (diffHours < 1) return "Just now";
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return "1d ago";
  if (diffDays < 30) return `${diffDays}d ago`;
  return new Date(timestamp).toLocaleDateString();
}
