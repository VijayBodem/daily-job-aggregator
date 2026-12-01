import { createHash } from "node:crypto";
import { normalizeJobField } from "@job-aggregator/shared";

/**
 * Computes a deterministic SHA-256 hash from normalized company, title, and location
 * for cross-source job deduplication.
 */
export function computeJobHash(
  company: string,
  title: string,
  location: string
): string {
  const payload = [
    normalizeJobField(company),
    normalizeJobField(title),
    normalizeJobField(location),
  ].join("|");

  return createHash("sha256").update(payload).digest("hex");
}
