import type { JobDTO } from "@job-aggregator/shared";
import type { CountryFilter } from "../types.js";

const INDIA_ONLY_SOURCES = new Set(["adzuna", "jooble", "naukri"]);

const INDIA_LOCATION_REGEX =
  /\b(?:india|bengaluru|bangalore|hyderabad|mumbai|pune|chennai|delhi|new delhi|ncr|noida|gurgaon|gurugram|kolkata|ahmedabad|kochi|cochin|thiruvananthapuram|trivandrum|indore|jaipur|chandigarh|coimbatore|visakhapatnam|vizag|nagpur|bhubaneswar|mysuru|mysore|karnataka|telangana|maharashtra|tamil nadu|kerala|uttar pradesh|haryana|west bengal|gujarat|rajasthan)\b|,\s*in(?:\s*$|\s*\)|,\s*india\b)/i;

const NON_INDIA_REGION_REGEX =
  /\b(?:us|u\.s\.|usa|united states|canada|uk|united kingdom|europe|emea|amer|latam|apac\s*\(excl|australia|sydney|melbourne|germany|deutschland|france|paris|netherlands|spain|sweden|japan|tokyo|singapore|ireland|dublin|toronto|san francisco|new york|seattle|austin|chicago|boston)\b/i;

export function isIndiaJob(
  job: Pick<JobDTO, "source" | "location">
): boolean {
  if (INDIA_ONLY_SOURCES.has(job.source.trim().toLowerCase())) {
    return true;
  }
  return INDIA_LOCATION_REGEX.test(job.location);
}

export function isGlobalRemoteJob(
  job: Pick<JobDTO, "location" | "workMode">
): boolean {
  const loc = job.location.toLowerCase();
  const isRemote =
    job.workMode.toLowerCase() === "remote" ||
    /\b(?:remote|worldwide|anywhere|global)\b/.test(loc);

  if (!isRemote) return false;
  if (INDIA_LOCATION_REGEX.test(loc)) return true;

  return !NON_INDIA_REGION_REGEX.test(loc);
}

export function matchesCountryFilter(
  job: Pick<JobDTO, "source" | "location" | "workMode">,
  filter: CountryFilter
): boolean {
  if (filter === "all") return true;
  if (filter === "india") return isIndiaJob(job);
  if (filter === "india-remote") {
    return isIndiaJob(job) || isGlobalRemoteJob(job);
  }
  return !isIndiaJob(job);
}
