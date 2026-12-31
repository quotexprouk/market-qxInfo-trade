import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Activity,
  Code2,
  EyeOff,
  Info,
  Maximize2,
  Minus,
  Plus,
  RotateCcw,
  Settings,
  SlidersHorizontal,
  User,
} from 'lucide-react';
import { AssetPair, Candle, ChartStyle, TimeframeKey } from '../types/trading';
import { TIMEFRAME_MS } from '../data/chartTools';
import {
  getDeterministicCandlesAtTime,
  getDeterministicLiveSnapshot,
} from '../utils/deterministicMarket';
import { getSyncedUtcNow } from '../utils/serverClock';
import {
  ADVANCE_OVERLAY_POS_KEY,
  ADVANCE_OVERLAY_RESET_POS_EVENT,
  AdvanceOverlaySettings,
  DEFAULT_ADVANCE_OVERLAY_SETTINGS,
  OverlaySizePreset,
  loadAdvanceOverlaySettings,
  resetAdvanceOverlayPosition,
  saveAdvanceOverlaySettings,
  subscribeAdvanceOverlaySettings,
} from '../utils/advanceOverlaySettings';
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
  onOpenControlSettings?: () => void;
  userLabel?: string;
  embedded?: boolean;
  controlledActive?: boolean;
  onControlledActiveChange?: (active: boolean) => void;
}

type OverlayTab = 'activated' | 'stopped' | 'feature' | 'livedata' | 'controls';

const NOOP = () => {};
const POS_STORAGE_KEY = ADVANCE_OVERLAY_POS_KEY;

const BASE_DIMS: Record<OverlaySizePreset, { w: number; h: number }> = {
  compact: { w: 280, h: 382 },
  standard: { w: 316, h: 432 },
  large: { w: 356, h: 486 },
};

const SIZE_ORDER: OverlaySizePreset[] = ['compact', 'standard', 'large'];
const SCALE_MIN = 60;
const SCALE_MAX = 140;
const SCALE_STEP = 5;
const LOGO_ICON_SRC = '/assets/aistudio/quotex-io-logo-png_seeklogo-431725__1__3f24d552.png';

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

function getActiveFullscreenRoot(): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  const doc = document as Document & {
    webkitFullscreenElement?: Element | null;
    mozFullScreenElement?: Element | null;
    msFullscreenElement?: Element | null;
  };
  const fsEl =
    document.fullscreenElement ??
    doc.webkitFullscreenElement ??
    doc.mozFullScreenElement ??
    doc.msFullscreenElement ??
    null;
  return fsEl instanceof HTMLElement ? fsEl : document.body;
}

function getViewportBounds(): { w: number; h: number } {
  if (typeof window === 'undefined') return { w: 1280, h: 720 };
  const vv = window.visualViewport;
  return {
    w: Math.max(1, Math.round(vv?.width || window.innerWidth)),
    h: Math.max(1, Math.round(vv?.height || window.innerHeight)),
  };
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
  onOpenControlSettings,
  userLabel,
  embedded = false,
  controlledActive,
  onControlledActiveChange,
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
    moved: boolean;
  } | null>(null);

  const [portalTarget, setPortalTarget] = useState<HTMLElement | null>(() =>
    getActiveFullscreenRoot()
  );
  const [overlayCfg, setOverlayCfg] = useState<AdvanceOverlaySettings>(() =>
    loadAdvanceOverlaySettings()
  );
  const [activeTab, setActiveTab] = useState<OverlayTab>('activated');
  const [internalActivated, setInternalActivated] = useState<boolean>(true);
  const isActivated = typeof controlledActive === 'boolean' ? controlledActive : internalActivated;
  const setIsActivatedSafe = (next: boolean) => {
    if (onControlledActiveChange) onControlledActiveChange(next);
    setInternalActivated(next);
  };
  const [isCollapsed, setIsCollapsed] = useState<boolean>(false);
  const [isFullScreenMode, setIsFullScreenMode] = useState<boolean>(false);
  const prevTickPriceRef = useRef<number>(pair.basePrice);
  const tickDecayRef = useRef<number | null>(null);
  const [tickEffect, setTickEffect] = useState<{ dir: 'up' | 'down' | 'flat'; active: boolean }>({
    dir: 'flat',
    active: false,
  });

  useEffect(() => {
    return () => {
      if (tickDecayRef.current !== null) {
        window.clearTimeout(tickDecayRef.current);
      }
    };
  }, []);

  // Keep overlay mounted inside the active fullscreen top-layer on every browser & device
  useEffect(() => {
    const syncTarget = () => {
      setPortalTarget(getActiveFullscreenRoot());
    };
    syncTarget();
    document.addEventListener('fullscreenchange', syncTarget);
    document.addEventListener('webkitfullscreenchange', syncTarget);
    document.addEventListener('mozfullscreenchange', syncTarget);
    document.addEventListener('MSFullscreenChange', syncTarget);
    return () => {
      document.removeEventListener('fullscreenchange', syncTarget);
      document.removeEventListener('webkitfullscreenchange', syncTarget);
      document.removeEventListener('mozfullscreenchange', syncTarget);
      document.removeEventListener('MSFullscreenChange', syncTarget);
    };
  }, []);

  useEffect(() => {
    const unsub = subscribeAdvanceOverlaySettings((next) => setOverlayCfg(next));
    const onResetPos = () => setPos(null);
    window.addEventListener(ADVANCE_OVERLAY_RESET_POS_EVENT, onResetPos);
    return () => {
      unsub();
      window.removeEventListener(ADVANCE_OVERLAY_RESET_POS_EVENT, onResetPos);
    };
  }, []);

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

  // Synchronously guarantee we never render stale pair data when broker pair changes
  const activeFeed =
    feedState.key === feedKey ? feedState : buildFeedSnapshot(pair, timeframe, safeOffset, stepMs);

  // Drive top-left red/yellow/green dot glowing pulses directly from live candle price ticks
  useEffect(() => {
    const cur = activeFeed.displayPrice;
    if (!Number.isFinite(cur) || !isActivated) return;
    const prev = prevTickPriceRef.current;
    if (cur === prev) return;
    prevTickPriceRef.current = cur;
    const dir: 'up' | 'down' | 'flat' = cur > prev ? 'up' : cur < prev ? 'down' : 'flat';
    setTickEffect({ dir, active: true });
    if (tickDecayRef.current !== null) {
      window.clearTimeout(tickDecayRef.current);
    }
    tickDecayRef.current = window.setTimeout(() => {
      setTickEffect((st) => ({ ...st, active: false }));
    }, 260);
  }, [activeFeed.displayPrice, isActivated]);

  // Clamp saved/current position across fullscreen, half-screen, orientation, and mobile viewport changes
  useEffect(() => {
    const clampToViewport = () => {
      if (embedded || isFullScreenMode) return;
      const el = rootRef.current;
      if (!el) return;
      const { w: vw, h: vh } = getViewportBounds();
      const ew = el.offsetWidth;
      const eh = el.offsetHeight;
      if (ew <= 0 || eh <= 0) return;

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

    const rafId = window.requestAnimationFrame(clampToViewport);
    window.addEventListener('resize', clampToViewport);
    window.addEventListener('orientationchange', clampToViewport);
    document.addEventListener('fullscreenchange', clampToViewport);
    document.addEventListener('webkitfullscreenchange', clampToViewport);
    const vv = window.visualViewport;
    if (vv) vv.addEventListener('resize', clampToViewport);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', clampToViewport);
      window.removeEventListener('orientationchange', clampToViewport);
      document.removeEventListener('fullscreenchange', clampToViewport);
      document.removeEventListener('webkitfullscreenchange', clampToViewport);
      if (vv) vv.removeEventListener('resize', clampToViewport);
    };
  }, [
    overlayCfg.overlaySize,
    overlayCfg.overlayScalePct,
    overlayCfg.hiddenToLogo,
    isCollapsed,
    isFullScreenMode,
    embedded,
    portalTarget,
  ]);

  // Exact deterministic history rebuild on broker pair, timeframe, or offset change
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
    if (!isActivated) return;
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
            prev.key === feedKey
              ? prev.candles
              : getDeterministicCandlesAtTime(pair, timeframe, shifted, 260);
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
  }, [pair, timeframe, advanceShiftMs, stepMs, feedKey, isActivated]);

  const liveMetrics = useMemo(() => {
    const slice = activeFeed.candles.slice(-10);
    let buyCount = 0;
    let sellCount = 0;
    let minLow = Infinity;
    let maxHigh = -Infinity;
    for (const c of slice) {
      if (c.close >= c.open) buyCount += 1;
      else sellCount += 1;
      if (c.low < minLow) minLow = c.low;
      if (c.high > maxHigh) maxHigh = c.high;
    }
    const total = Math.max(1, buyCount + sellCount);
    const buyPct = Math.round((buyCount / total) * 100);
    const sellPct = 100 - buyPct;
    const bias = buyCount > sellCount ? 'BUY' : sellCount > buyCount ? 'SELL' : 'NEUTRAL';
    const spread =
      Number.isFinite(maxHigh) && Number.isFinite(minLow) ? Math.max(0, maxHigh - minLow) : 0;
    const lastIsBuy = activeFeed.liveCandle.close >= activeFeed.liveCandle.open;
    return { buyCount, sellCount, buyPct, sellPct, bias, spread, lastIsBuy };
  }, [activeFeed.candles, activeFeed.liveCandle]);

  const updateOverlay = (patch: Partial<AdvanceOverlaySettings>) => {
    const saved = saveAdvanceOverlaySettings({ ...overlayCfg, ...patch });
    setOverlayCfg(saved);
  };

  const handleDragStart = (e: React.PointerEvent<HTMLDivElement>) => {
    if (embedded || isFullScreenMode) return;
    if ((e.target as HTMLElement).closest('button, input')) return;
    const el = rootRef.current;
    if (!el) return;

    const elRect = el.getBoundingClientRect();
    dragStateRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origX: elRect.left,
      origY: elRect.top,
      moved: false,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
    e.stopPropagation();
  };

  const handleDragMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragStateRef.current;
    if (!st || st.pointerId !== e.pointerId) return;
    const el = rootRef.current;
    if (!el) return;

    const { w: vw, h: vh } = getViewportBounds();
    const dx = e.clientX - st.startX;
    const dy = e.clientY - st.startY;
    if (Math.hypot(dx, dy) > 5) st.moved = true;
    const maxX = Math.max(0, vw - el.offsetWidth);
    const maxY = Math.max(0, vh - el.offsetHeight);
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

  const handleCycleSize = () => {
    const idx = SIZE_ORDER.indexOf(overlayCfg.overlaySize);
    const nextSize = SIZE_ORDER[(idx + 1) % SIZE_ORDER.length];
    updateOverlay({ overlaySize: nextSize });
  };

  const handleToggleActive = () => {
    const next = !isActivated;
    setIsActivatedSafe(next);
    setActiveTab(next ? 'activated' : 'stopped');
  };

  const shiftedExpiryMs = (Math.floor(activeFeed.shiftedNowMs / stepMs) + 1) * stepMs;
  const remainingSec = Math.max(0, Math.ceil((shiftedExpiryMs - activeFeed.shiftedNowMs) / 1000));
  const countdownStr = `${String(Math.floor(remainingSec / 60)).padStart(2, '0')}:${String(
    remainingSec % 60
  ).padStart(2, '0')}`;

  const handleLogoPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragStateRef.current;
    if (!st || st.pointerId !== e.pointerId) return;
    const wasTap = !st.moved;
    handleDragEnd(e);
    if (wasTap) {
      updateOverlay({ hiddenToLogo: false });
      setActiveTab('activated');
    }
  };

  const handleScaleChange = (nextPct: number) => {
    const clamped = Math.max(SCALE_MIN, Math.min(SCALE_MAX, Math.round(nextPct)));
    updateOverlay({ overlayScalePct: clamped });
  };

  const baseDims = BASE_DIMS[overlayCfg.overlaySize] || BASE_DIMS.standard;
  const scaleFactor = Math.max(SCALE_MIN, Math.min(SCALE_MAX, overlayCfg.overlayScalePct)) / 100;
  const scaleProgressPct = ((overlayCfg.overlayScalePct - SCALE_MIN) / (SCALE_MAX - SCALE_MIN)) * 100;
  const computedWidth = Math.round(baseDims.w * scaleFactor);
  const computedHeight = Math.round(baseDims.h * scaleFactor);

  const formattedPriceCode = Number.isFinite(activeFeed.displayPrice)
    ? activeFeed.displayPrice.toFixed(Math.min(5, Math.max(2, pair.decimals)))
    : pair.basePrice.toFixed(Math.min(5, Math.max(2, pair.decimals)));

  const blueAlpha = Math.max(0, Math.min(0.85, overlayCfg.blueLayerOpacityPct / 100));
  const statusActive = isActivated && activeTab !== 'stopped';

  if (!embedded && overlayCfg.hiddenToLogo) {
    const logoBubble = (
      <div
        ref={rootRef}
        role="button"
        tabIndex={0}
        aria-label="Open OTC DATA FEED"
        title="Click to open OTC DATA FEED (drag to move)"
        onPointerDown={handleDragStart}
        onPointerMove={handleDragMove}
        onPointerUp={handleLogoPointerEnd}
        onPointerCancel={handleDragEnd}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            updateOverlay({ hiddenToLogo: false });
            setActiveTab('activated');
          }
        }}
        style={pos ? { left: `${pos.x}px`, top: `${pos.y}px` } : undefined}
        className={`fixed ${
          pos ? '' : 'top-[64px] right-[14px] md:top-[116px] md:right-[300px]'
        } z-[2147483000] w-[48px] h-[48px] rounded-[13px] bg-gradient-to-br from-white via-[#FFF7F8] to-[#FDECEF] ring-2 ring-[#A855F7]/75 shadow-[0_12px_30px_rgba(0,0,0,0.68),0_0_18px_rgba(168,85,247,0.45)] flex items-center justify-center p-[6px] cursor-pointer active:scale-95 transition-transform select-none touch-none`}
      >
        <img
          src={LOGO_ICON_SRC}
          alt="OTC logo"
          draggable={false}
          className="w-full h-full object-contain pointer-events-none"
        />
        <span
          aria-hidden="true"
          className={`absolute -top-[3px] -right-[3px] w-[11px] h-[11px] rounded-full border-2 border-[#0F1016] ${
            isActivated ? 'bg-[#2CE07F] shadow-[0_0_8px_rgba(44,224,127,0.9)]' : 'bg-[#EF4444]'
          }`}
        />
      </div>
    );
    if (!portalTarget) return null;
    return createPortal(logoBubble, portalTarget);
  }

  const overlayContent = (
    <div
      ref={rootRef}
      style={
        isFullScreenMode || embedded
          ? undefined
          : {
              width: `${computedWidth}px`,
              ...(isCollapsed ? {} : { height: `${computedHeight}px` }),
              ...(pos ? { left: `${pos.x}px`, top: `${pos.y}px` } : {}),
            }
      }
      className={
        isFullScreenMode
          ? 'fixed inset-0 w-screen h-[100dvh] z-[2147483000] rounded-none border-0 bg-[#0F1016] overflow-hidden flex flex-col select-none'
          : embedded
          ? 'w-full h-full rounded-[12px] border border-white/[0.11] bg-[#0F1016] shadow-[0_18px_48px_rgba(0,0,0,0.65)] overflow-hidden flex flex-col select-none'
          : `fixed ${
              pos ? '' : 'top-[52px] right-[10px] md:top-[108px] md:right-[294px]'
            } max-w-[calc(100vw-16px)] max-h-[calc(100dvh-16px)] z-[2147483000] rounded-[12px] border border-white/[0.11] bg-[#0F1016] shadow-[0_24px_60px_rgba(0,0,0,0.82)] overflow-hidden flex flex-col select-none`
      }
      aria-label="OTC DATA FEED"
    >
      {/* 1. macOS Traffic-Light Bar (draggable handle, hidden in full screen or embedded mode) */}
      {!isFullScreenMode && !embedded && (
      <div
        onPointerDown={handleDragStart}
        onPointerMove={handleDragMove}
        onPointerUp={handleDragEnd}
        onPointerCancel={handleDragEnd}
        className="shrink-0 h-[24px] px-2.5 bg-[#15161D] border-b border-white/[0.04] flex items-center justify-between cursor-grab active:cursor-grabbing touch-none z-20"
      >
        <div className="flex items-center gap-[6px]">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
            aria-label="Close overlay"
            title="Close"
            style={{
              opacity:
                !isActivated
                  ? 0.35
                  : tickEffect.active && tickEffect.dir === 'down'
                    ? 0.78
                    : 0.5,
              boxShadow:
                !isActivated
                  ? 'none'
                  : tickEffect.active && tickEffect.dir === 'down'
                    ? '0 0 10px rgba(255, 95, 86, 0.78), 0 0 18px rgba(255, 95, 86, 0.50)'
                    : '0 0 6px rgba(255, 95, 86, 0.50)',
              transform:
                isActivated && tickEffect.active && tickEffect.dir === 'down'
                  ? 'scale(1.16)'
                  : 'scale(1)',
            }}
            className="w-[10px] h-[10px] rounded-full bg-[#FF5F56] hover:!opacity-100 hover:brightness-110 border border-black/25 transition-all duration-200 cursor-pointer"
          />
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsCollapsed((prev) => !prev);
            }}
            aria-label={isCollapsed ? 'Expand chart' : 'Minimize chart'}
            title={isCollapsed ? 'Expand' : 'Minimize'}
            style={{
              opacity: !isActivated ? 0.35 : tickEffect.active ? 0.72 : 0.5,
              boxShadow: !isActivated
                ? 'none'
                : tickEffect.active
                  ? '0 0 10px rgba(255, 189, 46, 0.72), 0 0 16px rgba(255, 189, 46, 0.45)'
                  : '0 0 6px rgba(255, 189, 46, 0.50)',
              transform: isActivated && tickEffect.active ? 'scale(1.12)' : 'scale(1)',
            }}
            className="w-[10px] h-[10px] rounded-full bg-[#FFBD2E] hover:!opacity-100 hover:brightness-110 border border-black/25 transition-all duration-200 cursor-pointer"
          />
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleCycleSize();
            }}
            aria-label="Cycle overlay size"
            title={`Size: ${overlayCfg.overlaySize}`}
            style={{
              opacity:
                !isActivated
                  ? 0.35
                  : tickEffect.active && tickEffect.dir === 'up'
                    ? 0.78
                    : 0.5,
              boxShadow:
                !isActivated
                  ? 'none'
                  : tickEffect.active && tickEffect.dir === 'up'
                    ? '0 0 10px rgba(39, 201, 63, 0.78), 0 0 18px rgba(39, 201, 63, 0.50)'
                    : '0 0 6px rgba(39, 201, 63, 0.50)',
              transform:
                isActivated && tickEffect.active && tickEffect.dir === 'up'
                  ? 'scale(1.16)'
                  : 'scale(1)',
            }}
            className="w-[10px] h-[10px] rounded-full bg-[#27C93F] hover:!opacity-100 hover:brightness-110 border border-black/25 transition-all duration-200 cursor-pointer"
          />
        </div>
        <div className="text-[9px] font-medium text-white/30 tracking-[0.04em] uppercase pointer-events-none">
          +{safeOffset}C
        </div>
      </div>
      )}

      {/* 2. Brand Header Row */}
      <div
        onPointerDown={handleDragStart}
        onPointerMove={handleDragMove}
        onPointerUp={handleDragEnd}
        onPointerCancel={handleDragEnd}
        className={`shrink-0 px-3 py-1.5 bg-[#111218] flex items-center justify-between gap-2 ${
          isFullScreenMode
            ? 'pt-[calc(env(safe-area-inset-top,0px)+6px)] cursor-default'
            : embedded
            ? 'cursor-default'
            : 'cursor-grab active:cursor-grabbing touch-none'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <img
            src="/assets/aistudio/otc_diamond_q_transparent.png"
            alt="OTC DATA FEED logo"
            draggable={false}
            className="w-[22px] h-[19px] object-contain shrink-0 pointer-events-none select-none drop-shadow-[0_0_6px_rgba(245,33,255,0.45)]"
          />
          <span className="text-[12.5px] sm:text-[13px] font-black tracking-[0.075em] uppercase truncate flex items-center gap-[4.5px] leading-none">
            <span className="text-white drop-shadow-[0_0_6px_rgba(255,255,255,0.28)]">OTC</span>
            <span className="bg-gradient-to-r from-[#E9D5FF] via-[#C084FC] to-[#7DD3FC] bg-clip-text text-transparent">
              DATA FEED
            </span>
          </span>
        </div>

        <div
          aria-hidden="true"
          className="flex items-center justify-center w-[24px] h-[24px] rounded-full text-[#9AA2B8] shrink-0 pointer-events-none select-none"
        >
          <User className="w-[16px] h-[16px]" strokeWidth={2} />
        </div>
      </div>

      {/* 3. Tabs Row: Activated / Stopped / Feature */}
      <div className="shrink-0 px-3 bg-[#111218] border-b border-white/[0.06] flex items-center gap-4">
        {(
          [
            { id: 'activated', label: 'Activated' },
            { id: 'stopped', label: 'Stopped' },
            { id: 'feature', label: 'Feature' },
          ] as Array<{ id: OverlayTab; label: string }>
        ).map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`relative py-1 text-[10.5px] font-semibold transition-colors cursor-pointer ${
                active ? 'text-[#C084FC]' : 'text-[#A1A1AA] hover:text-white'
              }`}
            >
              {tab.label}
              {active && (
                <span className="absolute left-0 right-0 bottom-0 h-[2px] rounded-full bg-[#A855F7]" />
              )}
            </button>
          );
        })}
      </div>

      {/* 4. Auto-Synced Broker Pair Status Card (hidden in full screen mode) */}
      {!isFullScreenMode && (
      <div className="shrink-0 px-2.5 py-1.5 bg-[#0F1016]">
        <div className="rounded-[9px] bg-[#14161F] border border-white/[0.05] px-2.5 py-1.5 flex items-center gap-2.5">
          {/* Left Uploaded Logo Badge */}
          <div className="w-[34px] h-[34px] rounded-[8px] bg-gradient-to-br from-white via-[#FFF7F8] to-[#FDECEF] shadow-[0_2px_10px_rgba(159,18,57,0.28)] ring-1 ring-white/30 flex items-center justify-center p-[4px] shrink-0 overflow-hidden">
            <img
              src={LOGO_ICON_SRC}
              alt="OTC logo"
              className="w-full h-full object-contain"
            />
          </div>

          {/* Middle Info (always synced with broker pair) */}
          <div className="flex-1 min-w-0">
            <div className="text-[10.5px] font-bold text-white tracking-[-0.01em] truncate tabular-nums leading-tight">
              {pair.symbol} {pair.payout}% {formattedPriceCode} {timeframe}
            </div>
            {overlayCfg.showHeaderBadge && (
              <div className="mt-0.5 text-[8.5px] text-[#757B8C] truncate leading-tight">
                Auto-synced broker pair · +{safeOffset} candles
              </div>
            )}
            <div className="mt-1 flex items-center gap-1.5">
              <span
                className={`w-[5px] h-[5px] rounded-full shrink-0 ${
                  isActivated
                    ? 'bg-[#A855F7] shadow-[0_0_6px_rgba(168,85,247,0.85)]'
                    : 'bg-[#EF4444]'
                }`}
              />
              <span
                className={`text-[9px] font-semibold leading-none ${
                  isActivated ? 'text-[#C084FC]' : 'text-[#F87171]'
                }`}
              >
                {isActivated ? 'Activated' : 'Stopped'}
              </span>
              <Info className="w-[9.5px] h-[9.5px] text-[#565B6B] shrink-0" />
            </div>
          </div>

          {/* Right iOS-style Blue Toggle Switch */}
          <button
            type="button"
            role="switch"
            aria-checked={isActivated}
            aria-label={isActivated ? 'Pause advance chart' : 'Activate advance chart'}
            onClick={handleToggleActive}
            className={`relative w-[38px] h-[22px] rounded-full transition-colors duration-200 shrink-0 cursor-pointer ${
              isActivated ? 'bg-[#0A84FF]' : 'bg-[#323645]'
            }`}
          >
            <span
              className={`absolute top-[2px] left-[2px] w-[18px] h-[18px] rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,0.4)] transition-transform duration-200 ${
                isActivated ? 'translate-x-[16px]' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </div>
      )}

      {/* 5. Main Chart Area (expanded upward, clean royal blue canvas + crisp candles) */}
      {(!isCollapsed || isFullScreenMode) && (
        <div className="relative flex-1 min-h-0 w-full flex overflow-hidden bg-[#05133A]">
          {/* Adjustable Royal Blue Canvas Layer behind candles */}
          <div
            aria-hidden="true"
            style={{ backgroundColor: `rgba(12, 66, 188, ${blueAlpha.toFixed(2)})` }}
            className="pointer-events-none absolute inset-0 z-[1]"
          />

          {/* Live Transparent Candlestick Chart */}
          <div
            className={`relative z-[2] flex-1 min-h-0 min-w-0 flex transition-opacity duration-200 ${
              statusActive ? 'opacity-100' : 'opacity-25 pointer-events-none'
            }`}
          >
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
              miniOverlayConfig={{
                transparentBg: true,
                showGrid: overlayCfg.showGrid,
                showCrosshair: overlayCfg.showCrosshair,
                axisFontScalePct: overlayCfg.axisFontScalePct,
                timerOpacityPct: overlayCfg.timerOpacityPct,
                timerScalePct: overlayCfg.timerScalePct,
                buyCandleColor: overlayCfg.buyCandleColor,
                sellCandleColor: overlayCfg.sellCandleColor,
              }}
            />
          </div>

          {/* Stopped Overlay State */}
          {!isActivated &&
            activeTab !== 'feature' &&
            activeTab !== 'livedata' &&
            activeTab !== 'controls' && (
              <div className="absolute inset-0 z-[5] flex flex-col items-center justify-center gap-2 bg-[#070B14]/65 backdrop-blur-[2px]">
                <span className="text-[11px] font-bold text-[#F87171] tracking-[0.04em] uppercase">
                  Feed Stopped
                </span>
                <button
                  type="button"
                  onClick={handleToggleActive}
                  className="px-3 py-1 rounded-full bg-[#0A84FF] hover:bg-[#1E90FF] text-white text-[10px] font-semibold transition-colors cursor-pointer"
                >
                  Activate
                </button>
              </div>
            )}

          {/* Feature Tab: Hide-to-Quotex-Logo + Dynamic Tab Size (- / Progress Bar / +) */}
          {activeTab === 'feature' && (
            <div className="absolute inset-0 z-[6] bg-[#0B0F1E]/95 backdrop-blur-[4px] p-3 overflow-y-auto flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[9.5px] font-bold text-[#C084FC] uppercase tracking-[0.06em]">
                  Feature Settings
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setIsFullScreenMode(false);
                    updateOverlay({ hiddenToLogo: true });
                  }}
                  className="px-2 py-[3px] rounded-[5px] bg-[#A855F7]/20 hover:bg-[#A855F7]/35 border border-[#A855F7]/45 text-[#E9D5FF] text-[8.5px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <EyeOff className="w-2.5 h-2.5" />
                  <span>Hide Now</span>
                </button>
              </div>

              {/* 0. Full Screen ON / OFF Switch */}
              <div className="rounded-[9px] bg-[#13182B] border border-white/[0.07] px-2.5 py-2 flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-[28px] h-[28px] rounded-[7px] bg-[#0A84FF]/18 border border-[#0A84FF]/40 text-[#5CC8FF] shrink-0 flex items-center justify-center">
                    <Maximize2 className="w-[14px] h-[14px] stroke-[2.2]" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="text-[10px] font-bold text-white leading-tight truncate">
                        Full Screen
                      </p>
                      <span
                        className={`px-1.5 py-[1px] rounded-[4px] text-[8px] font-extrabold tracking-[0.04em] uppercase ${
                          isFullScreenMode
                            ? 'bg-[#0FAF59]/22 border border-[#0FAF59]/50 text-[#49EA8F]'
                            : 'bg-white/[0.06] border border-white/[0.1] text-[#8E9BB5]'
                        }`}
                      >
                        {isFullScreenMode ? 'ON' : 'OFF'}
                      </span>
                    </div>
                    <p className="text-[8.5px] text-[#7E88A4] leading-tight mt-0.5">
                      {isFullScreenMode
                        ? 'Turn OFF to return to compact window'
                        : 'Show full-screen chart with header & tabs only'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={isFullScreenMode}
                  aria-label={isFullScreenMode ? 'Turn full screen off' : 'Turn full screen on'}
                  onClick={() => {
                    setIsFullScreenMode((prev) => {
                      const next = !prev;
                      if (next) {
                        setIsCollapsed(false);
                        setActiveTab('activated');
                      }
                      return next;
                    });
                  }}
                  className={`relative w-[34px] h-[19px] rounded-full transition-colors shrink-0 cursor-pointer ${
                    isFullScreenMode ? 'bg-[#0A84FF]' : 'bg-[#323645]'
                  }`}
                >
                  <span
                    className={`absolute top-[2px] left-[2px] w-[15px] h-[15px] rounded-full bg-white shadow transition-transform ${
                      isFullScreenMode ? 'translate-x-[15px]' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* 1. Hide to Floating Quotex Logo Switch */}
              <div className="rounded-[9px] bg-[#13182B] border border-white/[0.07] px-2.5 py-2 flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-[28px] h-[28px] rounded-[7px] bg-gradient-to-br from-white via-[#FFF7F8] to-[#FDECEF] p-[3px] shrink-0 flex items-center justify-center">
                    <img
                      src={LOGO_ICON_SRC}
                      alt=""
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold text-white leading-tight truncate">
                      Hide to Logo Icon
                    </p>
                    <p className="text-[8.5px] text-[#7E88A4] leading-tight mt-0.5">
                      Show only logo on chart; tap to reopen
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={overlayCfg.hiddenToLogo}
                  aria-label="Hide overlay to logo icon"
                  onClick={() => {
                    const nextHidden = !overlayCfg.hiddenToLogo;
                    if (nextHidden) setIsFullScreenMode(false);
                    updateOverlay({ hiddenToLogo: nextHidden });
                  }}
                  className={`relative w-[34px] h-[19px] rounded-full transition-colors shrink-0 cursor-pointer ${
                    overlayCfg.hiddenToLogo ? 'bg-[#0A84FF]' : 'bg-[#323645]'
                  }`}
                >
                  <span
                    className={`absolute top-[2px] left-[2px] w-[15px] h-[15px] rounded-full bg-white shadow transition-transform ${
                      overlayCfg.hiddenToLogo ? 'translate-x-[15px]' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* 2. Live Tab Size Resizer (- / Loading Progress Bar / +) */}
              <div className="rounded-[9px] bg-[#13182B] border border-white/[0.07] p-2.5 flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-[9.5px] font-bold text-white uppercase tracking-[0.04em]">
                    Tab Size
                  </span>
                  <span className="px-1.5 py-[1px] rounded-[4px] bg-[#0A84FF]/20 border border-[#0A84FF]/45 text-[#7AD0FF] text-[9.5px] font-mono font-extrabold tabular-nums">
                    {overlayCfg.overlayScalePct}%
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Decrease tab size"
                    disabled={overlayCfg.overlayScalePct <= SCALE_MIN}
                    onClick={() => handleScaleChange(overlayCfg.overlayScalePct - SCALE_STEP)}
                    className="w-[24px] h-[24px] rounded-[6px] bg-[#1B223A] hover:bg-[#273154] border border-white/[0.1] text-white flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-40"
                  >
                    <Minus className="w-3 h-3 stroke-[2.5]" />
                  </button>

                  {/* Gradient Loading-Style Progress Bar + Range Input */}
                  <div className="relative flex-1 h-[10px] rounded-full bg-[#1E253D] border border-white/[0.08] overflow-hidden flex items-center">
                    <div
                      style={{ width: `${Math.max(4, Math.min(100, scaleProgressPct))}%` }}
                      className="h-full rounded-full bg-gradient-to-r from-[#A855F7] via-[#6366F1] to-[#38BDF8] transition-all duration-100"
                    />
                    <input
                      type="range"
                      min={SCALE_MIN}
                      max={SCALE_MAX}
                      step={1}
                      value={overlayCfg.overlayScalePct}
                      onChange={(e) => handleScaleChange(Number(e.target.value))}
                      aria-label="Adjust tab size"
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    />
                  </div>

                  <button
                    type="button"
                    aria-label="Increase tab size"
                    disabled={overlayCfg.overlayScalePct >= SCALE_MAX}
                    onClick={() => handleScaleChange(overlayCfg.overlayScalePct + SCALE_STEP)}
                    className="w-[24px] h-[24px] rounded-[6px] bg-[#1B223A] hover:bg-[#273154] border border-white/[0.1] text-white flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-40"
                  >
                    <Plus className="w-3 h-3 stroke-[2.5]" />
                  </button>
                </div>

                {/* Quick Size Chips */}
                <div className="grid grid-cols-4 gap-1">
                  {[75, 100, 120, 135].map((pct) => {
                    const active = overlayCfg.overlayScalePct === pct;
                    return (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => handleScaleChange(pct)}
                        className={`h-[22px] rounded-[5px] border text-[9px] font-mono font-bold cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#A855F7]/28 border-[#A855F7]/70 text-white'
                            : 'bg-[#1B223A] border-white/[0.06] text-[#9CA3AF] hover:text-white'
                        }`}
                      >
                        {pct}%
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3. Window Base Preset & Quick Actions */}
              <div className="rounded-[9px] bg-[#13182B] border border-white/[0.07] p-2 flex flex-col gap-1.5">
                <div className="grid grid-cols-3 gap-1">
                  {SIZE_ORDER.map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => updateOverlay({ overlaySize: sz })}
                      className={`h-[24px] rounded-[5px] text-[9px] font-bold capitalize border cursor-pointer transition-colors ${
                        overlayCfg.overlaySize === sz
                          ? 'bg-[#0A84FF] border-[#6BC6FF]/70 text-white'
                          : 'bg-[#1B223A] border-white/[0.06] text-[#9CA3AF] hover:text-white'
                      }`}
                    >
                      {sz}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-1">
                  <button
                    type="button"
                    onClick={() => resetAdvanceOverlayPosition()}
                    className="h-[24px] rounded-[5px] bg-white/[0.05] hover:bg-white/[0.11] text-[#CBD6EC] text-[9px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Maximize2 className="w-2.5 h-2.5" />
                    <span>Reset Position</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleScaleChange(100)}
                    className="h-[24px] rounded-[5px] bg-white/[0.05] hover:bg-white/[0.11] text-[#FBBF24] text-[9px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-2.5 h-2.5" />
                    <span>Reset 100%</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 2nd Icon View: Live Market Bias & Auto-Sync Monitor (NO pair search!) */}
          {activeTab === 'livedata' && (
            <div className="absolute inset-0 z-[6] bg-[#0B0F1E]/95 backdrop-blur-[4px] p-3 overflow-y-auto flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[9.5px] font-bold text-[#C084FC] uppercase tracking-[0.06em]">
                  Live Market Monitor
                </span>
                <span className="inline-flex items-center gap-1 px-1.5 py-[2px] rounded-full bg-[#0FAF59]/18 border border-[#0FAF59]/40 text-[#49EA8F] text-[8.5px] font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#2CE07F]" />
                  Auto-Sync
                </span>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <div className="rounded-[8px] bg-[#13182B] border border-white/[0.06] px-2.5 py-2">
                  <p className="text-[8.5px] text-[#7D87A3] uppercase font-semibold">
                    Current Bias
                  </p>
                  <p
                    className={`text-[13px] font-black mt-0.5 leading-none ${
                      liveMetrics.bias === 'BUY'
                        ? 'text-[#38B6FF]'
                        : liveMetrics.bias === 'SELL'
                          ? 'text-white'
                          : 'text-[#C084FC]'
                    }`}
                  >
                    {liveMetrics.bias}
                  </p>
                </div>
                <div className="rounded-[8px] bg-[#13182B] border border-white/[0.06] px-2.5 py-2">
                  <p className="text-[8.5px] text-[#7D87A3] uppercase font-semibold">
                    Next Close
                  </p>
                  <p className="text-[13px] font-mono font-black text-[#7AD0FF] mt-0.5 leading-none tabular-nums">
                    {countdownStr}
                  </p>
                </div>
              </div>

              {/* Buy / Sell Candle Ratio Bar (Last 10 Candles) */}
              <div className="rounded-[8px] bg-[#13182B] border border-white/[0.06] px-2.5 py-2">
                <div className="flex items-center justify-between text-[9px] font-bold mb-1.5">
                  <span className="text-[#38B6FF]">
                    BUY {liveMetrics.buyPct}% ({liveMetrics.buyCount})
                  </span>
                  <span className="text-white/90">
                    SELL {liveMetrics.sellPct}% ({liveMetrics.sellCount})
                  </span>
                </div>
                <div className="h-[7px] w-full rounded-full overflow-hidden bg-white/15 flex">
                  <div
                    style={{
                      width: `${liveMetrics.buyPct}%`,
                      backgroundColor: overlayCfg.buyCandleColor,
                    }}
                    className="h-full transition-all duration-300"
                  />
                  <div
                    style={{
                      width: `${liveMetrics.sellPct}%`,
                      backgroundColor: overlayCfg.sellCandleColor,
                    }}
                    className="h-full transition-all duration-300"
                  />
                </div>
                <p className="text-[8.5px] text-[#727B96] mt-1.5">
                  Based on last 10 advance candles (+{safeOffset} ahead)
                </p>
              </div>

              <div className="rounded-[8px] bg-[#13182B] border border-white/[0.06] px-2.5 py-2 flex flex-col gap-1.5 text-[9.5px]">
                <div className="flex items-center justify-between">
                  <span className="text-[#7D87A3]">Broker Pair</span>
                  <span className="font-bold text-white">{pair.symbol}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#7D87A3]">Timeframe / Offset</span>
                  <span className="font-mono font-bold text-[#C084FC]">
                    {timeframe.toUpperCase()} / +{safeOffset}C
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#7D87A3]">Live Candle</span>
                  <span
                    className={`font-bold ${
                      liveMetrics.lastIsBuy ? 'text-[#38B6FF]' : 'text-white'
                    }`}
                  >
                    {liveMetrics.lastIsBuy ? 'BULLISH (BUY)' : 'BEARISH (SELL)'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#7D87A3]">10-Candle Range</span>
                  <span className="font-mono font-bold text-[#CBD6EC] tabular-nums">
                    {liveMetrics.spread.toFixed(Math.min(5, Math.max(2, pair.decimals)))}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* 3rd Icon View: Quick Basic Controls INSIDE the OTC DATA FEED overlay */}
          {activeTab === 'controls' && (
            <div className="absolute inset-0 z-[6] bg-[#0B0F1E]/95 backdrop-blur-[4px] p-3 overflow-y-auto flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-[9.5px] font-bold text-[#C084FC] uppercase tracking-[0.06em]">
                  Quick Controls
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => resetAdvanceOverlayPosition()}
                    title="Reset overlay position"
                    className="px-1.5 py-[3px] rounded-[5px] bg-white/[0.06] hover:bg-white/[0.12] text-[#CBD6EC] text-[8.5px] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Maximize2 className="w-2.5 h-2.5" />
                    <span>Center</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      updateOverlay({ ...DEFAULT_ADVANCE_OVERLAY_SETTINGS });
                      resetAdvanceOverlayPosition();
                    }}
                    title="Reset defaults"
                    className="px-1.5 py-[3px] rounded-[5px] bg-white/[0.06] hover:bg-white/[0.12] text-[#FBBF24] text-[8.5px] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-2.5 h-2.5" />
                    <span>Reset</span>
                  </button>
                </div>
              </div>

              {/* Window Size */}
              <div className="rounded-[8px] bg-[#13182B] border border-white/[0.06] p-2">
                <p className="text-[8.5px] font-bold text-[#8E9BB5] uppercase mb-1.5">
                  Window Size
                </p>
                <div className="grid grid-cols-3 gap-1">
                  {SIZE_ORDER.map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => updateOverlay({ overlaySize: sz })}
                      className={`h-[24px] rounded-[5px] text-[9.5px] font-bold capitalize border cursor-pointer transition-colors ${
                        overlayCfg.overlaySize === sz
                          ? 'bg-[#0A84FF] border-[#6BC6FF]/70 text-white'
                          : 'bg-[#1B223A] border-white/[0.06] text-[#9CA3AF] hover:text-white'
                      }`}
                    >
                      {sz}
                    </button>
                  ))}
                </div>
              </div>

              {/* Sliders */}
              <div className="rounded-[8px] bg-[#13182B] border border-white/[0.06] p-2 flex flex-col gap-2">
                <div>
                  <div className="flex justify-between text-[9px] font-bold mb-0.5">
                    <span className="text-[#CBD6EC]">Blue Layer</span>
                    <span className="text-[#5CC8FF] font-mono tabular-nums">
                      {overlayCfg.blueLayerOpacityPct}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={85}
                    value={overlayCfg.blueLayerOpacityPct}
                    onChange={(e) =>
                      updateOverlay({ blueLayerOpacityPct: Number(e.target.value) })
                    }
                    className="w-full h-1 accent-[#0A84FF] cursor-pointer"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[9px] font-bold mb-0.5">
                    <span className="text-[#CBD6EC]">Axis Labels</span>
                    <span className="text-[#5CC8FF] font-mono tabular-nums">
                      {overlayCfg.axisFontScalePct}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={40}
                    max={100}
                    value={overlayCfg.axisFontScalePct}
                    onChange={(e) => updateOverlay({ axisFontScalePct: Number(e.target.value) })}
                    className="w-full h-1 accent-[#0A84FF] cursor-pointer"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[9px] font-bold mb-0.5">
                    <span className="text-[#CBD6EC]">Timer Opacity</span>
                    <span className="text-[#5CC8FF] font-mono tabular-nums">
                      {overlayCfg.timerOpacityPct}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={20}
                    max={100}
                    value={overlayCfg.timerOpacityPct}
                    onChange={(e) => updateOverlay({ timerOpacityPct: Number(e.target.value) })}
                    className="w-full h-1 accent-[#0A84FF] cursor-pointer"
                  />
                </div>
              </div>

              {/* Compact Toggles */}
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    {
                      label: 'Grid',
                      on: overlayCfg.showGrid,
                      toggle: () => updateOverlay({ showGrid: !overlayCfg.showGrid }),
                    },
                    {
                      label: 'Hover',
                      on: overlayCfg.showCrosshair,
                      toggle: () => updateOverlay({ showCrosshair: !overlayCfg.showCrosshair }),
                    },
                    {
                      label: 'Subtitle',
                      on: overlayCfg.showHeaderBadge,
                      toggle: () => updateOverlay({ showHeaderBadge: !overlayCfg.showHeaderBadge }),
                    },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={item.toggle}
                    className={`h-[26px] rounded-[6px] border text-[9px] font-bold cursor-pointer transition-colors ${
                      item.on
                        ? 'bg-[#0FAF59]/20 border-[#0FAF59]/55 text-[#49EA8F]'
                        : 'bg-[#13182B] border-white/[0.08] text-[#8E9BB5] hover:text-white'
                    }`}
                  >
                    {item.label}: {item.on ? 'ON' : 'OFF'}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 6. Bottom Icon Strip (hidden in full screen mode) */}
      {!isFullScreenMode && (
      <div className="shrink-0 h-[34px] px-4 bg-[#0D0E14] border-t border-white/[0.06] flex items-center justify-between">
        {/* 1. Live Chart View */}
        <button
          type="button"
          onClick={() => setActiveTab('activated')}
          aria-label="Live chart view"
          title="Live Chart"
          className={`w-[28px] h-[22px] rounded-[6px] flex items-center justify-center transition-colors cursor-pointer ${
            activeTab === 'activated'
              ? 'bg-[#A855F7]/20 text-[#C084FC]'
              : 'text-[#525666] hover:text-[#B4BAC9]'
          }`}
        >
          <Code2 className="w-[14px] h-[14px] stroke-[2]" />
        </button>

        {/* 2. Live Market Bias & Auto-Sync Info (no search / pair switcher) */}
        <button
          type="button"
          onClick={() => setActiveTab((prev) => (prev === 'livedata' ? 'activated' : 'livedata'))}
          aria-label="Live data monitor"
          title="Live Market Data"
          className={`w-[28px] h-[22px] rounded-[6px] flex items-center justify-center transition-colors cursor-pointer ${
            activeTab === 'livedata'
              ? 'bg-[#A855F7]/20 text-[#C084FC]'
              : 'text-[#525666] hover:text-[#B4BAC9]'
          }`}
        >
          <Activity className="w-[13.5px] h-[13.5px] stroke-[1.9]" />
        </button>

        {/* 3. Basic Controls INSIDE the overlay */}
        <button
          type="button"
          onClick={() => setActiveTab((prev) => (prev === 'controls' ? 'activated' : 'controls'))}
          aria-label="Quick controls"
          title="Basic Controls"
          className={`w-[28px] h-[22px] rounded-[6px] flex items-center justify-center transition-colors cursor-pointer ${
            activeTab === 'controls'
              ? 'bg-[#A855F7]/20 text-[#C084FC]'
              : 'text-[#525666] hover:text-[#B4BAC9]'
          }`}
        >
          <SlidersHorizontal className="w-[13.5px] h-[13.5px] stroke-[1.9]" />
        </button>

        {/* 4. Full-Screen Dashboard Settings (opens quick controls when embedded) */}
        <button
          type="button"
          onClick={() => {
            if (embedded || !onOpenControlSettings) {
              setActiveTab((prev) => (prev === 'feature' ? 'activated' : 'feature'));
            } else {
              onOpenControlSettings();
            }
          }}
          aria-label={embedded ? 'Feature settings' : 'Advance Charts Settings'}
          title={embedded ? 'Feature Settings' : 'Advance Charts Settings'}
          className={`w-[28px] h-[22px] rounded-[6px] flex items-center justify-center transition-colors cursor-pointer ${
            embedded && activeTab === 'feature'
              ? 'bg-[#A855F7]/20 text-[#C084FC]'
              : 'text-[#525666] hover:text-[#C084FC]'
          }`}
        >
          <Settings className="w-[13.5px] h-[13.5px] stroke-[1.9]" />
        </button>
      </div>
      )}
    </div>
  );

  if (embedded && !isFullScreenMode) {
    return overlayContent;
  }
  if (!portalTarget) return null;
  return createPortal(overlayContent, portalTarget);
};
