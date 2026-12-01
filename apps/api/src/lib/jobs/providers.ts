import type { ApiKeyProvider, ApiProviderStatusDTO } from "@job-aggregator/shared";
import { prisma } from "../prisma.js";

interface ProviderDefinition {
  provider: ApiKeyProvider;
  label: string;
  subtitle: string;
  defaultLimit: number | null;
  callsPerSync: number;
  isConfigured: () => boolean;
}

export const API_PROVIDER_DEFINITIONS: readonly ProviderDefinition[] = [
  {
    provider: "jsearch",
    label: "RapidAPI (JSearch)",
    subtitle: "LinkedIn · Naukri · Indeed · Glassdoor",
    defaultLimit: 200,
    callsPerSync: 4,
    isConfigured: () => Boolean(process.env.RAPIDAPI_KEY?.trim()),
  },
  {
    provider: "adzuna",
    label: "Adzuna (India)",
    subtitle: "Adzuna IN job feed",
    defaultLimit: 25,
    callsPerSync: 1,
    isConfigured: () =>
      Boolean(
        process.env.ADZUNA_APP_ID?.trim() && process.env.ADZUNA_APP_KEY?.trim()
      ),
  },
  {
    provider: "jooble",
    label: "Jooble (India)",
    subtitle: "Jooble IN job feed",
    defaultLimit: null,
    callsPerSync: 1,
    isConfigured: () => Boolean(process.env.JOOBLE_API_KEY?.trim()),
  },
];

const PROVIDER_MAP = new Map<ApiKeyProvider, ProviderDefinition>(
  API_PROVIDER_DEFINITIONS.map((def) => [def.provider, def])
);

export function isApiKeyProvider(value: string): value is ApiKeyProvider {
  return PROVIDER_MAP.has(value as ApiKeyProvider);
}

async function ensureProviderRows() {
  await Promise.all(
    API_PROVIDER_DEFINITIONS.map((def) =>
      prisma.apiProviderConfig.upsert({
        where: { provider: def.provider },
        update: {},
        create: {
          provider: def.provider,
          enabled: true,
          requestsUsed: 0,
          requestLimit: def.defaultLimit,
        },
      })
    )
  );
}

function toStatusDto(
  def: ProviderDefinition,
  row: {
    enabled: boolean;
    requestsUsed: number;
    requestLimit: number | null;
    lastUsedAt: Date | null;
    lastError: string | null;
  }
): ApiProviderStatusDTO {
  return {
    provider: def.provider,
    label: def.label,
    subtitle: def.subtitle,
    configured: def.isConfigured(),
    enabled: row.enabled,
    requestsUsed: row.requestsUsed,
    requestLimit: row.requestLimit,
    callsPerSync: def.callsPerSync,
    lastUsedAt: row.lastUsedAt ? row.lastUsedAt.toISOString() : null,
    lastError: row.lastError,
  };
}

export async function getApiProviderStatuses(): Promise<ApiProviderStatusDTO[]> {
  await ensureProviderRows();
  const rows = await prisma.apiProviderConfig.findMany();
  const rowByProvider = new Map(rows.map((row) => [row.provider, row]));

  return API_PROVIDER_DEFINITIONS.map((def) => {
    const row = rowByProvider.get(def.provider) ?? {
      enabled: true,
      requestsUsed: 0,
      requestLimit: def.defaultLimit,
      lastUsedAt: null,
      lastError: null,
    };
    return toStatusDto(def, row);
  });
}

export async function getProviderEnabledMap(): Promise<
  Map<ApiKeyProvider, boolean>
> {
  await ensureProviderRows();
  const rows = await prisma.apiProviderConfig.findMany({
    select: { provider: true, enabled: true },
  });
  const map = new Map<ApiKeyProvider, boolean>();
  for (const row of rows) {
    if (isApiKeyProvider(row.provider)) {
      map.set(row.provider, row.enabled);
    }
  }
  return map;
}

export async function updateApiProviderConfig(
  provider: ApiKeyProvider,
  patch: {
    enabled?: boolean;
    requestLimit?: number | null;
    resetUsage?: boolean;
  }
): Promise<ApiProviderStatusDTO> {
  const def = PROVIDER_MAP.get(provider);
  if (!def) {
    throw new Error(`Unknown API provider: ${provider}`);
  }

  await ensureProviderRows();

  const updated = await prisma.apiProviderConfig.update({
    where: { provider },
    data: {
      ...(typeof patch.enabled === "boolean" ? { enabled: patch.enabled } : {}),
      ...(patch.requestLimit !== undefined
        ? { requestLimit: patch.requestLimit }
        : {}),
      ...(patch.resetUsage ? { requestsUsed: 0, lastError: null } : {}),
    },
  });

  return toStatusDto(def, updated);
}

export async function recordProviderUsage(
  provider: ApiKeyProvider,
  requestsMade: number,
  lastError?: string | null
): Promise<void> {
  const def = PROVIDER_MAP.get(provider);
  if (!def) return;

  await prisma.apiProviderConfig.upsert({
    where: { provider },
    update: {
      ...(requestsMade > 0
        ? {
            requestsUsed: { increment: requestsMade },
            lastUsedAt: new Date(),
          }
        : {}),
      lastError: lastError ?? null,
    },
    create: {
      provider,
      enabled: true,
      requestsUsed: Math.max(0, requestsMade),
      requestLimit: def.defaultLimit,
      lastUsedAt: requestsMade > 0 ? new Date() : null,
      lastError: lastError ?? null,
    },
  });
}
