import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isIndiaJob, matchesCountryFilter } from "./country.js";

describe("country filter", () => {
  it("detects India jobs across cities, country codes, and India-only sources", () => {
    assert.equal(
      isIndiaJob({ source: "Greenhouse", location: "Bengaluru" }),
      true
    );
    assert.equal(
      isIndiaJob({ source: "SmartRecruiters", location: "Chennai, Tamil Nadu, IN" }),
      true
    );
    assert.equal(
      isIndiaJob({ source: "Adzuna", location: "Warje, Pune" }),
      true
    );
    assert.equal(
      isIndiaJob({ source: "Greenhouse", location: "Indianapolis, IN, US" }),
      false
    );
    assert.equal(
      isIndiaJob({ source: "Ashby", location: "San Francisco, CA" }),
      false
    );
  });

  it("supports India + Global Remote vs Outside India filtering", () => {
    const worldwide = {
      source: "Remotive",
      location: "Worldwide",
      workMode: "Remote",
    };
    const usRemote = {
      source: "Ashby",
      location: "Remote - US",
      workMode: "Remote",
    };
    const hyd = {
      source: "Adzuna",
      location: "Hyderabad, Telangana",
      workMode: "Onsite",
    };

    assert.equal(matchesCountryFilter(worldwide, "india"), false);
    assert.equal(matchesCountryFilter(worldwide, "india-remote"), true);
    assert.equal(matchesCountryFilter(usRemote, "india-remote"), false);
    assert.equal(matchesCountryFilter(hyd, "india"), true);
    assert.equal(matchesCountryFilter(hyd, "global"), false);
  });
});
