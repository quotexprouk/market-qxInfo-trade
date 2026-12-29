import React, { useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, ChevronDown, Clock } from 'lucide-react';
import { AssetPair, TimeframeKey, TradeOrder } from '../types/trading';
import {
  formatTzCycleDateGroup,
  formatTzDateGroup,
  formatTzFullTimestamp,
  formatTzHm,
  useSettings,
} from '../context/SettingsContext';
import { SmoothCollapse } from './SmoothCollapse';
import {
  DEFAULT_EARLY_CLOSE_WINDOW_MS,
  calculateEarlyCloseValue,
  getAuthoritativeMarketPrice,
  getEarlyCloseEligibility,
} from '../utils/earlyClose';

interface MobileTradesDrawerProps {
  activePair: AssetPair;
  allPairs: AssetPair[];
  currentPrice: number;
  utcNowMs: number;
  orders: TradeOrder[];
  activeTrades: TradeOrder[];
  currencySymbol: string;
  earlyCloseWindowMs?: number;
  timeframe?: TimeframeKey;
  onRequestEarlySell?: (trade: TradeOrder) => void;
}

function formatHmsDuration(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function formatCountdown(remMs: number): string {
  const totalSec = Math.max(0, Math.ceil(remMs / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

const MobileTradeMiniChart: React.FC<{
  trade: TradeOrder;
  currentRefPrice: number;
  isWinning: boolean;
}> = ({ trade, currentRefPrice, isWinning }) => {
  const entry = trade.entryPrice;
  const endP = trade.closePrice ?? currentRefPrice;
  const rawSeries =
    trade.priceHistory && trade.priceHistory.length >= 2
      ? trade.priceHistory
      : [
          entry,
          entry + (endP - entry) * 0.25,
          entry - (endP - entry) * 0.15,
          entry + (endP - entry) * 0.55,
          entry + (endP - entry) * 0.4,
          entry + (endP - entry) * 0.85,
          endP,
        ];

  const series =
    trade.status === 'open' && rawSeries[rawSeries.length - 1] !== currentRefPrice
      ? [...rawSeries, currentRefPrice]
      : rawSeries;

  const w = 320;
  const h = 92;
  const padX = 0;
  const padY = 10;

  let minV = entry;
  let maxV = entry;
  for (const v of series) {
    if (v < minV) minV = v;
    if (v > maxV) maxV = v;
  }
  const span = Math.max(Math.abs(entry) * 0.00012, (maxV - minV) * 1.32, 1e-6);
  const mid = (maxV + minV) / 2;
  const lo = mid - span / 2;
  const hi = mid + span / 2;

  // Position entry around ~16% from left so the chart visually matches Quotex completed-trade graph
  const entryRatioX = 0.145;
  const plotLeft = w * entryRatioX;
  const plotRight = w * 0.96;
  const toX = (i: number) => {
    if (series.length <= 1) return plotLeft;
    return (i / (series.length - 1)) * w;
  };
  const toY = (v: number) => padY + ((hi - v) / Math.max(1e-9, hi - lo)) * (h - padY * 2);

  // Use actual entry point index (index 0 when full history recorded) for exact horizontal line placement
  const entryIdx = 0;
  const entryX = series.length >= 4 ? Math.min(plotLeft, Math.max(18, plotLeft)) : toX(entryIdx);
  const entryY = Math.max(padY, Math.min(h - padY, toY(entry)));

  // Build points: lead-in flat/gentle pre-entry contour from left edge up to entryX, then real price history
  const prePts =
    series.length >= 2
      ? [
          { x: 0, y: Math.min(h - padY, entryY + (h - padY - entryY) * 0.35) },
          { x: entryX * 0.45, y: Math.min(h - padY, entryY + (h - padY - entryY) * 0.12) },
          { x: entryX, y: entryY },
        ]
      : [{ x: 0, y: entryY }, { x: entryX, y: entryY }];

  const realPts = series.map((v, i) => ({
    x: entryX + (i / Math.max(1, series.length - 1)) * (w - entryX),
    y: Math.max(padY, Math.min(h - padY, toY(v))),
  }));

  const pts = [...prePts.slice(0, -1), ...realPts];
  const linePath = pts
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${pts[pts.length - 1].x.toFixed(1)} ${h} L ${pts[0].x.toFixed(1)} ${h} Z`;
  const gradId = `mob-tr-grad-${trade.id.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const isBuy = trade.direction === 'buy';
  const entryLineColor = isBuy ? '#0FAF59' : '#FF6251';
  const lineEndX = Math.max(entryX + 20, Math.min(w, plotRight));

  return (
    <div className="mt-1 mb-2.5 w-full rounded-[4px] overflow-hidden bg-[#262B3A]/45">
      <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="w-full h-[92px] block">
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#288CE2" stopOpacity="0.24" />
            <stop offset="65%" stopColor="#288CE2" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#288CE2" stopOpacity="0.06" />
          </linearGradient>
        </defs>

        {/* Subtle grid lines matching reference screenshot */}
        <line x1="0" y1={h * 0.22} x2={w} y2={h * 0.22} stroke="rgba(255,255,255,0.06)" strokeWidth="0.7" />
        <line x1="0" y1={h * 0.44} x2={w} y2={h * 0.44} stroke="rgba(255,255,255,0.06)" strokeWidth="0.7" />
        <line x1="0" y1={h * 0.66} x2={w} y2={h * 0.66} stroke="rgba(255,255,255,0.06)" strokeWidth="0.7" />
        <line x1="0" y1={h * 0.88} x2={w} y2={h * 0.88} stroke="rgba(255,255,255,0.06)" strokeWidth="0.7" />
        <line x1={w * 0.2} y1="0" x2={w * 0.2} y2={h} stroke="rgba(255,255,255,0.05)" strokeWidth="0.7" />
        <line x1={w * 0.45} y1="0" x2={w * 0.45} y2={h} stroke="rgba(255,255,255,0.05)" strokeWidth="0.7" />
        <line x1={w * 0.7} y1="0" x2={w * 0.7} y2={h} stroke="rgba(255,255,255,0.05)" strokeWidth="0.7" />
        <line x1={plotRight} y1="0" x2={plotRight} y2={h} stroke="rgba(255,255,255,0.05)" strokeWidth="0.7" />

        {/* Blue area & price line */}
        <path d={areaPath} fill={`url(#${gradId})`} />
        <path
          d={linePath}
          fill="none"
          stroke="#2E90E5"
          strokeWidth="1.45"
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        {/* Horizontal Profit/Loss entry line */}
        <line
          x1={entryX}
          y1={entryY}
          x2={lineEndX}
          y2={entryY}
          stroke={entryLineColor}
          strokeWidth="1.5"
        />

        {/* Entry anchor dot (white core + colored ring) */}
        <circle
          cx={entryX}
          cy={entryY}
          r="3.6"
          fill="#FFFFFF"
          stroke={entryLineColor}
          strokeWidth="1.9"
        />

        {/* Outcome endpoint dot */}
        <circle
          cx={pts[pts.length - 1].x}
          cy={pts[pts.length - 1].y}
          r="2.2"
          fill={isWinning ? '#0FAF59' : '#FF6251'}
          opacity="0.85"
        />
      </svg>
    </div>
  );
};

interface GroupedTrades {
  dateLabel: string;
  totalCount: number;
  items: TradeOrder[];
}

function groupTradesByDate(
  list: TradeOrder[],
  tzOffsetMin: number,
  useCycleBoundary = false,
  fullCountsByLabel?: Map<string, number>
): GroupedTrades[] {
  const groups: GroupedTrades[] = [];
  for (const item of list) {
    const label = useCycleBoundary
      ? formatTzCycleDateGroup(item.openTime, tzOffsetMin)
      : formatTzDateGroup(item.openTime, tzOffsetMin);
    const lastGroup = groups[groups.length - 1];
    if (lastGroup && lastGroup.dateLabel === label) {
      lastGroup.items.push(item);
    } else {
      groups.push({
        dateLabel: label,
        totalCount: fullCountsByLabel?.get(label) ?? 1,
        items: [item],
      });
    }
  }
  return groups;
}

export const MobileTradesDrawer: React.FC<MobileTradesDrawerProps> = ({
  activePair,
  allPairs,
  currentPrice,
  utcNowMs,
  orders,
  activeTrades,
  currencySymbol,
  earlyCloseWindowMs = DEFAULT_EARLY_CLOSE_WINDOW_MS,
  timeframe = '1m',
  onRequestEarlySell,
}) => {
  const { settings, t } = useSettings();
  const tzOffsetMin = settings.timezoneOffsetMin;
  const [activeTab, setActiveTab] = useState<'trades' | 'orders'>('trades');
  const [expandedTradeIds, setExpandedTradeIds] = useState<Record<string, boolean>>({});
  const [dragOffsetPx, setDragOffsetPx] = useState<number>(0);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const viewportRef = useRef<HTMLDivElement>(null);
  const swipeRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startX: number;
    startY: number;
    startTime: number;
    axis: 'none' | 'horizontal' | 'vertical';
    lastDx: number;
  }>({
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    startTime: 0,
    axis: 'none',
    lastDx: 0,
  });
  const suppressClickUntilRef = useRef<number>(0);

  const tradeFullCountsByLabel = useMemo(() => {
    const counts = new Map<string, number>();
    for (const tr of activeTrades) {
      const label = formatTzCycleDateGroup(tr.openTime, tzOffsetMin);
      counts.set(label, (counts.get(label) ?? 0) + 1);
    }
    return counts;
  }, [activeTrades, tzOffsetMin]);

  const recentActiveTrades = useMemo(() => {
    const sorted = [...activeTrades].sort((a, b) => {
      const aOpen = a.status === 'open' ? 0 : 1;
      const bOpen = b.status === 'open' ? 0 : 1;
      if (aOpen !== bOpen) return aOpen - bOpen;
      return b.openTime - a.openTime;
    });
    return sorted.slice(0, 25);
  }, [activeTrades]);

  const openTradesCount = activeTrades.filter((tr) => tr.status === 'open').length;

  const tradeGroups = useMemo(
    () => groupTradesByDate(recentActiveTrades, tzOffsetMin, true, tradeFullCountsByLabel),
    [recentActiveTrades, tzOffsetMin, tradeFullCountsByLabel]
  );
  const orderGroups = useMemo(
    () => groupTradesByDate(orders, tzOffsetMin, false),
    [orders, tzOffsetMin]
  );

  // Touch-based independent horizontal swipe with strict vertical-scroll lock
  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1) return;
    const t = e.touches[0];
    swipeRef.current = {
      active: true,
      pointerId: null,
      startX: t.clientX,
      startY: t.clientY,
      startTime: performance.now(),
      axis: 'none',
      lastDx: 0,
    };
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    const st = swipeRef.current;
    if (!st.active || e.touches.length !== 1) return;
    const t = e.touches[0];
    const dx = t.clientX - st.startX;
    const dy = t.clientY - st.startY;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);

    if (st.axis === 'none') {
      if (absX < 8 && absY < 8) return;
      if (absX > absY * 1.15) {
        st.axis = 'horizontal';
        setIsDragging(true);
      } else {
        st.axis = 'vertical';
        return;
      }
    }

    if (st.axis !== 'horizontal') return;

    // Gentle rubber-band resistance at the outer edges (swiping right on Trades / left on Orders)
    let adjustedDx = dx;
    if (activeTab === 'trades' && dx > 0) {
      adjustedDx = dx * 0.28;
    } else if (activeTab === 'orders' && dx < 0) {
      adjustedDx = dx * 0.28;
    }

    st.lastDx = dx;
    setDragOffsetPx(adjustedDx);
  };

  const finishSwipe = () => {
    const st = swipeRef.current;
    if (!st.active) return;
    const wasHorizontal = st.axis === 'horizontal';
    const dx = st.lastDx;
    const elapsed = Math.max(1, performance.now() - st.startTime);
    const velocity = dx / elapsed;
    const panelWidth = viewportRef.current?.clientWidth || 360;
    const threshold = Math.min(76, panelWidth * 0.22);

    st.active = false;
    st.axis = 'none';
    st.lastDx = 0;

    if (wasHorizontal) {
      if (Math.abs(dx) > 10) {
        suppressClickUntilRef.current = performance.now() + 280;
      }
      if (activeTab === 'trades' && (dx < -threshold || velocity < -0.35)) {
        setActiveTab('orders');
      } else if (activeTab === 'orders' && (dx > threshold || velocity > 0.35)) {
        setActiveTab('trades');
      }
    }

    setIsDragging(false);
    setDragOffsetPx(0);
  };

  const handleCardToggle = (tradeId: string) => {
    if (performance.now() < suppressClickUntilRef.current) return;
    setExpandedTradeIds((prev) => ({
      ...prev,
      [tradeId]: !prev[tradeId],
    }));
  };

  const renderTradeCardList = (groups: GroupedTrades[], emptyVariant: 'trades' | 'orders') => {
    if (groups.length === 0) {
      return (
        <div className="flex-1 min-h-full flex flex-col items-center justify-center px-6 py-8">
          <div className="w-[56px] h-[56px] rounded-full bg-[#3A4052] flex items-center justify-center shrink-0 mb-3.5">
            <img
              src="/assets/icons/icon_orders_empty.png"
              alt="Empty list"
              className="w-[26px] h-[24px] object-contain"
            />
          </div>
          <p className="text-[12.5px] font-normal text-[#9DA5BC] text-center leading-[1.45] max-w-[235px]">
            {emptyVariant === 'orders'
              ? 'Order list is empty. Create a pending trade using the form above.'
              : 'Trade list is empty. Click Buy or Sell above to place a trade.'}
          </p>
        </div>
      );
    }

    return (
      <div className="flex flex-col pt-[10px] pb-3 px-0 w-full">
        {groups.map((group) => (
          <div key={`${emptyVariant}-${group.dateLabel}`} className="flex flex-col w-full">
            {/* Date Group Label — sits directly on #2B3040 panel background with no contrasting box or border */}
            <div className="flex items-center justify-center h-[36px] pb-[12px] shrink-0">
              <div className="inline-flex items-center px-[8px] py-[4px] h-[24px] bg-transparent border-0">
                <span className="text-[10px] font-bold tracking-[0.03em] text-[#9EA7B8] uppercase leading-none whitespace-nowrap">
                  {group.dateLabel}
                </span>
                <span className="ml-[6px] min-w-[16px] h-[16px] px-[3px] rounded-[8px] bg-[#A8B0BF] text-[10px] font-bold text-[#2B3040] flex items-center justify-center tabular-nums leading-none">
                  {emptyVariant === 'trades' ? group.totalCount : group.items.length}
                </span>
              </div>
            </div>

            {/* Individual Separated Trade Cards */}
            <div className="flex flex-col w-full px-[10px]">
              {group.items.map((tr, idx) => {
                const pairObj = allPairs.find((p) => p.id === tr.pairId) ?? activePair;
                const refPrice = tr.pairId === activePair.id ? currentPrice : tr.entryPrice;
                const isOpen = tr.status === 'open';
                const isEarlyClosed = tr.status === 'early_closed';
                const earlyEligibility = isOpen
                  ? getEarlyCloseEligibility(tr, utcNowMs, earlyCloseWindowMs)
                  : null;
                const showEarlySellBtn =
                  Boolean(onRequestEarlySell) && isOpen && Boolean(earlyEligibility?.eligible);
                const liveMarketPrice = showEarlySellBtn
                  ? tr.pairId === activePair.id
                    ? currentPrice
                    : getAuthoritativeMarketPrice(pairObj, timeframe, utcNowMs)
                  : refPrice;
                const earlyEstimate = showEarlySellBtn
                  ? calculateEarlyCloseValue({
                      direction: tr.direction,
                      amount: tr.amount,
                      payoutRate: tr.payoutRate,
                      entryPrice: tr.entryPrice,
                      currentPrice: liveMarketPrice,
                      openTime: tr.openTime,
                      expiryTime: tr.expiryTime,
                      nowMs: utcNowMs,
                      volatility: pairObj.volatility,
                      priceStep: pairObj.priceStep,
                      decimals: pairObj.decimals,
                      windowMs: earlyCloseWindowMs,
                    })
                  : null;

                const realizedProfit = tr.profit ?? 0;
                const isWinning =
                  tr.status === 'won' ||
                  (isEarlyClosed && realizedProfit > 0) ||
                  (isOpen &&
                    ((tr.direction === 'buy' && refPrice > tr.entryPrice) ||
                      (tr.direction === 'sell' && refPrice < tr.entryPrice)));
                const isDraw =
                  tr.status === 'won' || tr.status === 'lost' || isEarlyClosed
                    ? realizedProfit === 0
                    : refPrice === tr.entryPrice;

                const earlyCashout = isEarlyClosed
                  ? (tr.earlyCloseAmount ?? Math.max(0, Number((tr.amount + realizedProfit).toFixed(2))))
                  : 0;
                const totalReturn = (tr.amount * (1 + tr.payoutRate / 100)).toFixed(2);
                const resultLabel = isEarlyClosed
                  ? `${earlyCashout.toFixed(2)} ${currencySymbol}`
                  : tr.status === 'won'
                  ? `+${totalReturn} ${currencySymbol}`
                  : tr.status === 'lost'
                  ? realizedProfit === 0
                    ? `${tr.amount.toFixed(2)} ${currencySymbol}`
                    : `0.00 ${currencySymbol}`
                  : isWinning
                  ? `+${totalReturn} ${currencySymbol}`
                  : isDraw
                  ? `${tr.amount.toFixed(2)} ${currencySymbol}`
                  : `0.00 ${currencySymbol}`;

                const formattedStake = tr.amount.toLocaleString('en-US', {
                  minimumFractionDigits: Math.abs(tr.amount - Math.round(tr.amount)) < 0.005 ? 0 : 2,
                  maximumFractionDigits: 2,
                });

                const durationSec = Math.max(1, Math.round((tr.expiryTime - tr.openTime) / 1000));
                const remMs = Math.max(0, tr.expiryTime - utcNowMs);
                const rightTimerText = isOpen
                  ? formatCountdown(remMs)
                  : isEarlyClosed
                  ? 'Early Closed'
                  : tr.status === 'pending'
                  ? formatTzHm(tr.expiryTime, tzOffsetMin)
                  : formatHmsDuration(durationSec);

                const isExpanded = Boolean(expandedTradeIds[tr.id]);
                const isBuy = tr.direction === 'buy';
                const isLossTone =
                  !isEarlyClosed &&
                  (tr.status === 'lost'
                    ? realizedProfit !== 0
                    : isOpen && !isWinning && !isDraw);
                const isWinTone =
                  tr.status === 'won' ||
                  isEarlyClosed ||
                  isDraw ||
                  (isOpen && isWinning);

                const resultToneClass = settings.hideTradeResults
                  ? 'text-[#9EA6BE]'
                  : isLossTone
                  ? 'text-[#FF6251]'
                  : isWinTone
                  ? 'text-[#0FAF59]'
                  : 'text-[#9EA6BE]';

                // Exact Quotex DevTools: S_Pc7.RSRCh (#0FAF59) follows direction, XgtLi.v2LRF (#FF6251) follows live P/L
                const stakeToneClass = isBuy ? 'text-[#0FAF59]' : 'text-[#FF6251]';
                const arrowBgClass = isBuy
                  ? 'bg-[#0FAF59]/22 text-[#0FAF59]'
                  : 'bg-[#FF6251]/22 text-[#FF6251]';
                const isLast = idx === group.items.length - 1;

                return (
                  <div
                    key={tr.id}
                    className={`w-full py-[11px] transition-colors ${
                      !isLast ? 'border-b border-[#3A4052]' : ''
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleCardToggle(tr.id)}
                      className="relative w-full pl-[19px] pr-[2px] text-left flex flex-wrap items-center cursor-pointer"
                    >
                      <ChevronDown
                        className={`w-[11px] h-[11px] text-[#DCE1EE] absolute left-0 top-[2.5px] transition-transform duration-[260ms] ease-[cubic-bezier(0.4,0,0.2,1)] ${
                          isExpanded ? 'rotate-180' : ''
                        }`}
                      />

                      {/* Row 1: Flags + Pair Name (Q60gU: 12px, 16px, bold) + Timer (Vlwwh: 12px, 16px, bold, ml-auto) */}
                      <div className="flex items-center w-full min-w-0 h-[16px] leading-[16px]">
                        <img
                          src={pairObj.largeIcon ?? pairObj.icon}
                          alt={tr.symbol}
                          className="w-[18px] h-[14px] object-contain shrink-0 mr-[5px]"
                        />
                        <span
                          dir="ltr"
                          className="text-[12px] font-bold font-['Roboto',Arial,Helvetica,sans-serif] text-white leading-[16px] truncate min-w-0"
                        >
                          {tr.symbol}
                        </span>
                        <span className="ml-auto pl-2 text-[12px] font-[350] font-['Roboto',Arial,Helvetica,sans-serif] tabular-nums text-white leading-[16px] whitespace-nowrap shrink-0">
                          {rightTimerText}
                        </span>
                      </div>

                      {/* Row 2: S_Pc7 (mt-8px, h-14px, 12px) + Result (XgtLi: 12px, 14px, bold, ml-auto) */}
                      <div className="mt-[8px] basis-full w-full h-[14px] flex items-center leading-[14px] min-w-0">
                        <span
                          className={`inline-flex items-center gap-[5px] text-[12px] font-normal font-['Roboto',Arial,Helvetica,sans-serif] tabular-nums leading-[14px] whitespace-nowrap shrink-0 ${stakeToneClass}`}
                        >
                          <span
                            className={`w-[13.5px] h-[13.5px] rounded-full flex items-center justify-center shrink-0 ${arrowBgClass}`}
                          >
                            {isBuy ? (
                              <ArrowUp className="w-[8.5px] h-[8.5px] stroke-[2.8]" />
                            ) : (
                              <ArrowDown className="w-[8.5px] h-[8.5px] stroke-[2.8]" />
                            )}
                          </span>
                          <span className="font-[475]">
                            {formattedStake} {currencySymbol}
                          </span>
                        </span>

                        <span
                          className={`ml-auto pl-2 text-[12px] font-bold font-['Roboto',Arial,Helvetica,sans-serif] tabular-nums leading-[14px] whitespace-nowrap shrink-0 ${resultToneClass}`}
                        >
                          {settings.hideTradeResults ? '••••' : resultLabel}
                        </span>
                      </div>
                    </button>

                    {showEarlySellBtn && earlyEstimate && earlyEstimate.cashoutAmount > 0 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onRequestEarlySell?.(tr);
                        }}
                        className="mt-[8px] w-full h-[30px] px-[10px] rounded-[4px] bg-[#026FD3] hover:bg-[#0D7DE3] active:bg-[#0261B8] text-white flex items-center justify-between transition-colors cursor-pointer"
                      >
                        <span className="text-[10.06px] font-bold tracking-[0.01em] uppercase leading-none">
                          SELL TRADE
                        </span>
                        <span className="text-[11.5px] font-semibold tabular-nums leading-none">
                          {earlyEstimate.cashoutAmount.toFixed(2)} {currencySymbol}
                        </span>
                      </button>
                    )}

                    <SmoothCollapse isOpen={isExpanded} durationMs={280}>
                      <div className="pt-2 pb-1 pl-[2px] pr-[2px]">
                        {/* Show Area + Profit/Loss line chart ONLY for completed trades; running trades show text details only */}
                        {(tr.status === 'won' || tr.status === 'lost' || isEarlyClosed) && (
                          <MobileTradeMiniChart
                            trade={tr}
                            currentRefPrice={refPrice}
                            isWinning={isWinning}
                          />
                        )}

                        <div className="flex flex-col gap-[8px] pl-[17px] text-[12px] leading-[1.3] tabular-nums">
                          {isEarlyClosed && (
                            <div>
                              <div className="text-[#7E879E] text-[10.5px] leading-[1.25] mb-[2px]">
                                Status:
                              </div>
                              <div className="text-[#0FAF59] text-[11.5px] font-semibold">
                                Early Closed ({earlyCashout.toFixed(2)} {currencySymbol})
                              </div>
                            </div>
                          )}
                          <div>
                            <div className="text-[#7E879E] text-[10.5px] leading-[1.25] mb-[2px]">
                              ID:
                            </div>
                            <div className="text-[#DCE1EE] text-[11.5px] font-medium break-all">
                              {tr.id}
                            </div>
                          </div>
                          <div>
                            <div className="text-[#7E879E] text-[10.5px] leading-[1.25] mb-[2px]">
                              Trade Pair:
                            </div>
                            <div className="text-[#DCE1EE] text-[12px] font-medium">
                              {tr.symbol}{' '}
                              <span className="text-[#8E96AF] font-normal">
                                • {tr.payoutRate}%
                              </span>
                            </div>
                          </div>
                          <div>
                            <div className="text-[#7E879E] text-[10.5px] leading-[1.25] mb-[2px]">
                              Open Price:
                            </div>
                            <div className="text-[#DCE1EE] text-[12px] font-medium font-mono-num">
                              {tr.entryPrice.toFixed(pairObj.decimals)}
                            </div>
                          </div>
                          <div>
                            <div className="text-[#7E879E] text-[10.5px] leading-[1.25] mb-[2px]">
                              {isOpen ? 'Current Price:' : 'Close Price:'}
                            </div>
                            <div className="text-[#DCE1EE] text-[12px] font-medium font-mono-num">
                              {(tr.closePrice ?? refPrice).toFixed(pairObj.decimals)}
                            </div>
                          </div>
                          <div>
                            <div className="text-[#7E879E] text-[10.5px] leading-[1.25] mb-[2px]">
                              Open Time:
                            </div>
                            <div className="text-[#DCE1EE] text-[11.5px] font-medium">
                              {formatTzFullTimestamp(tr.openTime, tzOffsetMin)}
                            </div>
                          </div>
                          {isEarlyClosed && (
                            <div>
                              <div className="text-[#7E879E] text-[10.5px] leading-[1.25] mb-[2px]">
                                Close Time:
                              </div>
                              <div className="text-[#DCE1EE] text-[11.5px] font-medium">
                                {formatTzFullTimestamp(tr.closedAtMs ?? tr.expiryTime, tzOffsetMin)}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </SmoothCollapse>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    );
  };

  const trackTransform = `translate3d(calc(${activeTab === 'trades' ? 0 : -50}% + ${dragOffsetPx}px), 0, 0)`;

  return (
    <div
      className="mob-drawer-up fixed inset-x-0 bottom-0 flex md:hidden flex-col w-full h-[min(42dvh,304px)] min-h-[220px] max-h-[340px] bg-[#2B3040] font-['Roboto',Arial,Helvetica,sans-serif] select-none z-[55] overflow-hidden shadow-[0_-12px_32px_rgba(0,0,0,0.48)]"
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      {/* Fixed Top Navigation Tabs — exact DevTools TSgN1 / w6g41 colors (#2B3040 active, #303440 inactive) */}
      <div className="flex items-stretch shrink-0 h-[42px] bg-[#303440]">
        <button
          type="button"
          onClick={() => setActiveTab('trades')}
          aria-label={t('trades')}
          className={`mob-press flex-1 min-w-0 flex items-center justify-center gap-2 cursor-pointer transition-colors ${
            activeTab === 'trades'
              ? 'bg-[#2B3040] border-t-[1.5px] border-t-[#2196F3] rounded-tr-[6px] pt-[10px] px-[11px] pb-[12px] text-white'
              : 'bg-[#303440] py-[12px] px-[11px] text-[#DCE1EE]'
          }`}
        >
          {activeTab === 'trades' ? (
            <span className="text-[12.5px] font-bold text-white leading-none truncate">
              {t('trades')}
            </span>
          ) : (
            <svg
              width="16"
              height="16"
              viewBox="0 0 16 16"
              fill="none"
              aria-hidden="true"
              className="w-[16px] h-[16px] shrink-0 text-[#DCE1EE]"
            >
              <path
                d="M2.5 5.2H13M13 5.2L10.3 2.7M13 5.2L10.3 7.7M13.5 10.8H3M3 10.8L5.7 8.3M3 10.8L5.7 13.3"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          )}
          <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#43495A] text-[#DCE1EE] text-[10px] font-bold flex items-center justify-center tabular-nums leading-none shrink-0">
            {openTradesCount}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('orders')}
          aria-label={t('orders')}
          className={`mob-press flex-1 min-w-0 flex items-center justify-center gap-2 cursor-pointer transition-colors ${
            activeTab === 'orders'
              ? 'bg-[#2B3040] border-t-[1.5px] border-t-[#2196F3] rounded-tl-[6px] pt-[10px] px-[11px] pb-[12px] text-white'
              : 'bg-[#303440] py-[12px] px-[11px] text-[#DCE1EE]'
          }`}
        >
          {activeTab === 'orders' ? (
            <span className="text-[12.5px] font-bold text-white leading-none truncate">
              {t('orders')}
            </span>
          ) : (
            <Clock className="w-[16px] h-[16px] stroke-[2.2] text-[#DCE1EE] shrink-0" />
          )}
          <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#43495A] text-[#DCE1EE] text-[10px] font-bold flex items-center justify-center tabular-nums leading-none shrink-0">
            {orders.length}
          </span>
        </button>
      </div>

      {/* Independent Horizontal Swipe Viewport housing 2 separate vertical-scroll panels */}
      <div
        ref={viewportRef}
        className="flex-1 min-h-0 w-full overflow-hidden relative"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={finishSwipe}
        onTouchCancel={finishSwipe}
      >
        <div
          className="flex w-[200%] h-full will-change-transform"
          style={{
            transform: trackTransform,
            transition: isDragging
              ? 'none'
              : 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          {/* Panel 0: Trade History (independent vertical scroll, scrollbar hidden) */}
          <div className="w-1/2 h-full flex flex-col overflow-y-auto overscroll-contain touch-pan-y [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
            {renderTradeCardList(tradeGroups, 'trades')}
          </div>

          {/* Panel 1: Pending Orders (independent vertical scroll, scrollbar hidden) */}
          <div className="w-1/2 h-full flex flex-col overflow-y-auto overscroll-contain touch-pan-y [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
            {renderTradeCardList(orderGroups, 'orders')}
          </div>
        </div>
      </div>
    </div>
  );
};
