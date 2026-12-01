import type { RawFetchedJob, SourceFetchResult } from "../types.js";
import { fetchJson, inferWorkMode } from "./http.js";

interface JSearchApplyOption {
  publisher?: string;
  apply_link?: string;
}

interface JSearchJobItem {
  job_id: string;
  job_publisher?: string;
  employer_name?: string;
  job_title?: string;
  job_apply_link?: string;
  apply_options?: JSearchApplyOption[];
  job_description?: string;
  job_is_remote?: boolean;
  job_location?: string | null;
  job_city?: string | null;
  job_state?: string | null;
  job_country?: string | null;
  job_posted_at_datetime_utc?: string | null;
  job_posted_at_timestamp?: number | null;
}

interface JSearchResponse {
  status?: string;
  data?: JSearchJobItem[] | { jobs?: JSearchJobItem[] };
}

const DEFAULT_JSEARCH_QUERIES: readonly string[] = [
  "Full Stack Developer React Node.js India",
  "Frontend Developer React TypeScript India",
  "React Developer Bengaluru Hyderabad",
  "Software Engineer Node.js TypeScript India",
];

function normalizePublisher(publisher?: string): string {
  const raw = publisher?.trim();
  if (!raw) return "JSearch";
  const lower = raw.toLowerCase();
  if (lower.includes("linkedin")) return "LinkedIn";
  if (lower.includes("naukri")) return "Naukri";
  if (lower.includes("indeed")) return "Indeed";
  if (lower.includes("glassdoor")) return "Glassdoor";
  if (lower.includes("foundit") || lower.includes("monster")) return "Foundit";
  if (lower.includes("wellfound") || lower.includes("angel")) return "Wellfound";
  return raw;
}

function resolvePublisherAndLink(item: JSearchJobItem): {
  source: string;
  applyUrl: string;
} {
  const primarySource = normalizePublisher(item.job_publisher);
  const primaryUrl = item.job_apply_link ?? "";

  if (
    primarySource === "LinkedIn" ||
    primarySource === "Naukri" ||
    primarySource === "Indeed" ||
    primarySource === "Glassdoor"
  ) {
    return { source: primarySource, applyUrl: primaryUrl };
  }

  for (const option of item.apply_options ?? []) {
    const optSource = normalizePublisher(option.publisher);
    if (
      (optSource === "Naukri" || optSource === "LinkedIn") &&
      option.apply_link
    ) {
      return { source: optSource, applyUrl: option.apply_link };
    }
  }

  return { source: primarySource, applyUrl: primaryUrl };
}

function formatJSearchLocation(item: JSearchJobItem): string {
  const parts = [item.job_city, item.job_state, item.job_country]
    .map((p) => p?.trim())
    .filter(Boolean);
  if (parts.length > 0) return parts.join(", ");
  if (item.job_location?.trim()) return item.job_location.trim();
  return item.job_is_remote ? "Remote" : "India";
}

export async function fetchJSearchJobs(): Promise<SourceFetchResult> {
  const apiKey = process.env.RAPIDAPI_KEY?.trim();
  if (!apiKey) {
    console.log("[jobs/jsearch] RAPIDAPI_KEY not set; skipping JSearch fetcher.");
    return {
      source: "JSearch",
      providerKey: "jsearch",
      requestsMade: 0,
      jobs: [],
      errors: [],
    };
  }

  const host = process.env.RAPIDAPI_HOST?.trim() || "jsearch.p.rapidapi.com";
  const rawPath = process.env.RAPIDAPI_JSEARCH_PATH?.trim() || "/search-v2";
  const path = rawPath.startsWith("/") ? rawPath : `/${rawPath}`;
  const country = process.env.JSEARCH_COUNTRY?.trim() || "in";
  const datePosted = process.env.JSEARCH_DATE_POSTED?.trim() || "month";
  const numPages = process.env.JSEARCH_NUM_PAGES?.trim() || "2";
  const jobs: RawFetchedJob[] = [];
  const errors: string[] = [];
  let requestsMade = 0;

  // Run sequentially with a short delay to respect RapidAPI free-tier 1 req/sec rate limit
  for (let i = 0; i < DEFAULT_JSEARCH_QUERIES.length; i += 1) {
    if (i > 0) {
      await new Promise((resolve) => setTimeout(resolve, 1150));
    }

    const query = DEFAULT_JSEARCH_QUERIES[i];
    requestsMade += 1;
    try {
      const params = new URLSearchParams({
        query,
        page: "1",
        num_pages: numPages,
        country,
        date_posted: datePosted,
      });
      const url = `https://${host}${path}?${params.toString()}`;
      const data = await fetchJson<JSearchResponse>(url, {
        headers: {
          "X-RapidAPI-Key": apiKey,
          "X-RapidAPI-Host": host,
        },
        timeoutMs: 40_000,
      });

      const items = Array.isArray(data.data)
        ? data.data
        : (data.data?.jobs ?? []);

      for (const item of items) {
        if (!item.job_title) continue;
        const { source, applyUrl } = resolvePublisherAndLink(item);
        if (!applyUrl) continue;

        const location = formatJSearchLocation(item);
        const postedAt = item.job_posted_at_datetime_utc
          ? new Date(item.job_posted_at_datetime_utc)
          : item.job_posted_at_timestamp
            ? new Date(item.job_posted_at_timestamp * 1000)
            : new Date();

        jobs.push({
          externalId: item.job_id,
          source,
          title: item.job_title.trim(),
          company: item.employer_name?.trim() || "Unknown Company",
          location,
          workMode: inferWorkMode({
            isRemoteFlag: item.job_is_remote,
            location,
            title: item.job_title,
            description: item.job_description,
          }),
          applyUrl,
          isDirectCareerPage: false,
          rawDescription: item.job_description ?? "",
          postedAt: Number.isNaN(postedAt.getTime()) ? new Date() : postedAt,
        });
      }
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      errors.push(`jsearch:q${i + 1}: ${msg}`);
      // Stop remaining queries on auth/subscription/routing errors so quota isn't wasted
      if (/HTTP (?:401|403|404)\b/.test(msg)) {
        break;
      }
    }
  }

  return {
    source: "JSearch",
    providerKey: "jsearch",
    requestsMade,
    jobs,
    errors,
  };
}
