import type {
  ApiKeyProvider,
  ApiProviderStatusDTO,
  ApplicationDTO,
  ApplicationStatus,
  IngestSummary,
  JobDTO,
  ProfileUpdateResponse,
  UserProfileDTO,
} from "@job-aggregator/shared";

const CRON_SECRET_STORAGE_KEY = "job_aggregator_cron_secret";

const API_BASE = import.meta.env.PROD
  ? (import.meta.env.VITE_API_URL?.trim().replace(/\/+$/, "") ?? "")
  : "";

function apiUrl(path: string): string {
  return `${API_BASE}${path}`;
}

export class UnauthorizedSyncError extends Error {
  constructor(message = "Invalid or missing CRON_SECRET") {
    super(message);
    this.name = "UnauthorizedSyncError";
  }
}

export function getStoredCronSecret(): string {
  const envSecret = import.meta.env.VITE_CRON_SECRET as string | undefined;
  const localSecret =
    typeof window !== "undefined"
      ? window.localStorage.getItem(CRON_SECRET_STORAGE_KEY)
      : null;
  return localSecret?.trim() || envSecret?.trim() || "";
}

export function saveCronSecret(secret: string): void {
  if (typeof window !== "undefined") {
    window.localStorage.setItem(CRON_SECRET_STORAGE_KEY, secret.trim());
  }
}

async function parseErrorMessage(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { error?: string };
    return body.error || `Request failed with status ${response.status}`;
  } catch {
    return `Request failed with status ${response.status}`;
  }
}

export async function fetchJobs(): Promise<JobDTO[]> {
  const res = await fetch(apiUrl("/api/jobs?limit=2000"));
  if (!res.ok) throw new Error(await parseErrorMessage(res));
  return (await res.json()) as JobDTO[];
}

export async function fetchApplications(): Promise<ApplicationDTO[]> {
  const res = await fetch(apiUrl("/api/applications"));
  if (!res.ok) throw new Error(await parseErrorMessage(res));
  return (await res.json()) as ApplicationDTO[];
}

export async function fetchProfile(): Promise<UserProfileDTO | null> {
  const res = await fetch(apiUrl("/api/profile"));
  if (!res.ok) throw new Error(await parseErrorMessage(res));
  return (await res.json()) as UserProfileDTO | null;
}

export async function fetchProviders(): Promise<ApiProviderStatusDTO[]> {
  const res = await fetch(apiUrl("/api/jobs/providers"));
  if (!res.ok) throw new Error(await parseErrorMessage(res));
  return (await res.json()) as ApiProviderStatusDTO[];
}

export async function updateProvider(
  provider: ApiKeyProvider,
  patch: {
    enabled?: boolean;
    requestLimit?: number | null;
    resetUsage?: boolean;
  }
): Promise<ApiProviderStatusDTO> {
  const res = await fetch(apiUrl(`/api/jobs/providers/${provider}`), {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(patch),
  });
  if (!res.ok) throw new Error(await parseErrorMessage(res));
  return (await res.json()) as ApiProviderStatusDTO;
}

export async function syncJobs(
  cronSecret: string,
  options?: {
    includeJSearch?: boolean;
    includeAdzuna?: boolean;
    includeJooble?: boolean;
  }
): Promise<IngestSummary> {
  const res = await fetch(apiUrl("/api/jobs/sync"), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(cronSecret ? { "x-cron-secret": cronSecret } : {}),
    },
    body: options ? JSON.stringify(options) : undefined,
  });

  if (res.status === 401) {
    throw new UnauthorizedSyncError(await parseErrorMessage(res));
  }
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res));
  }

  return (await res.json()) as IngestSummary;
}

export async function recordApplication(
  job: Pick<JobDTO, "id" | "description">,
  status: ApplicationStatus = "APPLIED"
): Promise<ApplicationDTO> {
  const res = await fetch(apiUrl("/api/applications"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      jobId: job.id,
      status,
      appliedAt: new Date().toISOString(),
      jdSnapshot: job.description,
    }),
  });

  if (!res.ok) {
    throw new Error(await parseErrorMessage(res));
  }
  return (await res.json()) as ApplicationDTO;
}

export async function updateApplication(
  id: string,
  patch: {
    status?: ApplicationStatus;
    notes?: string | null;
    referralContact?: string | null;
  }
): Promise<ApplicationDTO> {
  const res = await fetch(apiUrl(`/api/applications/${id}`), {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(patch),
  });

  if (!res.ok) {
    throw new Error(await parseErrorMessage(res));
  }
  return (await res.json()) as ApplicationDTO;
}

export async function saveProfile(payload: {
  targetRoles: string[];
  skills: string[];
  preferredLocations: string[];
}): Promise<ProfileUpdateResponse> {
  const res = await fetch(apiUrl("/api/profile"), {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    throw new Error(await parseErrorMessage(res));
  }
  return (await res.json()) as ProfileUpdateResponse;
}
