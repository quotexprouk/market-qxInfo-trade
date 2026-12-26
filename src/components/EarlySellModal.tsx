import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import type { TimeframeKey, TradeOrder } from '../types/trading';
import { auth } from '../firebase';
import {
  DEFAULT_EARLY_CLOSE_WINDOW_MS,
  getEarlyCloseEligibility,
} from '../utils/earlyClose';

export interface EarlyCloseExecutionResult {
  tradeId: string;
  status: 'early_closed';
  closePrice: number;
  closedAtMs: number;
  cashoutAmount: number;
  profit: number;
}

interface EarlySellQuoteResponse {
  ok: boolean;
  eligible: boolean;
  reason?: string;
  alreadyClosed?: boolean;
  cashoutAmount?: number;
  profit?: number;
  currentPrice?: number;
  remainingEligibilityMs?: number;
  remainingEligibilitySec?: number;
  windowMs?: number;
  serverUtcMs?: number;
  quoteToken?: string;
  error?: string;
}

interface EarlySellModalProps {
  trade: TradeOrder;
  timeframe: TimeframeKey;
  currencySymbol: string;
  utcNowMs: number;
  windowMs?: number;
  mode: 'chart' | 'center';
  /** Marker center coordinates relative to the chart container (used when mode === 'chart'). */
  anchorX?: number;
  anchorY?: number;
  containerWidth?: number;
  containerHeight?: number;
  /** Called immediately when user closes modal via outside click / Escape. */
  onClose: () => void;
  /** Called after backend executes early close so parent updates trade list & balance atomically. */
  onClosed: (result: EarlyCloseExecutionResult) => void;
}

const MODAL_WIDTH = 172;
const MODAL_HEIGHT_EST = 94;

export const EarlySellModal: React.FC<EarlySellModalProps> = ({
  trade,
  timeframe,
  currencySymbol,
  utcNowMs,
  windowMs = DEFAULT_EARLY_CLOSE_WINDOW_MS,
  mode,
  anchorX = 0,
  anchorY = 0,
  containerWidth = 360,
  containerHeight = 360,
  onClose,
  onClosed,
}) => {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const inFlightRef = useRef(false);
  const mountedRef = useRef(true);
  const quoteTokenRef = useRef<string | undefined>(undefined);

  const [quoteLoading, setQuoteLoading] = useState(true);
  const [quoteEligible, setQuoteEligible] = useState<boolean>(true);
  const [quotedAmount, setQuotedAmount] = useState<number | null>(null);
  const [serverWindowMs, setServerWindowMs] = useState<number>(windowMs);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Local synchronized eligibility readout (server also strictly enforces this on quote & execute)
  const localElig = getEarlyCloseEligibility(trade, utcNowMs, serverWindowMs);
  const effectiveEligible = localElig.eligible && quoteEligible && !errorMsg?.includes('already');
  const displayReadyAmount =
    effectiveEligible &&
    typeof quotedAmount === 'number' &&
    Number.isFinite(quotedAmount) &&
    quotedAmount > 0
      ? quotedAmount
      : null;

  const fetchQuote = useCallback(async () => {
    try {
      const res = await fetch('/api/trades/early-close/quote', {
        method: 'POST',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          tradeId: trade.id,
          pairId: trade.pairId,
          timeframe,
          direction: trade.direction,
          amount: trade.amount,
          payoutRate: trade.payoutRate,
          entryPrice: trade.entryPrice,
          openTime: trade.openTime,
          expiryTime: trade.expiryTime,
          accountMode: trade.accountMode ?? 'live',
        }),
      });
      const data = (await res.json().catch(() => ({}))) as EarlySellQuoteResponse;
      if (!mountedRef.current) return;

      if (!res.ok) {
        if (data.alreadyClosed) {
          setQuoteEligible(false);
          setQuotedAmount(null);
          setErrorMsg(data.error || 'Trade already closed');
        } else {
          setErrorMsg(data.error || 'Unable to load early close price');
        }
        setQuoteLoading(false);
        return;
      }

      if (typeof data.windowMs === 'number' && Number.isFinite(data.windowMs)) {
        setServerWindowMs(data.windowMs);
      }
      if (!data.eligible) {
        setQuoteEligible(false);
        setQuotedAmount(null);
        quoteTokenRef.current = undefined;
      } else if (typeof data.cashoutAmount === 'number' && Number.isFinite(data.cashoutAmount)) {
        setQuoteEligible(true);
        setQuotedAmount(data.cashoutAmount);
        quoteTokenRef.current = data.quoteToken;
        setErrorMsg(null);
      }
      setQuoteLoading(false);
    } catch {
      if (!mountedRef.current) return;
      setQuoteLoading(false);
      setErrorMsg('Connection error. Please retry.');
    }
  }, [
    trade.id,
    trade.pairId,
    trade.direction,
    trade.amount,
    trade.payoutRate,
    trade.entryPrice,
    trade.openTime,
    trade.expiryTime,
    trade.accountMode,
    timeframe,
  ]);

  // Fetch initial quote immediately on open, then refresh every 1s while open
  useEffect(() => {
    setQuoteLoading(true);
    setErrorMsg(null);
    void fetchQuote();
    const timer = window.setInterval(() => {
      if (!inFlightRef.current) {
        void fetchQuote();
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [fetchQuote]);

  // Close on Escape key
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  // Outside click handler for floating chart mode (center mode uses backdrop)
  useEffect(() => {
    if (mode !== 'chart') return;
    const handleOutside = (e: PointerEvent) => {
      if (cardRef.current && cardRef.current.contains(e.target as Node)) {
        return;
      }
      onClose();
    };
    // Defer one tick so the opening tap on the marker doesn't immediately dismiss itself
    const id = window.setTimeout(() => {
      document.addEventListener('pointerdown', handleOutside, true);
    }, 0);
    return () => {
      window.clearTimeout(id);
      document.removeEventListener('pointerdown', handleOutside, true);
    };
  }, [mode, onClose]);

  const handleConfirmSell = async () => {
    if (inFlightRef.current || submitting || !effectiveEligible || displayReadyAmount === null) {
      return;
    }
    inFlightRef.current = true;
    setSubmitting(true);
    setErrorMsg(null);

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      };
      const user = auth.currentUser;
      if (user) {
        const idToken = await user.getIdToken();
        if (idToken) {
          headers.Authorization = `Bearer ${idToken}`;
        }
      }

      const res = await fetch('/api/trades/early-close/execute', {
        method: 'POST',
        cache: 'no-store',
        headers,
        body: JSON.stringify({
          tradeId: trade.id,
          pairId: trade.pairId,
          timeframe,
          direction: trade.direction,
          amount: trade.amount,
          payoutRate: trade.payoutRate,
          entryPrice: trade.entryPrice,
          openTime: trade.openTime,
          expiryTime: trade.expiryTime,
          accountMode: trade.accountMode ?? 'live',
          quoteToken: quoteTokenRef.current,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        tradeId?: string;
        status?: 'early_closed';
        closePrice?: number;
        closedAtMs?: number;
        cashoutAmount?: number;
        profit?: number;
        expired?: boolean;
        alreadyClosed?: boolean;
        error?: string;
      };

      if (!mountedRef.current) return;

      if (!res.ok || !data.ok) {
        if (data.expired || data.alreadyClosed) {
          setQuoteEligible(false);
          setQuotedAmount(null);
        }
        setErrorMsg(data.error || 'Could not close trade early.');
        setSubmitting(false);
        inFlightRef.current = false;
        return;
      }

      onClosed({
        tradeId: data.tradeId || trade.id,
        status: 'early_closed',
        closePrice: Number(data.closePrice ?? trade.entryPrice),
        closedAtMs: Number(data.closedAtMs ?? Date.now()),
        cashoutAmount: Number(data.cashoutAmount ?? 0),
        profit: Number(data.profit ?? -trade.amount),
      });
    } catch {
      if (!mountedRef.current) return;
      setErrorMsg('Network error. Please try again.');
      setSubmitting(false);
      inFlightRef.current = false;
    }
  };

  // Compute safe floating coordinates clamped inside chart bounds
  const safeLeft = Math.max(
    8,
    Math.min(Math.max(8, containerWidth - MODAL_WIDTH - 8), anchorX - MODAL_WIDTH / 2)
  );
  const aboveTop = anchorY - MODAL_HEIGHT_EST - 18;
  const belowTop = anchorY + 18;
  const safeTop =
    aboveTop >= 12
      ? aboveTop
      : Math.max(12, Math.min(Math.max(12, containerHeight - MODAL_HEIGHT_EST - 36), belowTop));

  const cardContent = (
    <div
      ref={cardRef}
      role="dialog"
      aria-label="Sell the trade"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      className="early-sell-enter select-none bg-[#313646] border border-white/[0.07] rounded-[6px] shadow-[0_8px_24px_rgba(0,0,0,0.48)] px-[11px] pt-[12px] pb-[11px] w-[172px] max-w-[calc(100vw-24px)] font-['Roboto',Arial,Helvetica,sans-serif]"
    >
      <div className="text-[13.5px] leading-[17px] font-normal text-white text-center mb-[10px] tracking-[0.005em]">
        Sell the trade
      </div>

      <button
        type="button"
        disabled={submitting || !effectiveEligible || displayReadyAmount === null || quoteLoading}
        onClick={handleConfirmSell}
        className={`relative w-full h-[36px] rounded-[4px] flex items-center justify-center overflow-hidden transition-colors duration-150 ${
          effectiveEligible && displayReadyAmount !== null && !quoteLoading
            ? 'bg-[#5B606E] hover:bg-[#666C7C] active:bg-[#505563] text-white cursor-pointer'
            : 'bg-[#525765] text-white/90 cursor-default'
        }`}
      >
        {submitting ? (
          <Loader2 className="w-[15px] h-[15px] animate-spin text-white" />
        ) : quoteLoading && displayReadyAmount === null ? (
          <span className="text-[14px] font-bold leading-none text-white/90">-</span>
        ) : displayReadyAmount !== null ? (
          <span className="text-[13.5px] font-bold leading-none tabular-nums text-white">
            {displayReadyAmount.toFixed(2)} {currencySymbol}
          </span>
        ) : (
          <span className="text-[14px] font-bold leading-none text-white/90">-</span>
        )}
      </button>

      {errorMsg && (
        <div className="mt-[6px] text-[10px] leading-[12px] text-[#FF6251] text-center break-words">
          {errorMsg}
        </div>
      )}
    </div>
  );

  if (mode === 'center') {
    return (
      <div
        className="fixed inset-0 z-[120] bg-black/45 backdrop-fade-120fps flex items-center justify-center p-4"
        onClick={onClose}
      >
        {cardContent}
      </div>
    );
  }

  return (
    <div
      className="absolute z-[45] pointer-events-auto"
      style={{
        left: `${Math.round(safeLeft)}px`,
        top: `${Math.round(safeTop)}px`,
      }}
    >
      {cardContent}
    </div>
  );
};
