import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { GripHorizontal, X } from 'lucide-react';
import { AssetPair, Candle, ChartStyle, TimeframeKey } from '../types/trading';
import { TIMEFRAME_MS } from '../data/chartTools';
import {
  getDeterministicCandlesAtTime,
  getDeterministicLiveSnapshot,
} from '../utils/deterministicMarket';
import { getSyncedUtcNow } from '../utils/serverClock';
import { CandlestickChart } from './CandlestickChart';

interface MiniAdvanceChartOverlayProps {
  pair: AssetPair;
  allPairs: AssetPair[];
  currencySymbol: string;
  timeframe: TimeframeKey;
  chartStyle: ChartStyle;
  advanceCandles: number;
  utcNowMs: number;
  onClose: () => void;
}

const NOOP = () => {};
const POS_STORAGE_KEY = 'qx_mini_advance_chart_pos_v2';

interface MiniFeedState {
  key: string;
  shiftedNowMs: number;
  candles: Candle[];
  liveCandle: Candle;
  displayPrice: number;
}

interface OverlayPos {
  x: number;
  y: number;
}

function buildFeedSnapshot(
  pair: AssetPair,
  timeframe: TimeframeKey,
  safeOffset: number,
  stepMs: number
): MiniFeedState {
  const shiftedNow = getSyncedUtcNow() + safeOffset * stepMs;
  const candles = getDeterministicCandlesAtTime(pair, timeframe, shiftedNow, 260);
  const snap = getDeterministicLiveSnapshot(pair, timeframe, shiftedNow);
  return {
    key: `${pair.id}|${timeframe}|${safeOffset}`,
    shiftedNowMs: shiftedNow,
    candles,
    liveCandle: snap.candle,
    displayPrice: snap.displayPrice,
  };
}

export const MiniAdvanceChartOverlay: React.FC<MiniAdvanceChartOverlayProps> = ({
  pair,
  allPairs,
  currencySymbol,
  timeframe,
  chartStyle,
  advanceCandles,
  utcNowMs,
  onClose,
}) => {
  const safeOffset = Math.max(1, Math.min(5, Math.round(Number(advanceCandles) || 2)));
  const stepMs = TIMEFRAME_MS[timeframe] ?? 60_000;
  const advanceShiftMs = safeOffset * stepMs;
  const feedKey = `${pair.id}|${timeframe}|${safeOffset}`;

  const rootRef = useRef<HTMLDivElement>(null);
  const advanceTargetPriceRef = useRef<number>(pair.basePrice);
  const lastSlotKeyRef = useRef<string>('');
  const dragStateRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const [pos, setPos] = useState<OverlayPos | null>(() => {
    try {
      const raw = window.localStorage.getItem(POS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<OverlayPos>;
        if (typeof parsed.x === 'number' && typeof parsed.y === 'number') {
          return { x: parsed.x, y: parsed.y };
        }
      }
    } catch {
      // ignore invalid stored position
    }
    return null;
  });

  const [feedState, setFeedState] = useState<MiniFeedState>(() => {
    const initial = buildFeedSnapshot(pair, timeframe, safeOffset, stepMs);
    const snap = getDeterministicLiveSnapshot(pair, timeframe, initial.shiftedNowMs);
    advanceTargetPriceRef.current = snap.livePrice;
    lastSlotKeyRef.current = `${feedKey}|${Math.floor(initial.shiftedNowMs / stepMs)}`;
    return initial;
  });

  // Synchronously guarantee we never render a single frame of stale market data when pair/timeframe changes
  const activeFeed =
    feedState.key === feedKey ? feedState : buildFeedSnapshot(pair, timeframe, safeOffset, stepMs);

  // Clamp saved/current position within the full browser viewport on mount & resize
  useEffect(() => {
    const clampToViewport = () => {
      const el = rootRef.current;
      if (!el) return;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const ew = el.offsetWidth;
      const eh = el.offsetHeight;
      if (vw <= 0 || vh <= 0 || ew <= 0 || eh <= 0) return;

      setPos((prev) => {
        if (!prev) return null;
        const maxX = Math.max(0, vw - ew);
        const maxY = Math.max(0, vh - eh);
        const nx = Math.max(0, Math.min(maxX, prev.x));
        const ny = Math.max(0, Math.min(maxY, prev.y));
        if (nx === prev.x && ny === prev.y) return prev;
        return { x: nx, y: ny };
      });
    };

    clampToViewport();
    window.addEventListener('resize', clampToViewport);
    return () => window.removeEventListener('resize', clampToViewport);
  }, []);

  // Exact deterministic history rebuild on pair, timeframe, or offset change
  useEffect(() => {
    const shifted = getSyncedUtcNow() + advanceShiftMs;
    const hist = getDeterministicCandlesAtTime(pair, timeframe, shifted, 260);
    const snap = getDeterministicLiveSnapshot(pair, timeframe, shifted);
    advanceTargetPriceRef.current = snap.livePrice;
    lastSlotKeyRef.current = `${feedKey}|${Math.floor(shifted / stepMs)}`;
    setFeedState({
      key: feedKey,
      shiftedNowMs: shifted,
      candles: hist,
      liveCandle: snap.candle,
      displayPrice: snap.displayPrice,
    });
  }, [pair, timeframe, safeOffset, advanceShiftMs, stepMs, feedKey]);

  // High-frequency live feed driving snap.livePrice identically to the Main Trading Chart
  useEffect(() => {
    const timer = window.setInterval(() => {
      const shifted = getSyncedUtcNow() + advanceShiftMs;
      const slot = Math.floor(shifted / stepMs);
      const slotKey = `${feedKey}|${slot}`;
      const snap = getDeterministicLiveSnapshot(pair, timeframe, shifted);
      advanceTargetPriceRef.current = snap.livePrice;

      setFeedState((prev) => {
        if (prev.key !== feedKey || lastSlotKeyRef.current !== slotKey) {
          lastSlotKeyRef.current = slotKey;
          const prevClosed = snap.prevClosedCandle;
          const baseList =
            prev.key === feedKey ? prev.candles : getDeterministicCandlesAtTime(pair, timeframe, shifted, 260);
          const last = baseList[baseList.length - 1];
          const nextHist =
            prev.key === feedKey && last && last.time === prevClosed.time
              ? [...baseList.slice(0, -1), prevClosed, snap.candle]
              : getDeterministicCandlesAtTime(pair, timeframe, shifted, 260);
          const trimmed = nextHist.length > 320 ? nextHist.slice(nextHist.length - 320) : nextHist;
          return {
            key: feedKey,
            shiftedNowMs: shifted,
            candles: trimmed,
            liveCandle: snap.candle,
            displayPrice: snap.displayPrice,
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
          shiftedNowMs: shifted,
          candles: nextHist,
          liveCandle: snap.candle,
          displayPrice: snap.displayPrice,
        };
      });
    }, 60);

    return () => window.clearInterval(timer);
  }, [pair, timeframe, advanceShiftMs, stepMs, feedKey]);

  const handleDragStart = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    const el = rootRef.current;
    if (!el) return;

    const elRect = el.getBoundingClientRect();
    dragStateRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origX: elRect.left,
      origY: elRect.top,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
    e.stopPropagation();
  };

  const handleDragMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragStateRef.current;
    if (!st || st.pointerId !== e.pointerId) return;
    const el = rootRef.current;
    if (!el) return;

    const dx = e.clientX - st.startX;
    const dy = e.clientY - st.startY;
    const maxX = Math.max(0, window.innerWidth - el.offsetWidth);
    const maxY = Math.max(0, window.innerHeight - el.offsetHeight);
    const nx = Math.max(0, Math.min(maxX, Math.round(st.origX + dx)));
    const ny = Math.max(0, Math.min(maxY, Math.round(st.origY + dy)));
    setPos({ x: nx, y: ny });
    e.stopPropagation();
  };

  const handleDragEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragStateRef.current;
    if (!st || st.pointerId !== e.pointerId) return;
    dragStateRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setPos((current) => {
      if (current) {
        try {
          window.localStorage.setItem(POS_STORAGE_KEY, JSON.stringify(current));
        } catch {
          // ignore storage errors
        }
      }
      return current;
    });
    e.stopPropagation();
  };

  const shiftedExpiryMs = (Math.floor(activeFeed.shiftedNowMs / stepMs) + 1) * stepMs;

  const overlayContent = (
    <div
      ref={rootRef}
      style={
        pos
          ? { left: `${pos.x}px`, top: `${pos.y}px` }
          : undefined
      }
      className={`fixed ${
        pos ? '' : 'top-[52px] right-[10px] md:top-[122px] md:right-[294px]'
      } w-[252px] h-[176px] sm:w-[310px] sm:h-[205px] md:w-[376px] md:h-[236px] lg:w-[416px] lg:h-[256px] z-[85] rounded-[10px] border border-[#343E59] bg-[#1C1F2D] shadow-[0_18px_46px_rgba(0,0,0,0.68)] overflow-hidden flex flex-col select-none`}
      aria-label="Advance chart preview"
    >
      {/* Ultra-minimal draggable top handle (NO settings, NO clutter) */}
      <div
        onPointerDown={handleDragStart}
        onPointerMove={handleDragMove}
        onPointerUp={handleDragEnd}
        onPointerCancel={handleDragEnd}
        className="shrink-0 h-[26px] px-2 bg-[#161A26] border-b border-[#293148] flex items-center justify-between gap-2 cursor-grab active:cursor-grabbing touch-none"
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <GripHorizontal className="w-3.5 h-3.5 text-[#66718F] shrink-0" />
          <span className="text-[10.5px] font-extrabold text-[#7AC7FF] tracking-[0.02em] font-mono-num tabular-nums truncate">
            +{safeOffset} {pair.symbol}
          </span>
          <span className="text-[9.5px] font-bold text-[#7F89A5] uppercase shrink-0">
            {timeframe}
          </span>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onClose();
          }}
          aria-label="Close advance chart"
          title="Close"
          className="w-[18px] h-[18px] rounded-[4px] bg-[#23293A] hover:bg-[#DE4A3F] text-[#B8C2DC] hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
        >
          <X className="w-3 h-3 stroke-[2.5]" />
        </button>
      </div>

      {/* Clean mini Advance Chart canvas (centered live candle, exact smooth movement, manual pan/zoom inside) */}
      <div className="relative flex-1 min-h-0 w-full flex bg-[#1C1F2D]">
        <CandlestickChart
          key={`${feedKey}:${chartStyle}`}
          accountMode="live"
          pair={pair}
          allPairs={allPairs}
          currencySymbol={currencySymbol}
          candles={activeFeed.candles}
          liveCandle={activeFeed.liveCandle}
          displayPrice={activeFeed.displayPrice}
          utcNowMs={utcNowMs + advanceShiftMs}
          expiryTimestampMs={shiftedExpiryMs}
          timeframe={timeframe}
          chartStyle={chartStyle}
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
          onChangeTimeframe={NOOP}
          onChangeChartStyle={NOOP}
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
          cleanMiniMode
        />
      </div>
    </div>
  );

  if (typeof document === 'undefined') return null;
  return createPortal(overlayContent, document.body);
};
