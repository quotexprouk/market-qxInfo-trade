import { AssetPair, TimeframeKey, TradeOrder } from '../types/trading';
import { getDeterministicLiveSnapshot } from './deterministicMarket';

export const DEFAULT_EARLY_CLOSE_WINDOW_SEC = 20;
export const DEFAULT_EARLY_CLOSE_WINDOW_MS = DEFAULT_EARLY_CLOSE_WINDOW_SEC * 1000;

export function getEarlyCloseWindowMs(overrideSec?: number): number {
  const sec =
    typeof overrideSec === 'number' && Number.isFinite(overrideSec)
      ? overrideSec
      : DEFAULT_EARLY_CLOSE_WINDOW_SEC;
  return Math.round(Math.max(5, Math.min(120, sec)) * 1000);
}

export interface EarlyCloseEligibility {
  eligible: boolean;
  reason?: 'not_open' | 'before_open' | 'window_expired' | 'near_expiry';
  elapsedMs: number;
  remainingEligibilityMs: number;
  remainingEligibilitySec: number;
  remainingTradeMs: number;
  progress: number; // 0 (just opened) -> 1 (window expired)
}

export function getEarlyCloseEligibility(
  trade: Pick<TradeOrder, 'status' | 'openTime' | 'expiryTime'>,
  nowMs: number,
  windowMs: number = DEFAULT_EARLY_CLOSE_WINDOW_MS
): EarlyCloseEligibility {
  const safeWindow = Math.max(1000, windowMs);
  if (trade.status !== 'open') {
    return {
      eligible: false,
      reason: 'not_open',
      elapsedMs: Math.max(0, nowMs - trade.openTime),
      remainingEligibilityMs: 0,
      remainingEligibilitySec: 0,
      remainingTradeMs: Math.max(0, trade.expiryTime - nowMs),
      progress: 1,
    };
  }

  const elapsedMs = nowMs - trade.openTime;
  const remainingTradeMs = trade.expiryTime - nowMs;

  if (elapsedMs < -2000) {
    return {
      eligible: false,
      reason: 'before_open',
      elapsedMs: 0,
      remainingEligibilityMs: 0,
      remainingEligibilitySec: 0,
      remainingTradeMs: Math.max(0, remainingTradeMs),
      progress: 0,
    };
  }

  const clampedElapsed = Math.max(0, elapsedMs);
  const remainingEligibilityMs = Math.max(0, safeWindow - clampedElapsed);

  if (remainingTradeMs <= 500) {
    return {
      eligible: false,
      reason: 'near_expiry',
      elapsedMs: clampedElapsed,
      remainingEligibilityMs: 0,
      remainingEligibilitySec: 0,
      remainingTradeMs: Math.max(0, remainingTradeMs),
      progress: 1,
    };
  }

  if (remainingEligibilityMs <= 0) {
    return {
      eligible: false,
      reason: 'window_expired',
      elapsedMs: clampedElapsed,
      remainingEligibilityMs: 0,
      remainingEligibilitySec: 0,
      remainingTradeMs,
      progress: 1,
    };
  }

  return {
    eligible: true,
    elapsedMs: clampedElapsed,
    remainingEligibilityMs,
    remainingEligibilitySec: Math.max(1, Math.ceil(remainingEligibilityMs / 1000)),
    remainingTradeMs,
    progress: Math.max(0, Math.min(1, clampedElapsed / safeWindow)),
  };
}

export const EARLY_CLOSE_START_RATIO = 0.10;
export const EARLY_CLOSE_DECAY_PER_SEC = 0.05;

export interface EarlyCloseCalculation {
  cashoutAmount: number;
  profit: number;
  currentPrice: number;
  winProbability: number;
}

/**
 * Deterministic early-close cashout valuation.
 * Shared identically between backend (authoritative) and frontend (live preview).
 * Starts at 10% of the invested amount and decreases by $0.05 for each elapsed second.
 */
export function calculateEarlyCloseValue(params: {
  direction: 'buy' | 'sell';
  amount: number;
  payoutRate: number;
  entryPrice: number;
  currentPrice: number;
  openTime: number;
  expiryTime: number;
  nowMs: number;
  volatility: number;
  priceStep: number;
  decimals: number;
  windowMs?: number;
}): EarlyCloseCalculation {
  const {
    direction,
    amount,
    entryPrice,
    currentPrice,
    openTime,
    nowMs,
    volatility,
    priceStep,
    decimals,
  } = params;

  const safeStake = Math.max(0, Number(amount) || 0);
  const elapsedMs = Math.max(0, nowMs - openTime);
  const elapsedSec = Math.floor(elapsedMs / 1000);

  const baseCashout = safeStake * EARLY_CLOSE_START_RATIO;
  const decayedCashout = baseCashout - elapsedSec * EARLY_CLOSE_DECAY_PER_SEC;
  const cashoutAmount = Number(
    Math.max(0, Number.isFinite(decayedCashout) ? decayedCashout : 0).toFixed(2)
  );
  const profit = Number((cashoutAmount - safeStake).toFixed(2));

  const sigma = Math.max(
    (Number(volatility) || 0) * 1.4,
    (Number(priceStep) || 0) * 4,
    Math.abs(entryPrice) * 0.00012,
    1e-8
  );
  const dirSign = direction === 'buy' ? 1 : -1;
  const z = ((currentPrice - entryPrice) * dirSign) / sigma;
  const winProb = 1 / (1 + Math.exp(-z * 1.45));

  return {
    cashoutAmount,
    profit,
    currentPrice: Number(currentPrice.toFixed(Math.max(0, decimals))),
    winProbability: Number(winProb.toFixed(4)),
  };
}

export function getAuthoritativeMarketPrice(
  pair: AssetPair,
  timeframe: TimeframeKey | undefined,
  nowMs: number
): number {
  const safeTf: TimeframeKey = timeframe ?? '1m';
  return getDeterministicLiveSnapshot(pair, safeTf, nowMs).displayPrice;
}
