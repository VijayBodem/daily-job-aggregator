import { Router } from "express";
import { ApplicationStatus } from "@prisma/client";
import { prisma } from "../lib/prisma.js";

export const applicationsRouter = Router();

applicationsRouter.get("/", async (_req, res, next) => {
  try {
    const applications = await prisma.application.findMany({
      include: { job: true },
      orderBy: { appliedAt: "desc" },
    });
    res.json(applications);
  } catch (error) {
    next(error);
  }
});

applicationsRouter.post("/", async (req, res, next) => {
  try {
    const { jobId, status, appliedAt, jdSnapshot, notes, referralContact } =
      req.body as {
        jobId?: string;
        status?: ApplicationStatus;
        appliedAt?: string;
        jdSnapshot?: string;
        notes?: string;
        referralContact?: string;
      };

    if (!jobId) {
      res.status(400).json({ error: "jobId is required" });
      return;
    }

    const job = await prisma.job.findUnique({ where: { id: jobId } });
    if (!job) {
      res.status(404).json({ error: "Job not found" });
      return;
    }

    const parsedAppliedAt = appliedAt ? new Date(appliedAt) : new Date();
    const safeAppliedAt = Number.isNaN(parsedAppliedAt.getTime())
      ? new Date()
      : parsedAppliedAt;
    const resolvedSnapshot =
      typeof jdSnapshot === "string" && jdSnapshot.length > 0
        ? jdSnapshot
        : job.description;

    const application = await prisma.application.upsert({
      where: { jobId },
      update: {
        ...(status ? { status } : {}),
        ...(appliedAt || status === ApplicationStatus.APPLIED
          ? { appliedAt: safeAppliedAt }
          : {}),
        ...(jdSnapshot ? { jdSnapshot: resolvedSnapshot } : {}),
        ...(notes !== undefined ? { notes } : {}),
        ...(referralContact !== undefined ? { referralContact } : {}),
      },
      create: {
        jobId,
        status: status ?? ApplicationStatus.SAVED,
        appliedAt: safeAppliedAt,
        jdSnapshot: resolvedSnapshot,
        notes: notes ?? null,
        referralContact: referralContact ?? null,
      },
      include: { job: true },
    });

    res.status(201).json(application);
  } catch (error) {
    next(error);
  }
});

applicationsRouter.patch("/:id", async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status, notes, referralContact } = req.body as {
      status?: ApplicationStatus;
      notes?: string;
      referralContact?: string;
    };

    const application = await prisma.application.update({
      where: { id },
      data: {
        ...(status ? { status } : {}),
        ...(notes !== undefined ? { notes } : {}),
        ...(referralContact !== undefined ? { referralContact } : {}),
      },
      include: { job: true },
    });

    res.json(application);
  } catch (error) {
    next(error);
  }
});
