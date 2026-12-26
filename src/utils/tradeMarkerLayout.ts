import { TradeOrder } from '../types/trading';

export type TradeMarkerDirection = 'BUY' | 'SELL';
export type TradeMarkerStatus = 'ACTIVE' | 'PENDING' | 'WON' | 'LOST';

/**
 * Normalized chart-layer trade datum decoupled from visual rendering.
 */
export interface TradeMarkerDatum {
  tradeId: string;
  pairId: string;
  symbol: string;
  executionPrice: number;
  executionTime: number;
  expiryTime: number;
  tradeDirection: TradeMarkerDirection;
  tradeAmount: number;
  tradeStatus: TradeMarkerStatus;
  candleOpenTime: number;
}

export interface TradeMarkerCoordinate {
  x: number;
  y: number;
  tradeId: string;
  direction: TradeMarkerDirection;
}

export interface TradeMarkerAnimationState {
  bornPerfMs: number;
  currentDx: number;
  seeded: boolean;
}

export interface ComputedTradeMarkerLayout {
  datum: TradeMarkerDatum;
  order: TradeOrder;
  tx: number;
  dot2X: number;
  ty: number;
  targetDx: number;
  animDx: number;
  arrowX: number;
  lineEndX: number;
  isBuy: boolean;
  color: string;
  fadeColor: string;
  stubColor: string;
  spawnProgress: number; // 0 -> 1 over pop-in window
  rippleProgress: number; // 0 -> 1 over ripple window
  lineProgress: number; // 0 -> 1 over horizontal line sweep-in
  priceKey: string;
  candleKey: number;
}

export interface ComputedPriceLineGroup {
  key: string;
  priceKey: string;
  ty: number;
  isBuy: boolean;
  color: string;
  fadeColor: string;
  stubColor: string;
  leftmostX: number;
  minTx: number;
  maxDot2X: number;
  lineEndX: number;
  lineProgress: number;
  count: number;
}

export interface ComputedDotGroup {
  key: string;
  x: number;
  y: number;
  color: string;
  isDot2: boolean;
  spawnProgress: number;
}

export interface TradeMarkerLayoutResult {
  markers: ComputedTradeMarkerLayout[];
  priceLines: ComputedPriceLineGroup[];
  dots: ComputedDotGroup[];
  iconR: number;
  dotR: number;
  dotStrokeW: number;
}

export const SHORT_MARKER_ICON_R = 6.0;
export const SHORT_MARKER_DOT_R = 3.0;
export const SHORT_MARKER_DOT_STROKE = 1.6;
export const SHORT_MARKER_BASE_GAP = 2.0;

const POP_ANIM_MS = 260;
const RIPPLE_ANIM_MS = 440;
const LINE_SWEEP_MS = 240;

export function toTradeMarkerDatum(order: TradeOrder, intervalMs: number): TradeMarkerDatum {
  const safeIv = Math.max(1000, intervalMs);
  return {
    tradeId: order.id,
    pairId: order.pairId,
    symbol: order.symbol,
    executionPrice: order.entryPrice,
    executionTime: order.openTime,
    expiryTime: order.expiryTime,
    tradeDirection: order.direction === 'buy' ? 'BUY' : 'SELL',
    tradeAmount: order.amount,
    tradeStatus:
      order.status === 'open'
        ? 'ACTIVE'
        : order.status === 'pending'
        ? 'PENDING'
        : order.status === 'won'
        ? 'WON'
        : 'LOST',
    candleOpenTime: Math.floor(order.openTime / safeIv) * safeIv,
  };
}

/**
 * Pure coordinate mapper analogous to Lightweight Charts' timeToCoordinate / priceToCoordinate.
 * Always computes coordinates directly from actual trade time and execution price.
 */
export function getTradeMarkerPosition(
  timeToCoordinate: (timeMs: number) => number | null,
  priceToCoordinate: (price: number) => number | null,
  trade: TradeMarkerDatum
): TradeMarkerCoordinate | null {
  const x = timeToCoordinate(trade.candleOpenTime);
  const y = priceToCoordinate(trade.executionPrice);

  if (x === null || y === null || !Number.isFinite(x) || !Number.isFinite(y)) {
    return null;
  }

  return {
    x,
    y,
    tradeId: trade.tradeId,
    direction: trade.tradeDirection,
  };
}

/**
 * Overshoot ease-out spring for smooth marker pop-in (0.35 -> 1.12 -> 1.0).
 */
export function easeOutBack(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(clamped - 1, 3) + c1 * Math.pow(clamped - 1, 2);
}

export function easeOutCubic(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - clamped, 3);
}

/**
 * Computes non-overlapping, price-locked trade markers, deduplicated horizontal
 * price lines, and entry/expiry dots synced strictly to live chart coordinates.
 *
 * Exact Quotex behavior (matching Screenshot_2026-12-26_133002):
 * - Dot 1 sits at the entry candle center line (timeToX(candleOpenTime)).
 * - Dot 2 sits at the trade expiry vertical line (timeToX(expiryTime)).
 * - All active trades opened on the same candle occupy sequential chronological
 *   horizontal columns fanning leftward from Dot 1 (newest at slot 0 slightly
 *   overlapping Dot 1's left edge, older trades smoothly sliding left across
 *   all price levels), while every badge stays locked to its own exact
 *   execution price Y coordinate.
 */
export function computeTradeMarkerLayouts(params: {
  trades: TradeOrder[];
  pairId: string;
  decimals: number;
  intervalMs: number;
  width: number;
  mainHeight: number;
  timeToX: (timeMs: number) => number;
  priceToY: (price: number) => number;
  animMap: Map<string, TradeMarkerAnimationState>;
  seededFlag: boolean;
  nowPerf: number;
  dt: number;
  leftSafePadding?: number;
  hideDot1WhenCovered?: boolean;
  markerScale?: number;
}): TradeMarkerLayoutResult {
  const {
    trades,
    pairId,
    decimals,
    intervalMs,
    width,
    mainHeight,
    timeToX,
    priceToY,
    animMap,
    seededFlag,
    nowPerf,
    dt,
    leftSafePadding = 12,
    hideDot1WhenCovered = true,
    markerScale = 1,
  } = params;

  const safeScale = Math.max(0.5, Math.min(1, markerScale));
  const iconR = SHORT_MARKER_ICON_R * safeScale;
  const dotR = SHORT_MARKER_DOT_R * safeScale;
  const dotStrokeW = SHORT_MARKER_DOT_STROKE * Math.max(0.75, safeScale);
  const baseIconStep = iconR * 2 + SHORT_MARKER_BASE_GAP * safeScale;
  // Center slot 0 directly on candle middle line (tx) so no peeking Dot 1 appears beside the mark
  const anchorGapFromDot = 0;

  const safeIv = Math.max(1000, intervalMs);
  const activeOpenIds = new Set<string>();

  const candidates: Array<{
    order: TradeOrder;
    datum: TradeMarkerDatum;
    tx: number;
    dot2X: number;
    ty: number;
    priceKey: string;
  }> = [];

  for (const order of trades) {
    if (order.pairId !== pairId || order.status !== 'open') continue;
    activeOpenIds.add(order.id);
    const datum = toTradeMarkerDatum(order, safeIv);
    const pos = getTradeMarkerPosition(timeToX, priceToY, datum);
    if (!pos) continue;
    if (pos.y < -36 || pos.y > mainHeight + 36) continue;

    // Anchor Dot 2 to the actual expiry vertical line (matching '00:12' line in reference screenshot).
    // Fallback to next candle boundary only if expiryTime is invalid or before candle open.
    const dot2Time =
      Number.isFinite(datum.expiryTime) && datum.expiryTime > datum.candleOpenTime + safeIv * 0.1
        ? datum.expiryTime
        : datum.candleOpenTime + safeIv;
    const dot2X = timeToX(dot2Time);
    candidates.push({
      order,
      datum,
      tx: pos.x,
      dot2X,
      ty: pos.y,
      priceKey: datum.executionPrice.toFixed(decimals),
    });
  }

  // Prune closed trades from animation map so memory stays bounded to open trades
  for (const id of animMap.keys()) {
    if (!activeOpenIds.has(id)) {
      animMap.delete(id);
    }
  }

  // Sort newest first so slot 0 sits directly at Dot 1 and every earlier trade
  // on the same candle slides smoothly leftward into slot 1, 2, 3, 4...
  candidates.sort(
    (a, b) =>
      b.datum.executionTime - a.datum.executionTime ||
      b.datum.tradeId.localeCompare(a.datum.tradeId)
  );

  // Assign sequential chronological slot index per candle across ALL price levels
  const candleTotalCounts = new Map<number, number>();
  for (const item of candidates) {
    candleTotalCounts.set(
      item.datum.candleOpenTime,
      (candleTotalCounts.get(item.datum.candleOpenTime) ?? 0) + 1
    );
  }
  const candleNextSlot = new Map<number, number>();
  const lerpAlpha = 1 - Math.exp(-16 * Math.min(0.05, Math.max(0.001, dt)));

  const markers: ComputedTradeMarkerLayout[] = candidates.map((item) => {
    const { order, datum, tx, dot2X, ty, priceKey } = item;
    const isBuy = datum.tradeDirection === 'BUY';
    const color = isBuy ? '#0FAF59' : '#EC5543';
    const fadeColor = isBuy ? 'rgba(15, 175, 89, 0.36)' : 'rgba(236, 85, 67, 0.36)';
    const stubColor = isBuy ? 'rgba(15, 175, 89, 0.25)' : 'rgba(236, 85, 67, 0.25)';

    const slotIdx = candleNextSlot.get(datum.candleOpenTime) ?? 0;
    candleNextSlot.set(datum.candleOpenTime, slotIdx + 1);

    const totalOnCandle = candleTotalCounts.get(datum.candleOpenTime) ?? 1;
    const availLeft = Math.max(40, tx - anchorGapFromDot - leftSafePadding - iconR);
    const adaptiveStep =
      totalOnCandle > 1 && (totalOnCandle - 1) * baseIconStep > availLeft
        ? Math.max(5.5 * safeScale, availLeft / Math.max(1, totalOnCandle - 1))
        : baseIconStep;

    let candidateArrowX = tx - anchorGapFromDot - slotIdx * adaptiveStep;

    // Soft-clamp extreme left overflow for very large simultaneous trade counts (20–50+)
    if (tx > leftSafePadding + iconR * 2 && candidateArrowX < leftSafePadding + iconR) {
      candidateArrowX = leftSafePadding + iconR;
    }

    const targetDx = candidateArrowX - tx;
    let anim = animMap.get(datum.tradeId);
    if (!anim) {
      anim = {
        bornPerfMs: seededFlag ? nowPerf : nowPerf - 10_000,
        currentDx: targetDx,
        seeded: !seededFlag,
      };
      animMap.set(datum.tradeId, anim);
    } else if (Math.abs(targetDx - anim.currentDx) > 0.08) {
      // Smoothly glide leftward relative to tx as newer trades arrive on the same candle
      anim.currentDx += (targetDx - anim.currentDx) * lerpAlpha;
    } else {
      anim.currentDx = targetDx;
    }

    const ageMs = Math.max(0, nowPerf - anim.bornPerfMs);
    const spawnProgress = anim.seeded ? 1 : Math.min(1, ageMs / POP_ANIM_MS);
    const rippleProgress = anim.seeded ? 1 : Math.min(1, ageMs / RIPPLE_ANIM_MS);
    const lineProgress = anim.seeded ? 1 : Math.min(1, ageMs / LINE_SWEEP_MS);

    const animDx = anim.currentDx;
    const arrowX = tx + animDx;
    const lineEndX = Math.max(dot2X, width);

    return {
      datum,
      order,
      tx,
      dot2X,
      ty,
      targetDx,
      animDx,
      arrowX,
      lineEndX,
      isBuy,
      color,
      fadeColor,
      stubColor,
      spawnProgress,
      rippleProgress,
      lineProgress,
      priceKey,
      candleKey: datum.candleOpenTime,
    };
  });

  // Group horizontal price lines by exact execution price + direction so identical
  // price levels render as ONE razor-sharp horizontal line without opacity stacking.
  const priceLineMap = new Map<string, ComputedPriceLineGroup>();
  const dotMap = new Map<string, ComputedDotGroup>();

  const coveredD1Keys = new Set<string>();
  if (hideDot1WhenCovered) {
    const coverThreshold = iconR + dotR * 0.65;
    for (let i = 0; i < markers.length; i++) {
      const m = markers[i];
      if (Math.abs(m.arrowX - m.tx) < coverThreshold) {
        coveredD1Keys.add(`d1:${m.candleKey}:${m.priceKey}:${m.isBuy ? 'B' : 'S'}`);
      }
    }
  }

  for (let i = markers.length - 1; i >= 0; i--) {
    const m = markers[i];
    const pKey = `${m.priceKey}:${m.isBuy ? 'B' : 'S'}`;
    const existingLine = priceLineMap.get(pKey);
    const leftBound = Math.max(0, Math.min(m.tx, m.arrowX - iconR - 3));
    if (!existingLine) {
      priceLineMap.set(pKey, {
        key: pKey,
        priceKey: m.priceKey,
        ty: m.ty,
        isBuy: m.isBuy,
        color: m.color,
        fadeColor: m.fadeColor,
        stubColor: m.stubColor,
        leftmostX: leftBound,
        minTx: m.tx,
        maxDot2X: m.dot2X,
        lineEndX: m.lineEndX,
        lineProgress: m.lineProgress,
        count: 1,
      });
    } else {
      existingLine.leftmostX = Math.min(existingLine.leftmostX, leftBound);
      existingLine.minTx = Math.min(existingLine.minTx, m.tx);
      existingLine.maxDot2X = Math.max(existingLine.maxDot2X, m.dot2X);
      existingLine.lineEndX = Math.max(existingLine.lineEndX, m.lineEndX);
      existingLine.lineProgress = Math.max(existingLine.lineProgress, m.lineProgress);
      existingLine.count += 1;
    }

    const d1Key = `d1:${m.candleKey}:${m.priceKey}:${m.isBuy ? 'B' : 'S'}`;
    if (!coveredD1Keys.has(d1Key)) {
      const prevD1 = dotMap.get(d1Key);
      if (!prevD1) {
        dotMap.set(d1Key, {
          key: d1Key,
          x: m.tx,
          y: m.ty,
          color: m.color,
          isDot2: false,
          spawnProgress: m.spawnProgress,
        });
      } else {
        prevD1.spawnProgress = Math.max(prevD1.spawnProgress, m.spawnProgress);
      }
    }

    const d2Key = `d2:${m.candleKey}:${m.priceKey}:${m.isBuy ? 'B' : 'S'}:${m.datum.expiryTime}`;
    const prevD2 = dotMap.get(d2Key);
    if (!prevD2) {
      dotMap.set(d2Key, {
        key: d2Key,
        x: m.dot2X,
        y: m.ty,
        color: m.color,
        isDot2: true,
        spawnProgress: m.spawnProgress,
      });
    } else {
      prevD2.spawnProgress = Math.max(prevD2.spawnProgress, m.spawnProgress);
    }
  }

  return {
    markers,
    priceLines: Array.from(priceLineMap.values()),
    dots: Array.from(dotMap.values()),
    iconR,
    dotR,
    dotStrokeW,
  };
}
