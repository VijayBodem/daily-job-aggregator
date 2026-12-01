import type { RawFetchedJob, SourceFetchResult } from "../types.js";
import { formatCompanyFromToken, getGreenhouseTokens } from "./config.js";
import { fetchBoardsInParallel, fetchJson, inferWorkMode } from "./http.js";

interface GreenhouseJobItem {
  id: number;
  title: string;
  updated_at?: string;
  first_published?: string;
  absolute_url: string;
  location?: {
    name?: string;
  };
  content?: string;
  departments?: Array<{ name?: string }>;
}

interface GreenhouseResponse {
  jobs?: GreenhouseJobItem[];
}

async function fetchBoard(token: string): Promise<RawFetchedJob[]> {
  const url = `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(
    token
  )}/jobs?content=true`;
  const data = await fetchJson<GreenhouseResponse>(url);
  const company = formatCompanyFromToken(token);

  return (data.jobs ?? []).map((job) => {
    const location = job.location?.name?.trim() || "Unspecified";
    const postedRaw = job.first_published || job.updated_at;
    const postedAt = postedRaw ? new Date(postedRaw) : new Date();
    const rawDescription = job.content ?? "";

    return {
      externalId: String(job.id),
      source: "Greenhouse",
      title: job.title?.trim() || "Untitled Role",
      company,
      location,
      workMode: inferWorkMode({
        location,
        title: job.title,
        description: rawDescription,
      }),
      applyUrl: job.absolute_url,
      isDirectCareerPage: true,
      rawDescription,
      department: job.departments?.[0]?.name?.trim(),
      postedAt: Number.isNaN(postedAt.getTime()) ? new Date() : postedAt,
    };
  });
}

export async function fetchGreenhouseJobs(
  tokens?: string[]
): Promise<SourceFetchResult> {
  return fetchBoardsInParallel(
    getGreenhouseTokens(tokens),
    "Greenhouse",
    "greenhouse",
    fetchBoard
  );
}
