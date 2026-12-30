import http from 'node:http';
import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { loadRelayConfig } from './config.js';

const CONTROL_CHARS_RE = /[\u0000-\u001F\u007F]/g;
const MAX_ENTRIES = 100;
const MAX_ABS_PROFIT = 1_000_000_000;
const MAX_FUTURE_SKEW_MS = 5 * 60_000;

function sanitizeText(value, maxLen) {
  if (typeof value !== 'string') return '';
  return value.replace(CONTROL_CHARS_RE, '').trim().replace(/\s+/g, ' ').slice(0, maxLen);
}

function sanitizeAvatarUrl(value) {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.replace(CONTROL_CHARS_RE, '').trim();
  if (!trimmed || trimmed.length > 300) return undefined;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') return parsed.toString().slice(0, 300);
  } catch {
    return undefined;
  }
  return undefined;
}

export function getCanonicalTraderKey(entry) {
  const extId = entry.externalId ? sanitizeText(entry.externalId, 120).toLowerCase() : '';
  if (extId) return `ext:${extId}`;
  const name = sanitizeText(entry.name, 80).toLowerCase();
  const country = sanitizeText(entry.country || 'Global', 64).toLowerCase();
  return `name:${name}|${country}`;
}

export function computePayloadHash(source, cycleId, entries) {
  const canonical = JSON.stringify({
    source,
    cycleId,
    entries: entries.map((e) => ({
      externalId: e.externalId ?? '',
      rank: e.rank,
      name: e.name,
      country: e.country,
      profit: e.profit,
      avatarUrl: e.avatarUrl ?? '',
    })),
  });
  return crypto.createHash('sha256').update(canonical).digest('hex');
}

export function validateRelayPayload(rawBody, nowMs = Date.now()) {
  if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
    return { ok: false, error: 'Payload must be a JSON object.' };
  }

  const source = sanitizeText(rawBody.source, 80);
  if (!source) {
    return { ok: false, error: 'source is required.' };
  }

  const cycleId = sanitizeText(rawBody.cycleId, 64) || new Date(nowMs).toISOString().slice(0, 10);
  const rawTimestamp = rawBody.sourceUpdatedAtMs;
  const sourceUpdatedAtMs =
    typeof rawTimestamp === 'number' && Number.isFinite(rawTimestamp)
      ? Math.round(rawTimestamp)
      : nowMs;

  if (sourceUpdatedAtMs <= 0 || sourceUpdatedAtMs > nowMs + MAX_FUTURE_SKEW_MS) {
    return { ok: false, error: 'sourceUpdatedAtMs is out of valid range.' };
  }

  if (!Array.isArray(rawBody.entries) || rawBody.entries.length === 0) {
    return { ok: false, error: 'entries must be a non-empty array.' };
  }
  if (rawBody.entries.length > MAX_ENTRIES) {
    return { ok: false, error: `entries cannot exceed ${MAX_ENTRIES} items.` };
  }

  const seenKeys = new Set();
  const normalized = [];

  for (let i = 0; i < rawBody.entries.length; i++) {
    const raw = rawBody.entries[i];
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return { ok: false, error: `Invalid entry object at index ${i}.` };
    }

    const rankRaw = Number(raw.rank);
    if (!Number.isFinite(rankRaw) || rankRaw < 1 || rankRaw > MAX_ENTRIES) {
      return { ok: false, error: `Invalid rank at index ${i}.` };
    }

    const name = sanitizeText(raw.name ?? raw.displayName ?? raw.username, 80);
    if (!name) {
      return { ok: false, error: `Missing trader name at index ${i}.` };
    }

    const country = sanitizeText(raw.country, 64) || 'Global';
    const profitRaw = Number(raw.profit ?? raw.netProfit);
    if (!Number.isFinite(profitRaw) || Math.abs(profitRaw) > MAX_ABS_PROFIT) {
      return { ok: false, error: `Invalid profit at index ${i}.` };
    }

    const externalId = sanitizeText(raw.externalId ?? raw.id, 120) || undefined;
    const avatarUrl = sanitizeAvatarUrl(raw.avatarUrl);

    const entry = {
      rank: Math.round(rankRaw),
      name,
      country,
      profit: Number(profitRaw.toFixed(2)),
      ...(externalId ? { externalId } : {}),
      ...(avatarUrl ? { avatarUrl } : {}),
    };

    const key = getCanonicalTraderKey(entry);
    if (seenKeys.has(key)) {
      return { ok: false, error: `Duplicate trader detected at index ${i}: ${name}.` };
    }
    seenKeys.add(key);
    normalized.push(entry);
  }

  normalized.sort((a, b) => {
    if (b.profit !== a.profit) return b.profit - a.profit;
    if (a.rank !== b.rank) return a.rank - b.rank;
    return a.name.localeCompare(b.name);
  });

  return {
    ok: true,
    value: {
      source,
      cycleId,
      sourceUpdatedAtMs,
      entries: normalized.map((entry, idx) => ({ ...entry, rank: idx + 1 })),
    },
  };
}

function isOriginAllowed(origin, allowedList) {
  if (!origin) return true; // CLI / curl / local tests without Origin header
  if (allowedList.length > 0) {
    return allowedList.includes(origin);
  }
  return origin.startsWith('chrome-extension://');
}

function sendJson(res, statusCode, payload, corsOrigin = null) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...(corsOrigin
      ? {
          'Access-Control-Allow-Origin': corsOrigin,
          'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type',
          Vary: 'Origin',
        }
      : {}),
  });
  res.end(body);
}

function readJsonBody(req, maxBytes) {
  return new Promise((resolve, reject) => {
    let total = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        const err = new Error('PAYLOAD_TOO_LARGE');
        reject(err);
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve(text ? JSON.parse(text) : {});
      } catch {
        reject(new Error('INVALID_JSON'));
      }
    });
    req.on('error', reject);
  });
}

export function createRelayServer(config, fetchImpl = fetch) {
  const state = {
    lastForwardedAtMs: 0,
    lastPayloadHash: '',
    lastResult: null,
  };

  const server = http.createServer(async (req, res) => {
    const reqOrigin = typeof req.headers.origin === 'string' ? req.headers.origin : '';
    const allowed = isOriginAllowed(reqOrigin, config.allowedExtensionOrigins);
    const corsOrigin = allowed && reqOrigin ? reqOrigin : null;

    if (!allowed) {
      sendJson(res, 403, { ok: false, error: 'Origin not allowed by local relay.' });
      return;
    }

    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        ...(corsOrigin
          ? {
              'Access-Control-Allow-Origin': corsOrigin,
              'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
              'Access-Control-Allow-Headers': 'Content-Type',
              Vary: 'Origin',
            }
          : {}),
      });
      res.end();
      return;
    }

    const reqUrl = new URL(req.url || '/', `http://${config.relayHost}:${config.relayPort}`);

    if (req.method === 'GET' && reqUrl.pathname === '/health') {
      sendJson(
        res,
        200,
        {
          ok: true,
          relay: 'online',
          secretConfigured: Boolean(config.syncSecret),
          destinationOrigin: config.destinationOrigin,
          destinationSyncPath: config.destinationSyncPath,
          destinationStatusPath: config.destinationStatusPath,
          minSyncIntervalMs: config.minSyncIntervalMs,
          lastForwardedAtMs: state.lastForwardedAtMs || null,
        },
        corsOrigin
      );
      return;
    }

    if (req.method === 'GET' && reqUrl.pathname === '/status') {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), config.requestTimeoutMs);
      try {
        const upstream = await fetchImpl(config.destinationStatusUrl, {
          method: 'GET',
          headers: { Accept: 'application/json' },
          cache: 'no-store',
          signal: controller.signal,
        });
        const data = await upstream.json().catch(() => null);
        if (!upstream.ok || !data || typeof data !== 'object') {
          sendJson(
            res,
            502,
            { ok: false, error: `Destination status returned HTTP ${upstream.status}.` },
            corsOrigin
          );
          return;
        }
        sendJson(
          res,
          200,
          {
            ok: true,
            destinationOrigin: config.destinationOrigin,
            status: data.status || 'unknown',
            isStale: Boolean(data.isStale),
            ageMs: typeof data.ageMs === 'number' ? data.ageMs : null,
            staleAfterMs: typeof data.staleAfterMs === 'number' ? data.staleAfterMs : null,
            persistence: data.persistence || 'unknown',
            entriesCount: Array.isArray(data.snapshot?.entries)
              ? data.snapshot.entries.length
              : 0,
            updatedAtMs: data.snapshot?.receivedAtMs ?? null,
          },
          corsOrigin
        );
      } catch {
        sendJson(
          res,
          502,
          { ok: false, error: 'Unable to reach destination status endpoint.' },
          corsOrigin
        );
      } finally {
        clearTimeout(timer);
      }
      return;
    }

    if (req.method === 'POST' && reqUrl.pathname === '/relay/sync') {
      if (!config.syncSecret) {
        sendJson(
          res,
          503,
          {
            ok: false,
            error: 'LEADERBOARD_SYNC_SECRET is missing in local-sync-relay/.env.',
          },
          corsOrigin
        );
        return;
      }

      let rawBody;
      try {
        rawBody = await readJsonBody(req, config.maxBodyBytes);
      } catch (err) {
        const msg =
          err instanceof Error && err.message === 'PAYLOAD_TOO_LARGE'
            ? 'Payload exceeds maximum allowed size.'
            : 'Invalid JSON request body.';
        const code = err instanceof Error && err.message === 'PAYLOAD_TOO_LARGE' ? 413 : 400;
        sendJson(res, code, { ok: false, error: msg }, corsOrigin);
        return;
      }

      const nowMs = Date.now();
      const validated = validateRelayPayload(rawBody, nowMs);
      if (!validated.ok) {
        sendJson(res, 400, { ok: false, error: validated.error }, corsOrigin);
        return;
      }

      const { source, cycleId, sourceUpdatedAtMs, entries } = validated.value;
      const payloadHash = computePayloadHash(source, cycleId, entries);

      if (payloadHash === state.lastPayloadHash) {
        sendJson(
          res,
          200,
          {
            ok: true,
            forwarded: false,
            deduplicated: true,
            entriesCount: entries.length,
            payloadHash,
          },
          corsOrigin
        );
        return;
      }

      if (
        state.lastForwardedAtMs > 0 &&
        nowMs - state.lastForwardedAtMs < config.minSyncIntervalMs
      ) {
        const retryAfterMs = config.minSyncIntervalMs - (nowMs - state.lastForwardedAtMs);
        sendJson(
          res,
          429,
          {
            ok: false,
            error: `Sync throttled. Retry in ${Math.ceil(retryAfterMs / 1000)}s.`,
            retryAfterMs,
          },
          corsOrigin
        );
        return;
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), config.requestTimeoutMs);
      try {
        const upstream = await fetchImpl(config.destinationSyncUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${config.syncSecret}`,
          },
          body: JSON.stringify({
            source,
            cycleId,
            sourceUpdatedAtMs,
            entries,
          }),
          signal: controller.signal,
        });

        const upstreamJson = await upstream.json().catch(() => null);
        if (!upstream.ok || !upstreamJson?.ok) {
          sendJson(
            res,
            upstream.status >= 400 && upstream.status < 600 ? upstream.status : 502,
            {
              ok: false,
              error:
                typeof upstreamJson?.error === 'string'
                  ? upstreamJson.error
                  : `Destination sync failed with HTTP ${upstream.status}.`,
            },
            corsOrigin
          );
          return;
        }

        state.lastForwardedAtMs = nowMs;
        state.lastPayloadHash = payloadHash;
        state.lastResult = {
          updated: Boolean(upstreamJson.updated),
          deduplicated: Boolean(upstreamJson.deduplicated),
          persisted: Boolean(upstreamJson.persisted),
          entriesCount: entries.length,
          receivedAtMs: upstreamJson.receivedAtMs ?? nowMs,
        };

        sendJson(
          res,
          200,
          {
            ok: true,
            forwarded: true,
            deduplicated: Boolean(upstreamJson.deduplicated),
            updated: Boolean(upstreamJson.updated),
            persisted: Boolean(upstreamJson.persisted),
            entriesCount: entries.length,
            payloadHash,
            receivedAtMs: upstreamJson.receivedAtMs ?? nowMs,
          },
          corsOrigin
        );
      } catch {
        sendJson(
          res,
          502,
          { ok: false, error: 'Unable to forward payload to destination API.' },
          corsOrigin
        );
      } finally {
        clearTimeout(timer);
      }
      return;
    }

    sendJson(res, 404, { ok: false, error: 'Not found.' }, corsOrigin);
  });

  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const config = loadRelayConfig();
  const server = createRelayServer(config);
  server.listen(config.relayPort, config.relayHost, () => {
    console.log(
      `[local-sync-relay] Listening on http://${config.relayHost}:${config.relayPort}`
    );
    console.log(`[local-sync-relay] Destination: ${config.destinationOrigin}`);
    console.log(
      `[local-sync-relay] Secret configured: ${config.syncSecret ? 'YES' : 'NO (set LEADERBOARD_SYNC_SECRET in .env)'}`
    );
  });
}
