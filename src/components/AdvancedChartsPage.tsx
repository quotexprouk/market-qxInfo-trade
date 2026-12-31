import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CandlestickChart as CandlestickIcon,
  Maximize2,
  Power,
  PowerOff,
  RotateCcw,
  SlidersHorizontal,
  Smartphone,
} from 'lucide-react';
import {
  AdvancedChartsConfig,
  AssetPair,
  ChartStyle,
} from '../types/trading';
import { AccountProfileState } from './WorkspacePages';
import {
  AdvanceOverlaySettings,
  DEFAULT_ADVANCE_OVERLAY_SETTINGS,
  OverlaySizePreset,
  loadAdvanceOverlaySettings,
  resetAdvanceOverlayPosition,
  saveAdvanceOverlaySettings,
  subscribeAdvanceOverlaySettings,
} from '../utils/advanceOverlaySettings';
import { MiniAdvanceChartOverlay } from './MiniAdvanceChartOverlay';
import { UnderMaintenanceScreen } from './UnderMaintenanceScreen';

interface AdvancedChartsPageProps {
  accountEmail: string;
  accountId: string;
  profile: AccountProfileState;
  mainPair: AssetPair;
  allPairs: AssetPair[];
  currencySymbol: string;
  config: AdvancedChartsConfig;
  isAdmin: boolean;
  accessExpiresAtMs?: number;
  utcNowMs: number;
  onBackToTrade: () => void;
  isOpenOnMainChart?: boolean;
  onOpenInMainChart?: (style: ChartStyle) => void;
  onToggleMainChartOverlay?: (enabled: boolean, style: ChartStyle) => void;
}

const CHART_STYLE_OPTIONS: Array<{ id: ChartStyle; label: string }> = [
  { id: 'candles', label: 'Candles' },
  { id: 'hollow', label: 'Hollow' },
  { id: 'bars', label: 'Bars' },
  { id: 'area', label: 'Area' },
  { id: 'heiken', label: 'Heiken' },
];

const SIZE_OPTIONS: Array<{ id: OverlaySizePreset; label: string; labelBn: string }> = [
  { id: 'compact', label: 'Compact', labelBn: 'ছোট' },
  { id: 'standard', label: 'Standard', labelBn: 'মিডিয়াম' },
  { id: 'large', label: 'Large', labelBn: 'বড়' },
];

const BUY_COLOR_SWATCHES = ['#168CE8', '#22C55E', '#38BDF8', '#A855F7', '#FACC15'];
const SELL_COLOR_SWATCHES = ['#FFFFFF', '#EF4444', '#F43F5E', '#FB923C', '#CBD5E1'];
const LOCAL_STYLE_KEY = 'qx_mini_advance_chart_style_v1';
const NOOP = () => {};

function formatAccessRemaining(expiresAtMs: number, nowMs: number): string {
  if (!expiresAtMs || expiresAtMs <= 0) return 'Unlimited';
  const rem = expiresAtMs - nowMs;
  if (rem <= 0) return 'Expired';
  const sec = Math.floor(rem / 1000);
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

function loadLocalChartStyle(fallback: ChartStyle): ChartStyle {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(LOCAL_STYLE_KEY);
    if (
      raw === 'candles' ||
      raw === 'hollow' ||
      raw === 'bars' ||
      raw === 'area' ||
      raw === 'heiken'
    ) {
      return raw;
    }
  } catch {
    // ignore storage errors
  }
  return fallback;
}

export const AdvancedChartsPage: React.FC<AdvancedChartsPageProps> = ({
  mainPair,
  allPairs,
  currencySymbol,
  config,
  isAdmin,
  accessExpiresAtMs = 0,
  utcNowMs,
  onBackToTrade,
  isOpenOnMainChart = false,
  onOpenInMainChart,
  onToggleMainChartOverlay,
}) => {
  const [lang, setLang] = useState<'en' | 'bn'>('en');
  const isBn = lang === 'bn';

  const advanceCandles = Math.max(1, Math.min(5, Math.round(config.advanceCandles || 2)));
  const defaultTf = config.defaultTimeframe || '1m';
  const [selectedStyle, setSelectedStyle] = useState<ChartStyle>(() =>
    loadLocalChartStyle(config.defaultChartStyle || 'candles')
  );
  const [overlayCfg, setOverlayCfg] = useState<AdvanceOverlaySettings>(() =>
    loadAdvanceOverlaySettings()
  );
  const [previewActive, setPreviewActive] = useState<boolean>(isOpenOnMainChart);
  const [resetToast, setResetToast] = useState<string>('');

  // Keep personal device settings synced live across embedded preview & main chart overlay
  useEffect(() => {
    return subscribeAdvanceOverlaySettings((next) => setOverlayCfg(next));
  }, []);

  // Keep local active preview mirrored when main chart ON/OFF toggles externally
  useEffect(() => {
    setPreviewActive(isOpenOnMainChart);
  }, [isOpenOnMainChart]);

  const updateLocalSetting = (patch: Partial<AdvanceOverlaySettings>) => {
    const saved = saveAdvanceOverlaySettings({ ...overlayCfg, ...patch });
    setOverlayCfg(saved);
  };

  const handleStyleSelect = (nextStyle: ChartStyle) => {
    setSelectedStyle(nextStyle);
    try {
      window.localStorage.setItem(LOCAL_STYLE_KEY, nextStyle);
    } catch {
      // ignore storage errors
    }
  };

  const handleTurnOn = () => {
    setPreviewActive(true);
    if (onToggleMainChartOverlay) {
      onToggleMainChartOverlay(true, selectedStyle);
    } else if (onOpenInMainChart) {
      onOpenInMainChart(selectedStyle);
    }
  };

  const handleTurnOff = () => {
    setPreviewActive(false);
    if (onToggleMainChartOverlay) {
      onToggleMainChartOverlay(false, selectedStyle);
    }
  };

  const handleOpenInChart = () => {
    setPreviewActive(true);
    if (onOpenInMainChart) {
      onOpenInMainChart(selectedStyle);
    }
  };

  const showNotice = (msg: string) => {
    setResetToast(msg);
    window.setTimeout(() => setResetToast(''), 1800);
  };

  if (!config.enabled && !isAdmin) {
    return (
      <UnderMaintenanceScreen
        contained
        subBadge="OTC Data Feed"
        headline={isBn ? 'আন্ডার মেইনটেন্যান্স' : 'Under maintenance'}
        message={
          isBn
            ? 'OTC Data Feed বর্তমানে সাময়িকভাবে বন্ধ আছে।\nআমরা খুব শীঘ্রই আবার ফিরে আসবো।'
            : 'We will be back as soon as possible.\nPlease check again in a little while.'
        }
        onBack={onBackToTrade}
        backLabel={isBn ? 'চার্টে ফিরুন' : 'Back to Chart'}
      />
    );
  }

  return (
    <div className="qx-mobile-locked-view flex-1 min-h-0 w-full max-w-[100vw] bg-[#181B27] overflow-y-auto overflow-x-hidden dark-scroll overscroll-none select-none">
      <div className="max-w-[1140px] w-full mx-auto px-2.5 sm:px-4 pt-[calc(0.65rem+env(safe-area-inset-top,0px))] pb-[calc(5.2rem+env(safe-area-inset-bottom,0px))] md:pb-10 flex flex-col gap-2.5 sm:gap-3 min-w-0">
        {/* Top Header */}
        <header className="min-h-[48px] px-2.5 sm:px-3 py-1.5 rounded-[10px] bg-[#212636] border border-[#2C3348] flex items-center justify-between gap-2 min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onBackToTrade}
              aria-label="Back to trade terminal"
              className="w-[32px] h-[32px] rounded-[7px] bg-[#181C29] hover:bg-[#2A3147] border border-[#2E364D] text-[#D0D7EA] hover:text-white flex items-center justify-center shrink-0 cursor-pointer transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <img
              src="/assets/aistudio/otc_diamond_q_transparent.png"
              alt="OTC DATA FEED logo"
              draggable={false}
              className="w-[22px] h-[19px] object-contain shrink-0 pointer-events-none drop-shadow-[0_0_6px_rgba(245,33,255,0.4)]"
            />
            <span className="text-[13.5px] sm:text-[14.5px] font-black tracking-[0.06em] uppercase truncate flex items-center gap-[4px] leading-none">
              <span className="text-white">OTC</span>
              <span className="bg-gradient-to-r from-[#E9D5FF] via-[#C084FC] to-[#7DD3FC] bg-clip-text text-transparent">
                DATA FEED
              </span>
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {!isAdmin && accessExpiresAtMs > 0 && (
              <span className="px-2 py-1 rounded-[6px] bg-[#181C29] border border-[#2C3348] text-[10.5px] font-bold text-[#7AC7FF] font-mono-num tabular-nums">
                {formatAccessRemaining(accessExpiresAtMs, utcNowMs)}
              </span>
            )}
            <div className="flex items-center bg-[#181C29] border border-[#2C3348] rounded-[6px] p-[2px]">
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-2 py-[3px] rounded-[4px] text-[10px] font-extrabold cursor-pointer transition-colors ${
                  lang === 'en' ? 'bg-[#0095FF] text-white' : 'text-[#8E96B0] hover:text-white'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLang('bn')}
                className={`px-2 py-[3px] rounded-[4px] text-[10px] font-extrabold cursor-pointer transition-colors ${
                  lang === 'bn' ? 'bg-[#0095FF] text-white' : 'text-[#8E96B0] hover:text-white'
                }`}
              >
                BN
              </button>
            </div>
          </div>
        </header>

        {/* Top 3 Primary Actions: ON / OFF / Open in Chart */}
        <div className="bg-[#212636] border border-[#2C3348] rounded-[10px] p-2 sm:p-2.5 grid grid-cols-2 min-[400px]:grid-cols-3 gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={handleTurnOn}
            className={`h-[38px] rounded-[8px] border text-[12px] sm:text-[12.5px] font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-all min-w-0 ${
              isOpenOnMainChart
                ? 'bg-[#0FAF59] border-[#3EE589] text-white shadow-[0_0_14px_rgba(15,175,89,0.4)]'
                : 'bg-[#181C29] hover:bg-[#0FAF59]/20 border-[#2C344D] hover:border-[#0FAF59]/60 text-[#49EA8F]'
            }`}
          >
            <Power className="w-3.5 h-3.5 shrink-0 stroke-[2.5]" />
            <span>{isBn ? 'অন (ON)' : 'ON'}</span>
          </button>

          <button
            type="button"
            onClick={handleTurnOff}
            className={`h-[38px] rounded-[8px] border text-[12px] sm:text-[12.5px] font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-all min-w-0 ${
              !isOpenOnMainChart
                ? 'bg-[#D93F35] border-[#FF7B72] text-white shadow-[0_0_14px_rgba(217,63,53,0.38)]'
                : 'bg-[#181C29] hover:bg-[#EC5543]/20 border-[#2C344D] hover:border-[#EC5543]/60 text-[#FF8C82]'
            }`}
          >
            <PowerOff className="w-3.5 h-3.5 shrink-0 stroke-[2.5]" />
            <span>{isBn ? 'অফ (OFF)' : 'OFF'}</span>
          </button>

          <button
            type="button"
            onClick={handleOpenInChart}
            className="col-span-2 min-[400px]:col-span-1 h-[38px] rounded-[8px] bg-[#0077CC] hover:bg-[#0095FF] active:bg-[#0068B5] border border-[#44B3FF]/60 text-white text-[11.5px] sm:text-[12.5px] font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-colors min-w-0 px-2"
          >
            <CandlestickIcon className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{isBn ? 'ওপেন ইন চার্ট' : 'Open in Chart'}</span>
          </button>
        </div>

        {/* Main Content: Exact Same OTC DATA FEED Chart + Personal Device Basic Settings */}
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(320px,430px)_1fr] gap-2.5 sm:gap-3 items-start min-w-0">
          {/* Embedded Exact Same OTC DATA FEED Panel */}
          <div className="w-full h-[390px] sm:h-[490px] lg:h-[520px] flex flex-col min-w-0">
            <MiniAdvanceChartOverlay
              pair={mainPair}
              allPairs={allPairs}
              currencySymbol={currencySymbol}
              timeframe={defaultTf}
              chartStyle={selectedStyle}
              advanceCandles={advanceCandles}
              utcNowMs={utcNowMs}
              onClose={handleTurnOff}
              embedded
              controlledActive={previewActive}
              onControlledActiveChange={(nextActive) => {
                setPreviewActive(nextActive);
                if (onToggleMainChartOverlay) {
                  onToggleMainChartOverlay(nextActive, selectedStyle);
                }
              }}
            />
          </div>

          {/* Personal Device Basic Settings (localStorage only — never syncs to other devices) */}
          <div className="bg-[#212636] border border-[#2C3348] rounded-[10px] p-3 sm:p-3.5 flex flex-col gap-3.5 min-w-0">
            <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-[#2A3147]">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-[#C084FC] shrink-0" />
                  <h2 className="text-[12.5px] font-extrabold text-white">
                    {isBn ? 'বেসিক সেটিংস' : 'Basic Settings'}
                  </h2>
                </div>
                <p className="text-[10.5px] text-[#8E96B0] mt-0.5 flex items-center gap-1">
                  <Smartphone className="w-3 h-3 text-[#7AC7FF] shrink-0" />
                  <span>
                    {isBn
                      ? 'শুধুমাত্র আপনার ডিভাইসের জন্য — অন্য কারো ডিভাইসে পরিবর্তন হবে না।'
                      : 'Personal to your device only — changes never affect other devices.'}
                  </span>
                </p>
              </div>
              {resetToast && (
                <span className="px-2 py-0.5 rounded-[5px] bg-[#0FAF59]/20 border border-[#0FAF59]/45 text-[#49EA8F] text-[10px] font-bold shrink-0">
                  {resetToast}
                </span>
              )}
            </div>

            {/* Chart Style */}
            <div className="flex flex-col gap-1.5">
              <span className="text-[11px] font-bold text-[#A8B1C9]">
                {isBn ? 'চার্ট স্টাইল' : 'Chart Style'}
              </span>
              <div className="grid grid-cols-5 gap-1">
                {CHART_STYLE_OPTIONS.map((st) => {
                  const active = selectedStyle === st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => handleStyleSelect(st.id)}
                      className={`h-[30px] px-1 rounded-[6px] border text-[10px] font-bold cursor-pointer transition-colors truncate ${
                        active
                          ? 'bg-[#0077CC]/25 border-[#0095FF]/70 text-[#8DD0FF]'
                          : 'bg-[#181C29] hover:bg-[#23293C] border-[#2A3147] text-[#9EA8C2]'
                      }`}
                    >
                      {st.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Sliders */}
            <div className="rounded-[8px] bg-[#181C29] border border-[#2A3147] p-3 flex flex-col gap-3">
              <div>
                <div className="flex items-center justify-between text-[11px] font-bold mb-1">
                  <span className="text-[#CBD6EC]">
                    {isBn ? 'ব্লু লেয়ার ওপাসিটি' : 'Blue Layer Opacity'}
                  </span>
                  <span className="text-[#5CC8FF] font-mono-num tabular-nums">
                    {overlayCfg.blueLayerOpacityPct}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={85}
                  value={overlayCfg.blueLayerOpacityPct}
                  onChange={(e) =>
                    updateLocalSetting({ blueLayerOpacityPct: Number(e.target.value) })
                  }
                  className="w-full h-1.5 accent-[#0A84FF] cursor-pointer"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-[11px] font-bold mb-1">
                  <span className="text-[#CBD6EC]">
                    {isBn ? 'অ্যাক্সিস প্রাইস / টাইম সাইজ' : 'Axis Labels Size'}
                  </span>
                  <span className="text-[#5CC8FF] font-mono-num tabular-nums">
                    {overlayCfg.axisFontScalePct}%
                  </span>
                </div>
                <input
                  type="range"
                  min={40}
                  max={100}
                  value={overlayCfg.axisFontScalePct}
                  onChange={(e) =>
                    updateLocalSetting({ axisFontScalePct: Number(e.target.value) })
                  }
                  className="w-full h-1.5 accent-[#0A84FF] cursor-pointer"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between text-[11px] font-bold mb-1">
                    <span className="text-[#CBD6EC]">
                      {isBn ? 'টাইমার ওপাসিটি' : 'Timer Opacity'}
                    </span>
                    <span className="text-[#5CC8FF] font-mono-num tabular-nums">
                      {overlayCfg.timerOpacityPct}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={20}
                    max={100}
                    value={overlayCfg.timerOpacityPct}
                    onChange={(e) =>
                      updateLocalSetting({ timerOpacityPct: Number(e.target.value) })
                    }
                    className="w-full h-1.5 accent-[#0A84FF] cursor-pointer"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between text-[11px] font-bold mb-1">
                    <span className="text-[#CBD6EC]">
                      {isBn ? 'টাইমার সাইজ' : 'Timer Size'}
                    </span>
                    <span className="text-[#5CC8FF] font-mono-num tabular-nums">
                      {overlayCfg.timerScalePct}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={50}
                    max={100}
                    value={overlayCfg.timerScalePct}
                    onChange={(e) =>
                      updateLocalSetting({ timerScalePct: Number(e.target.value) })
                    }
                    className="w-full h-1.5 accent-[#0A84FF] cursor-pointer"
                  />
                </div>
              </div>
            </div>

            {/* Candle Colors */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="rounded-[8px] bg-[#181C29] border border-[#2A3147] p-2.5 flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-[#A8B1C9]">
                    {isBn ? 'বাই ক্যান্ডেল কালার' : 'BUY Candle Color'}
                  </span>
                  <input
                    type="color"
                    value={overlayCfg.buyCandleColor}
                    onChange={(e) => updateLocalSetting({ buyCandleColor: e.target.value })}
                    aria-label="Pick BUY candle color"
                    className="w-6 h-5 rounded border border-white/20 bg-transparent cursor-pointer"
                  />
                </div>
                <div className="flex items-center gap-1.5">
                  {BUY_COLOR_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => updateLocalSetting({ buyCandleColor: hex })}
                      aria-label={`Set BUY color ${hex}`}
                      style={{ backgroundColor: hex }}
                      className={`w-6 h-6 rounded-[6px] border cursor-pointer transition-transform active:scale-95 ${
                        overlayCfg.buyCandleColor.toUpperCase() === hex
                          ? 'border-white ring-2 ring-[#0095FF]/70 scale-105'
                          : 'border-white/20'
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div className="rounded-[8px] bg-[#181C29] border border-[#2A3147] p-2.5 flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-[#A8B1C9]">
                    {isBn ? 'সেল ক্যান্ডেল কালার' : 'SELL Candle Color'}
                  </span>
                  <input
                    type="color"
                    value={overlayCfg.sellCandleColor}
                    onChange={(e) => updateLocalSetting({ sellCandleColor: e.target.value })}
                    aria-label="Pick SELL candle color"
                    className="w-6 h-5 rounded border border-white/20 bg-transparent cursor-pointer"
                  />
                </div>
                <div className="flex items-center gap-1.5">
                  {SELL_COLOR_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => updateLocalSetting({ sellCandleColor: hex })}
                      aria-label={`Set SELL color ${hex}`}
                      style={{ backgroundColor: hex }}
                      className={`w-6 h-6 rounded-[6px] border cursor-pointer transition-transform active:scale-95 ${
                        overlayCfg.sellCandleColor.toUpperCase() === hex
                          ? 'border-white ring-2 ring-[#0095FF]/70 scale-105'
                          : 'border-white/20'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Floating Overlay Window Size & Scale */}
            <div className="rounded-[8px] bg-[#181C29] border border-[#2A3147] p-2.5 flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-[#A8B1C9]">
                  {isBn ? 'চার্ট উইন্ডো সাইজ' : 'Overlay Window Size'}
                </span>
                <span className="text-[10.5px] font-mono-num font-bold text-[#7AD0FF]">
                  {overlayCfg.overlayScalePct}%
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {SIZE_OPTIONS.map((sz) => (
                  <button
                    key={sz.id}
                    type="button"
                    onClick={() => updateLocalSetting({ overlaySize: sz.id })}
                    className={`h-[30px] rounded-[6px] border text-[11px] font-bold cursor-pointer transition-colors ${
                      overlayCfg.overlaySize === sz.id
                        ? 'bg-[#0A84FF] border-[#6BC6FF]/70 text-white'
                        : 'bg-[#212636] border-[#2C344D] text-[#9EA8C2] hover:text-white'
                    }`}
                  >
                    {isBn ? sz.labelBn : sz.label}
                  </button>
                ))}
              </div>
              <input
                type="range"
                min={60}
                max={140}
                step={1}
                value={overlayCfg.overlayScalePct}
                onChange={(e) =>
                  updateLocalSetting({ overlayScalePct: Number(e.target.value) })
                }
                aria-label="Adjust overlay window scale"
                className="w-full h-1.5 accent-[#A855F7] cursor-pointer"
              />
            </div>

            {/* Basic Display Toggles */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {(
                [
                  {
                    label: isBn ? 'গ্রিড' : 'Grid',
                    on: overlayCfg.showGrid,
                    toggle: () => updateLocalSetting({ showGrid: !overlayCfg.showGrid }),
                  },
                  {
                    label: isBn ? 'হোভার' : 'Hover',
                    on: overlayCfg.showCrosshair,
                    toggle: () => updateLocalSetting({ showCrosshair: !overlayCfg.showCrosshair }),
                  },
                  {
                    label: isBn ? 'সাবটাইটেল' : 'Subtitle',
                    on: overlayCfg.showHeaderBadge,
                    toggle: () =>
                      updateLocalSetting({ showHeaderBadge: !overlayCfg.showHeaderBadge }),
                  },
                  {
                    label: isBn ? 'লোগো হাইড' : 'Hide Logo',
                    on: overlayCfg.hiddenToLogo,
                    toggle: () => updateLocalSetting({ hiddenToLogo: !overlayCfg.hiddenToLogo }),
                  },
                ] as const
              ).map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={item.toggle}
                  className={`h-[32px] rounded-[6px] border text-[10.5px] font-bold cursor-pointer transition-colors ${
                    item.on
                      ? 'bg-[#0FAF59]/18 border-[#0FAF59]/55 text-[#49EA8F]'
                      : 'bg-[#181C29] border-[#2A3147] text-[#8E96B0] hover:text-white'
                  }`}
                >
                  {item.label}: {item.on ? 'ON' : 'OFF'}
                </button>
              ))}
            </div>

            {/* Reset Personal Device Settings */}
            <div className="pt-2.5 border-t border-[#2A3147] grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  resetAdvanceOverlayPosition();
                  showNotice(isBn ? 'পজিশন রিসেট হয়েছে' : 'Position reset');
                }}
                className="h-[34px] rounded-[7px] bg-[#181C29] hover:bg-[#2A3147] border border-[#2C344D] text-[#CBD6EC] text-[11px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span>{isBn ? 'পজিশন রিসেট' : 'Reset Position'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  updateLocalSetting({ ...DEFAULT_ADVANCE_OVERLAY_SETTINGS });
                  resetAdvanceOverlayPosition();
                  handleStyleSelect(config.defaultChartStyle || 'candles');
                  showNotice(isBn ? 'রিসেট সম্পন্ন' : 'Defaults restored');
                }}
                className="h-[34px] rounded-[7px] bg-[#181C29] hover:bg-[#2A3147] border border-[#2C344D] text-[#FBBF24] text-[11px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{isBn ? 'ডিফল্ট রিসেট' : 'Reset Defaults'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
