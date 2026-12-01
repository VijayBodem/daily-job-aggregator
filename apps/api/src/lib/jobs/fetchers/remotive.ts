import type { RawFetchedJob, SourceFetchResult } from "../types.js";
import { fetchJson, inferWorkMode } from "./http.js";

interface RemotiveJobItem {
  id: number;
  url: string;
  title: string;
  company_name: string;
  category?: string;
  tags?: string[];
  job_type?: string;
  publication_date: string;
  candidate_required_location?: string;
  description: string;
}

interface RemotiveResponse {
  jobs?: RemotiveJobItem[];
}

const REMOTIVE_API_URL =
  "https://remotive.com/api/remote-jobs?category=software-dev";

export async function fetchRemotiveJobs(): Promise<SourceFetchResult> {
  try {
    const data = await fetchJson<RemotiveResponse>(REMOTIVE_API_URL);
    const jobs: RawFetchedJob[] = (data.jobs ?? []).map((item) => {
      const location = item.candidate_required_location?.trim() || "Remote";
      const postedAt = item.publication_date
        ? new Date(item.publication_date)
        : new Date();

      return {
        externalId: String(item.id),
        source: "Remotive",
        title: item.title?.trim() || "Untitled Role",
        company: item.company_name?.trim() || "Unknown Company",
        location,
        workMode: inferWorkMode({
          isRemoteFlag: true,
          location,
          title: item.title,
          description: item.description,
        }),
        applyUrl: item.url,
        isDirectCareerPage: false,
        rawDescription: item.description ?? "",
        department: item.category,
        tags: item.tags,
        postedAt: Number.isNaN(postedAt.getTime()) ? new Date() : postedAt,
      };
    });

    return {
      source: "Remotive",
      jobs,
      errors: [],
    };
  } catch (error) {
    return {
      source: "Remotive",
      jobs: [],
      errors: [error instanceof Error ? error.message : String(error)],
    };
  }
}
