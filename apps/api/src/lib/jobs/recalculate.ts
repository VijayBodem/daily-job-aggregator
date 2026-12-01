import { prisma } from "../prisma.js";
import { matchJobSkills } from "./matcher.js";

const UPDATE_BATCH_SIZE = 50;

export interface JobMatchSnapshot {
  id: string;
  title: string;
  description: string;
  matchScore: number;
  matchedSkills: string[];
  missingSkills: string[];
}

export interface RecalculateDependencies {
  loadJobs?: () => Promise<JobMatchSnapshot[]>;
  updateBatch?: (
    updates: Array<{
      id: string;
      matchScore: number;
      matchedSkills: string[];
      missingSkills: string[];
    }>
  ) => Promise<void>;
}

function arraysEqual(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((val, idx) => val === b[idx]);
}

async function defaultLoadJobs(): Promise<JobMatchSnapshot[]> {
  return prisma.job.findMany({
    select: {
      id: true,
      title: true,
      description: true,
      matchScore: true,
      matchedSkills: true,
      missingSkills: true,
    },
  });
}

async function defaultUpdateBatch(
  updates: Array<{
    id: string;
    matchScore: number;
    matchedSkills: string[];
    missingSkills: string[];
  }>
): Promise<void> {
  await prisma.$transaction(
    updates.map((item) =>
      prisma.job.update({
        where: { id: item.id },
        data: {
          matchScore: item.matchScore,
          matchedSkills: item.matchedSkills,
          missingSkills: item.missingSkills,
        },
      })
    )
  );
}

/**
 * Recalculates matchScore, matchedSkills, and missingSkills for all persisted jobs
 * against the updated profile skills, updating only rows whose scores/tags changed.
 */
export async function recalculateAllJobMatches(
  skills: readonly string[],
  deps: RecalculateDependencies = {}
): Promise<number> {
  const loadJobs = deps.loadJobs ?? defaultLoadJobs;
  const updateBatch = deps.updateBatch ?? defaultUpdateBatch;

  const jobs = await loadJobs();
  const pendingUpdates: Array<{
    id: string;
    matchScore: number;
    matchedSkills: string[];
    missingSkills: string[];
  }> = [];

  for (const job of jobs) {
    const next = matchJobSkills(job.title, job.description, skills);
    const unchanged =
      next.matchScore === job.matchScore &&
      arraysEqual(next.matchedSkills, job.matchedSkills) &&
      arraysEqual(next.missingSkills, job.missingSkills);

    if (!unchanged) {
      pendingUpdates.push({
        id: job.id,
        matchScore: next.matchScore,
        matchedSkills: next.matchedSkills,
        missingSkills: next.missingSkills,
      });
    }
  }

  for (let i = 0; i < pendingUpdates.length; i += UPDATE_BATCH_SIZE) {
    await updateBatch(pendingUpdates.slice(i, i + UPDATE_BATCH_SIZE));
  }

  return pendingUpdates.length;
}
