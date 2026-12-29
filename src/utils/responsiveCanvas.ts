import { useEffect, useState, type RefObject } from 'react';

export type ResponsiveBreakpoint =
  | 'xs'         // 320–374px  (small mobile)
  | 'sm'         // 375–479px  (standard mobile)
  | 'md'         // 480–767px  (large mobile / phablet / small foldable)
  | 'tablet'     // 768–1023px (iPad portrait / Android tablet)
  | 'desktop-sm' // 1024–1279px (small laptop / iPad landscape)
  | 'desktop'    // 1280–1599px (standard laptop / desktop)
  | 'desktop-lg'; // 1600px+    (large monitors, ultrawide, 4K)

export type DeviceOrientation = 'portrait' | 'landscape';

export interface ResponsiveCanvasState {
  width: number;
  height: number;
  visualWidth: number;
  visualHeight: number;
  dpr: number;
  breakpoint: ResponsiveBreakpoint;
  orientation: DeviceOrientation;
  isCompactLandscape: boolean;
  isShortDesktop: boolean;
  isUltrawide: boolean;
  isTouch: boolean;
  isStandalonePwa: boolean;
  isFullscreen: boolean;
}

export function resolveBreakpoint(width: number): ResponsiveBreakpoint {
  if (width < 375) return 'xs';
  if (width < 480) return 'sm';
  if (width < 768) return 'md';
  if (width < 1024) return 'tablet';
  if (width < 1280) return 'desktop-sm';
  if (width < 1600) return 'desktop';
  return 'desktop-lg';
}

function readViewportMetrics(): ResponsiveCanvasState {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return {
      width: 1280,
      height: 720,
      visualWidth: 1280,
      visualHeight: 720,
      dpr: 1,
      breakpoint: 'desktop',
      orientation: 'landscape',
      isCompactLandscape: false,
      isShortDesktop: false,
      isUltrawide: false,
      isTouch: false,
      isStandalonePwa: false,
      isFullscreen: false,
    };
  }

  const vv = window.visualViewport;
  const width = Math.max(240, Math.round(window.innerWidth || document.documentElement.clientWidth || 375));
  const height = Math.max(240, Math.round(window.innerHeight || document.documentElement.clientHeight || 667));
  const visualWidth = vv ? Math.max(240, Math.round(vv.width)) : width;
  const visualHeight = vv ? Math.max(200, Math.round(vv.height)) : height;
  const dpr = Math.max(1, Math.min(4, Number((window.devicePixelRatio || 1).toFixed(2))));
  const breakpoint = resolveBreakpoint(width);
  const orientation: DeviceOrientation = width >= height ? 'landscape' : 'portrait';
  const isCompactLandscape = orientation === 'landscape' && width <= 932 && height <= 460;
  const isShortDesktop = width >= 768 && height <= 740;
  const isUltrawide = width >= 1800 && width / Math.max(1, height) >= 1.9;
  const isTouch =
    (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) ||
    navigator.maxTouchPoints > 0;
  const isStandalonePwa =
    (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
    Boolean((navigator as { standalone?: boolean }).standalone);
  const isFullscreen = Boolean(
    document.fullscreenElement ||
      (document as Document & { webkitFullscreenElement?: Element | null }).webkitFullscreenElement
  );

  return {
    width,
    height,
    visualWidth,
    visualHeight,
    dpr,
    breakpoint,
    orientation,
    isCompactLandscape,
    isShortDesktop,
    isUltrawide,
    isTouch,
    isStandalonePwa,
    isFullscreen,
  };
}

let currentMetrics: ResponsiveCanvasState = readViewportMetrics();
let initialized = false;
let cleanupFn: (() => void) | null = null;
const listeners = new Set<(state: ResponsiveCanvasState) => void>();

function applyCanvasMetricsToRoot(m: ResponsiveCanvasState): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;

  // Fluid layout dimension tokens preserving exact desktop sizes (72px sidebar, 220px right panel)
  // while tightening tablet & gently scaling ultrawide/4K monitors.
  const sidebarW =
    m.breakpoint === 'tablet' ? 60 : 72;
  const rightPanelW =
    m.breakpoint === 'tablet'
      ? 198
      : m.breakpoint === 'desktop-lg'
      ? Math.round(Math.min(256, Math.max(220, m.width * 0.132)))
      : 220;
  const headerH =
    m.width < 768
      ? m.isCompactLandscape
        ? 38
        : 39.2
      : m.isCompactLandscape
      ? 44
      : m.isShortDesktop
      ? 58
      : 63;
  const pageMaxW =
    m.breakpoint === 'desktop-lg'
      ? m.isUltrawide
        ? 1680
        : 1520
      : 1440;

  root.style.setProperty('--qx-vw', `${m.visualWidth}px`);
  root.style.setProperty('--qx-vh', `${m.visualHeight}px`);
  root.style.setProperty('--qx-dpr', String(m.dpr));
  root.style.setProperty('--qx-sidebar-w', `${sidebarW}px`);
  root.style.setProperty('--qx-right-panel-w', `${rightPanelW}px`);
  root.style.setProperty('--qx-header-h', `${headerH}px`);
  root.style.setProperty('--qx-page-max-w', `${pageMaxW}px`);

  // Set semantic data attributes for zero-JS CSS responsiveness
  if (root.dataset.qxBp !== m.breakpoint) root.dataset.qxBp = m.breakpoint;
  if (root.dataset.qxOrient !== m.orientation) root.dataset.qxOrient = m.orientation;
  const compactStr = m.isCompactLandscape ? 'true' : 'false';
  if (root.dataset.qxCompactLandscape !== compactStr) root.dataset.qxCompactLandscape = compactStr;
  const shortDesktopStr = m.isShortDesktop ? 'true' : 'false';
  if (root.dataset.qxShortDesktop !== shortDesktopStr) root.dataset.qxShortDesktop = shortDesktopStr;
  const pwaStr = m.isStandalonePwa ? 'true' : 'false';
  if (root.dataset.qxPwa !== pwaStr) root.dataset.qxPwa = pwaStr;
  const touchStr = m.isTouch ? 'true' : 'false';
  if (root.dataset.qxTouch !== touchStr) root.dataset.qxTouch = touchStr;
  const fsStr = m.isFullscreen ? 'true' : 'false';
  if (root.dataset.qxFullscreen !== fsStr) root.dataset.qxFullscreen = fsStr;
}

function hasMetricsChanged(a: ResponsiveCanvasState, b: ResponsiveCanvasState): boolean {
  return (
    a.width !== b.width ||
    a.height !== b.height ||
    a.visualWidth !== b.visualWidth ||
    a.visualHeight !== b.visualHeight ||
    a.dpr !== b.dpr ||
    a.breakpoint !== b.breakpoint ||
    a.orientation !== b.orientation ||
    a.isCompactLandscape !== b.isCompactLandscape ||
    a.isShortDesktop !== b.isShortDesktop ||
    a.isUltrawide !== b.isUltrawide ||
    a.isTouch !== b.isTouch ||
    a.isStandalonePwa !== b.isStandalonePwa ||
    a.isFullscreen !== b.isFullscreen
  );
}

/**
 * Initializes the global, requestAnimationFrame-throttled adaptive canvas engine.
 * Safe to call multiple times (idempotent). Returns a cleanup callback.
 */
export function initResponsiveCanvas(): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => {};
  }
  if (initialized && cleanupFn) {
    return cleanupFn;
  }
  initialized = true;

  let rafId = 0;
  let orientTimer = 0;

  const commit = () => {
    rafId = 0;
    const next = readViewportMetrics();
    const changed = hasMetricsChanged(currentMetrics, next);
    currentMetrics = next;
    applyCanvasMetricsToRoot(next);
    if (changed) {
      listeners.forEach((cb) => cb(next));
    }
  };

  const scheduleUpdate = () => {
    if (rafId !== 0) return;
    rafId = window.requestAnimationFrame(commit);
  };

  const handleOrientationChange = () => {
    scheduleUpdate();
    // iOS Safari & Android WebView settle visualViewport slightly after orientationchange fires
    if (orientTimer) window.clearTimeout(orientTimer);
    orientTimer = window.setTimeout(scheduleUpdate, 140);
  };

  // Apply initial values synchronously before first React paint
  currentMetrics = readViewportMetrics();
  applyCanvasMetricsToRoot(currentMetrics);

  window.addEventListener('resize', scheduleUpdate, { passive: true });
  window.addEventListener('orientationchange', handleOrientationChange, { passive: true });
  document.addEventListener('fullscreenchange', scheduleUpdate, { passive: true });
  document.addEventListener('webkitfullscreenchange', scheduleUpdate, { passive: true });

  const vv = window.visualViewport;
  if (vv) {
    vv.addEventListener('resize', scheduleUpdate, { passive: true });
  }

  let resizeObserver: ResizeObserver | null = null;
  if (typeof ResizeObserver !== 'undefined' && document.documentElement) {
    resizeObserver = new ResizeObserver(scheduleUpdate);
    resizeObserver.observe(document.documentElement);
  }

  let dprMedia: MediaQueryList | null = null;
  const bindDprListener = () => {
    if (!window.matchMedia) return;
    if (dprMedia) {
      dprMedia.removeEventListener?.('change', handleDprChange);
    }
    dprMedia = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
    dprMedia.addEventListener?.('change', handleDprChange);
  };
  const handleDprChange = () => {
    scheduleUpdate();
    bindDprListener();
  };
  bindDprListener();

  const cleanup = () => {
    if (rafId !== 0) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (orientTimer) {
      window.clearTimeout(orientTimer);
      orientTimer = 0;
    }
    window.removeEventListener('resize', scheduleUpdate);
    window.removeEventListener('orientationchange', handleOrientationChange);
    document.removeEventListener('fullscreenchange', scheduleUpdate);
    document.removeEventListener('webkitfullscreenchange', scheduleUpdate);
    if (vv) {
      vv.removeEventListener('resize', scheduleUpdate);
    }
    if (resizeObserver) {
      resizeObserver.disconnect();
      resizeObserver = null;
    }
    if (dprMedia) {
      dprMedia.removeEventListener?.('change', handleDprChange);
      dprMedia = null;
    }
    initialized = false;
    cleanupFn = null;
  };

  cleanupFn = cleanup;
  return cleanup;
}

export function getResponsiveCanvasSnapshot(): ResponsiveCanvasState {
  return currentMetrics;
}

/**
 * React hook returning live, throttled viewport metrics from the centralized canvas engine.
 */
export function useResponsiveCanvas(): ResponsiveCanvasState {
  const [state, setState] = useState<ResponsiveCanvasState>(() => {
    if (typeof window !== 'undefined' && !initialized) {
      initResponsiveCanvas();
    }
    return currentMetrics;
  });

  useEffect(() => {
    initResponsiveCanvas();
    const sync = (next: ResponsiveCanvasState) => setState(next);
    listeners.add(sync);
    if (hasMetricsChanged(state, currentMetrics)) {
      setState(currentMetrics);
    }
    return () => {
      listeners.delete(sync);
    };
  }, []);

  return state;
}

/**
 * Lightweight ResizeObserver hook for adaptive container-aware components.
 */
export function useContainerSize<T extends HTMLElement>(ref: RefObject<T | null>): {
  width: number;
  height: number;
} {
  const [size, setSize] = useState<{ width: number; height: number }>({ width: 0, height: 0 });

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof window === 'undefined') return;

    let rafId = 0;
    const measure = () => {
      rafId = 0;
      const rect = el.getBoundingClientRect();
      const width = Math.round(rect.width);
      const height = Math.round(rect.height);
      setSize((prev) => (prev.width === width && prev.height === height ? prev : { width, height }));
    };

    const schedule = () => {
      if (rafId !== 0) return;
      rafId = window.requestAnimationFrame(measure);
    };

    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(schedule);
      ro.observe(el);
      return () => {
        if (rafId !== 0) window.cancelAnimationFrame(rafId);
        ro.disconnect();
      };
    }

    window.addEventListener('resize', schedule, { passive: true });
    return () => {
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', schedule);
    };
  }, [ref]);

  return size;
}
