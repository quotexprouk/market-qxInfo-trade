export type OverlaySizePreset = 'compact' | 'standard' | 'large';

export interface AdvanceOverlaySettings {
  blueLayerOpacityPct: number;
  buyCandleColor: string;
  sellCandleColor: string;
  showGrid: boolean;
  showCrosshair: boolean;
  axisFontScalePct: number;
  timerOpacityPct: number;
  timerScalePct: number;
  overlaySize: OverlaySizePreset;
  overlayScalePct: number;
  hiddenToLogo: boolean;
  showHeaderBadge: boolean;
  updatedAtMs: number;
}

export const ADVANCE_OVERLAY_SETTINGS_KEY = 'qx_advance_overlay_settings_v2';
export const ADVANCE_OVERLAY_SETTINGS_EVENT = 'qx-advance-overlay-settings-updated';
export const ADVANCE_OVERLAY_RESET_POS_EVENT = 'qx-advance-overlay-reset-pos';
export const ADVANCE_OVERLAY_POS_KEY = 'qx_mini_advance_chart_pos_v2';

export const DEFAULT_ADVANCE_OVERLAY_SETTINGS: AdvanceOverlaySettings = {
  blueLayerOpacityPct: 40, // 40% clean royal blue canvas layer
  buyCandleColor: '#168CE8', // Deep vivid blue BUY candles
  sellCandleColor: '#FFFFFF', // Pure white SELL candles
  showGrid: false, // Clean — zero grid lines by default
  showCrosshair: false, // No round numbers / time pill on hover/move
  axisFontScalePct: 50, // 50% smaller round numbers & time labels
  timerOpacityPct: 80, // 20% reduced opacity on live candle time box
  timerScalePct: 72, // Compact smaller countdown time box
  overlaySize: 'standard',
  overlayScalePct: 100, // 60% to 140% live resizable tab scale
  hiddenToLogo: false, // When true, hides full window to draggable Quotex logo badge
  showHeaderBadge: true,
  updatedAtMs: 0,
};

function clampNum(v: unknown, fallback: number, min: number, max: number): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function safeHex(v: unknown, fallback: string): string {
  if (typeof v !== 'string') return fallback;
  const trimmed = v.trim();
  return /^#[0-9a-fA-F]{6}$/.test(trimmed) ? trimmed.toUpperCase() : fallback;
}

export function loadAdvanceOverlaySettings(): AdvanceOverlaySettings {
  if (typeof window === 'undefined') return { ...DEFAULT_ADVANCE_OVERLAY_SETTINGS };
  try {
    const raw = window.localStorage.getItem(ADVANCE_OVERLAY_SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_ADVANCE_OVERLAY_SETTINGS };
    const p = JSON.parse(raw) as Partial<AdvanceOverlaySettings>;
    const size: OverlaySizePreset =
      p.overlaySize === 'compact' || p.overlaySize === 'standard' || p.overlaySize === 'large'
        ? p.overlaySize
        : DEFAULT_ADVANCE_OVERLAY_SETTINGS.overlaySize;
    return {
      blueLayerOpacityPct: clampNum(
        p.blueLayerOpacityPct,
        DEFAULT_ADVANCE_OVERLAY_SETTINGS.blueLayerOpacityPct,
        0,
        85
      ),
      buyCandleColor: safeHex(p.buyCandleColor, DEFAULT_ADVANCE_OVERLAY_SETTINGS.buyCandleColor),
      sellCandleColor: safeHex(
        p.sellCandleColor,
        DEFAULT_ADVANCE_OVERLAY_SETTINGS.sellCandleColor
      ),
      showGrid:
        typeof p.showGrid === 'boolean' ? p.showGrid : DEFAULT_ADVANCE_OVERLAY_SETTINGS.showGrid,
      showCrosshair:
        typeof p.showCrosshair === 'boolean'
          ? p.showCrosshair
          : DEFAULT_ADVANCE_OVERLAY_SETTINGS.showCrosshair,
      axisFontScalePct: clampNum(
        p.axisFontScalePct,
        DEFAULT_ADVANCE_OVERLAY_SETTINGS.axisFontScalePct,
        40,
        100
      ),
      timerOpacityPct: clampNum(
        p.timerOpacityPct,
        DEFAULT_ADVANCE_OVERLAY_SETTINGS.timerOpacityPct,
        20,
        100
      ),
      timerScalePct: clampNum(
        p.timerScalePct,
        DEFAULT_ADVANCE_OVERLAY_SETTINGS.timerScalePct,
        50,
        100
      ),
      overlaySize: size,
      overlayScalePct: clampNum(
        p.overlayScalePct,
        DEFAULT_ADVANCE_OVERLAY_SETTINGS.overlayScalePct,
        60,
        140
      ),
      hiddenToLogo:
        typeof p.hiddenToLogo === 'boolean'
          ? p.hiddenToLogo
          : DEFAULT_ADVANCE_OVERLAY_SETTINGS.hiddenToLogo,
      showHeaderBadge:
        typeof p.showHeaderBadge === 'boolean'
          ? p.showHeaderBadge
          : DEFAULT_ADVANCE_OVERLAY_SETTINGS.showHeaderBadge,
      updatedAtMs: clampNum(p.updatedAtMs, 0, 0, 9_000_000_000_000),
    };
  } catch {
    return { ...DEFAULT_ADVANCE_OVERLAY_SETTINGS };
  }
}

export function saveAdvanceOverlaySettings(
  next: AdvanceOverlaySettings
): AdvanceOverlaySettings {
  const cleaned: AdvanceOverlaySettings = {
    blueLayerOpacityPct: Math.round(clampNum(next.blueLayerOpacityPct, 40, 0, 85)),
    buyCandleColor: safeHex(next.buyCandleColor, DEFAULT_ADVANCE_OVERLAY_SETTINGS.buyCandleColor),
    sellCandleColor: safeHex(
      next.sellCandleColor,
      DEFAULT_ADVANCE_OVERLAY_SETTINGS.sellCandleColor
    ),
    showGrid: Boolean(next.showGrid),
    showCrosshair: Boolean(next.showCrosshair),
    axisFontScalePct: Math.round(clampNum(next.axisFontScalePct, 50, 40, 100)),
    timerOpacityPct: Math.round(clampNum(next.timerOpacityPct, 80, 20, 100)),
    timerScalePct: Math.round(clampNum(next.timerScalePct, 72, 50, 100)),
    overlaySize:
      next.overlaySize === 'compact' || next.overlaySize === 'standard' || next.overlaySize === 'large'
        ? next.overlaySize
        : 'standard',
    overlayScalePct: Math.round(clampNum(next.overlayScalePct, 100, 60, 140)),
    hiddenToLogo: Boolean(next.hiddenToLogo),
    showHeaderBadge: Boolean(next.showHeaderBadge),
    updatedAtMs: Date.now(),
  };
  try {
    window.localStorage.setItem(ADVANCE_OVERLAY_SETTINGS_KEY, JSON.stringify(cleaned));
    window.dispatchEvent(new CustomEvent(ADVANCE_OVERLAY_SETTINGS_EVENT, { detail: cleaned }));
  } catch {
    // Ignore storage errors
  }
  return cleaned;
}

export function resetAdvanceOverlayPosition(): void {
  try {
    window.localStorage.removeItem(ADVANCE_OVERLAY_POS_KEY);
    window.dispatchEvent(new CustomEvent(ADVANCE_OVERLAY_RESET_POS_EVENT));
  } catch {
    // Ignore storage errors
  }
}

export function subscribeAdvanceOverlaySettings(
  callback: (next: AdvanceOverlaySettings) => void
): () => void {
  const onCustom = (e: Event) => {
    const detail = (e as CustomEvent<AdvanceOverlaySettings | undefined>).detail;
    callback(detail ?? loadAdvanceOverlaySettings());
  };
  const onStorage = (e: StorageEvent) => {
    if (e.key === ADVANCE_OVERLAY_SETTINGS_KEY) {
      callback(loadAdvanceOverlaySettings());
    }
  };
  window.addEventListener(ADVANCE_OVERLAY_SETTINGS_EVENT, onCustom);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(ADVANCE_OVERLAY_SETTINGS_EVENT, onCustom);
    window.removeEventListener('storage', onStorage);
  };
}
