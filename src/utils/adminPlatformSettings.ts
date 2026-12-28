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
  '5m',
  '15m',
  '30m',
  '1h',
  '4h',
  '1d',
]);

export function loadAdminChartsSettings(): AdminChartsSettings {
  try {
    const raw = localStorage.getItem(ADMIN_CHARTS_SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_ADMIN_CHARTS_SETTINGS, disabledPairIds: [] };
    const p = JSON.parse(raw) as Partial<AdminChartsSettings>;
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
        ? Array.from(new Set(p.disabledPairIds.filter((id): id is string => typeof id === 'string')))
        : [],
      updatedAtMs: typeof p.updatedAtMs === 'number' && Number.isFinite(p.updatedAtMs) ? p.updatedAtMs : 0,
    };
  } catch {
    return { ...DEFAULT_ADMIN_CHARTS_SETTINGS, disabledPairIds: [] };
  }
}

export function saveAdminChartsSettings(next: AdminChartsSettings): AdminChartsSettings {
  const cleaned: AdminChartsSettings = {
    tradingEnabled: Boolean(next.tradingEnabled),
    defaultChartStyle: VALID_CHART_STYLES.has(next.defaultChartStyle)
      ? next.defaultChartStyle
      : DEFAULT_ADMIN_CHARTS_SETTINGS.defaultChartStyle,
    defaultTimeframe: VALID_TIMEFRAMES.has(next.defaultTimeframe)
      ? next.defaultTimeframe
      : DEFAULT_ADMIN_CHARTS_SETTINGS.defaultTimeframe,
    volatilityPreset:
      next.volatilityPreset === 'low' ||
      next.volatilityPreset === 'normal' ||
      next.volatilityPreset === 'high'
        ? next.volatilityPreset
        : 'normal',
    disabledPairIds: Array.from(
      new Set((next.disabledPairIds || []).filter((id): id is string => typeof id === 'string'))
    ),
    updatedAtMs: next.updatedAtMs > 0 ? next.updatedAtMs : Date.now(),
  };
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
    const p = JSON.parse(raw) as Partial<AdminIndicatorSettings>;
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
      updatedAtMs: typeof p.updatedAtMs === 'number' && Number.isFinite(p.updatedAtMs) ? p.updatedAtMs : 0,
    };
  } catch {
    return { ...DEFAULT_ADMIN_INDICATOR_SETTINGS };
  }
}

export function saveAdminIndicatorSettings(next: AdminIndicatorSettings): AdminIndicatorSettings {
  const cleaned: AdminIndicatorSettings = {
    globalEnabled: Boolean(next.globalEnabled),
    defaultSpacingMode: next.defaultSpacingMode,
    defaultTimingMode: next.defaultTimingMode,
    defaultStrengthMode: next.defaultStrengthMode,
    soundAlertDefault: Boolean(next.soundAlertDefault),
    showDirectionTextDefault: Boolean(next.showDirectionTextDefault),
    allowUserControls: Boolean(next.allowUserControls),
    updatedAtMs: next.updatedAtMs > 0 ? next.updatedAtMs : Date.now(),
  };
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
