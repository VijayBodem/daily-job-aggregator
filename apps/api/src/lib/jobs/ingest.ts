import type { Prisma } from "@prisma/client";
import { computeJobHash } from "../hash.js";
import { prisma } from "../prisma.js";
import {
  fetchAdzunaJobs,
  fetchArbeitnowJobs,
  fetchAshbyJobs,
  fetchGreenhouseJobs,
  fetchJoobleJobs,
  fetchJSearchJobs,
  fetchLeverJobs,
  fetchRemotiveJobs,
  fetchSmartRecruitersJobs,
  inferWorkMode,
} from "./fetchers/index.js";
import { stripHtml } from "./html.js";
import { matchJobSkills } from "./matcher.js";
import { getProviderEnabledMap, recordProviderUsage } from "./providers.js";
import { isRelevantSoftwareRole } from "./relevance.js";
import type {
  ApiKeyProvider,
  IngestOptions,
  IngestSummary,
  RawFetchedJob,
  SourceFetchResult,
} from "./types.js";

const FALLBACK_SKILLS = [
  "React",
  "TypeScript",
  "JavaScript",
  "Next.js",
  "Node.js",
  "NestJS",
  "PostgreSQL",
  "Prisma",
  "MongoDB",
  "Redis",
  "Kafka",
  "Socket.IO",
  "Tailwind CSS",
  "Docker",
  "AWS",
];

const FALLBACK_ROLES = [
  "Full Stack Developer",
  "Frontend Developer",
  "Software Engineer",
  "SDE-2",
];

const INSERT_BATCH_SIZE = 200;

export interface IngestDependencies {
  fetchAllSources?: (options: IngestOptions) => Promise<SourceFetchResult[]>;
  getProfile?: () => Promise<{
    skills: string[];
    targetRoles: string[];
  } | null>;
  getEnabledProviders?: () => Promise<Map<ApiKeyProvider, boolean>>;
  recordUsage?: (
    provider: ApiKeyProvider,
    requestsMade: number,
    lastError?: string | null
  ) => Promise<void>;
  insertJobs?: (rows: Prisma.JobCreateManyInput[]) => Promise<number>;
}

async function defaultFetchAllSources(
  options: IngestOptions
): Promise<SourceFetchResult[]> {
  const tasks: Promise<SourceFetchResult>[] = [
    fetchGreenhouseJobs(options.greenhouseTokens),
    fetchLeverJobs(options.leverTokens),
    fetchAshbyJobs(options.ashbyTokens),
    fetchSmartRecruitersJobs(options.smartRecruitersTokens),
  ];

  if (options.includeJSearch !== false) {
    tasks.push(fetchJSearchJobs());
  } else {
    console.log("[jobs/ingest] Skipping JSearch (disabled by toggle).");
  }
  if (options.includeAdzuna !== false) {
    tasks.push(fetchAdzunaJobs());
  } else {
    console.log("[jobs/ingest] Skipping Adzuna (disabled by toggle).");
  }
  if (options.includeJooble !== false) {
    tasks.push(fetchJoobleJobs());
  } else {
    console.log("[jobs/ingest] Skipping Jooble (disabled by toggle).");
  }
  if (options.includeArbeitnow !== false) {
    tasks.push(fetchArbeitnowJobs());
  }
  if (options.includeRemotive !== false) {
    tasks.push(fetchRemotiveJobs());
  }

  return Promise.all(tasks);
}

async function defaultGetProfile() {
  return prisma.userProfile.findFirst({
    select: {
      skills: true,
      targetRoles: true,
    },
  });
}

async function defaultInsertJobs(
  rows: Prisma.JobCreateManyInput[]
): Promise<number> {
  let insertedTotal = 0;

  for (let i = 0; i < rows.length; i += INSERT_BATCH_SIZE) {
    const chunk = rows.slice(i, i + INSERT_BATCH_SIZE);
    const result = await prisma.job.createMany({
      data: chunk,
      skipDuplicates: true,
    });
    insertedTotal += result.count;
  }

  return insertedTotal;
}

function prepareJobRecord(
  raw: RawFetchedJob,
  skills: readonly string[]
): Prisma.JobCreateManyInput {
  const plainDescription = stripHtml(raw.rawDescription);
  const { matchScore, matchedSkills, missingSkills } = matchJobSkills(
    raw.title,
    plainDescription,
    skills
  );

  const location = raw.location.trim() || "Unspecified";
  const workMode =
    raw.workMode ??
    inferWorkMode({
      location,
      title: raw.title,
      description: plainDescription,
    });

  return {
    externalId: raw.externalId,
    source: raw.source,
    jobHash: computeJobHash(raw.company, raw.title, location),
    title: raw.title,
    company: raw.company,
    location,
    workMode,
    applyUrl: raw.applyUrl,
    isDirectCareerPage: raw.isDirectCareerPage,
    description: plainDescription,
    matchedSkills,
    missingSkills,
    matchScore,
    postedAt: raw.postedAt,
  };
}

/**
 * Orchestrates fetching jobs from all configured boards/APIs, filtering for
 * software/frontend/fullstack relevance, stripping HTML, scoring skills,
 * deduplicating via jobHash, and inserting new jobs into PostgreSQL.
 */
export async function ingestJobs(
  options: IngestOptions = {},
  deps: IngestDependencies = {}
): Promise<IngestSummary> {
  const fetchAll = deps.fetchAllSources ?? defaultFetchAllSources;
  const getProfile = deps.getProfile ?? defaultGetProfile;
  const getEnabledProviders =
    deps.getEnabledProviders ??
    (deps.fetchAllSources ? async () => new Map() : getProviderEnabledMap);
  const recordUsage =
    deps.recordUsage ??
    (deps.fetchAllSources ? async () => {} : recordProviderUsage);
  const insertJobs = deps.insertJobs ?? defaultInsertJobs;

  const [profile, enabledProviders] = await Promise.all([
    getProfile(),
    getEnabledProviders(),
  ]);

  const resolvedOptions: IngestOptions = {
    ...options,
    includeJSearch:
      options.includeJSearch ?? enabledProviders.get("jsearch") ?? true,
    includeAdzuna:
      options.includeAdzuna ?? enabledProviders.get("adzuna") ?? true,
    includeJooble:
      options.includeJooble ?? enabledProviders.get("jooble") ?? true,
  };

  const sourceResults = await fetchAll(resolvedOptions);

  const userSkills =
    profile?.skills && profile.skills.length > 0
      ? profile.skills
      : FALLBACK_SKILLS;
  const targetRoles =
    profile?.targetRoles && profile.targetRoles.length > 0
      ? profile.targetRoles
      : FALLBACK_ROLES;

  const sources: IngestSummary["sources"] = {};
  const allFetched: RawFetchedJob[] = [];
  const usageUpdates: Promise<void>[] = [];

  for (const result of sourceResults) {
    sources[result.source] = {
      fetched: result.jobs.length,
      ...(result.requestsMade !== undefined
        ? { requestsMade: result.requestsMade }
        : {}),
      errors: result.errors,
    };
    if (result.providerKey && (result.requestsMade ?? 0) > 0) {
      usageUpdates.push(
        recordUsage(
          result.providerKey,
          result.requestsMade ?? 0,
          result.errors[0] ?? null
        )
      );
    }
    allFetched.push(...result.jobs);
  }

  if (usageUpdates.length > 0) {
    await Promise.all(usageUpdates);
  }

  const relevantJobs = allFetched.filter(
    (job) => Boolean(job.applyUrl) && isRelevantSoftwareRole(job, targetRoles)
  );

  const seenHashes = new Set<string>();
  const uniqueRows: Prisma.JobCreateManyInput[] = [];

  for (const job of relevantJobs) {
    const prepared = prepareJobRecord(job, userSkills);
    if (seenHashes.has(prepared.jobHash)) {
      continue;
    }
    seenHashes.add(prepared.jobHash);
    uniqueRows.push(prepared);
  }

  const insertedCount =
    uniqueRows.length > 0 ? await insertJobs(uniqueRows) : 0;

  return {
    fetchedCount: allFetched.length,
    relevantCount: relevantJobs.length,
    uniqueCount: uniqueRows.length,
    insertedCount,
    duplicatesSkipped: uniqueRows.length - insertedCount,
    sources,
  };
}
