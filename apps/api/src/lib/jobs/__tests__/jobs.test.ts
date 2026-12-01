import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  fetchAdzunaJobs,
  fetchJoobleJobs,
  fetchJSearchJobs,
} from "../fetchers/index.js";
import { stripHtml } from "../html.js";
import { ingestJobs } from "../ingest.js";
import { matchJobSkills } from "../matcher.js";
import { recalculateAllJobMatches } from "../recalculate.js";
import { isRelevantSoftwareRole } from "../relevance.js";
import type { RawFetchedJob } from "../types.js";

const SEEDED_SKILLS = [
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

describe("stripHtml", () => {
  it("decodes double-encoded Greenhouse HTML and strips tags cleanly", () => {
    const raw =
      "&lt;p&gt;Build scalable APIs with &lt;strong&gt;Node.js&lt;/strong&gt; &amp;amp; PostgreSQL.&lt;/p&gt;&lt;ul&gt;&lt;li&gt;3+ years React&lt;/li&gt;&lt;/ul&gt;";
    const plain = stripHtml(raw);
    assert.equal(
      plain,
      "Build scalable APIs with Node.js & PostgreSQL.\n- 3+ years React"
    );
  });
});

describe("matchJobSkills", () => {
  it("performs case-insensitive word-boundary matching and detects missing keywords", () => {
    const result = matchJobSkills(
      "Senior Full Stack Engineer (React / Node.js)",
      "We use react, typescript, nextjs, postgres, docker, graphql, and kubernetes. Note: we go to market fast.",
      SEEDED_SKILLS
    );

    assert.deepEqual(result.matchedSkills, [
      "React",
      "TypeScript",
      "Next.js",
      "Node.js",
      "PostgreSQL",
      "Docker",
    ]);
    assert.deepEqual(result.missingSkills, ["GraphQL", "Kubernetes"]);
    // "go to market" must NOT trigger Go as a missing skill
    assert.equal(result.missingSkills.includes("Go"), false);
    assert.ok(result.matchScore >= 70 && result.matchScore <= 80);
  });

  it("does not match Java inside JavaScript or Go inside MongoDB", () => {
    const result = matchJobSkills(
      "Frontend Developer",
      "Strong JavaScript and MongoDB experience required.",
      SEEDED_SKILLS
    );

    assert.deepEqual(result.matchedSkills, ["JavaScript", "MongoDB"]);
    assert.equal(result.missingSkills.includes("Java"), false);
    assert.equal(result.missingSkills.includes("Go"), false);
  });

  it("detects explicit Go, CI/CD, and Terraform keywords", () => {
    const result = matchJobSkills(
      "Platform Engineer",
      "Stack: Go, Python, Terraform, and CI/CD pipelines with AWS.",
      SEEDED_SKILLS
    );

    assert.deepEqual(result.matchedSkills, ["AWS"]);
    assert.deepEqual(result.missingSkills, [
      "Python",
      "Go",
      "CI/CD",
      "Terraform",
    ]);
  });

  it("matches GenAI/LLM, React.js, Angular, and FastAPI aliases", () => {
    const result = matchJobSkills(
      "Full Stack AI Engineer",
      "Build LLM and OpenAI powered features with React.js, Angular, and FastAPI.",
      ["React", "Angular", "FastAPI", "GenAI/LLM integration"]
    );

    assert.deepEqual(result.matchedSkills, [
      "React",
      "Angular",
      "FastAPI",
      "GenAI/LLM integration",
    ]);
    assert.deepEqual(result.missingSkills, []);
    assert.equal(result.matchScore, 100);
  });
});

describe("isRelevantSoftwareRole", () => {
  it("keeps software/frontend/fullstack roles and filters non-engineering roles", () => {
    assert.equal(
      isRelevantSoftwareRole({ title: "Senior Frontend Developer" }),
      true
    );
    assert.equal(isRelevantSoftwareRole({ title: "SDE-2 Full Stack" }), true);
    assert.equal(
      isRelevantSoftwareRole({ title: "Enterprise Account Executive" }),
      false
    );
    assert.equal(
      isRelevantSoftwareRole({ title: "Technical Recruiter" }),
      false
    );
    assert.equal(
      isRelevantSoftwareRole({ title: "Mechanical Engineer" }),
      false
    );
  });
});

describe("ingestJobs", () => {
  it("filters, strips HTML, computes deterministic hash, scores, and deduplicates", async () => {
    const baseJob: RawFetchedJob = {
      externalId: "gh-101",
      source: "Greenhouse",
      title: "Full Stack Software Engineer",
      company: "Razorpay",
      location: "Bengaluru, India",
      applyUrl: "https://boards.greenhouse.io/razorpay/jobs/101",
      isDirectCareerPage: true,
      rawDescription:
        "<p>Work on <b>React</b>, TypeScript, Node.js, PostgreSQL, and GraphQL.</p>",
      postedAt: new Date("2026-11-30T00:00:00Z"),
    };

    const duplicateJob: RawFetchedJob = {
      ...baseJob,
      externalId: "lev-202",
      source: "Lever",
      title: "  full   stack software engineer ",
      company: "razorpay",
      location: "bengaluru, india",
    };

    const nonTechJob: RawFetchedJob = {
      externalId: "gh-999",
      source: "Greenhouse",
      title: "Corporate Legal Counsel",
      company: "Razorpay",
      location: "Bengaluru, India",
      applyUrl: "https://boards.greenhouse.io/razorpay/jobs/999",
      isDirectCareerPage: true,
      rawDescription: "<p>Manage contracts.</p>",
      postedAt: new Date("2026-11-30T00:00:00Z"),
    };

    let insertedRows: unknown[] = [];

    const summary = await ingestJobs(
      {},
      {
        getProfile: async () => ({
          skills: SEEDED_SKILLS,
          targetRoles: ["Full Stack Developer", "Software Engineer"],
        }),
        fetchAllSources: async () => [
          {
            source: "Greenhouse",
            jobs: [baseJob, nonTechJob],
            errors: [],
          },
          {
            source: "Lever",
            jobs: [duplicateJob],
            errors: [],
          },
        ],
        insertJobs: async (rows) => {
          insertedRows = rows;
          return rows.length;
        },
      }
    );

    assert.equal(summary.fetchedCount, 3);
    assert.equal(summary.relevantCount, 2);
    assert.equal(summary.uniqueCount, 1);
    assert.equal(summary.insertedCount, 1);
    assert.equal(summary.duplicatesSkipped, 0);
    assert.equal(insertedRows.length, 1);

    const saved = insertedRows[0] as {
      description: string;
      matchedSkills: string[];
      missingSkills: string[];
      isDirectCareerPage: boolean;
      jobHash: string;
    };
    assert.equal(
      saved.description,
      "Work on React, TypeScript, Node.js, PostgreSQL, and GraphQL."
    );
    assert.deepEqual(saved.matchedSkills, [
      "React",
      "TypeScript",
      "Node.js",
      "PostgreSQL",
    ]);
    assert.deepEqual(saved.missingSkills, ["GraphQL"]);
    assert.equal(saved.isDirectCareerPage, true);
    assert.equal(saved.jobHash.length, 64);
  });
});

describe("recalculateAllJobMatches", () => {
  it("recalculates scores only for jobs affected by updated profile skills", async () => {
    const updatedBatches: unknown[] = [];

    const count = await recalculateAllJobMatches([...SEEDED_SKILLS, "GraphQL"], {
      loadJobs: async () => [
        {
          id: "job-1",
          title: "Full Stack Engineer",
          description: "React, TypeScript, GraphQL",
          matchScore: 49,
          matchedSkills: ["React", "TypeScript"],
          missingSkills: ["GraphQL"],
        },
        {
          id: "job-2",
          title: "Frontend Developer",
          description: "React, TypeScript",
          matchScore: 73,
          matchedSkills: ["React", "TypeScript"],
          missingSkills: [],
        },
      ],
      updateBatch: async (batch) => {
        updatedBatches.push(...batch);
      },
    });

    assert.equal(count, 1);
    assert.equal(updatedBatches.length, 1);
    const updated = updatedBatches[0] as {
      id: string;
      matchedSkills: string[];
      missingSkills: string[];
      matchScore: number;
    };
    assert.equal(updated.id, "job-1");
    assert.deepEqual(updated.matchedSkills, ["React", "TypeScript", "GraphQL"]);
    assert.deepEqual(updated.missingSkills, []);
    assert.equal(updated.matchScore, 86);
  });
});

describe("optional keyed fetchers", () => {
  it("gracefully skip when RAPIDAPI_KEY, ADZUNA_APP_ID/KEY, or JOOBLE_API_KEY are absent", async () => {
    const prevRapid = process.env.RAPIDAPI_KEY;
    const prevAdzId = process.env.ADZUNA_APP_ID;
    const prevAdzKey = process.env.ADZUNA_APP_KEY;
    const prevJooble = process.env.JOOBLE_API_KEY;

    delete process.env.RAPIDAPI_KEY;
    delete process.env.ADZUNA_APP_ID;
    delete process.env.ADZUNA_APP_KEY;
    delete process.env.JOOBLE_API_KEY;

    try {
      const [jsearch, adzuna, jooble] = await Promise.all([
        fetchJSearchJobs(),
        fetchAdzunaJobs(),
        fetchJoobleJobs(),
      ]);

      assert.equal(jsearch.jobs.length, 0);
      assert.equal(jsearch.errors.length, 0);
      assert.equal(adzuna.jobs.length, 0);
      assert.equal(adzuna.errors.length, 0);
      assert.equal(jooble.jobs.length, 0);
      assert.equal(jooble.errors.length, 0);
    } finally {
      if (prevRapid !== undefined) process.env.RAPIDAPI_KEY = prevRapid;
      if (prevAdzId !== undefined) process.env.ADZUNA_APP_ID = prevAdzId;
      if (prevAdzKey !== undefined) process.env.ADZUNA_APP_KEY = prevAdzKey;
      if (prevJooble !== undefined) process.env.JOOBLE_API_KEY = prevJooble;
    }
  });

  it("respects enabled provider toggles and records requestsMade", async () => {
    const recorded: Array<{ provider: string; count: number }> = [];
    let observedOptions: Record<string, unknown> = {};

    await ingestJobs(
      {},
      {
        getProfile: async () => ({
          skills: SEEDED_SKILLS,
          targetRoles: ["Full Stack Developer"],
        }),
        getEnabledProviders: async () =>
          new Map([
            ["jsearch", true],
            ["adzuna", false],
            ["jooble", false],
          ]),
        fetchAllSources: async (opts) => {
          observedOptions = { ...opts };
          return [
            {
              source: "JSearch",
              providerKey: "jsearch",
              requestsMade: 3,
              jobs: [],
              errors: [],
            },
          ];
        },
        recordUsage: async (provider, count) => {
          recorded.push({ provider, count });
        },
        insertJobs: async () => 0,
      }
    );

    assert.equal(observedOptions.includeJSearch, true);
    assert.equal(observedOptions.includeAdzuna, false);
    assert.equal(observedOptions.includeJooble, false);
    assert.deepEqual(recorded, [{ provider: "jsearch", count: 3 }]);
  });
});
