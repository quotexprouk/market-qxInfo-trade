import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function loadEnvFile(envPath = path.join(__dirname, '.env')) {
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = line.slice(0, eqIdx).trim();
    let value = line.slice(eqIdx + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

export function isLocalHostname(hostname) {
  const host = String(hostname || '').trim().toLowerCase();
  return host === '127.0.0.1' || host === 'localhost' || host === '::1';
}

export function validateBaseUrl(rawUrl, label = 'URL') {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return { ok: false, error: `${label} is required.` };
  }
  let parsed;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { ok: false, error: `${label} is not a valid URL.` };
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { ok: false, error: `${label} must use https:// (or http:// for localhost).` };
  }
  if (parsed.protocol === 'http:' && !isLocalHostname(parsed.hostname)) {
    return { ok: false, error: `${label} must use https:// for remote hosts.` };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, error: `${label} must not contain embedded credentials.` };
  }
  const normalized = parsed.origin + parsed.pathname.replace(/\/+$/, '');
  return { ok: true, value: normalized, origin: parsed.origin, parsed };
}

export function validateApiPath(rawPath, label = 'API path') {
  if (typeof rawPath !== 'string' || !rawPath.trim()) {
    return { ok: false, error: `${label} is required.` };
  }
  const trimmed = rawPath.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) {
    return { ok: false, error: `${label} must start with a single "/".` };
  }
  if (trimmed.includes('..') || /[\s\\<>]/.test(trimmed)) {
    return { ok: false, error: `${label} contains invalid characters.` };
  }
  return { ok: true, value: trimmed };
}

export function loadRelayConfig(envOverrides = null) {
  if (!envOverrides) {
    loadEnvFile();
  }
  const env = envOverrides || process.env;

  const relayHost = String(env.RELAY_HOST || '127.0.0.1').trim() || '127.0.0.1';
  if (!isLocalHostname(relayHost)) {
    throw new Error('RELAY_HOST must remain local (127.0.0.1 or localhost) for security.');
  }

  const parsedPort = Number(env.RELAY_PORT || 4177);
  if (!Number.isInteger(parsedPort) || parsedPort < 1 || parsedPort > 65535) {
    throw new Error('RELAY_PORT must be a valid integer between 1 and 65535.');
  }

  const baseCheck = validateBaseUrl(
    env.DESTINATION_BASE_URL || 'https://market-qxinfo-trade.onrender.com',
    'DESTINATION_BASE_URL'
  );
  if (!baseCheck.ok) {
    throw new Error(baseCheck.error);
  }

  const syncPathCheck = validateApiPath(
    env.DESTINATION_SYNC_PATH || '/api/leaderboard/sync',
    'DESTINATION_SYNC_PATH'
  );
  if (!syncPathCheck.ok) {
    throw new Error(syncPathCheck.error);
  }

  const statusPathCheck = validateApiPath(
    env.DESTINATION_STATUS_PATH || '/api/leaderboard/external',
    'DESTINATION_STATUS_PATH'
  );
  if (!statusPathCheck.ok) {
    throw new Error(statusPathCheck.error);
  }

  const minIntervalRaw = Number(env.MIN_SYNC_INTERVAL_MS || 5000);
  const minSyncIntervalMs =
    Number.isFinite(minIntervalRaw) && minIntervalRaw >= 1000
      ? Math.round(minIntervalRaw)
      : 5000;

  const maxBodyRaw = Number(env.MAX_BODY_BYTES || 65536);
  const maxBodyBytes =
    Number.isFinite(maxBodyRaw) && maxBodyRaw >= 1024 && maxBodyRaw <= 131072
      ? Math.round(maxBodyRaw)
      : 65536;

  const timeoutRaw = Number(env.REQUEST_TIMEOUT_MS || 10000);
  const requestTimeoutMs =
    Number.isFinite(timeoutRaw) && timeoutRaw >= 1000 && timeoutRaw <= 30000
      ? Math.round(timeoutRaw)
      : 10000;

  const allowedExtensionOrigins = String(env.ALLOWED_EXTENSION_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.startsWith('chrome-extension://'));

  return {
    relayHost,
    relayPort: parsedPort,
    destinationBaseUrl: baseCheck.value,
    destinationOrigin: baseCheck.origin,
    destinationSyncPath: syncPathCheck.value,
    destinationStatusPath: statusPathCheck.value,
    destinationSyncUrl: `${baseCheck.value}${syncPathCheck.value}`,
    destinationStatusUrl: `${baseCheck.value}${statusPathCheck.value}`,
    syncSecret: String(env.LEADERBOARD_SYNC_SECRET || '').trim(),
    minSyncIntervalMs,
    maxBodyBytes,
    requestTimeoutMs,
    allowedExtensionOrigins,
  };
}
