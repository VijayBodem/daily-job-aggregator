import type { RawFetchedJob, SourceFetchResult } from "../types.js";
import { fetchJson, inferWorkMode } from "./http.js";

interface AdzunaJobItem {
  id: string | number;
  title: string;
  description?: string;
  redirect_url: string;
  created?: string;
  company?: {
    display_name?: string;
  };
  location?: {
    display_name?: string;
    area?: string[];
  };
  category?: {
    label?: string;
  };
}

interface AdzunaResponse {
  results?: AdzunaJobItem[];
}

export async function fetchAdzunaJobs(): Promise<SourceFetchResult> {
  const appId = process.env.ADZUNA_APP_ID?.trim();
  const appKey = process.env.ADZUNA_APP_KEY?.trim();

  if (!appId || !appKey) {
    console.log(
      "[jobs/adzuna] ADZUNA_APP_ID or ADZUNA_APP_KEY not set; skipping Adzuna fetcher."
    );
    return {
      source: "Adzuna",
      providerKey: "adzuna",
      requestsMade: 0,
      jobs: [],
      errors: [],
    };
  }

  try {
    const params = new URLSearchParams({
      app_id: appId,
      app_key: appKey,
      what: "react typescript node",
      max_days_old: "30",
      results_per_page: "50",
      "content-type": "application/json",
    });
    const url = `https://api.adzuna.com/v1/api/jobs/in/search/1?${params.toString()}`;
    const data = await fetchJson<AdzunaResponse>(url);

    const jobs: RawFetchedJob[] = (data.results ?? []).map((item) => {
      const location =
        item.location?.display_name?.trim() ||
        item.location?.area?.slice(-2).join(", ") ||
        "India";
      const postedAt = item.created ? new Date(item.created) : new Date();

      return {
        externalId: String(item.id),
        source: "Adzuna",
        title: item.title?.trim() || "Untitled Role",
        company: item.company?.display_name?.trim() || "Unknown Company",
        location,
        workMode: inferWorkMode({
          location,
          title: item.title,
          description: item.description,
        }),
        applyUrl: item.redirect_url,
        isDirectCareerPage: false,
        rawDescription: item.description ?? "",
        department: item.category?.label?.trim(),
        postedAt: Number.isNaN(postedAt.getTime()) ? new Date() : postedAt,
      };
    });

    return {
      source: "Adzuna",
      providerKey: "adzuna",
      requestsMade: 1,
      jobs,
      errors: [],
    };
  } catch (error) {
    const rawMsg = error instanceof Error ? error.message : String(error);
    return {
      source: "Adzuna",
      providerKey: "adzuna",
      requestsMade: 1,
      jobs: [],
      errors: [rawMsg.replace(encodeURIComponent(appKey), "[REDACTED]")],
    };
  }
}
