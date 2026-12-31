import {
  ChartStyle,
  TimeframeKey,
  VipSignalSpacingMode,
  VipSignalStrengthMode,
  VipSignalTimingMode,
} from '../types/trading';

export type ChartVolatilityPreset = 'low' | 'normal' | 'high';

export interface AdminChartsSettings {
  tradingEnabled: boolean;
  defaultChartStyle: ChartStyle;
  defaultTimeframe: TimeframeKey;
  volatilityPreset: ChartVolatilityPreset;
  disabledPairIds: string[];
  defaultTradeAmount: number;
  minTradeAmount: number;
  maxTradeAmount: number;
  minAllowedPayoutPct: number;
  allowUserTimeframeChange: boolean;
  allowUserStyleChange: boolean;
  showPayoutBadge: boolean;
  showCandleTimer: boolean;
  pausedTradeMessage: string;
  websiteNoticeEnabled: boolean;
  websiteNoticeText: string;
  updatedAtMs: number;
}

export interface AdminIndicatorSettings {
  globalEnabled: boolean;
  defaultSpacingMode: VipSignalSpacingMode;
  defaultTimingMode: VipSignalTimingMode;
  defaultStrengthMode: VipSignalStrengthMode;
  soundAlertDefault: boolean;
  showDirectionTextDefault: boolean;
  allowUserControls: boolean;
  forceSyncDefaults: boolean;
  hideDojiSignals: boolean;
  showLiveSignalBanner: boolean;
  openAccessMode: boolean;
  maintenanceHeadline: string;
  maintenanceMessage: string;
  updatedAtMs: number;
}

export const ADMIN_CHARTS_SETTINGS_KEY = 'qx_admin_charts_settings_v1';
export const ADMIN_INDICATOR_SETTINGS_KEY = 'qx_admin_indicator_settings_v1';
export const ADMIN_PLATFORM_SETTINGS_EVENT = 'qx-admin-platform-settings-updated';

export const DEFAULT_ADMIN_CHARTS_SETTINGS: AdminChartsSettings = {
  tradingEnabled: true,
  defaultChartStyle: 'candles',
  defaultTimeframe: '1m',
  volatilityPreset: 'normal',
  disabledPairIds: [],
  defaultTradeAmount: 10,
  minTradeAmount: 1,
  maxTradeAmount: 5000,
  minAllowedPayoutPct: 0,
  allowUserTimeframeChange: true,
  allowUserStyleChange: true,
  showPayoutBadge: true,
  showCandleTimer: true,
  pausedTradeMessage: 'Trading is temporarily paused by Admin.',
  websiteNoticeEnabled: false,
  websiteNoticeText: '',
  updatedAtMs: 0,
};

export const DEFAULT_ADMIN_INDICATOR_SETTINGS: AdminIndicatorSettings = {
  globalEnabled: true,
  defaultSpacingMode: 'random_1_3',
  defaultTimingMode: 'exact_20',
  defaultStrengthMode: 'all_candles',
  soundAlertDefault: true,
  showDirectionTextDefault: true,
  allowUserControls: true,
  forceSyncDefaults: true,
  hideDojiSignals: false,
  showLiveSignalBanner: true,
  openAccessMode: false,
  maintenanceHeadline: 'Under maintenance',
  maintenanceMessage:
    'VIP Indicators are temporarily under maintenance.\nPlease check again in a little while.',
  updatedAtMs: 0,
};

const VALID_CHART_STYLES: ReadonlySet<string> = new Set([
  'candles',
  'hollow',
  'bars',
  'area',
  'heiken',
]);

const VALID_TIMEFRAMES: ReadonlySet<string> = new Set([
  '5s',
  '10s',
  '15s',
  '30s',
  '1m',
  '2m',
  '3m',
  '5m',
  '10m',
  '15m',
  '30m',
  '1h',
  '4h',
  '1d',
]);

export function normalizeAdminChartsSettings(
  raw: Partial<AdminChartsSettings> | null | undefined
): AdminChartsSettings {
  const p = raw ?? {};
  const minTrade = Number.isFinite(Number(p.minTradeAmount))
    ? Math.max(1, Math.min(100000, Number(p.minTradeAmount)))
    : DEFAULT_ADMIN_CHARTS_SETTINGS.minTradeAmount;
  const maxTradeRaw = Number.isFinite(Number(p.maxTradeAmount))
    ? Math.max(1, Math.min(1000000, Number(p.maxTradeAmount)))
    : DEFAULT_ADMIN_CHARTS_SETTINGS.maxTradeAmount;
  const maxTrade = Math.max(minTrade, maxTradeRaw);
  const defTradeRaw = Number.isFinite(Number(p.defaultTradeAmount))
    ? Math.max(1, Math.min(100000, Number(p.defaultTradeAmount)))
    : DEFAULT_ADMIN_CHARTS_SETTINGS.defaultTradeAmount;
  const defTrade = Math.max(minTrade, Math.min(maxTrade, defTradeRaw));
  const minPayout = Number.isFinite(Number(p.minAllowedPayoutPct))
    ? Math.max(0, Math.min(98, Math.round(Number(p.minAllowedPayoutPct))))
    : 0;
  return {
    tradingEnabled: p.tradingEnabled !== false,
    defaultChartStyle:
      typeof p.defaultChartStyle === 'string' && VALID_CHART_STYLES.has(p.defaultChartStyle)
        ? (p.defaultChartStyle as ChartStyle)
        : DEFAULT_ADMIN_CHARTS_SETTINGS.defaultChartStyle,
    defaultTimeframe:
      typeof p.defaultTimeframe === 'string' && VALID_TIMEFRAMES.has(p.defaultTimeframe)
        ? (p.defaultTimeframe as TimeframeKey)
        : DEFAULT_ADMIN_CHARTS_SETTINGS.defaultTimeframe,
    volatilityPreset:
      p.volatilityPreset === 'low' ||
      p.volatilityPreset === 'normal' ||
      p.volatilityPreset === 'high'
        ? p.volatilityPreset
        : 'normal',
    disabledPairIds: Array.isArray(p.disabledPairIds)
      ? Array.from(
          new Set(p.disabledPairIds.filter((id): id is string => typeof id === 'string' && id.trim().length > 0))
        ).slice(0, 150)
      : [],
    defaultTradeAmount: defTrade,
    minTradeAmount: minTrade,
    maxTradeAmount: maxTrade,
    minAllowedPayoutPct: minPayout,
    allowUserTimeframeChange: p.allowUserTimeframeChange !== false,
    allowUserStyleChange: p.allowUserStyleChange !== false,
    showPayoutBadge: p.showPayoutBadge !== false,
    showCandleTimer: p.showCandleTimer !== false,
    pausedTradeMessage:
      (typeof p.pausedTradeMessage === 'string' ? p.pausedTradeMessage : '')
        .trim()
        .slice(0, 200) || DEFAULT_ADMIN_CHARTS_SETTINGS.pausedTradeMessage,
    websiteNoticeEnabled: Boolean(p.websiteNoticeEnabled),
    websiteNoticeText:
      (typeof p.websiteNoticeText === 'string' ? p.websiteNoticeText : '').trim().slice(0, 200),
    updatedAtMs:
      typeof p.updatedAtMs === 'number' && Number.isFinite(p.updatedAtMs) && p.updatedAtMs >= 0
        ? p.updatedAtMs
        : 0,
  };
}

export function normalizeAdminIndicatorSettings(
  raw: Partial<AdminIndicatorSettings> | null | undefined
): AdminIndicatorSettings {
  const p = raw ?? {};
  const validSpacing: VipSignalSpacingMode =
    p.defaultSpacingMode === 'random_1_3' ||
    p.defaultSpacingMode === 'fast_1_2' ||
    p.defaultSpacingMode === 'every_candle'
      ? p.defaultSpacingMode
      : DEFAULT_ADMIN_INDICATOR_SETTINGS.defaultSpacingMode;
  const validTiming: VipSignalTimingMode =
    p.defaultTimingMode === 'exact_20' ||
    p.defaultTimingMode === 'exact_30' ||
    p.defaultTimingMode === 'before_1m'
      ? p.defaultTimingMode
      : DEFAULT_ADMIN_INDICATOR_SETTINGS.defaultTimingMode;
  const validStrength: VipSignalStrengthMode =
    p.defaultStrengthMode === 'all_candles' ||
    p.defaultStrengthMode === 'medium_only' ||
    p.defaultStrengthMode === 'strong_with_doji'
      ? p.defaultStrengthMode
      : DEFAULT_ADMIN_INDICATOR_SETTINGS.defaultStrengthMode;
  return {
    globalEnabled: p.globalEnabled !== false,
    defaultSpacingMode: validSpacing,
    defaultTimingMode: validTiming,
    defaultStrengthMode: validStrength,
    soundAlertDefault: p.soundAlertDefault !== false,
    showDirectionTextDefault: p.showDirectionTextDefault !== false,
    allowUserControls: p.allowUserControls !== false,
    forceSyncDefaults: p.forceSyncDefaults !== false,
    hideDojiSignals: Boolean(p.hideDojiSignals),
    showLiveSignalBanner: p.showLiveSignalBanner !== false,
    openAccessMode: Boolean(p.openAccessMode),
    maintenanceHeadline:
      (typeof p.maintenanceHeadline === 'string' ? p.maintenanceHeadline : '')
        .trim()
        .slice(0, 80) || DEFAULT_ADMIN_INDICATOR_SETTINGS.maintenanceHeadline,
    maintenanceMessage:
      (typeof p.maintenanceMessage === 'string' ? p.maintenanceMessage : '')
        .trim()
        .slice(0, 300) || DEFAULT_ADMIN_INDICATOR_SETTINGS.maintenanceMessage,
    updatedAtMs:
      typeof p.updatedAtMs === 'number' && Number.isFinite(p.updatedAtMs) && p.updatedAtMs >= 0
        ? p.updatedAtMs
        : 0,
  };
}

export function loadAdminChartsSettings(): AdminChartsSettings {
  try {
    const raw = localStorage.getItem(ADMIN_CHARTS_SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_ADMIN_CHARTS_SETTINGS, disabledPairIds: [] };
    return normalizeAdminChartsSettings(JSON.parse(raw) as Partial<AdminChartsSettings>);
  } catch {
    return { ...DEFAULT_ADMIN_CHARTS_SETTINGS, disabledPairIds: [] };
  }
}

export function saveAdminChartsSettings(next: AdminChartsSettings): AdminChartsSettings {
  const cleaned = normalizeAdminChartsSettings({
    ...next,
    updatedAtMs: next.updatedAtMs > 0 ? next.updatedAtMs : Date.now(),
  });
  try {
    localStorage.setItem(ADMIN_CHARTS_SETTINGS_KEY, JSON.stringify(cleaned));
    window.dispatchEvent(new CustomEvent(ADMIN_PLATFORM_SETTINGS_EVENT, { detail: { kind: 'charts' } }));
  } catch {
    // Ignore storage quota errors
  }
  return cleaned;
}

export function loadAdminIndicatorSettings(): AdminIndicatorSettings {
  try {
    const raw = localStorage.getItem(ADMIN_INDICATOR_SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_ADMIN_INDICATOR_SETTINGS };
    return normalizeAdminIndicatorSettings(JSON.parse(raw) as Partial<AdminIndicatorSettings>);
  } catch {
    return { ...DEFAULT_ADMIN_INDICATOR_SETTINGS };
  }
}

export function saveAdminIndicatorSettings(next: AdminIndicatorSettings): AdminIndicatorSettings {
  const cleaned = normalizeAdminIndicatorSettings({
    ...next,
    updatedAtMs: next.updatedAtMs > 0 ? next.updatedAtMs : Date.now(),
  });
  try {
    localStorage.setItem(ADMIN_INDICATOR_SETTINGS_KEY, JSON.stringify(cleaned));
    window.dispatchEvent(
      new CustomEvent(ADMIN_PLATFORM_SETTINGS_EVENT, { detail: { kind: 'indicators' } })
    );
  } catch {
    // Ignore storage quota errors
  }
  return cleaned;
}

export function subscribeAdminPlatformSettings(
  callback: (kind: 'charts' | 'indicators' | 'both') => void
): () => void {
  const onCustom = (e: Event) => {
    const detail = (e as CustomEvent<{ kind?: 'charts' | 'indicators' }>).detail;
    callback(detail?.kind ?? 'both');
  };
  const onStorage = (e: StorageEvent) => {
    if (e.key === ADMIN_CHARTS_SETTINGS_KEY) callback('charts');
    else if (e.key === ADMIN_INDICATOR_SETTINGS_KEY) callback('indicators');
  };
  window.addEventListener(ADMIN_PLATFORM_SETTINGS_EVENT, onCustom);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(ADMIN_PLATFORM_SETTINGS_EVENT, onCustom);
    window.removeEventListener('storage', onStorage);
  };
}
