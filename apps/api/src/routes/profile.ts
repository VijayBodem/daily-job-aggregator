import { Router } from "express";
import { recalculateAllJobMatches } from "../lib/jobs/index.js";
import { prisma } from "../lib/prisma.js";

export const profileRouter = Router();

function sanitizeList(values: unknown): string[] | undefined {
  if (!Array.isArray(values)) return undefined;

  const result: string[] = [];
  const seen = new Set<string>();

  for (const item of values) {
    if (typeof item !== "string") continue;
    const trimmed = item.trim();
    if (!trimmed) continue;

    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(trimmed);
  }

  return result;
}

profileRouter.get("/", async (_req, res, next) => {
  try {
    const profile = await prisma.userProfile.findFirst();
    res.json(profile);
  } catch (error) {
    next(error);
  }
});

profileRouter.put("/", async (req, res, next) => {
  try {
    const targetRoles = sanitizeList(req.body?.targetRoles);
    const skills = sanitizeList(req.body?.skills);
    const preferredLocations = sanitizeList(req.body?.preferredLocations);

    const existing = await prisma.userProfile.findFirst();

    const profile = existing
      ? await prisma.userProfile.update({
          where: { id: existing.id },
          data: {
            ...(targetRoles !== undefined ? { targetRoles } : {}),
            ...(skills !== undefined ? { skills } : {}),
            ...(preferredLocations !== undefined ? { preferredLocations } : {}),
          },
        })
      : await prisma.userProfile.create({
          data: {
            targetRoles: targetRoles ?? [],
            skills: skills ?? [],
            preferredLocations: preferredLocations ?? [],
          },
        });

    const recalculatedJobsCount = await recalculateAllJobMatches(profile.skills);

    res.json({
      profile,
      recalculatedJobsCount,
    });
  } catch (error) {
    next(error);
  }
});
