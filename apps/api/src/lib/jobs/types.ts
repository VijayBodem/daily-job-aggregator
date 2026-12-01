import type {
  ApiKeyProvider,
  ApiProviderStatusDTO,
  IngestSummary,
  WorkMode,
} from "@job-aggregator/shared";

export type { ApiKeyProvider, ApiProviderStatusDTO, IngestSummary, WorkMode };

export type KnownJobSource =
  | "Greenhouse"
  | "Lever"
  | "Ashby"
  | "SmartRecruiters"
  | "Arbeitnow"
  | "Remotive"
  | "Adzuna"
  | "Jooble"
  | "LinkedIn"
  | "Naukri"
  | "Indeed"
  | "Glassdoor";

export type JobSource = KnownJobSource | (string & {});

export interface RawFetchedJob {
  externalId: string;
  source: JobSource;
  title: string;
  company: string;
  location: string;
  workMode?: WorkMode;
  applyUrl: string;
  isDirectCareerPage: boolean;
  rawDescription: string;
  department?: string;
  tags?: string[];
  postedAt: Date;
}

export interface SourceFetchResult {
  source: string;
  providerKey?: ApiKeyProvider;
  requestsMade?: number;
  jobs: RawFetchedJob[];
  errors: string[];
}

export interface MatchResult {
  matchScore: number;
  matchedSkills: string[];
  missingSkills: string[];
}

export interface IngestOptions {
  greenhouseTokens?: string[];
  leverTokens?: string[];
  ashbyTokens?: string[];
  smartRecruitersTokens?: string[];
  includeArbeitnow?: boolean;
  includeRemotive?: boolean;
  includeJSearch?: boolean;
  includeAdzuna?: boolean;
  includeJooble?: boolean;
}
