import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  extractExperienceRequirement,
  matchesExperienceFilter,
} from "../utils/experience.js";

describe("extractExperienceRequirement & matchesExperienceFilter", () => {
  it("detects Fresher / 0-1 yr roles", () => {
    const req = extractExperienceRequirement(
      "Junior Frontend Developer",
      "0-1 years of experience with React and TypeScript."
    );
    assert.equal(req.minYears, 0);
    assert.equal(req.maxYears, 1);
    assert.equal(
      matchesExperienceFilter(
        "Junior Frontend Developer",
        "0-1 years of experience with React and TypeScript.",
        "fresher"
      ),
      true
    );
    assert.equal(
      matchesExperienceFilter(
        "Junior Frontend Developer",
        "0-1 years of experience with React and TypeScript.",
        "3plus"
      ),
      false
    );
  });

  it("matches 1-3 yrs and 2+ yrs ranges for 2 yrs filter", () => {
    assert.equal(
      matchesExperienceFilter(
        "Full Stack Engineer",
        "Requires 2+ years of experience in Node.js and React.",
        "2yrs"
      ),
      true
    );
    assert.equal(
      matchesExperienceFilter(
        "Full Stack Engineer",
        "1-3 yrs experience building web applications.",
        "2yrs"
      ),
      true
    );
    assert.equal(
      matchesExperienceFilter(
        "Staff Software Engineer",
        "6+ years of experience required.",
        "2yrs"
      ),
      false
    );
  });

  it("falls back to title seniority when JD omits explicit year counts", () => {
    const senior = extractExperienceRequirement(
      "Senior React Engineer",
      "Build scalable interfaces."
    );
    assert.equal(senior.minYears, 4);
    assert.equal(
      matchesExperienceFilter(
        "Senior React Engineer",
        "Build scalable interfaces.",
        "3plus"
      ),
      true
    );
    assert.equal(
      matchesExperienceFilter(
        "Senior React Engineer",
        "Build scalable interfaces.",
        "1yr"
      ),
      false
    );
  });
});
