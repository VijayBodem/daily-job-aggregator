import type { RawFetchedJob, SourceFetchResult } from "../types.js";
import { fetchJson, inferWorkMode } from "./http.js";

interface ArbeitnowJobItem {
  slug: string;
  company_name: string;
  title: string;
  description: string;
  remote: boolean;
  url: string;
  tags?: string[];
  job_types?: string[];
  location: string;
  created_at: number;
}

interface ArbeitnowResponse {
  data?: ArbeitnowJobItem[];
}

const ARBEITNOW_API_URL = "https://www.arbeitnow.com/api/job-board-api";

export async function fetchArbeitnowJobs(): Promise<SourceFetchResult> {
  try {
    const data = await fetchJson<ArbeitnowResponse>(ARBEITNOW_API_URL);
    const jobs: RawFetchedJob[] = (data.data ?? []).map((item) => {
      const location =
        item.location?.trim() || (item.remote ? "Remote" : "Unspecified");
      const postedAt = item.created_at
        ? new Date(item.created_at * 1000)
        : new Date();

      return {
        externalId: item.slug,
        source: "Arbeitnow",
        title: item.title?.trim() || "Untitled Role",
        company: item.company_name?.trim() || "Unknown Company",
        location,
        workMode: inferWorkMode({
          isRemoteFlag: item.remote,
          location,
          title: item.title,
          description: item.description,
        }),
        applyUrl: item.url,
        isDirectCareerPage: false,
        rawDescription: item.description ?? "",
        tags: item.tags,
        postedAt: Number.isNaN(postedAt.getTime()) ? new Date() : postedAt,
      };
    });

    return {
      source: "Arbeitnow",
      jobs,
      errors: [],
    };
  } catch (error) {
    return {
      source: "Arbeitnow",
      jobs: [],
      errors: [error instanceof Error ? error.message : String(error)],
    };
  }
}
