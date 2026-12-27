import firebaseConfig from '../../firebase-applet-config.json';

export type FirestoreQuotaExhaustedKind = 'read' | 'write' | 'delete' | 'unknown';

export interface FirestoreQuotaLockState {
  active: boolean;
  kind: FirestoreQuotaExhaustedKind;
  lockedAtMs: number;
  lastCheckedAtMs: number;
}

const STORAGE_KEY = 'qx_fs_quota_lock_v1';
const PROBE_INTERVAL_READ_MS = 90_000; // 90s while quota is exhausted
const PROBE_INTERVAL_WRITE_MS = 5 * 60_000; // 5m for write quota exhaustion
const FOCUS_THROTTLE_MS = 30_000; // Minimum gap between tab-focus probes
const PROBE_TIMEOUT_MS = 8_000;

const DEFAULT_LOCK_STATE: FirestoreQuotaLockState = {
  active: false,
  kind: 'unknown',
  lockedAtMs: 0,
  lastCheckedAtMs: 0,
};

type Listener = (state: FirestoreQuotaLockState) => void;

let currentState: FirestoreQuotaLockState = readPersistedState();
const listeners = new Set<Listener>();
let interceptorsInstalled = false;
let probeInFlight: Promise<boolean> | null = null;
let probeTimerId: number | null = null;
let lifecycleBound = false;

function readPersistedState(): FirestoreQuotaLockState {
  if (typeof window === 'undefined') return DEFAULT_LOCK_STATE;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_LOCK_STATE;
    const parsed = JSON.parse(raw) as Partial<FirestoreQuotaLockState>;
    if (!parsed || parsed.active !== true) return DEFAULT_LOCK_STATE;
    const lockedAtMs = Number(parsed.lockedAtMs);
    if (!Number.isFinite(lockedAtMs) || lockedAtMs <= 0) return DEFAULT_LOCK_STATE;
    const kind: FirestoreQuotaExhaustedKind =
      parsed.kind === 'read' ||
      parsed.kind === 'write' ||
      parsed.kind === 'delete' ||
      parsed.kind === 'unknown'
        ? parsed.kind
        : 'unknown';
    return {
      active: true,
      kind,
      lockedAtMs,
      lastCheckedAtMs: Number.isFinite(Number(parsed.lastCheckedAtMs))
        ? Number(parsed.lastCheckedAtMs)
        : lockedAtMs,
    };
  } catch {
    return DEFAULT_LOCK_STATE;
  }
}

function persistState(state: FirestoreQuotaLockState): void {
  if (typeof window === 'undefined') return;
  try {
    if (state.active) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } else {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // Ignore storage access errors
  }
}

function notifyListeners(): void {
  listeners.forEach((cb) => {
    try {
      cb(currentState);
    } catch {
      // Never break sibling subscribers
    }
  });
}

function extractMessageAndCode(error: unknown): { code: string; message: string } {
  if (!error) return { code: '', message: '' };
  if (typeof error === 'string') {
    const trimmed = error.trim();
    if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
      try {
        const parsed = JSON.parse(trimmed) as { code?: unknown; error?: unknown; message?: unknown };
        const nestedMsg =
          typeof parsed.error === 'string'
            ? parsed.error
            : typeof parsed.message === 'string'
              ? parsed.message
              : trimmed;
        const nestedCode = typeof parsed.code === 'string' ? parsed.code : '';
        return { code: nestedCode, message: nestedMsg };
      } catch {
        return { code: '', message: trimmed };
      }
    }
    return { code: '', message: trimmed };
  }

  if (typeof error === 'object') {
    const rec = error as {
      code?: unknown;
      status?: unknown;
      message?: unknown;
      error?: unknown;
    };
    const code =
      typeof rec.code === 'string'
        ? rec.code
        : typeof rec.status === 'string'
          ? rec.status
          : '';
    let message = typeof rec.message === 'string' ? rec.message : '';
    if (!message && rec.error && typeof rec.error === 'object') {
      const inner = rec.error as { status?: unknown; message?: unknown };
      const innerMsg = typeof inner.message === 'string' ? inner.message : '';
      const innerStatus = typeof inner.status === 'string' ? inner.status : '';
      return { code: code || innerStatus, message: innerMsg };
    }
    if (!message) {
      try {
        message = String(error);
      } catch {
        message = '';
      }
    }
    // Unwrap JSON string produced by handleFirestoreError
    const trimmed = message.trim();
    if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
      try {
        const parsed = JSON.parse(trimmed) as { code?: unknown; error?: unknown; message?: unknown };
        const nestedMsg =
          typeof parsed.error === 'string'
            ? parsed.error
            : typeof parsed.message === 'string'
              ? parsed.message
              : message;
        const nestedCode = typeof parsed.code === 'string' ? parsed.code : code;
        return { code: nestedCode, message: nestedMsg };
      } catch {
        // Keep raw message
      }
    }
    return { code, message };
  }

  return { code: '', message: String(error) };
}

function detectExhaustedKind(message: string): FirestoreQuotaExhaustedKind {
  const lower = message.toLowerCase();
  if (lower.includes('write unit') || lower.includes('daily write') || lower.includes('writes per')) {
    return 'write';
  }
  if (lower.includes('delete unit') || lower.includes('daily delete')) {
    return 'delete';
  }
  if (lower.includes('read unit') || lower.includes('daily read') || lower.includes('reads per')) {
    return 'read';
  }
  return 'unknown';
}

/**
 * Strictly returns true ONLY when the error represents Firebase Firestore
 * quota / daily free-tier exhaustion (`resource-exhausted` / `Quota exceeded`).
 * Explicitly ignores network failures, offline states, Render.com/API downtime,
 * permission errors, auth errors, and missing documents.
 */
export function isFirestoreQuotaExhaustedError(error: unknown): boolean {
  const { code, message } = extractMessageAndCode(error);
  const normCode = code.trim().toLowerCase();
  const normMsg = message.trim().toLowerCase();

  // Never classify standard offline/permission/app-server errors as quota exhaustion
  const explicitQuotaPhrase =
    normMsg.includes('quota exceeded') ||
    normMsg.includes('free daily read units') ||
    normMsg.includes('free daily write units') ||
    normMsg.includes('free daily delete units') ||
    (normMsg.includes('free daily') && normMsg.includes('quota')) ||
    normMsg.includes('resource_exhausted') ||
    normMsg.includes('resource-exhausted');

  if (normCode === 'resource-exhausted' || normCode === 'resource_exhausted') {
    return true;
  }

  if (explicitQuotaPhrase) {
    return true;
  }

  return false;
}

function getFirestoreProbeUrl(): string {
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    firebaseConfig.projectId
  )}/databases/${encodeURIComponent(
    firebaseConfig.firestoreDatabaseId
  )}/documents/test/connection?key=${encodeURIComponent(firebaseConfig.apiKey)}`;
}

function isPastMidnightPacificSince(timestampMs: number, nowMs: number): boolean {
  try {
    const fmt = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Los_Angeles',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    return fmt.format(new Date(timestampMs)) !== fmt.format(new Date(nowMs));
  } catch {
    return nowMs - timestampMs >= 24 * 60 * 60_000;
  }
}

export function triggerFirestoreQuotaMaintenance(
  errorOrKind?: unknown,
  explicitKind?: FirestoreQuotaExhaustedKind
): void {
  const nowMs = Date.now();
  const { message } = extractMessageAndCode(errorOrKind);
  const kind = explicitKind ?? detectExhaustedKind(message);

  if (currentState.active) {
    // Upgrade kind to more specific value if newly discovered
    if (currentState.kind === 'unknown' && kind !== 'unknown') {
      currentState = { ...currentState, kind };
      persistState(currentState);
      notifyListeners();
    }
    scheduleNextProbe();
    return;
  }

  currentState = {
    active: true,
    kind,
    lockedAtMs: nowMs,
    lastCheckedAtMs: nowMs,
  };
  persistState(currentState);
  notifyListeners();
  scheduleNextProbe();
}

export function reportFirestoreQuotaError(error: unknown): boolean {
  if (!isFirestoreQuotaExhaustedError(error)) return false;
  triggerFirestoreQuotaMaintenance(error);
  return true;
}

export function clearFirestoreQuotaMaintenance(): void {
  if (!currentState.active) return;
  if (probeTimerId !== null && typeof window !== 'undefined') {
    window.clearTimeout(probeTimerId);
    probeTimerId = null;
  }
  currentState = { ...DEFAULT_LOCK_STATE };
  persistState(currentState);
  notifyListeners();
}

export function getFirestoreQuotaLockState(): FirestoreQuotaLockState {
  return currentState;
}

export function subscribeFirestoreQuotaLock(listener: Listener): () => void {
  listeners.add(listener);
  listener(currentState);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Lightweight single-document REST check directly against Firestore.
 * - HTTP 429 or body RESOURCE_EXHAUSTED / quota exceeded -> lock maintenance
 * - HTTP 200 / 403 / 404 (not quota exhausted) -> unlock maintenance
 * - Network failure / offline / 5xx -> leave state untouched (never falsely lock)
 */
export async function probeFirestoreQuotaHealth(): Promise<boolean> {
  if (typeof window === 'undefined' || typeof fetch !== 'function') return !currentState.active;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return !currentState.active;
  if (probeInFlight) return probeInFlight;

  probeInFlight = (async () => {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS);
    try {
      const nowMs = Date.now();
      if (currentState.active) {
        currentState = { ...currentState, lastCheckedAtMs: nowMs };
        persistState(currentState);
      }

      const res = await fetch(getFirestoreProbeUrl(), {
        method: 'GET',
        cache: 'no-store',
        signal: controller.signal,
      });

      if (res.status === 429) {
        let bodyText = '';
        try {
          bodyText = await res.text();
        } catch {
          bodyText = '';
        }
        if (!bodyText || isFirestoreQuotaExhaustedError(bodyText)) {
          triggerFirestoreQuotaMaintenance(bodyText || 'Quota exceeded', 'read');
          return false;
        }
      }

      if (res.status === 200 || res.status === 403 || res.status === 404) {
        if (currentState.active) {
          // If locked due to write quota exhaustion, avoid rapid flip-flopping on a healthy read:
          // unlock automatically once midnight Pacific reset passes, or after cooldown window.
          const shouldUnlock =
            currentState.kind !== 'write' ||
            isPastMidnightPacificSince(currentState.lockedAtMs, nowMs) ||
            nowMs - currentState.lockedAtMs >= PROBE_INTERVAL_WRITE_MS;
          if (shouldUnlock) {
            clearFirestoreQuotaMaintenance();
            return true;
          }
          scheduleNextProbe();
          return false;
        }
        return true;
      }

      // 5xx or unexpected status: do NOT falsely trigger maintenance
      return !currentState.active;
    } catch {
      // Network/offline/abort error: do NOT falsely trigger maintenance
      return !currentState.active;
    } finally {
      window.clearTimeout(timeoutId);
      probeInFlight = null;
    }
  })();

  return probeInFlight;
}

function scheduleNextProbe(): void {
  if (typeof window === 'undefined' || !currentState.active) return;
  if (probeTimerId !== null) {
    window.clearTimeout(probeTimerId);
    probeTimerId = null;
  }
  const intervalMs =
    currentState.kind === 'write' ? PROBE_INTERVAL_WRITE_MS : PROBE_INTERVAL_READ_MS;
  probeTimerId = window.setTimeout(() => {
    probeTimerId = null;
    if (!currentState.active) return;
    void probeFirestoreQuotaHealth().then((healthy) => {
      if (!healthy && currentState.active) {
        scheduleNextProbe();
      }
    });
  }, intervalMs);
}

function isFirestoreApiUrl(url: string): boolean {
  return (
    url.startsWith('https://firestore.googleapis.com/') ||
    url.includes('//firestore.googleapis.com/')
  );
}

function extractRequestUrl(input: RequestInfo | URL): string {
  if (typeof input === 'string') return input;
  if (input instanceof URL) return input.href;
  if (typeof Request !== 'undefined' && input instanceof Request) return input.url;
  return '';
}

function detectKindFromFirestoreUrl(url: string, method?: string): FirestoreQuotaExhaustedKind {
  const m = (method || '').toUpperCase();
  if (url.includes(':commit') || url.includes(':batchWrite') || m === 'POST' || m === 'PATCH') {
    return 'write';
  }
  if (m === 'DELETE') return 'delete';
  if (url.includes(':runQuery') || url.includes(':listen') || m === 'GET') {
    return 'read';
  }
  return 'unknown';
}

/**
 * Installs targeted interceptors strictly watching Firestore traffic
 * (`firestore.googleapis.com`) and unhandled promise rejections containing
 * Firestore `resource-exhausted` errors. Never inspects Render.com / `/api/*`
 * or unrelated network calls.
 */
export function installFirestoreQuotaMonitors(): void {
  if (typeof window === 'undefined' || interceptorsInstalled) return;
  interceptorsInstalled = true;

  // 1. Intercept fetch responses strictly for firestore.googleapis.com ONLY when
  //    window.fetch is a standard writable data property (never override getter proxies).
  if (typeof window.fetch === 'function') {
    try {
      const descriptor = Object.getOwnPropertyDescriptor(window, 'fetch');
      const isWritableDataProp = Boolean(
        descriptor && descriptor.writable === true && !descriptor.get && !descriptor.set
      );
      if (isWritableDataProp) {
        const originalFetch = window.fetch.bind(window);
        window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
          const url = extractRequestUrl(input);
          const response = await originalFetch(input, init);
          if (isFirestoreApiUrl(url) && response.status === 429) {
            try {
              const text = await response.clone().text();
              if (!text || isFirestoreQuotaExhaustedError(text)) {
                const kindFromMsg = detectExhaustedKind(text);
                const fallbackKind = detectKindFromFirestoreUrl(
                  url,
                  init?.method ?? (input instanceof Request ? input.method : undefined)
                );
                triggerFirestoreQuotaMaintenance(
                  text || 'RESOURCE_EXHAUSTED',
                  kindFromMsg !== 'unknown' ? kindFromMsg : fallbackKind
                );
              }
            } catch {
              triggerFirestoreQuotaMaintenance(
                'RESOURCE_EXHAUSTED',
                detectKindFromFirestoreUrl(url, init?.method)
              );
            }
          }
          return response;
        };
      }
    } catch {
      // Read-only/getter-only fetch in sandboxed browsers: rely on SDK error hooks, XHR, and REST probe
    }
  }

  // 2. Intercept XMLHttpRequest strictly for firestore.googleapis.com
  //    (Firestore forceLongPolling uses XHR/WebChannel streams)
  if (typeof XMLHttpRequest !== 'undefined') {
    try {
      const origOpen = XMLHttpRequest.prototype.open;
      const origSend = XMLHttpRequest.prototype.send;
      XMLHttpRequest.prototype.open = function (
        method: string,
        url: string | URL,
        async?: boolean,
        username?: string | null,
        password?: string | null
      ) {
        const urlStr =
          typeof url === 'string' ? url : url instanceof URL ? url.href : String(url ?? '');
        (this as XMLHttpRequest & { __qxFsUrl?: string; __qxFsMethod?: string }).__qxFsUrl = urlStr;
        (this as XMLHttpRequest & { __qxFsUrl?: string; __qxFsMethod?: string }).__qxFsMethod =
          method;
        return origOpen.call(this, method, url, async ?? true, username ?? null, password ?? null);
      };
      XMLHttpRequest.prototype.send = function (body?: Document | XMLHttpRequestBodyInit | null) {
        const meta = this as XMLHttpRequest & { __qxFsUrl?: string; __qxFsMethod?: string };
        if (meta.__qxFsUrl && isFirestoreApiUrl(meta.__qxFsUrl)) {
          this.addEventListener('readystatechange', () => {
            if (this.readyState === 4 && this.status === 429) {
              let text = '';
              try {
                text = typeof this.responseText === 'string' ? this.responseText : '';
              } catch {
                text = '';
              }
              if (!text || isFirestoreQuotaExhaustedError(text)) {
                const kindFromMsg = detectExhaustedKind(text);
                const fallbackKind = detectKindFromFirestoreUrl(
                  meta.__qxFsUrl || '',
                  meta.__qxFsMethod
                );
                triggerFirestoreQuotaMaintenance(
                  text || 'RESOURCE_EXHAUSTED',
                  kindFromMsg !== 'unknown' ? kindFromMsg : fallbackKind
                );
              }
            }
          });
        }
        return origSend.call(this, body ?? null);
      };
    } catch {
      // Locked XHR prototype: rely on SDK error hooks and REST probe
    }
  }

  // 3. Catch any unhandled promise rejection strictly matching Firestore quota exhaustion
  window.addEventListener('unhandledrejection', (event) => {
    if (isFirestoreQuotaExhaustedError(event.reason)) {
      triggerFirestoreQuotaMaintenance(event.reason);
    }
  });

  // 4. Lifecycle hooks: re-probe immediately on boot (and on tab focus / online recovery)
  if (!lifecycleBound) {
    lifecycleBound = true;
    const maybeProbeOnWake = () => {
      if (!currentState.active) return;
      if (Date.now() - currentState.lastCheckedAtMs < FOCUS_THROTTLE_MS) return;
      void probeFirestoreQuotaHealth();
    };
    window.addEventListener('focus', maybeProbeOnWake);
    window.addEventListener('online', maybeProbeOnWake);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        maybeProbeOnWake();
      }
    });
  }

  // Immediate startup check (proves healthy or immediately locks if daily limit already hit)
  void probeFirestoreQuotaHealth().then((healthy) => {
    if (!healthy && currentState.active) {
      scheduleNextProbe();
    }
  });
}
