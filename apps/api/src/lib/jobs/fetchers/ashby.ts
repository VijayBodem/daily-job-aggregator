import type { RawFetchedJob, SourceFetchResult } from "../types.js";
import { formatCompanyFromToken, getAshbyTokens } from "./config.js";
import { fetchBoardsInParallel, fetchJson, inferWorkMode } from "./http.js";

interface AshbyJobItem {
  id: string;
  title: string;
  department?: string;
  team?: string;
  location?: string;
  secondaryLocations?: Array<{ location?: string }>;
  isRemote?: boolean;
  workplaceType?: string;
  publishedAt?: string;
  jobUrl?: string;
  applyUrl?: string;
  descriptionPlain?: string;
  descriptionHtml?: string;
}

interface AshbyResponse {
  jobs?: AshbyJobItem[];
}

async function fetchBoard(token: string): Promise<RawFetchedJob[]> {
  const url = `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(
    token
  )}?includeCompensation=true`;
  const data = await fetchJson<AshbyResponse>(url);
  const company = formatCompanyFromToken(token);

  return (data.jobs ?? []).map((job) => {
    const location =
      job.location?.trim() ||
      job.secondaryLocations?.[0]?.location?.trim() ||
      (job.isRemote ? "Remote" : "Unspecified");
    const rawDescription = job.descriptionPlain || job.descriptionHtml || "";
    const postedAt = job.publishedAt ? new Date(job.publishedAt) : new Date();

    return {
      externalId: job.id,
      source: "Ashby",
      title: job.title?.trim() || "Untitled Role",
      company,
      location,
      workMode: inferWorkMode({
        explicit: job.workplaceType,
        isRemoteFlag: job.isRemote,
        location,
        title: job.title,
        description: rawDescription,
      }),
      applyUrl: job.jobUrl || job.applyUrl || "",
      isDirectCareerPage: true,
      rawDescription,
      department: job.department?.trim() || job.team?.trim(),
      postedAt: Number.isNaN(postedAt.getTime()) ? new Date() : postedAt,
    };
  });
}

export async function fetchAshbyJobs(tokens?: string[]): Promise<SourceFetchResult> {
  return fetchBoardsInParallel(
    getAshbyTokens(tokens),
    "Ashby",
    "ashby",
    fetchBoard
  );
}
