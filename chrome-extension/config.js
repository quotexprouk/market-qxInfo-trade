export const DEFAULT_CONFIG = Object.freeze({
  sourceBaseUrl: 'https://market-qxinfo-trade.onrender.com',
  leaderboardPath: '/',
  relayBaseUrl: 'http://127.0.0.1:4177',
  sourceLabel: 'configured-web-source',
});

export const STORAGE_KEYS = Object.freeze({
  settings: 'lb_sync_settings_v1',
  runtime: 'lb_sync_runtime_v1',
});

export const CONTENT_SCRIPT_ID = 'leaderboard-collector';

export function isLocalHost(hostname) {
  const host = String(hostname || '').trim().toLowerCase();
  return host === '127.0.0.1' || host === 'localhost' || host === '::1';
}

export function validateSourceUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return { ok: false, error: 'Source Website URL is required.' };
  }
  let parsed;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { ok: false, error: 'Source Website URL is not valid.' };
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { ok: false, error: 'Source URL must use https:// (or http:// for localhost).' };
  }
  if (parsed.protocol === 'http:' && !isLocalHost(parsed.hostname)) {
    return { ok: false, error: 'Remote Source URL must use https://.' };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, error: 'Source URL must not include credentials.' };
  }
  const normalizedBase = parsed.origin + parsed.pathname.replace(/\/+$/, '');
  return {
    ok: true,
    value: normalizedBase,
    origin: parsed.origin,
    originPattern: `${parsed.origin}/*`,
    pathname: parsed.pathname || '/',
  };
}

export function validateLeaderboardPath(rawPath) {
  const trimmed = typeof rawPath === 'string' ? rawPath.trim() : '';
  if (!trimmed || trimmed === '/') {
    return { ok: true, value: '/' };
  }
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    const urlCheck = validateSourceUrl(trimmed);
    if (!urlCheck.ok) {
      return { ok: false, error: 'Leaderboard Page URL is not valid.' };
    }
    return { ok: true, value: urlCheck.pathname || '/' };
  }
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) {
    return { ok: false, error: 'Leaderboard path must start with "/".' };
  }
  if (trimmed.includes('..') || /[\s\\<>]/.test(trimmed)) {
    return { ok: false, error: 'Leaderboard path contains invalid characters.' };
  }
  return { ok: true, value: trimmed };
}

export function validateRelayUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return { ok: false, error: 'Local Relay URL is required.' };
  }
  let parsed;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { ok: false, error: 'Local Relay URL is not valid.' };
  }
  if (!isLocalHost(parsed.hostname)) {
    return { ok: false, error: 'Local Relay must run on 127.0.0.1 or localhost.' };
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, error: 'Local Relay must use http:// or https://.' };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, error: 'Local Relay URL must not include credentials.' };
  }
  return {
    ok: true,
    value: parsed.origin,
    origin: parsed.origin,
    originPattern: `${parsed.origin}/*`,
  };
}

export function buildMatchPatternFromOrigin(origin) {
  const check = validateSourceUrl(origin);
  if (!check.ok) return null;
  return check.originPattern;
}
