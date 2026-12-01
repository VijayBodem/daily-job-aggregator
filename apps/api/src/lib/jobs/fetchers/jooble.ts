import type { RawFetchedJob, SourceFetchResult } from "../types.js";
import { fetchJson, inferWorkMode } from "./http.js";

interface JoobleJobItem {
  id?: string | number;
  title?: string;
  location?: string;
  snippet?: string;
  salary?: string;
  source?: string;
  type?: string;
  link?: string;
  company?: string;
  updated?: string;
}

interface JoobleResponse {
  jobs?: JoobleJobItem[];
}

export async function fetchJoobleJobs(): Promise<SourceFetchResult> {
  const apiKey = process.env.JOOBLE_API_KEY?.trim();
  if (!apiKey) {
    console.log("[jobs/jooble] JOOBLE_API_KEY not set; skipping Jooble fetcher.");
    return {
      source: "Jooble",
      providerKey: "jooble",
      requestsMade: 0,
      jobs: [],
      errors: [],
    };
  }

  const payload = JSON.stringify({
    keywords: "React TypeScript Node.js",
    location: "India",
  });
  const encodedKey = encodeURIComponent(apiKey);
  const endpoints = [
    `https://jooble.org/api/${encodedKey}`,
    `https://in.jooble.org/api/${encodedKey}`,
  ];

  let lastError: unknown;
  let requestsMade = 0;
  for (const url of endpoints) {
    requestsMade += 1;
    try {
      const data = await fetchJson<JoobleResponse>(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: payload,
      });

      const jobs: RawFetchedJob[] = (data.jobs ?? [])
        .filter((item) => Boolean(item.link && item.title))
        .map((item) => {
          const location = item.location?.trim() || "India";
          const postedAt = item.updated ? new Date(item.updated) : new Date();

          return {
            externalId: String(item.id ?? item.link),
            source: "Jooble",
            title: item.title!.trim(),
            company: item.company?.trim() || "Unknown Company",
            location,
            workMode: inferWorkMode({
              location,
              title: item.title,
              description: item.snippet,
            }),
            applyUrl: item.link!,
            isDirectCareerPage: false,
            rawDescription: item.snippet ?? "",
            postedAt: Number.isNaN(postedAt.getTime()) ? new Date() : postedAt,
          };
        });

      return {
        source: "Jooble",
        providerKey: "jooble",
        requestsMade,
        jobs,
        errors: [],
      };
    } catch (error) {
      lastError = error;
    }
  }

  // Redact API key from error message before surfacing
  const rawMessage =
    lastError instanceof Error ? lastError.message : String(lastError);
  const sanitizedMessage = rawMessage.replace(encodedKey, "[REDACTED]");

  return {
    source: "Jooble",
    providerKey: "jooble",
    requestsMade,
    jobs: [],
    errors: [sanitizedMessage],
  };
}
