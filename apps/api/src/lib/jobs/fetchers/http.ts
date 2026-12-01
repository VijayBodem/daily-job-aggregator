import type { RawFetchedJob, SourceFetchResult, WorkMode } from "../types.js";

const DEFAULT_TIMEOUT_MS = 15_000;

export interface FetchJsonOptions {
  method?: "GET" | "POST";
  headers?: Record<string, string>;
  body?: string;
  timeoutMs?: number;
}

export async function fetchJson<T>(
  url: string,
  options: number | FetchJsonOptions = {}
): Promise<T> {
  const normalized: FetchJsonOptions =
    typeof options === "number" ? { timeoutMs: options } : options;

  const response = await fetch(url, {
    method: normalized.method ?? "GET",
    headers: {
      Accept: "application/json",
      "User-Agent": "DailyJobAggregator/1.0",
      ...normalized.headers,
    },
    body: normalized.body,
    signal: AbortSignal.timeout(normalized.timeoutMs ?? DEFAULT_TIMEOUT_MS),
  });

  if (!response.ok) {
    let detail = "";
    try {
      const text = (await response.text()).trim();
      if (text) {
        try {
          const parsed = JSON.parse(text) as { message?: string; error?: string };
          detail = parsed.message || parsed.error || text.slice(0, 160);
        } catch {
          detail = text.slice(0, 160);
        }
      }
    } catch {
      // Ignore body read failures
    }
    const suffix = detail ? ` (${detail})` : "";
    throw new Error(
      `HTTP ${response.status} ${response.statusText}${suffix} from ${url}`
    );
  }

  return (await response.json()) as T;
}

/**
 * Fetches multiple company ATS boards concurrently while isolating per-token failures.
 */
export async function fetchBoardsInParallel(
  tokens: readonly string[],
  sourceName: string,
  prefix: string,
  fetchBoard: (token: string) => Promise<RawFetchedJob[]>
): Promise<SourceFetchResult> {
  const jobs: RawFetchedJob[] = [];
  const errors: string[] = [];

  const results = await Promise.allSettled(
    tokens.map(async (token) => ({
      token,
      items: await fetchBoard(token),
    }))
  );

  for (let i = 0; i < results.length; i += 1) {
    const result = results[i];
    const token = tokens[i];
    if (result.status === "fulfilled") {
      jobs.push(...result.value.items);
    } else {
      const message =
        result.reason instanceof Error
          ? result.reason.message
          : String(result.reason);
      errors.push(`${prefix}:${token}: ${message}`);
    }
  }

  return {
    source: sourceName,
    jobs,
    errors,
  };
}

export function inferWorkMode(input: {
  explicit?: string | null;
  isRemoteFlag?: boolean;
  location?: string | null;
  title?: string | null;
  description?: string | null;
}): WorkMode {
  const explicit = input.explicit?.trim().toLowerCase() ?? "";
  if (explicit.includes("remote")) return "Remote";
  if (explicit.includes("hybrid")) return "Hybrid";
  if (explicit.includes("onsite") || explicit.includes("on-site")) return "Onsite";

  if (input.isRemoteFlag) return "Remote";

  const primaryText = `${input.location ?? ""} ${input.title ?? ""}`.toLowerCase();
  if (/\bremote\b|\bwfh\b|\bwork from home\b|\bdistributed\b/.test(primaryText)) {
    return "Remote";
  }
  if (/\bhybrid\b/.test(primaryText)) {
    return "Hybrid";
  }

  const desc = (input.description ?? "").slice(0, 1500).toLowerCase();
  if (/\bhybrid\b/.test(desc)) return "Hybrid";
  if (/\bfully remote\b|\b100% remote\b|\bremote-first\b/.test(desc)) {
    return "Remote";
  }

  return "Onsite";
}
