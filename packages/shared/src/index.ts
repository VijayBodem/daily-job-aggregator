export type WorkMode = "Remote" | "Hybrid" | "Onsite";

export type ApplicationStatus =
  | "SAVED"
  | "APPLIED"
  | "INTERVIEWING"
  | "REJECTED"
  | "OFFER";

export const APPLICATION_STATUSES: ApplicationStatus[] = [
  "SAVED",
  "APPLIED",
  "INTERVIEWING",
  "REJECTED",
  "OFFER",
];

export interface JobDTO {
  id: string;
  externalId: string;
  source: string;
  jobHash: string;
  title: string;
  company: string;
  location: string;
  workMode: string;
  applyUrl: string;
  isDirectCareerPage: boolean;
  description: string;
  matchedSkills: string[];
  missingSkills: string[];
  matchScore: number;
  postedAt: string;
  fetchedAt: string;
  application?: ApplicationDTO | null;
}

export interface ApplicationDTO {
  id: string;
  jobId: string;
  status: ApplicationStatus;
  appliedAt: string;
  jdSnapshot: string;
  notes: string | null;
  referralContact: string | null;
  job?: JobDTO;
}

export interface UserProfileDTO {
  id: string;
  targetRoles: string[];
  skills: string[];
  preferredLocations: string[];
}

export interface ProfileUpdateResponse {
  profile: UserProfileDTO;
  recalculatedJobsCount: number;
}

export type ApiKeyProvider = "jsearch" | "adzuna" | "jooble";

export interface ApiProviderStatusDTO {
  provider: ApiKeyProvider;
  label: string;
  subtitle: string;
  configured: boolean;
  enabled: boolean;
  requestsUsed: number;
  requestLimit: number | null;
  callsPerSync: number;
  lastUsedAt: string | null;
  lastError: string | null;
}

export interface IngestSummary {
  fetchedCount: number;
  relevantCount: number;
  uniqueCount: number;
  insertedCount: number;
  duplicatesSkipped: number;
  sources: Record<
    string,
    {
      fetched: number;
      requestsMade?: number;
      errors: string[];
    }
  >;
}

export function normalizeJobField(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}
