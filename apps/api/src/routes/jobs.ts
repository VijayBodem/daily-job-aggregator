import { timingSafeEqual } from "node:crypto";
import { Router, type Request } from "express";
import {
  getApiProviderStatuses,
  ingestJobs,
  isApiKeyProvider,
  updateApiProviderConfig,
} from "../lib/jobs/index.js";
import { prisma } from "../lib/prisma.js";

export const jobsRouter = Router();

function extractCronSecret(req: Request): string | undefined {
  const headerSecret = req.header("x-cron-secret");
  if (headerSecret) return headerSecret.trim();

  const authHeader = req.header("authorization");
  if (authHeader?.toLowerCase().startsWith("bearer ")) {
    return authHeader.slice(7).trim();
  }

  return undefined;
}

function isAuthorizedCronRequest(req: Request, expectedSecret: string): boolean {
  const provided = extractCronSecret(req);
  if (!provided) return false;

  const expectedBuf = Buffer.from(expectedSecret, "utf8");
  const providedBuf = Buffer.from(provided, "utf8");
  if (expectedBuf.length !== providedBuf.length) {
    return false;
  }

  return timingSafeEqual(expectedBuf, providedBuf);
}

jobsRouter.get("/", async (req, res, next) => {
  try {
    const source =
      typeof req.query.source === "string" ? req.query.source : undefined;
    const workMode =
      typeof req.query.workMode === "string" ? req.query.workMode : undefined;

    const limitParam =
      typeof req.query.limit === "string"
        ? Number.parseInt(req.query.limit, 10)
        : 2000;
    const take =
      Number.isFinite(limitParam) && limitParam > 0
        ? Math.min(limitParam, 2000)
        : 2000;

    const jobs = await prisma.job.findMany({
      where: {
        ...(source ? { source } : {}),
        ...(workMode ? { workMode } : {}),
      },
      include: { application: true },
      orderBy: [{ matchScore: "desc" }, { postedAt: "desc" }],
      take,
    });

    res.json(jobs);
  } catch (error) {
    next(error);
  }
});

jobsRouter.get("/providers", async (_req, res, next) => {
  try {
    const statuses = await getApiProviderStatuses();
    res.json(statuses);
  } catch (error) {
    next(error);
  }
});

jobsRouter.patch("/providers/:provider", async (req, res, next) => {
  try {
    const { provider } = req.params;
    if (!isApiKeyProvider(provider)) {
      res.status(404).json({ error: `Unknown provider: ${provider}` });
      return;
    }

    const { enabled, requestLimit, resetUsage } = (req.body ?? {}) as {
      enabled?: boolean;
      requestLimit?: number | null;
      resetUsage?: boolean;
    };

    const updated = await updateApiProviderConfig(provider, {
      enabled: typeof enabled === "boolean" ? enabled : undefined,
      requestLimit:
        requestLimit === null ||
        (typeof requestLimit === "number" && Number.isFinite(requestLimit))
          ? requestLimit
          : undefined,
      resetUsage: resetUsage === true,
    });

    res.json(updated);
  } catch (error) {
    next(error);
  }
});

jobsRouter.post("/sync", async (req, res, next) => {
  try {
    const cronSecret = process.env.CRON_SECRET;
    if (!cronSecret) {
      res.status(500).json({ error: "CRON_SECRET is not configured" });
      return;
    }

    if (!isAuthorizedCronRequest(req, cronSecret)) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const body = (req.body ?? {}) as {
      greenhouseTokens?: string[];
      leverTokens?: string[];
      ashbyTokens?: string[];
      smartRecruitersTokens?: string[];
      includeArbeitnow?: boolean;
      includeRemotive?: boolean;
      includeJSearch?: boolean;
      includeAdzuna?: boolean;
      includeJooble?: boolean;
    };

    const summary = await ingestJobs({
      greenhouseTokens: Array.isArray(body.greenhouseTokens)
        ? body.greenhouseTokens
        : undefined,
      leverTokens: Array.isArray(body.leverTokens) ? body.leverTokens : undefined,
      ashbyTokens: Array.isArray(body.ashbyTokens) ? body.ashbyTokens : undefined,
      smartRecruitersTokens: Array.isArray(body.smartRecruitersTokens)
        ? body.smartRecruitersTokens
        : undefined,
      includeArbeitnow:
        typeof body.includeArbeitnow === "boolean"
          ? body.includeArbeitnow
          : undefined,
      includeRemotive:
        typeof body.includeRemotive === "boolean"
          ? body.includeRemotive
          : undefined,
      includeJSearch:
        typeof body.includeJSearch === "boolean"
          ? body.includeJSearch
          : undefined,
      includeAdzuna:
        typeof body.includeAdzuna === "boolean" ? body.includeAdzuna : undefined,
      includeJooble:
        typeof body.includeJooble === "boolean" ? body.includeJooble : undefined,
    });

    res.json(summary);
  } catch (error) {
    next(error);
  }
});
