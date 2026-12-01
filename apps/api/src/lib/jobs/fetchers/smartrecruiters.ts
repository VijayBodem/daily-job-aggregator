import { isRelevantSoftwareRole } from "../relevance.js";
import type { RawFetchedJob, SourceFetchResult } from "../types.js";
import { formatCompanyFromToken, getSmartRecruitersTokens } from "./config.js";
import { fetchBoardsInParallel, fetchJson, inferWorkMode } from "./http.js";

interface SmartRecruitersListItem {
  id: string;
  name: string;
  releasedDate?: string;
  company?: {
    name?: string;
  };
  location?: {
    city?: string;
    region?: string;
    country?: string;
    remote?: boolean;
  };
  department?: {
    label?: string;
  };
}

interface SmartRecruitersListResponse {
  content?: SmartRecruitersListItem[];
}

interface SmartRecruitersDetailResponse {
  jobAd?: {
    sections?: {
      companyDescription?: { text?: string };
      jobDescription?: { text?: string };
      qualifications?: { text?: string };
      additionalInformation?: { text?: string };
    };
  };
  postingUrl?: string;
  applyUrl?: string;
}

const MAX_DETAIL_FETCHES_PER_BOARD = 20;

function formatSmartRecruitersLocation(
  loc: SmartRecruitersListItem["location"]
): string {
  if (!loc) return "Unspecified";
  const parts = [loc.city, loc.region, loc.country?.toUpperCase()]
    .map((p) => p?.trim())
    .filter(Boolean);
  if (parts.length > 0) return parts.join(", ");
  return loc.remote ? "Remote" : "Unspecified";
}

function extractDetailDescription(detail: SmartRecruitersDetailResponse): string {
  const sections = detail.jobAd?.sections;
  if (!sections) return "";
  return [
    sections.jobDescription?.text,
    sections.qualifications?.text,
    sections.additionalInformation?.text,
    sections.companyDescription?.text,
  ]
    .filter(Boolean)
    .join("\n\n");
}

async function fetchBoard(token: string): Promise<RawFetchedJob[]> {
  const listUrl = `https://api.smartrecruiters.com/v1/companies/${encodeURIComponent(
    token
  )}/postings?limit=100`;
  const data = await fetchJson<SmartRecruitersListResponse>(listUrl);
  const items = data.content ?? [];

  // Only fetch full JD details for software-relevant titles to stay fast
  const candidates = items
    .filter((item) =>
      isRelevantSoftwareRole({
        title: item.name ?? "",
        department: item.department?.label,
      })
    )
    .slice(0, MAX_DETAIL_FETCHES_PER_BOARD);

  const detailMap = new Map<string, SmartRecruitersDetailResponse>();
  const detailResults = await Promise.allSettled(
    candidates.map(async (item) => {
      const detailUrl = `https://api.smartrecruiters.com/v1/companies/${encodeURIComponent(
        token
      )}/postings/${encodeURIComponent(item.id)}`;
      const detail = await fetchJson<SmartRecruitersDetailResponse>(detailUrl);
      return { id: item.id, detail };
    })
  );

  for (const res of detailResults) {
    if (res.status === "fulfilled") {
      detailMap.set(res.value.id, res.value.detail);
    }
  }

  const fallbackCompany = formatCompanyFromToken(token);

  return candidates.map((item) => {
    const detail = detailMap.get(item.id);
    const location = formatSmartRecruitersLocation(item.location);
    const rawDescription = detail ? extractDetailDescription(detail) : item.name;
    const postedAt = item.releasedDate ? new Date(item.releasedDate) : new Date();

    return {
      externalId: item.id,
      source: "SmartRecruiters",
      title: item.name?.trim() || "Untitled Role",
      company: item.company?.name?.trim() || fallbackCompany,
      location,
      workMode: inferWorkMode({
        isRemoteFlag: item.location?.remote,
        location,
        title: item.name,
        description: rawDescription,
      }),
      applyUrl:
        detail?.postingUrl ||
        detail?.applyUrl ||
        `https://jobs.smartrecruiters.com/${encodeURIComponent(token)}/${encodeURIComponent(item.id)}`,
      isDirectCareerPage: true,
      rawDescription,
      department: item.department?.label?.trim(),
      postedAt: Number.isNaN(postedAt.getTime()) ? new Date() : postedAt,
    };
  });
}

export async function fetchSmartRecruitersJobs(
  tokens?: string[]
): Promise<SourceFetchResult> {
  return fetchBoardsInParallel(
    getSmartRecruitersTokens(tokens),
    "SmartRecruiters",
    "smartrecruiters",
    fetchBoard
  );
}
