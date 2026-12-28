export const ADMIN_ACCESS_KEYS = ['qxinfo_admin', 'admin_panel'] as const;

export type AdminAccessKey = (typeof ADMIN_ACCESS_KEYS)[number];

const ADMIN_KEY_SET = new Set<string>(ADMIN_ACCESS_KEYS);

function normalizeCandidate(raw: string | null | undefined): AdminAccessKey | null {
  if (!raw) return null;
  const clean = raw.trim().toLowerCase().replace(/^\/+|\/+$/g, '');
  if (ADMIN_KEY_SET.has(clean)) {
    return clean as AdminAccessKey;
  }
  return null;
}

/**
 * Checks pathname, query string, and hash for either authorized admin route key:
 * - /qxinfo_admin, ?qxinfo_admin, ?panel=qxinfo_admin, ?admin=qxinfo_admin, #/qxinfo_admin
 * - /admin_panel, ?admin_panel, ?panel=admin_panel, ?admin=admin_panel, #/admin_panel
 */
export function getMatchedAdminKey(): AdminAccessKey | null {
  if (typeof window === 'undefined') return null;

  // 1. Check pathname (e.g. /qxinfo_admin or /admin_panel)
  const pathSegments = window.location.pathname
    .split('/')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  for (const seg of pathSegments) {
    const matched = normalizeCandidate(seg);
    if (matched) return matched;
  }

  // 2. Check query string (e.g. ?qxinfo_admin, ?admin_panel, ?panel=..., ?admin=..., ?key=..., ?code=...)
  const params = new URLSearchParams(window.location.search);
  for (const key of ADMIN_ACCESS_KEYS) {
    if (params.has(key)) return key;
  }
  for (const paramName of ['panel', 'admin', 'key', 'code', 'route']) {
    const matched = normalizeCandidate(params.get(paramName));
    if (matched) return matched;
  }

  // 3. Check hash (e.g. #/qxinfo_admin, #qxinfo_admin, #/admin_panel)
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
      for (const key of ADMIN_ACCESS_KEYS) {
        if (hashParams.has(key)) return key;
      }
      for (const paramName of ['panel', 'admin', 'key', 'code']) {
        const matched = normalizeCandidate(hashParams.get(paramName));
        if (matched) return matched;
      }
    }
  }

  return null;
}

export function isStandaloneAdminUrl(): boolean {
  return getMatchedAdminKey() !== null;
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
 * so the Admin Dashboard installs and runs as its own distinct standalone app.
 */
export function applyAdminDocumentBranding(
  active: boolean,
  matchedKey?: AdminAccessKey | null
): void {
  if (typeof document === 'undefined') return;

  const manifestLink = document.querySelector('link[rel="manifest"]');
  if (active) {
    document.title = 'QX Admin Panel — Control Center';
    setMetaContent('meta[name="theme-color"]', '#1B2139');
    setMetaContent('meta[name="apple-mobile-web-app-title"]', 'QX Admin');
    setMetaContent(
      'meta[name="description"]',
      'Standalone live control center for QUOTEX PRO.'
    );
    setMetaContent('meta[property="og:title"]', 'QX Admin Panel — Control Center');
    setMetaContent(
      'meta[property="og:description"]',
      'Standalone live control center for QUOTEX PRO.'
    );
    setMetaContent('meta[property="og:image"]', '/admin-pwa-512x512.png?v=4');
    setMetaContent('meta[name="twitter:image"]', '/admin-pwa-512x512.png?v=4');
    setLinkHref('link[rel="icon"][sizes="32x32"]', '/admin-favicon-32x32.png?v=4');
    setLinkHref('link[rel="icon"][sizes="64x64"]', '/admin-favicon-64x64.png?v=4');
    setLinkHref('link[rel="shortcut icon"]', '/admin-favicon-32x32.png?v=4');
    setLinkHref('link[rel="apple-touch-icon"]', '/admin-apple-touch-icon.png?v=4');
    setLinkHref('link[rel="apple-touch-icon-precomposed"]', '/admin-apple-touch-icon.png?v=4');
    if (manifestLink) {
      manifestLink.setAttribute('href', '/admin-manifest.json?v=4');
    }
    document.documentElement.dataset.qxAdminMode = matchedKey || 'qxinfo_admin';
  } else {
    document.title = 'QUOTEX PRO — Web Trading Platform';
    setMetaContent('meta[name="theme-color"]', '#1C1F2D');
    setMetaContent('meta[name="apple-mobile-web-app-title"]', 'QUOTEX PRO');
    setMetaContent(
      'meta[name="description"]',
      'QUOTEX PRO — Web Trading Platform with interactive real-time candlestick charting and multi-asset execution.'
    );
    setMetaContent('meta[property="og:title"]', 'QUOTEX PRO — Web Trading Platform');
    setMetaContent(
      'meta[property="og:description"]',
      'QUOTEX PRO — Web Trading Platform with interactive real-time candlestick charting and multi-asset execution.'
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
    delete document.documentElement.dataset.qxAdminMode;
  }
}
