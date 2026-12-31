import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Download,
  Grid3X3,
  Lock,
  Maximize2,
  Palette,
  PlusSquare,
  Power,
  RefreshCw,
  RotateCcw,
  Save,
  Share,
  SlidersHorizontal,
  Sparkles,
  Timer,
  X,
} from 'lucide-react';
import type {
  AdvancedChartsConfig,
  AssetPair,
  ChartStyle,
  TimeframeKey,
} from '../types/trading';
import {
  AdvanceOverlaySettings,
  DEFAULT_ADVANCE_OVERLAY_SETTINGS,
  OverlaySizePreset,
  loadAdvanceOverlaySettings,
  resetAdvanceOverlayPosition,
  saveAdvanceOverlaySettings,
  subscribeAdvanceOverlaySettings,
} from '../utils/advanceOverlaySettings';

interface AdvanceDataDashboardProps {
  authEmail: string | null;
  isSuperAdmin: boolean;
  superAdminEmail: string;
  config: AdvancedChartsConfig;
  allPairs: AssetPair[];
  currencySymbol: string;
  utcNowMs: number;
  loadingConfig: boolean;
  onRefreshConfig: () => Promise<void>;
  onSaveConfig: (
    nextCfg: AdvancedChartsConfig
  ) => Promise<{ ok: boolean; syncedCloud: boolean; message: string }>;
  onBackToSignals: () => void;
  onBackToTrade: () => void;
  isStandaloneApp?: boolean;
  matchedRouteKey?: string | null;
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const CANDLE_OFFSET_OPTIONS: Array<{ value: number; label: string; hint: string }> = [
  { value: 2, label: '2 Candles', hint: '+2 Ahead' },
  { value: 3, label: '3 Candles', hint: '+3 Ahead' },
  { value: 4, label: '4 Candles', hint: '+4 Ahead' },
  { value: 5, label: '5 Candles', hint: '+5 Ahead' },
];

const TIMEFRAME_OPTIONS: TimeframeKey[] = [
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
];

const CHART_STYLE_OPTIONS: Array<{ id: ChartStyle; label: string }> = [
  { id: 'candles', label: 'Candles' },
  { id: 'hollow', label: 'Hollow' },
  { id: 'bars', label: 'Bars' },
  { id: 'area', label: 'Area' },
  { id: 'heiken', label: 'Heiken' },
];

const OVERLAY_SIZE_OPTIONS: Array<{ id: OverlaySizePreset; label: string }> = [
  { id: 'compact', label: 'Compact' },
  { id: 'standard', label: 'Standard' },
  { id: 'large', label: 'Large' },
];

const BUY_COLOR_SWATCHES = ['#168CE8', '#29A3FF', '#00B4FF', '#2563EB', '#0FAF59'];
const SELL_COLOR_SWATCHES = ['#FFFFFF', '#E2E8F0', '#CBD5E1', '#F43F5E', '#EC5543'];

interface ToggleRowProps {
  label: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}

const ToggleRow: React.FC<ToggleRowProps> = ({ label, description, checked, onChange }) => (
  <button
    type="button"
    onClick={() => onChange(!checked)}
    className={`w-full text-left rounded-[10px] border px-3.5 py-2.5 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
      checked
        ? 'bg-[#0FAF59]/[0.09] border-[#0FAF59]/40 hover:bg-[#0FAF59]/[0.13]'
        : 'bg-[#1D2233] border-[#2E354B] hover:bg-[#242A3E]'
    }`}
  >
    <div className="min-w-0">
      <p className="text-[12.5px] font-bold text-white leading-tight">{label}</p>
      <p className="text-[11px] text-[#8E9BB5] mt-0.5 leading-snug">{description}</p>
    </div>
    <span
      className={`relative shrink-0 w-10 h-5 rounded-full transition-colors ${
        checked ? 'bg-[#0FAF59]' : 'bg-[#363E57]'
      }`}
    >
      <span
        className={`absolute top-[2px] w-4 h-4 rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-[22px]' : 'translate-x-[2px]'
        }`}
      />
    </span>
  </button>
);

interface SliderControlProps {
  label: string;
  valueLabel: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (val: number) => void;
}

const SliderControl: React.FC<SliderControlProps> = ({
  label,
  valueLabel,
  value,
  min,
  max,
  step = 1,
  onChange,
}) => (
  <div className="rounded-[9px] bg-[#1A1F2E] border border-[#2C3349] px-3 py-2.5">
    <div className="flex items-center justify-between gap-2 mb-1.5">
      <span className="text-[11.5px] font-bold text-[#CBD6EC]">{label}</span>
      <span className="text-[11px] font-mono font-extrabold text-[#5CC8FF] tabular-nums">
        {valueLabel}
      </span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="w-full h-1.5 accent-[#0095FF] cursor-pointer"
    />
  </div>
);

export const AdvanceDataDashboard: React.FC<AdvanceDataDashboardProps> = ({
  authEmail,
  isSuperAdmin,
  superAdminEmail,
  config,
  loadingConfig,
  onRefreshConfig,
  onSaveConfig,
  onBackToSignals,
  onBackToTrade,
  isStandaloneApp = false,
  matchedRouteKey = null,
}) => {
  const [saving, setSaving] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalledPwa, setIsInstalledPwa] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true
    );
  });
  const [showIosInstallGuide, setShowIosInstallGuide] = useState(false);
  const [statusBanner, setStatusBanner] = useState<{
    kind: 'ok' | 'error';
    text: string;
  } | null>(null);
  const bannerTimerRef = useRef<number | null>(null);

  const [draft, setDraft] = useState<AdvancedChartsConfig>(() => ({
    ...config,
    advanceCandles: Math.max(1, Math.min(5, Math.round(Number(config.advanceCandles) || 2))),
  }));
  const [overlayCfg, setOverlayCfg] = useState<AdvanceOverlaySettings>(() =>
    loadAdvanceOverlaySettings()
  );

  useEffect(() => {
    setDraft((prev) => {
      if ((config.updatedAtMs ?? 0) === (prev.updatedAtMs ?? 0)) return prev;
      return {
        ...config,
        advanceCandles: Math.max(1, Math.min(5, Math.round(Number(config.advanceCandles) || 2))),
      };
    });
  }, [config]);

  useEffect(() => {
    return subscribeAdvanceOverlaySettings((next) => setOverlayCfg(next));
  }, []);

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onAppInstalled = () => {
      setIsInstalledPwa(true);
      setDeferredPrompt(null);
      setShowIosInstallGuide(false);
    };
    const mq = window.matchMedia('(display-mode: standalone)');
    const onDisplayModeChange = (ev: MediaQueryListEvent) => {
      if (ev.matches) setIsInstalledPwa(true);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    mq.addEventListener?.('change', onDisplayModeChange);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
      mq.removeEventListener?.('change', onDisplayModeChange);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (bannerTimerRef.current !== null) {
        window.clearTimeout(bannerTimerRef.current);
      }
    };
  }, []);

  const handleInstallAppClick = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setIsInstalledPwa(true);
      }
      setDeferredPrompt(null);
      return;
    }
    setShowIosInstallGuide(true);
  };

  const showStatus = (kind: 'ok' | 'error', text: string) => {
    setStatusBanner({ kind, text });
    if (bannerTimerRef.current !== null) {
      window.clearTimeout(bannerTimerRef.current);
    }
    bannerTimerRef.current = window.setTimeout(() => setStatusBanner(null), 3200);
  };

  const updateOverlay = (patch: Partial<AdvanceOverlaySettings>) => {
    const saved = saveAdvanceOverlaySettings({ ...overlayCfg, ...patch });
    setOverlayCfg(saved);
  };

  const handleResetOverlayDefaults = () => {
    const saved = saveAdvanceOverlaySettings({ ...DEFAULT_ADVANCE_OVERLAY_SETTINGS });
    setOverlayCfg(saved);
    resetAdvanceOverlayPosition();
    showStatus('ok', 'Overlay visual controls reset to clean blue defaults.');
  };

  const hasUnsavedChanges = useMemo(() => {
    return (
      draft.enabled !== config.enabled ||
      draft.advanceCandles !== config.advanceCandles ||
      draft.defaultTimeframe !== config.defaultTimeframe ||
      draft.defaultChartStyle !== config.defaultChartStyle ||
      draft.syncWithMainPair !== config.syncWithMainPair ||
      draft.allowUserTimeframeChange !== config.allowUserTimeframeChange ||
      draft.allowUserPairChange !== config.allowUserPairChange ||
      draft.allowUserStyleChange !== config.allowUserStyleChange ||
      draft.showCandleCountdown !== config.showCandleCountdown ||
      draft.showSignalPreview !== config.showSignalPreview ||
      draft.showLiveComparison !== config.showLiveComparison ||
      (draft.pageTitle || '').trim() !== (config.pageTitle || '').trim()
    );
  }, [draft, config]);

  const commitConfig = async (
    next: AdvancedChartsConfig,
    successLabel: string,
    openChartAfter = false
  ) => {
    if (saving) return;
    setSaving(true);
    setDraft(next);
    try {
      const res = await onSaveConfig(next);
      if (res.ok) {
        if (openChartAfter) {
          onBackToTrade();
          return;
        }
        showStatus('ok', successLabel);
      } else {
        showStatus('error', res.message || 'Could not sync settings to cloud.');
      }
    } catch {
      showStatus('error', 'Failed to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleMaster = (nextEnabled: boolean) => {
    const nextCfg: AdvancedChartsConfig = { ...draft, enabled: nextEnabled };
    void commitConfig(
      nextCfg,
      nextEnabled
        ? `OTC Data Feed turned ON (+${nextCfg.advanceCandles} candles).`
        : 'OTC Data Feed turned OFF.'
    );
  };

  const handleSelectCandleOffset = (offset: number) => {
    const safeOffset = Math.max(1, Math.min(5, Math.round(offset)));
    const nextCfg: AdvancedChartsConfig = { ...draft, advanceCandles: safeOffset };
    void commitConfig(
      nextCfg,
      `Candle offset updated to +${safeOffset} candles (${nextCfg.enabled ? 'ON' : 'OFF'}).`
    );
  };

  const handleSaveAll = () => {
    void commitConfig(
      {
        ...draft,
        pageTitle: (draft.pageTitle || 'Advanced Charts').trim().slice(0, 64) || 'Advanced Charts',
      },
      `All settings saved (${draft.enabled ? 'ON' : 'OFF'}, +${draft.advanceCandles} candles).`
    );
  };

  const handleSaveAndOpenChart = () => {
    if (!hasUnsavedChanges) {
      onBackToTrade();
      return;
    }
    void commitConfig(
      {
        ...draft,
        pageTitle: (draft.pageTitle || 'Advanced Charts').trim().slice(0, 64) || 'Advanced Charts',
      },
      'Settings saved.',
      true
    );
  };

  const lastUpdatedText =
    config.updatedAtMs && config.updatedAtMs > 0
      ? new Date(config.updatedAtMs).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      : 'Default';

  return (
    <div className="qx-mobile-locked-view fixed inset-0 z-[120] w-full max-w-[100vw] h-[100dvh] flex flex-col bg-[#161925] text-white overflow-hidden overscroll-none">
      {/* Full-Screen Dashboard Header */}
      <header className="shrink-0 border-b border-[#2A3044] bg-[#1C1F2D] px-2.5 sm:px-5 pt-[calc(0.6rem+env(safe-area-inset-top,0px))] pb-2.5 overflow-x-hidden">
        <div className="max-w-[1200px] mx-auto flex items-center justify-between gap-2 min-w-0">
          <div className="flex items-center gap-2.5 min-w-0">
            {!isStandaloneApp && (
              <button
                type="button"
                onClick={onBackToSignals}
                aria-label="Back to Signals"
                className="w-8 h-8 rounded-[8px] bg-[#252B3E] hover:bg-[#313850] border border-[#343C54] text-[#D1D9EC] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <img
              src="/assets/aistudio/otc_feed_squircle_transparent.png"
              alt="OTC Data Feed"
              draggable={false}
              className="w-9 h-9 object-contain shrink-0 pointer-events-none"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-[13.5px] sm:text-[15px] font-extrabold text-white tracking-[0.02em] leading-none truncate">
                  OTC Data Feed
                </h1>
                <span
                  className={`px-1.5 py-[2px] rounded-[4px] text-[9.5px] font-extrabold uppercase border shrink-0 ${
                    draft.enabled
                      ? 'bg-[#0FAF59]/20 border-[#0FAF59]/55 text-[#49EA8F]'
                      : 'bg-[#EC5543]/20 border-[#EC5543]/50 text-[#FF8C82]'
                  }`}
                >
                  {draft.enabled ? 'ON' : 'OFF'}
                </span>
              </div>
              <p className="text-[10.5px] text-[#7E89A6] mt-0.5 truncate">
                {isStandaloneApp && matchedRouteKey ? `/${matchedRouteKey} • ` : ''}+
                {draft.advanceCandles} Candle{draft.advanceCandles > 1 ? 's' : ''} &bull; Synced:{' '}
                {lastUpdatedText}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!isInstalledPwa && (
              <button
                type="button"
                onClick={() => void handleInstallAppClick()}
                title="Install OTC DATA App"
                className="h-[34px] px-2.5 sm:px-3 rounded-[8px] bg-gradient-to-r from-[#8B5CF6] to-[#0095FF] hover:from-[#9D72FF] hover:to-[#19A3FF] border border-white/25 text-white text-[11.5px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-[0_4px_14px_rgba(139,92,246,0.3)]"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Install App</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => void onRefreshConfig()}
              disabled={loadingConfig}
              title="Refresh settings"
              className="h-[34px] px-2.5 sm:px-3 rounded-[8px] bg-[#252B3E] hover:bg-[#313850] border border-[#343C54] text-[#D1D9EC] text-[11.5px] font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-[#58B8FF] ${loadingConfig ? 'animate-spin' : ''}`}
              />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveAndOpenChart}
              className="h-[34px] px-2.5 sm:px-3.5 rounded-[8px] bg-[#0095FF] hover:bg-[#19A3FF] border border-[#6BC6FF]/60 text-white text-[11px] sm:text-[11.5px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              <Save className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">{hasUnsavedChanges ? 'Save & Open Chart' : 'Open Chart'}</span>
              <span className="sm:hidden">{hasUnsavedChanges ? 'Save' : 'Chart'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Scrollable Pure Controls Workspace (NO embedded chart, NO video settings) */}
      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden dark-scroll overscroll-none px-2.5 sm:px-5 py-3.5 sm:py-4 pb-[calc(5.5rem+env(safe-area-inset-bottom,0px))] md:pb-8">
        <div className="max-w-[1200px] w-full mx-auto flex flex-col gap-3.5 sm:gap-4 min-w-0">
          {!isSuperAdmin && (
            <div className="rounded-[10px] border border-[#F59E0B]/40 bg-[#2C2214] px-3.5 py-2.5 flex items-start gap-2.5 text-[12px] text-[#FFD89A]">
              <Lock className="w-4 h-4 shrink-0 mt-0.5 text-[#FBBF24]" />
              <span>
                Signed in as <strong>{authEmail || 'Guest'}</strong>. Controls apply locally right
                now; to sync globally across all users, sign in with Super Admin ({superAdminEmail}
                ).
              </span>
            </div>
          )}

          {statusBanner && (
            <div
              className={`rounded-[10px] border px-3.5 py-2.5 text-[12.5px] font-bold flex items-center gap-2.5 ${
                statusBanner.kind === 'ok'
                  ? 'bg-[#0FAF59]/15 border-[#0FAF59]/45 text-[#6CF2A8]'
                  : 'bg-[#EC5543]/15 border-[#EC5543]/45 text-[#FFC4BE]'
              }`}
            >
              {statusBanner.kind === 'ok' ? (
                <Check className="w-4 h-4 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0" />
              )}
              <span>{statusBanner.text}</span>
            </div>
          )}

          {/* Row 1: Power ON/OFF + Candle Offset (2, 3, 4, 5) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
            <section className="lg:col-span-5 rounded-[12px] bg-[#1F2435] border border-[#2F364C] p-4 flex flex-col justify-between gap-4">
              <div className="flex items-start gap-3">
                <div
                  className={`w-10 h-10 rounded-[10px] border flex items-center justify-center shrink-0 transition-colors ${
                    draft.enabled
                      ? 'bg-[#0FAF59]/20 border-[#0FAF59]/55 text-[#49EA8F]'
                      : 'bg-[#EC5543]/18 border-[#EC5543]/45 text-[#FF8C82]'
                  }`}
                >
                  <Power className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-[14.5px] font-extrabold text-white leading-tight">
                    Chart Overlay Power
                  </h2>
                  <p className="text-[11.5px] text-[#8E9BB5] mt-0.5">
                    {draft.enabled
                      ? 'Active on main chart (desktop, fullscreen & mobile)'
                      : 'Hidden from the main chart'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleToggleMaster(true)}
                  className={`h-[44px] rounded-[9px] font-extrabold text-[13px] border flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60 ${
                    draft.enabled
                      ? 'bg-[#0FAF59] border-[#2CE07F]/70 text-white shadow-[0_6px_18px_rgba(15,175,89,0.3)]'
                      : 'bg-[#262C40] hover:bg-[#0FAF59]/20 border-[#363E57] text-[#CBD6EC]'
                  }`}
                >
                  <Power className="w-4 h-4" />
                  <span>Turn ON</span>
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleToggleMaster(false)}
                  className={`h-[44px] rounded-[9px] font-extrabold text-[13px] border flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60 ${
                    !draft.enabled
                      ? 'bg-[#EC5543] border-[#FF8C82]/70 text-white shadow-[0_6px_18px_rgba(236,85,67,0.28)]'
                      : 'bg-[#262C40] hover:bg-[#EC5543]/20 border-[#363E57] text-[#CBD6EC]'
                  }`}
                >
                  <Power className="w-4 h-4" />
                  <span>Turn OFF</span>
                </button>
              </div>
            </section>

            <section className="lg:col-span-7 rounded-[12px] bg-[#1F2435] border border-[#2F364C] p-4 flex flex-col justify-between gap-3.5">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div>
                  <h2 className="text-[14.5px] font-extrabold text-white leading-tight">
                    Advance Candles Offset
                  </h2>
                  <p className="text-[11.5px] text-[#8E9BB5] mt-0.5">
                    Select how many candles ahead the overlay displays.
                  </p>
                </div>
                <span className="inline-flex items-center px-2.5 py-1 rounded-[6px] bg-[#0095FF]/15 border border-[#0095FF]/40 text-[#7AD0FF] text-[12px] font-mono font-extrabold">
                  +{draft.advanceCandles} Candle{draft.advanceCandles > 1 ? 's' : ''}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {CANDLE_OFFSET_OPTIONS.map((opt) => {
                  const active = draft.advanceCandles === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      disabled={saving}
                      onClick={() => handleSelectCandleOffset(opt.value)}
                      className={`h-[52px] rounded-[9px] border px-3 flex flex-col items-center justify-center transition-all cursor-pointer disabled:opacity-60 ${
                        active
                          ? 'bg-[#0095FF] border-[#6BC6FF] text-white shadow-[0_6px_18px_rgba(0,149,255,0.3)]'
                          : 'bg-[#262C40] hover:bg-[#2F374F] border-[#363E57] text-[#CBD6EC]'
                      }`}
                    >
                      <span className="text-[13.5px] font-extrabold leading-none">{opt.label}</span>
                      <span
                        className={`text-[10px] font-semibold mt-1 ${
                          active ? 'text-white/90' : 'text-[#8490AD]'
                        }`}
                      >
                        {opt.hint}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between text-[11px] text-[#8490AD]">
                <span>Quick option:</span>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSelectCandleOffset(1)}
                  className={`px-2.5 py-1 rounded-[6px] border font-bold cursor-pointer transition-colors ${
                    draft.advanceCandles === 1
                      ? 'bg-[#0095FF]/25 border-[#0095FF]/60 text-[#8EC9FF]'
                      : 'bg-[#262C40] hover:bg-[#313850] border-[#363E57] text-[#9BA8C2]'
                  }`}
                >
                  Set +1 Candle
                </button>
              </div>
            </section>
          </div>

          {/* Row 2: Clean Blue Canvas & Overlay Visual Controls */}
          <section className="rounded-[12px] bg-[#1F2435] border border-[#2F364C] p-4 flex flex-col gap-3.5">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2">
                <Palette className="w-4 h-4 text-[#58B8FF]" />
                <h2 className="text-[14.5px] font-extrabold text-white">
                  Overlay Appearance &amp; Visual Controls
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    resetAdvanceOverlayPosition();
                    showStatus('ok', 'Overlay position reset to default corner.');
                  }}
                  className="h-[32px] px-2.5 rounded-[7px] bg-[#262C40] hover:bg-[#313850] border border-[#363E57] text-[#CBD6EC] text-[11.5px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Maximize2 className="w-3.5 h-3.5 text-[#58B8FF]" />
                  <span>Reset Position</span>
                </button>
                <button
                  type="button"
                  onClick={handleResetOverlayDefaults}
                  className="h-[32px] px-2.5 rounded-[7px] bg-[#262C40] hover:bg-[#313850] border border-[#363E57] text-[#CBD6EC] text-[11.5px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-[#FBBF24]" />
                  <span>Reset Defaults</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2.5">
              <ToggleRow
                label="Hide to Floating Logo"
                description="Show only the Quotex logo badge on chart; tap to reopen."
                checked={overlayCfg.hiddenToLogo}
                onChange={(val) => updateOverlay({ hiddenToLogo: val })}
              />
              <ToggleRow
                label="Show Grid Lines"
                description="Keep OFF for a spotless grid-free chart."
                checked={overlayCfg.showGrid}
                onChange={(val) => updateOverlay({ showGrid: val })}
              />
              <ToggleRow
                label="Hover Crosshair"
                description="Keep OFF to hide bottom round numbers on move."
                checked={overlayCfg.showCrosshair}
                onChange={(val) => updateOverlay({ showCrosshair: val })}
              />
              <ToggleRow
                label="Card Subtitle Info"
                description="Show advance candle info line under the pair."
                checked={overlayCfg.showHeaderBadge}
                onChange={(val) => updateOverlay({ showHeaderBadge: val })}
              />
            </div>

            <SliderControl
              label="Floating Tab Size Scale"
              valueLabel={`${overlayCfg.overlayScalePct}%`}
              value={overlayCfg.overlayScalePct}
              min={60}
              max={140}
              onChange={(val) => updateOverlay({ overlayScalePct: val })}
            />

            {/* Candle Colors */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              <div className="rounded-[10px] bg-[#1A1F2E] border border-[#2C3349] p-3 flex items-center justify-between gap-3 flex-wrap">
                <div>
                  <p className="text-[11.5px] font-extrabold text-white">BUY Candle Color</p>
                  <p className="text-[10.5px] font-mono text-[#7AD0FF] mt-0.5">
                    {overlayCfg.buyCandleColor}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  {BUY_COLOR_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => updateOverlay({ buyCandleColor: hex })}
                      aria-label={`Set BUY color ${hex}`}
                      style={{ backgroundColor: hex }}
                      className={`w-6 h-6 rounded-full border-2 cursor-pointer transition-transform ${
                        overlayCfg.buyCandleColor.toUpperCase() === hex
                          ? 'border-white scale-110'
                          : 'border-white/20 hover:scale-105'
                      }`}
                    />
                  ))}
                  <input
                    type="color"
                    value={overlayCfg.buyCandleColor}
                    onChange={(e) => updateOverlay({ buyCandleColor: e.target.value })}
                    aria-label="Custom BUY candle color"
                    className="w-7 h-6 rounded border border-[#363E57] bg-transparent cursor-pointer"
                  />
                </div>
              </div>

              <div className="rounded-[10px] bg-[#1A1F2E] border border-[#2C3349] p-3 flex items-center justify-between gap-3 flex-wrap">
                <div>
                  <p className="text-[11.5px] font-extrabold text-white">SELL Candle Color</p>
                  <p className="text-[10.5px] font-mono text-[#CBD6EC] mt-0.5">
                    {overlayCfg.sellCandleColor}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  {SELL_COLOR_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => updateOverlay({ sellCandleColor: hex })}
                      aria-label={`Set SELL color ${hex}`}
                      style={{ backgroundColor: hex }}
                      className={`w-6 h-6 rounded-full border-2 cursor-pointer transition-transform ${
                        overlayCfg.sellCandleColor.toUpperCase() === hex
                          ? 'border-[#0095FF] scale-110'
                          : 'border-white/25 hover:scale-105'
                      }`}
                    />
                  ))}
                  <input
                    type="color"
                    value={overlayCfg.sellCandleColor}
                    onChange={(e) => updateOverlay({ sellCandleColor: e.target.value })}
                    aria-label="Custom SELL candle color"
                    className="w-7 h-6 rounded border border-[#363E57] bg-transparent cursor-pointer"
                  />
                </div>
              </div>
            </div>

            {/* Size Preset + Sliders */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
              <div className="lg:col-span-4 rounded-[10px] bg-[#1A1F2E] border border-[#2C3349] p-3 flex flex-col justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-[#CBD6EC] uppercase tracking-[0.04em]">
                  <Sparkles className="w-3.5 h-3.5 text-[#49EA8F]" />
                  <span>Overlay Window Size</span>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {OVERLAY_SIZE_OPTIONS.map((opt) => {
                    const active = overlayCfg.overlaySize === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => updateOverlay({ overlaySize: opt.id })}
                        className={`h-[34px] rounded-[7px] border text-[12px] font-bold cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#0095FF] border-[#6BC6FF] text-white'
                            : 'bg-[#242A3E] hover:bg-[#2F374F] border-[#363E57] text-[#A8B4CE]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <SliderControl
                  label="Blue Layer Opacity"
                  valueLabel={`${overlayCfg.blueLayerOpacityPct}%`}
                  value={overlayCfg.blueLayerOpacityPct}
                  min={0}
                  max={85}
                  onChange={(val) => updateOverlay({ blueLayerOpacityPct: val })}
                />
                <SliderControl
                  label="Axis Label Size"
                  valueLabel={`${overlayCfg.axisFontScalePct}%`}
                  value={overlayCfg.axisFontScalePct}
                  min={40}
                  max={100}
                  onChange={(val) => updateOverlay({ axisFontScalePct: val })}
                />
                <SliderControl
                  label="Timer Box Opacity"
                  valueLabel={`${overlayCfg.timerOpacityPct}%`}
                  value={overlayCfg.timerOpacityPct}
                  min={20}
                  max={100}
                  onChange={(val) => updateOverlay({ timerOpacityPct: val })}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="rounded-[9px] bg-[#1A1F2E] border border-[#2C3349] px-3 py-2.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Timer className="w-4 h-4 text-[#58B8FF]" />
                  <div>
                    <p className="text-[12px] font-bold text-white leading-tight">
                      Countdown Box Size
                    </p>
                    <p className="text-[10.5px] text-[#8E9BB5]">
                      Adjust floating candle opening/closing timer box
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <input
                    type="range"
                    min={50}
                    max={100}
                    step={2}
                    value={overlayCfg.timerScalePct}
                    onChange={(e) => updateOverlay({ timerScalePct: Number(e.target.value) })}
                    className="w-24 h-1.5 accent-[#0095FF] cursor-pointer"
                  />
                  <span className="text-[11px] font-mono font-extrabold text-[#5CC8FF] w-9 text-right tabular-nums">
                    {overlayCfg.timerScalePct}%
                  </span>
                </div>
              </div>

              <div className="rounded-[9px] bg-[#1A1F2E] border border-[#2C3349] px-3 py-2.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Grid3X3 className="w-4 h-4 text-[#49EA8F]" />
                  <div>
                    <p className="text-[12px] font-bold text-white leading-tight">
                      Clean View Status
                    </p>
                    <p className="text-[10.5px] text-[#8E9BB5]">
                      Grid: {overlayCfg.showGrid ? 'ON' : 'OFF'} &bull; Crosshair:{' '}
                      {overlayCfg.showCrosshair ? 'ON' : 'OFF'} &bull; Blue:{' '}
                      {overlayCfg.blueLayerOpacityPct}%
                    </p>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-[5px] bg-[#0FAF59]/18 border border-[#0FAF59]/45 text-[#49EA8F] text-[10px] font-extrabold uppercase shrink-0">
                  Clean
                </span>
              </div>
            </div>
          </section>

          {/* Row 3: Cloud Chart Settings & Permissions */}
          <section className="rounded-[12px] bg-[#1F2435] border border-[#2F364C] p-4 flex flex-col gap-3.5">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-[#58B8FF]" />
                <h2 className="text-[14.5px] font-extrabold text-white">
                  Default Chart &amp; Permission Settings
                </h2>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={saving || !hasUnsavedChanges}
                  onClick={handleSaveAll}
                  className={`h-[36px] px-4 rounded-[8px] font-extrabold text-[12.5px] inline-flex items-center gap-2 border transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                    hasUnsavedChanges
                      ? 'bg-[#0FAF59] hover:bg-[#13C767] border-[#2CE07F]/70 text-white'
                      : 'bg-[#262C40] border-[#363E57] text-[#9BA8C2]'
                  }`}
                >
                  {saving ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Save className="w-3.5 h-3.5" />
                  )}
                  <span>{saving ? 'Saving...' : hasUnsavedChanges ? 'Save Settings' : 'Synced'}</span>
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSaveAndOpenChart}
                  className="h-[36px] px-4 rounded-[8px] bg-[#0095FF] hover:bg-[#19A3FF] border border-[#6BC6FF]/60 text-white font-extrabold text-[12.5px] cursor-pointer disabled:opacity-60"
                >
                  {hasUnsavedChanges ? 'Save & Open Chart' : 'Open Chart'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="rounded-[10px] bg-[#1A1F2E] border border-[#2C3349] p-3">
                <p className="text-[11px] font-extrabold text-[#CBD6EC] uppercase tracking-[0.04em] mb-2">
                  Default Chart Style
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {CHART_STYLE_OPTIONS.map((opt) => {
                    const active = draft.defaultChartStyle === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setDraft((prev) => ({ ...prev, defaultChartStyle: opt.id }))}
                        className={`h-[32px] px-3 rounded-[7px] border text-[12px] font-bold cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#0095FF] border-[#6BC6FF] text-white'
                            : 'bg-[#242A3E] hover:bg-[#2F374F] border-[#363E57] text-[#A8B4CE]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-[10px] bg-[#1A1F2E] border border-[#2C3349] p-3">
                <p className="text-[11px] font-extrabold text-[#CBD6EC] uppercase tracking-[0.04em] mb-2">
                  Default Timeframe
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {TIMEFRAME_OPTIONS.map((tf) => {
                    const active = draft.defaultTimeframe === tf;
                    return (
                      <button
                        key={tf}
                        type="button"
                        onClick={() => setDraft((prev) => ({ ...prev, defaultTimeframe: tf }))}
                        className={`h-[29px] px-2.5 rounded-[6px] border text-[11.5px] font-mono font-bold cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#0FAF59] border-[#49EA8F] text-white'
                            : 'bg-[#242A3E] hover:bg-[#2F374F] border-[#363E57] text-[#A8B4CE]'
                        }`}
                      >
                        {tf}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="rounded-[10px] bg-[#1A1F2E] border border-[#2C3349] p-3">
              <label
                htmlFor="adv-page-title"
                className="block text-[11px] font-extrabold text-[#CBD6EC] uppercase tracking-[0.04em] mb-1.5"
              >
                Advanced Chart Page Title
              </label>
              <input
                id="adv-page-title"
                type="text"
                maxLength={64}
                value={draft.pageTitle}
                onChange={(e) => setDraft((prev) => ({ ...prev, pageTitle: e.target.value }))}
                placeholder="Advanced Charts"
                className="w-full h-[38px] px-3 rounded-[8px] bg-[#242A3E] border border-[#363E57] text-[13px] font-semibold text-white placeholder-[#687594] outline-none focus:border-[#0095FF]"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              <ToggleRow
                label="Sync With Main Pair"
                description="Follow the pair currently open on the main chart."
                checked={draft.syncWithMainPair}
                onChange={(val) => setDraft((prev) => ({ ...prev, syncWithMainPair: val }))}
              />
              <ToggleRow
                label="Allow Timeframe Change"
                description="Let users change timeframe inside Advanced Charts."
                checked={draft.allowUserTimeframeChange}
                onChange={(val) => setDraft((prev) => ({ ...prev, allowUserTimeframeChange: val }))}
              />
              <ToggleRow
                label="Allow Pair Change"
                description="Let users pick another pair inside Advanced Charts."
                checked={draft.allowUserPairChange}
                onChange={(val) => setDraft((prev) => ({ ...prev, allowUserPairChange: val }))}
              />
              <ToggleRow
                label="Allow Chart Style Change"
                description="Let users override candle/area/bars style on overlay."
                checked={draft.allowUserStyleChange}
                onChange={(val) => setDraft((prev) => ({ ...prev, allowUserStyleChange: val }))}
              />
              <ToggleRow
                label="Show Candle Countdown"
                description="Display remaining seconds timer on candle close."
                checked={draft.showCandleCountdown}
                onChange={(val) => setDraft((prev) => ({ ...prev, showCandleCountdown: val }))}
              />
              <ToggleRow
                label="Show Signal Preview"
                description="Display UP/DOWN direction preview on Advanced Charts."
                checked={draft.showSignalPreview}
                onChange={(val) => setDraft((prev) => ({ ...prev, showSignalPreview: val }))}
              />
              <ToggleRow
                label="Show Live Comparison"
                description="Show live price alongside the advanced chart price."
                checked={draft.showLiveComparison}
                onChange={(val) => setDraft((prev) => ({ ...prev, showLiveComparison: val }))}
              />
            </div>
          </section>
        </div>
      </div>

      {/* Add to Home Screen / Install Guide Modal (iOS Safari & fallback browsers) */}
      {showIosInstallGuide && (
        <div
          className="fixed inset-0 z-[140] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowIosInstallGuide(false)}
        >
          <div
            className="w-full max-w-[380px] rounded-[16px] bg-[#1D2233] border border-[#343D56] p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src="/assets/aistudio/otc_feed_squircle_transparent.png"
                  alt="OTC Data Feed"
                  draggable={false}
                  className="w-12 h-12 object-contain shrink-0"
                />
                <div>
                  <h3 className="text-[15px] font-extrabold text-white leading-tight">
                    Install OTC Data Feed
                  </h3>
                  <p className="text-[11px] text-[#8E9BB5] mt-0.5">OTC Data Feed</p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close install instructions"
                onClick={() => setShowIosInstallGuide(false)}
                className="w-7 h-7 rounded-[7px] bg-[#282F45] hover:bg-[#343D56] text-[#CBD6EC] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-4 space-y-2.5 text-[12.5px] text-[#D1D9EC]">
              <div className="rounded-[10px] bg-[#151926] border border-[#2C3349] p-3 flex items-center gap-2.5">
                <Share className="w-4 h-4 text-[#58B8FF] shrink-0" />
                <span>
                  On <strong>iPhone / iPad Safari</strong>: tap <strong>Share</strong>, then choose{' '}
                  <strong>Add to Home Screen</strong>.
                </span>
              </div>
              <div className="rounded-[10px] bg-[#151926] border border-[#2C3349] p-3 flex items-center gap-2.5">
                <PlusSquare className="w-4 h-4 text-[#A78BFA] shrink-0" />
                <span>
                  On <strong>Android / Chrome</strong>: open browser menu (<strong>⋮</strong>) and
                  tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowIosInstallGuide(false)}
              className="mt-4 w-full h-[38px] rounded-[9px] bg-[#0095FF] hover:bg-[#19A3FF] text-white text-[12.5px] font-extrabold cursor-pointer"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
