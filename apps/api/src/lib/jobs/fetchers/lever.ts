import type { RawFetchedJob, SourceFetchResult } from "../types.js";
import { formatCompanyFromToken, getLeverTokens } from "./config.js";
import { fetchBoardsInParallel, fetchJson, inferWorkMode } from "./http.js";

interface LeverPosting {
  id: string;
  text: string;
  hostedUrl: string;
  applyUrl?: string;
  workplaceType?: string;
  createdAt?: number;
  categories?: {
    location?: string;
    commitment?: string;
    department?: string;
    team?: string;
    allLocations?: string[];
  };
  description?: string;
  descriptionPlain?: string;
  lists?: Array<{
    text?: string;
    content?: string;
  }>;
  additional?: string;
  additionalPlain?: string;
}

function buildLeverDescription(posting: LeverPosting): string {
  const parts: string[] = [];

  const intro = posting.descriptionPlain || posting.description;
  if (intro) parts.push(intro);

  for (const list of posting.lists ?? []) {
    if (list.text) parts.push(list.text);
    if (list.content) parts.push(list.content);
  }

  const extra = posting.additionalPlain || posting.additional;
  if (extra) parts.push(extra);

  return parts.join("\n\n");
}

async function fetchBoard(token: string): Promise<RawFetchedJob[]> {
  const url = `https://api.lever.co/v0/postings/${encodeURIComponent(
    token
  )}?mode=json`;
  const postings = await fetchJson<LeverPosting[]>(url);
  const company = formatCompanyFromToken(token);

  return (postings ?? []).map((posting) => {
    const location =
      posting.categories?.location?.trim() ||
      posting.categories?.allLocations?.[0]?.trim() ||
      "Unspecified";
    const rawDescription = buildLeverDescription(posting);
    const postedAt = posting.createdAt ? new Date(posting.createdAt) : new Date();

    return {
      externalId: posting.id,
      source: "Lever",
      title: posting.text?.trim() || "Untitled Role",
      company,
      location,
      workMode: inferWorkMode({
        explicit: posting.workplaceType,
        location,
        title: posting.text,
        description: rawDescription,
      }),
      applyUrl: posting.hostedUrl || posting.applyUrl || "",
      isDirectCareerPage: true,
      rawDescription,
      department:
        posting.categories?.department?.trim() || posting.categories?.team?.trim(),
      postedAt: Number.isNaN(postedAt.getTime()) ? new Date() : postedAt,
    };
  });
}

export async function fetchLeverJobs(tokens?: string[]): Promise<SourceFetchResult> {
  return fetchBoardsInParallel(
    getLeverTokens(tokens),
    "Lever",
    "lever",
    fetchBoard
  );
}
