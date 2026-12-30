export const OTC_DATA_ACCESS_KEYS = ['otc_data', 'data_entry'] as const;

export type OtcDataAccessKey = (typeof OTC_DATA_ACCESS_KEYS)[number];

const OTC_DATA_KEY_SET = new Set<string>(OTC_DATA_ACCESS_KEYS);

function normalizeCandidate(raw: string | null | undefined): OtcDataAccessKey | null {
  if (!raw) return null;
  const clean = raw.trim().toLowerCase().replace(/^\/+|\/+$/g, '');
  if (OTC_DATA_KEY_SET.has(clean)) {
    return clean as OtcDataAccessKey;
  }
  return null;
}

/**
 * Checks pathname, query string, and hash for either OTC Data dashboard key:
 * - /otc_data, ?otc_data, ?panel=otc_data, ?key=otc_data, #/otc_data
 * - /data_entry, ?data_entry, ?panel=data_entry, ?key=data_entry, #/data_entry
 */
export function getMatchedOtcDataKey(): OtcDataAccessKey | null {
  if (typeof window === 'undefined') return null;

  // 1. Check pathname (e.g. /otc_data or /data_entry)
  const pathSegments = window.location.pathname
    .split('/')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  for (const seg of pathSegments) {
    const matched = normalizeCandidate(seg);
    if (matched) return matched;
  }

  // 2. Check query string (e.g. ?otc_data, ?data_entry, ?panel=..., ?key=..., ?code=..., ?route=...)
  const params = new URLSearchParams(window.location.search);
  for (const key of OTC_DATA_ACCESS_KEYS) {
    if (params.has(key)) return key;
  }
  for (const paramName of ['panel', 'admin', 'key', 'code', 'route']) {
    const matched = normalizeCandidate(params.get(paramName));
    if (matched) return matched;
  }

  // 3. Check hash (e.g. #/otc_data, #otc_data, #/data_entry)
  const rawHash = window.location.hash.replace(/^#/, '');
  if (rawHash) {
    const hashPath = rawHash.split('?')[0];
    const hashSegments = hashPath
      .split('/')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    for (const seg of hashSegments) {
      const matched = normalizeCandidate(seg);
      if (matched) return matched;
    }
    const hashQueryIdx = rawHash.indexOf('?');
    if (hashQueryIdx >= 0) {
      const hashParams = new URLSearchParams(rawHash.slice(hashQueryIdx + 1));
      for (const key of OTC_DATA_ACCESS_KEYS) {
        if (hashParams.has(key)) return key;
      }
      for (const paramName of ['panel', 'admin', 'key', 'code', 'route']) {
        const matched = normalizeCandidate(hashParams.get(paramName));
        if (matched) return matched;
      }
    }
  }

  return null;
}

export function isStandaloneOtcDataUrl(): boolean {
  return getMatchedOtcDataKey() !== null;
}

function setMetaContent(selector: string, content: string): void {
  const el = document.querySelector(selector);
  if (el) {
    el.setAttribute('content', content);
  }
}

function setLinkHref(selector: string, href: string): void {
  const nodes = document.querySelectorAll(selector);
  nodes.forEach((node) => {
    node.setAttribute('href', href);
  });
}

/**
 * Dynamically swaps document manifest, icons, title, theme color, and iOS home-screen title
 * so the OTC Data Control Dashboard installs and runs as its own distinct standalone app.
 */
export function applyOtcDataDocumentBranding(
  active: boolean,
  matchedKey?: OtcDataAccessKey | null
): void {
  if (typeof document === 'undefined') return;

  const manifestLink = document.querySelector('link[rel="manifest"]');
  if (active) {
    document.title = 'OTC DATA PROGRAMING';
    setMetaContent('meta[name="theme-color"]', '#161925');
    setMetaContent('meta[name="apple-mobile-web-app-title"]', 'OTC DATA');
    setMetaContent(
      'meta[name="description"]',
      'Standalone OTC Data control and live chart settings dashboard.'
    );
    setMetaContent('meta[property="og:title"]', 'OTC DATA PROGRAMING');
    setMetaContent(
      'meta[property="og:description"]',
      'Standalone OTC Data control and live chart settings dashboard.'
    );
    setMetaContent('meta[property="og:image"]', '/otc-pwa-512x512.png?v=1');
    setMetaContent('meta[name="twitter:image"]', '/otc-pwa-512x512.png?v=1');
    setLinkHref('link[rel="icon"][sizes="32x32"]', '/otc-favicon-32x32.png?v=1');
    setLinkHref('link[rel="icon"][sizes="64x64"]', '/otc-favicon-64x64.png?v=1');
    setLinkHref('link[rel="shortcut icon"]', '/otc-favicon-32x32.png?v=1');
    setLinkHref('link[rel="apple-touch-icon"]', '/otc-apple-touch-icon.png?v=1');
    setLinkHref('link[rel="apple-touch-icon-precomposed"]', '/otc-apple-touch-icon.png?v=1');
    if (manifestLink) {
      manifestLink.setAttribute('href', '/otc-manifest.json?v=1');
    }
    document.documentElement.dataset.qxOtcDataMode = matchedKey || 'otc_data';
  } else {
    document.title = 'QUOTEX Funded Web Trading';
    setMetaContent('meta[name="theme-color"]', '#1C1F2D');
    setMetaContent('meta[name="apple-mobile-web-app-title"]', 'QUOTEX Funded Web Trading');
    setMetaContent(
      'meta[name="description"]',
      'QUOTEX Funded Web Trading with interactive real-time candlestick charting and multi-asset execution.'
    );
    setMetaContent('meta[property="og:title"]', 'QUOTEX Funded Web Trading');
    setMetaContent(
      'meta[property="og:description"]',
      'QUOTEX Funded Web Trading with interactive real-time candlestick charting and multi-asset execution.'
    );
    setMetaContent('meta[property="og:image"]', '/pwa-512x512.png?v=2');
    setMetaContent('meta[name="twitter:image"]', '/pwa-512x512.png?v=2');
    setLinkHref('link[rel="icon"][sizes="32x32"]', '/favicon-32x32.png?v=2');
    setLinkHref('link[rel="icon"][sizes="64x64"]', '/favicon-64x64.png?v=2');
    setLinkHref('link[rel="shortcut icon"]', '/favicon-32x32.png?v=2');
    setLinkHref('link[rel="apple-touch-icon"]', '/apple-touch-icon.png?v=2');
    setLinkHref('link[rel="apple-touch-icon-precomposed"]', '/apple-touch-icon.png?v=2');
    if (manifestLink) {
      manifestLink.setAttribute('href', '/manifest.json?v=2');
    }
    delete document.documentElement.dataset.qxOtcDataMode;
  }
}
