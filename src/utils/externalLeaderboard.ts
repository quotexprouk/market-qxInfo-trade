export const EXTERNAL_LEADERBOARD_SCHEMA_VERSION = 1 as const;
export const EXTERNAL_LEADERBOARD_MAX_ENTRIES = 100;
export const DEFAULT_LEADERBOARD_STALE_AFTER_MS = 180_000;
export const EXTERNAL_LEADERBOARD_CACHE_KEY = 'qx_external_leaderboard_snapshot_v1';

export interface ExternalLeaderboardEntry {
  externalId?: string;
  rank: number;
  name: string;
  country: string;
  profit: number;
  avatarUrl?: string;
  tradesCount?: number;
  profitableTrades?: number;
  avgProfit?: number;
  minTrade?: number;
  maxTrade?: number;
}

export interface ExternalLeaderboardSnapshot {
  schemaVersion: typeof EXTERNAL_LEADERBOARD_SCHEMA_VERSION;
  source: string;
  cycleId: string;
  sourceUpdatedAtMs: number;
  receivedAtMs: number;
  payloadHash: string;
  entries: ExternalLeaderboardEntry[];
}

export type ExternalLeaderboardStatus = 'fresh' | 'stale' | 'empty';

export interface ExternalLeaderboardResponse {
  ok: true;
  status: ExternalLeaderboardStatus;
  isStale: boolean;
  staleAfterMs: number;
  ageMs: number | null;
  persistence: 'firestore' | 'memory-only';
  snapshot: ExternalLeaderboardSnapshot | null;
}

export interface ValidatedExternalSyncInput {
  source: string;
  cycleId: string;
  sourceUpdatedAtMs: number;
  entries: ExternalLeaderboardEntry[];
}

const CONTROL_CHARS_RE = /[\u0000-\u001F\u007F]/g;
const MAX_ABS_PROFIT = 1_000_000_000;
const MAX_FUTURE_SKEW_MS = 5 * 60_000;

export function sanitizePlainText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(CONTROL_CHARS_RE, '').trim().replace(/\s+/g, ' ').slice(0, maxLen);
}

export function sanitizeSafeAvatarUrl(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.replace(CONTROL_CHARS_RE, '').trim();
  if (!trimmed || trimmed.length > 300) return undefined;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') {
      return parsed.toString().slice(0, 300);
    }
  } catch {
    return undefined;
  }
  return undefined;
}

export function normalizeTextToken(value: string): string {
  return value.replace(CONTROL_CHARS_RE, '').trim().replace(/\s+/g, ' ').toLowerCase();
}

export function getCanonicalTraderKey(input: {
  externalId?: string;
  ownerUid?: string;
  accountId?: string;
  name: string;
  country?: string;
}): string {
  const extId = input.externalId ? normalizeTextToken(input.externalId) : '';
  if (extId) return `ext:${extId}`;
  const owner = input.ownerUid ? normalizeTextToken(input.ownerUid) : '';
  if (owner) return `uid:${owner}`;
  const acct = input.accountId ? normalizeTextToken(input.accountId) : '';
  if (acct) return `acct:${acct}`;
  const nameToken = normalizeTextToken(input.name);
  const countryToken = normalizeTextToken(input.country || '');
  return `name:${nameToken}|${countryToken}`;
}

export function getNormalizedNameKey(name: string): string {
  return normalizeTextToken(name);
}

function toFiniteNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  return null;
}

function round2(value: number): number {
  return Number(value.toFixed(2));
}

export function validateExternalLeaderboardEntry(
  raw: unknown
): { ok: true; entry: ExternalLeaderboardEntry } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Each entry must be an object.' };
  }
  const obj = raw as Record<string, unknown>;

  const rawRank = toFiniteNumber(obj.rank);
  if (rawRank === null || rawRank < 1 || rawRank > EXTERNAL_LEADERBOARD_MAX_ENTRIES) {
    return { ok: false, error: 'Entry rank must be a number between 1 and 100.' };
  }
  const rank = Math.round(rawRank);

  const name = sanitizePlainText(obj.name ?? obj.displayName ?? obj.username, 80);
  if (!name) {
    return { ok: false, error: 'Entry name/username is required.' };
  }

  const country = sanitizePlainText(obj.country, 64) || 'Global';

  const rawProfit = toFiniteNumber(obj.profit ?? obj.netProfit);
  if (rawProfit === null || Math.abs(rawProfit) > MAX_ABS_PROFIT) {
    return { ok: false, error: 'Entry profit must be a valid finite number.' };
  }
  const profit = round2(rawProfit);

  const externalIdRaw = sanitizePlainText(obj.externalId ?? obj.id, 120);
  const externalId = externalIdRaw || undefined;
  const avatarUrl = sanitizeSafeAvatarUrl(obj.avatarUrl);

  const entry: ExternalLeaderboardEntry = {
    rank,
    name,
    country,
    profit,
    ...(externalId ? { externalId } : {}),
    ...(avatarUrl ? { avatarUrl } : {}),
  };

  const tradesCountRaw = toFiniteNumber(obj.tradesCount);
  if (tradesCountRaw !== null && tradesCountRaw >= 0 && tradesCountRaw <= 100_000) {
    entry.tradesCount = Math.round(tradesCountRaw);
  }
  const profitableRaw = toFiniteNumber(obj.profitableTrades);
  if (profitableRaw !== null && profitableRaw >= 0 && profitableRaw <= 100_000) {
    entry.profitableTrades = Math.round(profitableRaw);
  }
  const avgProfitRaw = toFiniteNumber(obj.avgProfit);
  if (avgProfitRaw !== null && Math.abs(avgProfitRaw) <= MAX_ABS_PROFIT) {
    entry.avgProfit = round2(avgProfitRaw);
  }
  const minTradeRaw = toFiniteNumber(obj.minTrade);
  if (minTradeRaw !== null && minTradeRaw >= 0 && minTradeRaw <= MAX_ABS_PROFIT) {
    entry.minTrade = round2(minTradeRaw);
  }
  const maxTradeRaw = toFiniteNumber(obj.maxTrade);
  if (maxTradeRaw !== null && maxTradeRaw >= 0 && maxTradeRaw <= MAX_ABS_PROFIT) {
    entry.maxTrade = round2(maxTradeRaw);
  }

  return { ok: true, entry };
}

export function validateExternalLeaderboardPayload(
  rawBody: unknown,
  options?: { nowMs?: number }
): { ok: true; value: ValidatedExternalSyncInput } | { ok: false; error: string } {
  if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
    return { ok: false, error: 'Request body must be a JSON object.' };
  }
  const body = rawBody as Record<string, unknown>;
  const nowMs = options?.nowMs ?? Date.now();

  const source = sanitizePlainText(body.source, 80);
  if (!source) {
    return { ok: false, error: 'source is required.' };
  }

  const cycleId = sanitizePlainText(body.cycleId, 64) || 'default';

  const sourceUpdatedAtMs = toFiniteNumber(body.sourceUpdatedAtMs);
  if (sourceUpdatedAtMs === null || sourceUpdatedAtMs <= 0) {
    return { ok: false, error: 'sourceUpdatedAtMs must be a positive Unix millisecond timestamp.' };
  }
  if (sourceUpdatedAtMs > nowMs + MAX_FUTURE_SKEW_MS) {
    return { ok: false, error: 'sourceUpdatedAtMs cannot be far in the future.' };
  }

  if (!Array.isArray(body.entries) || body.entries.length === 0) {
    return { ok: false, error: 'entries must be a non-empty array.' };
  }
  if (body.entries.length > EXTERNAL_LEADERBOARD_MAX_ENTRIES) {
    return {
      ok: false,
      error: `entries cannot exceed ${EXTERNAL_LEADERBOARD_MAX_ENTRIES} items.`,
    };
  }

  const seenKeys = new Set<string>();
  const normalizedEntries: ExternalLeaderboardEntry[] = [];

  for (let i = 0; i < body.entries.length; i++) {
    const validated = validateExternalLeaderboardEntry(body.entries[i]);
    if (!validated.ok) {
      return { ok: false, error: `Invalid entry at index ${i}: ${validated.error}` };
    }
    const key = getCanonicalTraderKey({
      externalId: validated.entry.externalId,
      name: validated.entry.name,
      country: validated.entry.country,
    });
    if (seenKeys.has(key)) {
      return {
        ok: false,
        error: `Duplicate trader detected in payload at index ${i}.`,
      };
    }
    seenKeys.add(key);
    normalizedEntries.push(validated.entry);
  }

  // Always sort deterministically by profit descending, then original rank ascending, then name.
  normalizedEntries.sort((a, b) => {
    if (b.profit !== a.profit) return b.profit - a.profit;
    if (a.rank !== b.rank) return a.rank - b.rank;
    return a.name.localeCompare(b.name);
  });

  const reRanked = normalizedEntries.map((entry, idx) => ({
    ...entry,
    rank: idx + 1,
  }));

  return {
    ok: true,
    value: {
      source,
      cycleId,
      sourceUpdatedAtMs: Math.round(sourceUpdatedAtMs),
      entries: reRanked,
    },
  };
}

export function validateStoredExternalSnapshot(raw: unknown): ExternalLeaderboardSnapshot | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  if (obj.schemaVersion !== EXTERNAL_LEADERBOARD_SCHEMA_VERSION) return null;

  const source = sanitizePlainText(obj.source, 80);
  const cycleId = sanitizePlainText(obj.cycleId, 64);
  const sourceUpdatedAtMs = toFiniteNumber(obj.sourceUpdatedAtMs);
  const receivedAtMs = toFiniteNumber(obj.receivedAtMs);
  const payloadHash = typeof obj.payloadHash === 'string' ? obj.payloadHash.trim() : '';

  if (
    !source ||
    !cycleId ||
    sourceUpdatedAtMs === null ||
    sourceUpdatedAtMs <= 0 ||
    receivedAtMs === null ||
    receivedAtMs <= 0 ||
    !/^[a-f0-9]{64}$/i.test(payloadHash) ||
    !Array.isArray(obj.entries) ||
    obj.entries.length === 0 ||
    obj.entries.length > EXTERNAL_LEADERBOARD_MAX_ENTRIES
  ) {
    return null;
  }

  const seenKeys = new Set<string>();
  const entries: ExternalLeaderboardEntry[] = [];
  for (const item of obj.entries) {
    const validated = validateExternalLeaderboardEntry(item);
    if (!validated.ok) return null;
    const key = getCanonicalTraderKey({
      externalId: validated.entry.externalId,
      name: validated.entry.name,
      country: validated.entry.country,
    });
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    entries.push(validated.entry);
  }

  if (entries.length === 0) return null;

  entries.sort((a, b) => {
    if (b.profit !== a.profit) return b.profit - a.profit;
    if (a.rank !== b.rank) return a.rank - b.rank;
    return a.name.localeCompare(b.name);
  });

  return {
    schemaVersion: EXTERNAL_LEADERBOARD_SCHEMA_VERSION,
    source,
    cycleId,
    sourceUpdatedAtMs: Math.round(sourceUpdatedAtMs),
    receivedAtMs: Math.round(receivedAtMs),
    payloadHash: payloadHash.toLowerCase(),
    entries: entries.map((entry, idx) => ({ ...entry, rank: idx + 1 })),
  };
}

export function computeLeaderboardFreshness(
  snapshot: ExternalLeaderboardSnapshot | null,
  nowMs: number,
  staleAfterMs = DEFAULT_LEADERBOARD_STALE_AFTER_MS
): { status: ExternalLeaderboardStatus; isStale: boolean; ageMs: number | null } {
  if (!snapshot || snapshot.entries.length === 0) {
    return { status: 'empty', isStale: false, ageMs: null };
  }
  const safeTtl = Math.max(10_000, staleAfterMs);
  const ageMs = Math.max(0, nowMs - snapshot.receivedAtMs);
  const isStale = ageMs > safeTtl;
  return {
    status: isStale ? 'stale' : 'fresh',
    isStale,
    ageMs,
  };
}

export function readCachedExternalLeaderboard(
  nowMs = Date.now(),
  staleAfterMs = DEFAULT_LEADERBOARD_STALE_AFTER_MS
): ExternalLeaderboardResponse | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(EXTERNAL_LEADERBOARD_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    const snapshot = validateStoredExternalSnapshot(parsed);
    if (!snapshot) return null;
    const freshness = computeLeaderboardFreshness(snapshot, nowMs, staleAfterMs);
    return {
      ok: true,
      status: freshness.status,
      isStale: freshness.isStale,
      staleAfterMs,
      ageMs: freshness.ageMs,
      persistence: 'firestore',
      snapshot,
    };
  } catch {
    return null;
  }
}

export function writeCachedExternalLeaderboard(response: ExternalLeaderboardResponse): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    if (!response.snapshot) {
      window.localStorage.removeItem(EXTERNAL_LEADERBOARD_CACHE_KEY);
      return;
    }
    window.localStorage.setItem(
      EXTERNAL_LEADERBOARD_CACHE_KEY,
      JSON.stringify(response.snapshot)
    );
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export async function fetchExternalLeaderboard(
  signal?: AbortSignal
): Promise<ExternalLeaderboardResponse | null> {
  try {
    const res = await fetch('/api/leaderboard/external', {
      method: 'GET',
      cache: 'no-store',
      headers: { Accept: 'application/json' },
      signal,
    });
    if (!res.ok) return null;
    const raw = (await res.json()) as Partial<ExternalLeaderboardResponse> | null;
    if (!raw || raw.ok !== true) return null;

    const staleAfterMs =
      typeof raw.staleAfterMs === 'number' && Number.isFinite(raw.staleAfterMs) && raw.staleAfterMs >= 10_000
        ? Math.round(raw.staleAfterMs)
        : DEFAULT_LEADERBOARD_STALE_AFTER_MS;

    const snapshot = raw.snapshot ? validateStoredExternalSnapshot(raw.snapshot) : null;
    const freshness = computeLeaderboardFreshness(snapshot, Date.now(), staleAfterMs);

    // Never falsely treat stale snapshot as fresh even if clocks drift.
    const status: ExternalLeaderboardStatus =
      snapshot === null
        ? 'empty'
        : raw.status === 'stale' || freshness.isStale
        ? 'stale'
        : 'fresh';

    const response: ExternalLeaderboardResponse = {
      ok: true,
      status,
      isStale: status === 'stale',
      staleAfterMs,
      ageMs: typeof raw.ageMs === 'number' && Number.isFinite(raw.ageMs) ? Math.max(0, Math.round(raw.ageMs)) : freshness.ageMs,
      persistence: raw.persistence === 'firestore' ? 'firestore' : 'memory-only',
      snapshot,
    };

    if (snapshot) {
      writeCachedExternalLeaderboard(response);
    }
    return response;
  } catch {
    return null;
  }
}
