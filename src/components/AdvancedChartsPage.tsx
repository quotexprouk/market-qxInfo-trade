import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CandlestickChart as CandlestickIcon,
  Clock,
  Lock,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  AdvancedChartsConfig,
  AssetPair,
  Candle,
  ChartStyle,
  TimeframeKey,
} from '../types/trading';
import { AccountProfileState } from './WorkspacePages';
import { TIMEFRAME_MS } from '../data/chartTools';
import {
  getDeterministicCandlesAtTime,
  getDeterministicClosedCandle,
  getDeterministicLiveSnapshot,
} from '../utils/deterministicMarket';
import { getSyncedUtcNow as getOfficialUtcNow } from '../utils/serverClock';
import { formatTzHm, useSettings } from '../context/SettingsContext';
import { CandlestickChart } from './CandlestickChart';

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
}

const QUICK_TIMEFRAMES: TimeframeKey[] = ['5s', '10s', '15s', '30s', '1m', '2m', '5m', '15m'];

const CHART_STYLE_OPTIONS: Array<{ id: ChartStyle; label: string }> = [
  { id: 'candles', label: 'Candles' },
  { id: 'hollow', label: 'Hollow' },
  { id: 'bars', label: 'Bars' },
  { id: 'area', label: 'Area' },
  { id: 'heiken', label: 'Heiken' },
];

const NOOP = () => {};

function formatMmSs(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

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
}) => {
  const { settings } = useSettings();
  const [lang, setLang] = useState<'en' | 'bn'>('en');
  const isBn = lang === 'bn';

  const advanceCandles = Math.max(1, Math.min(5, Math.round(config.advanceCandles || 2)));
  const [followMainPair, setFollowMainPair] = useState<boolean>(config.syncWithMainPair);
  const [selectedPairId, setSelectedPairId] = useState<string>(mainPair.id);
  const [selectedTf, setSelectedTf] = useState<TimeframeKey>(config.defaultTimeframe || '1m');
  const [selectedStyle, setSelectedStyle] = useState<ChartStyle>(
    config.defaultChartStyle || 'candles'
  );
  const [showOhlcRow, setShowOhlcRow] = useState<boolean>(true);
  const [showCountdownLocal, setShowCountdownLocal] = useState<boolean>(true);
  const [showSignalLocal, setShowSignalLocal] = useState<boolean>(true);

  useEffect(() => {
    setFollowMainPair(config.syncWithMainPair);
  }, [config.syncWithMainPair]);

  useEffect(() => {
    if (!config.allowUserTimeframeChange && !isAdmin) {
      setSelectedTf(config.defaultTimeframe || '1m');
    }
  }, [config.defaultTimeframe, config.allowUserTimeframeChange, isAdmin]);

  useEffect(() => {
    if (!config.allowUserStyleChange && !isAdmin) {
      setSelectedStyle(config.defaultChartStyle || 'candles');
    }
  }, [config.defaultChartStyle, config.allowUserStyleChange, isAdmin]);

  useEffect(() => {
    if (followMainPair || (!config.allowUserPairChange && !isAdmin)) {
      setSelectedPairId(mainPair.id);
    }
  }, [followMainPair, mainPair.id, config.allowUserPairChange, isAdmin]);

  const activePair = useMemo(
    () => allPairs.find((p) => p.id === selectedPairId) ?? mainPair,
    [allPairs, selectedPairId, mainPair]
  );

  const stepMs = TIMEFRAME_MS[selectedTf] ?? 60_000;
  const shiftMs = advanceCandles * stepMs;
  const feedKey = `${activePair.id}|${selectedTf}|${advanceCandles}`;

  // Dedicated smooth live price ref driving CandlestickChart at identical motion to Main Terminal
  const advanceTargetPriceRef = useRef<number>(activePair.basePrice);
  const lastSlotKeyRef = useRef<string>('');
  const [chartState, setChartState] = useState<{
    key: string;
    candles: Candle[];
    liveCandle: Candle;
    displayPrice: number;
    shiftedNowMs: number;
  }>(() => {
    const now = getOfficialUtcNow();
    const shifted = now + shiftMs;
    const hist = getDeterministicCandlesAtTime(activePair, selectedTf, shifted, 360);
    const snap = getDeterministicLiveSnapshot(activePair, selectedTf, shifted);
    advanceTargetPriceRef.current = snap.livePrice;
    lastSlotKeyRef.current = `${feedKey}|${Math.floor(shifted / stepMs)}`;
    return {
      key: feedKey,
      candles: hist,
      liveCandle: snap.candle,
      displayPrice: snap.displayPrice,
      shiftedNowMs: shifted,
    };
  });

  // Synchronously guarantee zero stale candles on pair/timeframe/offset switch
  const activeChartState = useMemo(() => {
    if (chartState.key === feedKey) return chartState;
    const shifted = getOfficialUtcNow() + shiftMs;
    const hist = getDeterministicCandlesAtTime(activePair, selectedTf, shifted, 360);
    const snap = getDeterministicLiveSnapshot(activePair, selectedTf, shifted);
    return {
      key: feedKey,
      candles: hist,
      liveCandle: snap.candle,
      displayPrice: snap.displayPrice,
      shiftedNowMs: shifted,
    };
  }, [chartState, feedKey, activePair, selectedTf, shiftMs]);

  useEffect(() => {
    const shifted = getOfficialUtcNow() + shiftMs;
    const hist = getDeterministicCandlesAtTime(activePair, selectedTf, shifted, 360);
    const snap = getDeterministicLiveSnapshot(activePair, selectedTf, shifted);
    advanceTargetPriceRef.current = snap.livePrice;
    lastSlotKeyRef.current = `${feedKey}|${Math.floor(shifted / stepMs)}`;
    setChartState({
      key: feedKey,
      candles: hist,
      liveCandle: snap.candle,
      displayPrice: snap.displayPrice,
      shiftedNowMs: shifted,
    });
  }, [activePair, selectedTf, advanceCandles, shiftMs, stepMs, feedKey]);

  // Exact high-frequency deterministic quote ticker matching Main Trading Terminal smoothness
  useEffect(() => {
    const timer = window.setInterval(() => {
      const shifted = getOfficialUtcNow() + shiftMs;
      const slot = Math.floor(shifted / stepMs);
      const slotKey = `${feedKey}|${slot}`;
      const snap = getDeterministicLiveSnapshot(activePair, selectedTf, shifted);
      advanceTargetPriceRef.current = snap.livePrice;

      setChartState((prev) => {
        if (prev.key !== feedKey || lastSlotKeyRef.current !== slotKey) {
          lastSlotKeyRef.current = slotKey;
          const prevClosed = snap.prevClosedCandle;
          const baseList =
            prev.key === feedKey
              ? prev.candles
              : getDeterministicCandlesAtTime(activePair, selectedTf, shifted, 360);
          const last = baseList[baseList.length - 1];
          const nextHist =
            prev.key === feedKey && last && last.time === prevClosed.time
              ? [...baseList.slice(0, -1), prevClosed, snap.candle]
              : getDeterministicCandlesAtTime(activePair, selectedTf, shifted, 360);
          const trimmed = nextHist.length > 420 ? nextHist.slice(nextHist.length - 420) : nextHist;
          return {
            key: feedKey,
            candles: trimmed,
            liveCandle: snap.candle,
            displayPrice: snap.displayPrice,
            shiftedNowMs: shifted,
          };
        }
        const nextHist = prev.candles.slice();
        if (nextHist.length > 0 && nextHist[nextHist.length - 1].time === snap.candle.time) {
          nextHist[nextHist.length - 1] = snap.candle;
        } else {
          nextHist.push(snap.candle);
        }
        return {
          key: feedKey,
          candles: nextHist,
          liveCandle: snap.candle,
          displayPrice: snap.displayPrice,
          shiftedNowMs: shifted,
        };
      });
    }, 60);

    return () => window.clearInterval(timer);
  }, [activePair, selectedTf, advanceCandles, shiftMs, stepMs, feedKey]);

  const currentSlot = Math.floor(utcNowMs / stepMs);
  const slotCloseMs = (currentSlot + 1) * stepMs;
  const remainingSec = Math.max(0, (slotCloseMs - utcNowMs) / 1000);
  const shiftedExpiryMs = (Math.floor(activeChartState.shiftedNowMs / stepMs) + 1) * stepMs;

  const mainNowSnap = useMemo(
    () => getDeterministicLiveSnapshot(activePair, selectedTf, utcNowMs),
    [activePair, selectedTf, Math.floor(utcNowMs / 250)]
  );

  const upcomingCandles = useMemo(() => {
    const items: Array<{
      offset: number;
      slot: number;
      candle: Candle;
      isLiveNow: boolean;
      isTarget: boolean;
    }> = [];
    for (let offset = 0; offset <= advanceCandles; offset++) {
      const slot = currentSlot + offset;
      const candle =
        offset === 0
          ? mainNowSnap.candle
          : offset === advanceCandles
          ? activeChartState.liveCandle
          : getDeterministicClosedCandle(activePair, selectedTf, slot);
      items.push({
        offset,
        slot,
        candle,
        isLiveNow: offset === 0,
        isTarget: offset === advanceCandles,
      });
    }
    return items;
  }, [
    activePair,
    selectedTf,
    currentSlot,
    advanceCandles,
    mainNowSnap.candle,
    activeChartState.liveCandle,
  ]);

  const targetClosedCandle = useMemo(
    () => getDeterministicClosedCandle(activePair, selectedTf, currentSlot + advanceCandles),
    [activePair, selectedTf, currentSlot, advanceCandles]
  );

  const targetBody = targetClosedCandle.close - targetClosedCandle.open;
  const targetIsBuy = targetBody >= 0;
  const priceDelta = activeChartState.displayPrice - mainNowSnap.displayPrice;
  const canChangeTf = isAdmin || config.allowUserTimeframeChange;
  const canChangePair = isAdmin || config.allowUserPairChange;
  const canChangeStyle = isAdmin || config.allowUserStyleChange;

  if (!config.enabled && !isAdmin) {
    return (
      <div className="flex-1 bg-[#1C1F2D] flex items-center justify-center p-4 select-none">
        <div className="max-w-[380px] w-full bg-[#212636] border border-[#2E354B] rounded-[12px] p-6 text-center flex flex-col items-center gap-4 shadow-2xl">
          <div className="w-11 h-11 rounded-[10px] bg-[#361D22] border border-[#EC5543]/50 flex items-center justify-center">
            <Lock className="w-5 h-5 text-[#FF9E94]" />
          </div>
          <div>
            <h2 className="text-[16px] font-extrabold text-white">
              {isBn ? 'অ্যাডভান্স চার্ট সাময়িকভাবে বন্ধ আছে' : 'Advanced Charts Paused'}
            </h2>
            <p className="text-[12px] text-[#8E96B0] mt-1 leading-relaxed">
              {isBn
                ? 'অ্যাডমিন বর্তমানে এই পেজটি বন্ধ রেখেছেন। কিছুক্ষণ পর আবার চেষ্টা করুন।'
                : 'This workspace is temporarily paused by Admin.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onBackToTrade}
            className="h-[38px] px-5 rounded-[8px] bg-[#0077CC] hover:bg-[#0095FF] text-white text-[12.5px] font-bold inline-flex items-center gap-2 cursor-pointer transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{isBn ? 'টার্মিনালে ফিরুন' : 'Back to Chart'}</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 bg-[#181B27] overflow-y-auto dark-scroll select-none">
      <div className="max-w-[1180px] mx-auto px-3 sm:px-4 pt-3 pb-10 flex flex-col gap-3">
        {/* Clean Minimal Single-Row Top Header */}
        <header className="h-[48px] px-3 rounded-[10px] bg-[#212636] border border-[#2C3348] flex items-center justify-between gap-2">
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
              src="/assets/aistudio/quotex-white-logo-transparent_3de1cf84.png"
              alt="QUOTEX PRO"
              className="w-[20px] h-[20px] object-contain shrink-0 theme-invert-icon"
            />
            <span className="text-[13.5px] sm:text-[14.5px] font-extrabold tracking-[0.04em] text-white truncate">
              QUOTEX PRO
            </span>
            <span className="px-1.5 py-[2px] rounded-[4px] bg-[#0077CC]/22 border border-[#0095FF]/45 text-[#7AC7FF] text-[10px] font-extrabold font-mono-num shrink-0">
              +{advanceCandles}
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

        {/* Main Content: Mobile-first single stack, balanced 2-column on desktop */}
        <div className="grid grid-cols-1 lg:grid-cols-[1.5fr_0.82fr] gap-3 items-start">
          {/* Top/Left Chart Card */}
          <div className="bg-[#212636] border border-[#2C3348] rounded-[10px] overflow-hidden flex flex-col">
            {/* Compact Single-Row Chart Bar */}
            <div className="h-[46px] px-3 bg-[#1B2030] border-b border-[#2A3147] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <img
                  src={activePair.icon}
                  alt={activePair.symbol}
                  className="w-[20px] h-[16px] object-contain shrink-0"
                />
                <span className="text-[13px] font-extrabold text-white truncate">
                  {activePair.symbol}
                </span>
                <span className="text-[10px] font-extrabold text-[#2CE07F] tabular-nums shrink-0">
                  {activePair.payout}%
                </span>
                <span className="px-1.5 py-[1px] rounded-[4px] bg-[#252D43] text-[#9BB6E6] text-[10px] font-bold uppercase shrink-0">
                  {selectedTf}
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span
                  className={`text-[13px] font-extrabold font-mono-num tabular-nums ${
                    activeChartState.liveCandle.close >= activeChartState.liveCandle.open
                      ? 'text-[#2CE07F]'
                      : 'text-[#FF8C82]'
                  }`}
                >
                  {activeChartState.displayPrice.toFixed(activePair.decimals)}
                </span>
                {config.showCandleCountdown && showCountdownLocal && (
                  <span className="h-[26px] px-2 rounded-[5px] bg-[#141824] border border-[#2C344D] inline-flex items-center gap-1 text-[11px] font-extrabold text-white font-mono-num tabular-nums">
                    <Clock className="w-3 h-3 text-[#0095FF]" />
                    {formatMmSs(remainingSec)}
                  </span>
                )}
              </div>
            </div>

            {/* Clean Embedded Live Advance Chart (no Beginning/End of trade labels or lines) */}
            <div className="relative h-[285px] sm:h-[340px] lg:h-[400px] w-full flex bg-[#1C1F2D]">
              <CandlestickChart
                key={`${feedKey}:${selectedStyle}`}
                accountMode="live"
                pair={activePair}
                allPairs={allPairs}
                currencySymbol={currencySymbol}
                candles={activeChartState.candles}
                liveCandle={activeChartState.liveCandle}
                displayPrice={activeChartState.displayPrice}
                utcNowMs={activeChartState.shiftedNowMs}
                expiryTimestampMs={shiftedExpiryMs}
                timeframe={selectedTf}
                chartStyle={selectedStyle}
                drawingTool="none"
                drawings={[]}
                indicatorsList={[]}
                selectedDrawingId={null}
                selectedIndicatorId={null}
                drawingsPanelOpen={false}
                indicatorsPanelOpen={false}
                placementRequest={null}
                activeTrades={[]}
                mobileTradesCount={0}
                onChangeTimeframe={(tf) => canChangeTf && setSelectedTf(tf)}
                onChangeChartStyle={(st) => canChangeStyle && setSelectedStyle(st)}
                onSelectDrawingTool={NOOP}
                onAddDrawing={NOOP}
                onUpdateDrawing={NOOP}
                onDeleteDrawing={NOOP}
                onCloneDrawing={NOOP}
                onSelectDrawing={NOOP}
                onUpdateIndicator={NOOP}
                onDeleteIndicator={NOOP}
                onCloneIndicator={NOOP}
                onSelectIndicator={NOOP}
                onToggleDrawingsPanel={NOOP}
                onToggleIndicatorsPanel={NOOP}
                onOpenPairInfo={NOOP}
                onAddAlert={NOOP}
                onOpenMobileOrders={NOOP}
                onOpenTrader2026={NOOP}
                liveTargetPriceRef={advanceTargetPriceRef}
                embeddedPreview
              />
            </div>

            {/* Full-width slim blue Open in Chart button */}
            {onOpenInMainChart && (
              <button
                type="button"
                onClick={() => onOpenInMainChart(selectedStyle)}
                className="w-full h-[38px] bg-[#0077CC] hover:bg-[#0095FF] active:bg-[#0068B5] border-t border-[#44B3FF]/40 text-white text-[12.5px] font-extrabold tracking-[0.02em] flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <CandlestickIcon className="w-3.5 h-3.5 shrink-0" />
                <span>{isOpenOnMainChart ? 'Open in Chart (Active)' : 'Open in Chart'}</span>
              </button>
            )}
          </div>

          {/* Clean Settings Card (Mobile-friendly stacked layout) */}
          <div className="bg-[#212636] border border-[#2C3348] rounded-[10px] p-3.5 flex flex-col gap-3.5">
            {/* Signal + Price Comparison */}
            {(config.showSignalPreview && showSignalLocal) || config.showLiveComparison ? (
              <div className="flex flex-col gap-2">
                {config.showSignalPreview && showSignalLocal && (
                  <div
                    className={`px-3 py-2.5 rounded-[8px] border flex items-center justify-between gap-2 ${
                      targetIsBuy
                        ? 'bg-[#0FAF59]/10 border-[#0FAF59]/40'
                        : 'bg-[#EC5543]/10 border-[#EC5543]/40'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {targetIsBuy ? (
                        <TrendingUp className="w-5 h-5 text-[#2CE07F] shrink-0" />
                      ) : (
                        <TrendingDown className="w-5 h-5 text-[#FF8C82] shrink-0" />
                      )}
                      <div className="min-w-0 leading-tight">
                        <div className="text-[10px] font-semibold text-[#9EA8C2]">
                          +{advanceCandles} Candle ({formatTzHm(targetClosedCandle.time, settings.timezoneOffsetMin)})
                        </div>
                        <div
                          className={`text-[13.5px] font-extrabold ${
                            targetIsBuy ? 'text-[#2CE07F]' : 'text-[#FF8C82]'
                          }`}
                        >
                          {targetIsBuy ? 'BUY / UP' : 'SELL / DOWN'}
                        </div>
                      </div>
                    </div>
                    <span className="text-[11.5px] font-bold text-white font-mono-num tabular-nums">
                      {targetBody >= 0 ? '+' : ''}
                      {targetBody.toFixed(activePair.decimals)}
                    </span>
                  </div>
                )}

                {config.showLiveComparison && (
                  <div className="grid grid-cols-2 gap-2">
                    <div className="px-3 py-2 rounded-[7px] bg-[#181C29] border border-[#2A3147]">
                      <div className="text-[10px] font-semibold text-[#8E96B0]">Main (0)</div>
                      <div className="text-[12.5px] font-extrabold text-white font-mono-num tabular-nums mt-0.5">
                        {mainNowSnap.displayPrice.toFixed(activePair.decimals)}
                      </div>
                    </div>
                    <div className="px-3 py-2 rounded-[7px] bg-[#181C29] border border-[#0077CC]/50">
                      <div className="text-[10px] font-semibold text-[#7AC7FF]">
                        Advance (+{advanceCandles})
                      </div>
                      <div className="text-[12.5px] font-extrabold text-white font-mono-num tabular-nums mt-0.5">
                        {activeChartState.displayPrice.toFixed(activePair.decimals)}
                        <span className="ml-1.5 text-[10px] font-semibold text-[#8E96B0]">
                          {priceDelta >= 0 ? '+' : ''}
                          {priceDelta.toFixed(activePair.decimals)}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ) : null}

            {/* Market Pair */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-[#A8B1C9]">
                  {isBn ? 'মার্কেট পেয়ার' : 'Market Pair'}
                </span>
                {canChangePair && (
                  <button
                    type="button"
                    onClick={() => setFollowMainPair((v) => !v)}
                    className={`text-[10px] font-bold px-2 py-[2px] rounded-[4px] border cursor-pointer transition-colors ${
                      followMainPair
                        ? 'bg-[#0FAF59]/15 border-[#0FAF59]/45 text-[#49EA8F]'
                        : 'bg-[#181C29] border-[#2E364D] text-[#9BA3BC]'
                    }`}
                  >
                    {followMainPair ? 'Auto Sync' : 'Manual'}
                  </button>
                )}
              </div>
              <select
                value={selectedPairId}
                disabled={!canChangePair}
                onChange={(e) => {
                  setFollowMainPair(false);
                  setSelectedPairId(e.target.value);
                }}
                className="h-[38px] px-3 rounded-[7px] bg-[#181C29] border border-[#2C344C] text-[12.5px] font-bold text-white focus:outline-none focus:border-[#0095FF] disabled:opacity-60"
              >
                {allPairs.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.symbol} ({p.payout}%)
                  </option>
                ))}
              </select>
            </div>

            {/* Timeframe */}
            <div className="flex flex-col gap-1.5">
              <span className="text-[11px] font-bold text-[#A8B1C9]">
                {isBn ? 'টাইমফ্রেম' : 'Timeframe'}
              </span>
              <div className="grid grid-cols-4 gap-1.5">
                {QUICK_TIMEFRAMES.map((tf) => {
                  const active = selectedTf === tf;
                  return (
                    <button
                      key={tf}
                      type="button"
                      disabled={!canChangeTf}
                      onClick={() => setSelectedTf(tf)}
                      className={`h-[32px] rounded-[6px] border text-[11px] font-extrabold cursor-pointer transition-colors disabled:opacity-55 ${
                        active
                          ? 'bg-[#0077CC] border-[#38ADFF] text-white'
                          : 'bg-[#181C29] hover:bg-[#23293C] border-[#2A3147] text-[#B8C0D6]'
                      }`}
                    >
                      {tf}
                    </button>
                  );
                })}
              </div>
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
                      disabled={!canChangeStyle}
                      onClick={() => setSelectedStyle(st.id)}
                      className={`h-[30px] px-1 rounded-[6px] border text-[10px] font-bold cursor-pointer transition-colors disabled:opacity-55 truncate ${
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

            {/* Simple Display Toggles */}
            <div className="pt-2.5 border-t border-[#2A3147] grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => setShowOhlcRow((v) => !v)}
                className={`h-[30px] rounded-[6px] border text-[10.5px] font-bold cursor-pointer transition-colors ${
                  showOhlcRow
                    ? 'bg-[#1E2E42] border-[#0095FF]/55 text-[#8DD0FF]'
                    : 'bg-[#181C29] border-[#2A3147] text-[#8E96B0]'
                }`}
              >
                OHLC
              </button>
              <button
                type="button"
                onClick={() => setShowCountdownLocal((v) => !v)}
                className={`h-[30px] rounded-[6px] border text-[10.5px] font-bold cursor-pointer transition-colors ${
                  showCountdownLocal
                    ? 'bg-[#1E2E42] border-[#0095FF]/55 text-[#8DD0FF]'
                    : 'bg-[#181C29] border-[#2A3147] text-[#8E96B0]'
                }`}
              >
                Timer
              </button>
              <button
                type="button"
                onClick={() => setShowSignalLocal((v) => !v)}
                className={`h-[30px] rounded-[6px] border text-[10.5px] font-bold cursor-pointer transition-colors ${
                  showSignalLocal
                    ? 'bg-[#1E2E42] border-[#0095FF]/55 text-[#8DD0FF]'
                    : 'bg-[#181C29] border-[#2A3147] text-[#8E96B0]'
                }`}
              >
                Signal
              </button>
            </div>
          </div>
        </div>

        {/* Clean Candle Timeline (Mobile-friendly responsive cards) */}
        {showOhlcRow && (
          <div className="bg-[#212636] border border-[#2C3348] rounded-[10px] p-3.5 flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[12.5px] font-extrabold text-white">
                {isBn
                  ? `ক্যান্ডেল টাইমলাইন (0 → +${advanceCandles})`
                  : `Candle Timeline (0 → +${advanceCandles})`}
              </h3>
              <span className="text-[10.5px] text-[#8E96B0] font-semibold">
                {activePair.symbol}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {upcomingCandles.map((item) => {
                const isBull = item.candle.close >= item.candle.open;
                return (
                  <div
                    key={item.slot}
                    className={`p-3 rounded-[8px] border flex flex-col gap-1.5 ${
                      item.isTarget
                        ? 'bg-[#14253B]/75 border-[#0095FF]/55'
                        : 'bg-[#181C29] border-[#2A3147]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-extrabold text-white">
                        {item.isLiveNow
                          ? 'Main (0)'
                          : item.isTarget
                          ? `Advance (+${item.offset})`
                          : `Next (+${item.offset})`}
                        <span className="ml-1.5 text-[10px] font-normal text-[#8E96B0] tabular-nums">
                          {formatTzHm(item.candle.time, settings.timezoneOffsetMin)}
                        </span>
                      </span>
                      <span
                        className={`text-[10px] font-extrabold ${
                          isBull ? 'text-[#2CE07F]' : 'text-[#FF8C82]'
                        }`}
                      >
                        {isBull ? 'UP' : 'DOWN'}
                      </span>
                    </div>

                    <div className="grid grid-cols-4 gap-1.5 text-[10.5px] font-mono-num tabular-nums pt-1 border-t border-[#2A3147]/80">
                      <div>
                        <span className="text-[#7E87A3] block text-[9px]">O</span>
                        <span className="text-white font-semibold">
                          {item.candle.open.toFixed(activePair.decimals)}
                        </span>
                      </div>
                      <div>
                        <span className="text-[#7E87A3] block text-[9px]">H</span>
                        <span className="text-[#49EA8F] font-semibold">
                          {item.candle.high.toFixed(activePair.decimals)}
                        </span>
                      </div>
                      <div>
                        <span className="text-[#7E87A3] block text-[9px]">L</span>
                        <span className="text-[#FF9E94] font-semibold">
                          {item.candle.low.toFixed(activePair.decimals)}
                        </span>
                      </div>
                      <div>
                        <span className="text-[#7E87A3] block text-[9px]">C</span>
                        <span className="text-white font-semibold">
                          {item.candle.close.toFixed(activePair.decimals)}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
