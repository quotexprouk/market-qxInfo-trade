import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { Request, Response } from 'express';
import { ASSET_PAIRS } from './src/data/pairs';
import { TIMEFRAME_MS } from './src/data/chartTools';
import type { TimeframeKey } from './src/types/trading';
import {
  DEFAULT_EARLY_CLOSE_WINDOW_SEC,
  calculateEarlyCloseValue,
  getAuthoritativeMarketPrice,
  getEarlyCloseEligibility,
  getEarlyCloseWindowMs,
} from './src/utils/earlyClose';

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

// Read Firebase config for ID token verification & public Payment Policy reads (zero IAM needed)
let firebaseProjectId = '';
let firebaseDatabaseId = '';
let firebaseApiKey = '';
try {
  const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  const raw = fs.readFileSync(cfgPath, 'utf8');
  const parsed = JSON.parse(raw) as {
    projectId?: string;
    firestoreDatabaseId?: string;
    apiKey?: string;
  };
  firebaseProjectId = typeof parsed.projectId === 'string' ? parsed.projectId.trim() : '';
  firebaseDatabaseId =
    typeof parsed.firestoreDatabaseId === 'string' ? parsed.firestoreDatabaseId.trim() : '';
  firebaseApiKey = typeof parsed.apiKey === 'string' ? parsed.apiKey.trim() : '';
} catch {
  firebaseProjectId = '';
  firebaseDatabaseId = '';
  firebaseApiKey = '';
}

interface LivePaymentPolicy {
  binancePayId: string;
  autoVerifyEnabled: boolean;
  pollIntervalSec: number;
  orderExpiryMinutes: number;
  minDepositAmount: number;
  maxDepositAmount: number;
  minWithdrawalAmount: number;
  maxWithdrawalAmount: number;
  withdrawalFeePercent: number;
  depositsEnabled: boolean;
  withdrawalsEnabled: boolean;
  binancePayEnabled: boolean;
  maintenanceMode: boolean;
  paymentNotice: string;
  updatedAtMs: number;
}

const DEFAULT_SERVER_PAYMENT_POLICY: LivePaymentPolicy = {
  binancePayId: '',
  autoVerifyEnabled: true,
  pollIntervalSec: 6,
  orderExpiryMinutes: 180,
  minDepositAmount: 10,
  maxDepositAmount: 50000,
  minWithdrawalAmount: 10,
  maxWithdrawalAmount: 100000,
  withdrawalFeePercent: 10,
  depositsEnabled: true,
  withdrawalsEnabled: true,
  binancePayEnabled: true,
  maintenanceMode: false,
  paymentNotice: '',
  updatedAtMs: 0,
};

let cachedPaymentPolicy: { data: LivePaymentPolicy; expiresAtMs: number } | null = null;
const PAYMENT_POLICY_CACHE_TTL_MS = 5000;

function readFsString(fields: Record<string, unknown>, key: string): string {
  const entry = fields[key] as { stringValue?: unknown } | undefined;
  return typeof entry?.stringValue === 'string' ? entry.stringValue.trim() : '';
}

function readFsBool(fields: Record<string, unknown>, key: string, fallback: boolean): boolean {
  const entry = fields[key] as { booleanValue?: unknown } | undefined;
  return typeof entry?.booleanValue === 'boolean' ? entry.booleanValue : fallback;
}

function readFsNumber(
  fields: Record<string, unknown>,
  key: string,
  fallback: number,
  min: number,
  max: number
): number {
  const entry = fields[key] as { integerValue?: unknown; doubleValue?: unknown } | undefined;
  const raw =
    entry?.doubleValue !== undefined
      ? Number(entry.doubleValue)
      : entry?.integerValue !== undefined
      ? Number(entry.integerValue)
      : NaN;
  if (!Number.isFinite(raw)) return fallback;
  return Math.min(max, Math.max(min, raw));
}

async function getLivePaymentPolicy(): Promise<LivePaymentPolicy> {
  const now = Date.now();
  if (cachedPaymentPolicy && now < cachedPaymentPolicy.expiresAtMs) {
    return cachedPaymentPolicy.data;
  }
  if (!firebaseProjectId || !firebaseDatabaseId || !firebaseApiKey) {
    return DEFAULT_SERVER_PAYMENT_POLICY;
  }
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      firebaseProjectId
    )}/databases/${encodeURIComponent(
      firebaseDatabaseId
    )}/documents/paymentPolicies/global?key=${encodeURIComponent(firebaseApiKey)}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(url, { signal: controller.signal }).finally(() => clearTimeout(timer));
    if (res.status === 404) {
      cachedPaymentPolicy = {
        data: DEFAULT_SERVER_PAYMENT_POLICY,
        expiresAtMs: now + PAYMENT_POLICY_CACHE_TTL_MS,
      };
      return DEFAULT_SERVER_PAYMENT_POLICY;
    }
    if (!res.ok) {
      return cachedPaymentPolicy?.data ?? DEFAULT_SERVER_PAYMENT_POLICY;
    }
    const json = (await res.json()) as { fields?: Record<string, unknown> };
    const fields = json.fields && typeof json.fields === 'object' ? json.fields : {};
    const minDepositAmount = readFsNumber(fields, 'minDepositAmount', 10, 1, 100000);
    const maxDepositAmount = readFsNumber(
      fields,
      'maxDepositAmount',
      50000,
      minDepositAmount,
      1000000
    );
    const minWithdrawalAmount = readFsNumber(fields, 'minWithdrawalAmount', 10, 1, 100000);
    const maxWithdrawalAmount = readFsNumber(
      fields,
      'maxWithdrawalAmount',
      100000,
      minWithdrawalAmount,
      1000000
    );
    const parsed: LivePaymentPolicy = {
      binancePayId: readFsString(fields, 'binancePayId').slice(0, 64),
      autoVerifyEnabled: readFsBool(fields, 'autoVerifyEnabled', true),
      pollIntervalSec: Math.round(readFsNumber(fields, 'pollIntervalSec', 6, 4, 60)),
      orderExpiryMinutes: Math.round(readFsNumber(fields, 'orderExpiryMinutes', 180, 15, 360)),
      minDepositAmount,
      maxDepositAmount,
      minWithdrawalAmount,
      maxWithdrawalAmount,
      withdrawalFeePercent: Number(
        readFsNumber(fields, 'withdrawalFeePercent', 10, 0, 50).toFixed(2)
      ),
      depositsEnabled: readFsBool(fields, 'depositsEnabled', true),
      withdrawalsEnabled: readFsBool(fields, 'withdrawalsEnabled', true),
      binancePayEnabled: readFsBool(fields, 'binancePayEnabled', true),
      maintenanceMode: readFsBool(fields, 'maintenanceMode', false),
      paymentNotice: readFsString(fields, 'paymentNotice').slice(0, 400),
      updatedAtMs: readFsNumber(fields, 'updatedAtMs', 0, 0, 9_000_000_000_000),
    };
    cachedPaymentPolicy = { data: parsed, expiresAtMs: now + PAYMENT_POLICY_CACHE_TTL_MS };
    return parsed;
  } catch {
    return cachedPaymentPolicy?.data ?? DEFAULT_SERVER_PAYMENT_POLICY;
  }
}

interface JwkEntry {
  kid: string;
  kty: string;
  alg?: string;
  n: string;
  e: string;
}

interface CachedJwks {
  keys: Map<string, crypto.KeyObject>;
  expiresAtMs: number;
}

let cachedJwks: CachedJwks | null = null;

async function getGoogleJwks(): Promise<Map<string, crypto.KeyObject>> {
  const now = Date.now();
  if (cachedJwks && now < cachedJwks.expiresAtMs) {
    return cachedJwks.keys;
  }
  const res = await fetch(
    'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'
  );
  if (!res.ok) {
    throw new Error('Failed to fetch Firebase token signing keys');
  }
  const data = (await res.json()) as { keys?: JwkEntry[] };
  const keysMap = new Map<string, crypto.KeyObject>();
  if (Array.isArray(data.keys)) {
    for (const jwk of data.keys) {
      if (jwk && typeof jwk.kid === 'string' && jwk.kty === 'RSA') {
        const keyObj = crypto.createPublicKey({
          key: jwk as unknown as crypto.JsonWebKey,
          format: 'jwk',
        });
        keysMap.set(jwk.kid, keyObj);
      }
    }
  }
  const cc = res.headers.get('cache-control') || '';
  const maxAgeMatch = cc.match(/max-age=(\d+)/i);
  const ttlMs = maxAgeMatch ? Math.max(60, Number(maxAgeMatch[1])) * 1000 : 3600 * 1000;
  cachedJwks = { keys: keysMap, expiresAtMs: now + ttlMs };
  return keysMap;
}

function base64UrlDecode(str: string): Buffer {
  const normalized = str.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  return Buffer.from(padded, 'base64');
}

interface VerifiedFirebaseToken {
  uid: string;
  email?: string;
  emailVerified: boolean;
}

async function verifyFirebaseIdToken(token: string): Promise<VerifiedFirebaseToken | null> {
  if (!firebaseProjectId) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  try {
    const header = JSON.parse(base64UrlDecode(parts[0]).toString('utf8')) as {
      alg?: string;
      kid?: string;
    };
    if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) {
      return null;
    }

    const payload = JSON.parse(base64UrlDecode(parts[1]).toString('utf8')) as {
      aud?: string;
      iss?: string;
      sub?: string;
      exp?: number;
      iat?: number;
      email?: string;
      email_verified?: boolean;
    };

    const nowSec = Math.floor(Date.now() / 1000);
    if (payload.aud !== firebaseProjectId) return null;
    if (payload.iss !== `https://securetoken.google.com/${firebaseProjectId}`) return null;
    if (typeof payload.sub !== 'string' || payload.sub.length < 1 || payload.sub.length > 128) {
      return null;
    }
    if (typeof payload.exp !== 'number' || payload.exp <= nowSec) return null;
    if (typeof payload.iat !== 'number' || payload.iat > nowSec + 120) return null;

    const keys = await getGoogleJwks();
    const keyObj = keys.get(header.kid);
    if (!keyObj) return null;

    const signingInput = Buffer.from(`${parts[0]}.${parts[1]}`, 'utf8');
    const signature = base64UrlDecode(parts[2]);
    const valid = crypto.verify('RSA-SHA256', signingInput, keyObj, signature);
    if (!valid) return null;

    return {
      uid: payload.sub,
      email: typeof payload.email === 'string' ? payload.email : undefined,
      emailVerified: Boolean(payload.email_verified),
    };
  } catch {
    return null;
  }
}

function sanitizePublicQrUrl(raw: string | undefined): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/assets/') && !trimmed.includes('..')) {
    return trimmed;
  }
  try {
    const u = new URL(trimmed);
    if (u.protocol === 'https:') {
      return u.toString();
    }
  } catch {
    // Invalid URL ignored
  }
  return '';
}

function getBinanceConfig() {
  const apiKey = (process.env.BINANCE_API_KEY || '').trim();
  const apiSecret = (process.env.BINANCE_API_SECRET || '').trim();
  const payId = (process.env.BINANCE_PAY_ID || '').trim().slice(0, 64);
  const qrUrl = sanitizePublicQrUrl(process.env.BINANCE_PAY_QR_URL);
  return {
    configured: Boolean(apiKey && apiSecret),
    apiKey,
    apiSecret,
    payId,
    qrUrl,
  };
}

interface BinancePayTransaction {
  orderType?: string;
  transactionId?: string;
  transactionTime?: number;
  amount?: string | number;
  currency?: string;
  note?: string;
  memo?: string;
  remark?: string;
  fundsDetail?: Array<{ currency?: string; amount?: string | number }>;
  payerInfo?: { name?: string; type?: string };
}

interface BinancePayApiResponse {
  code?: string;
  message?: string;
  data?: BinancePayTransaction[];
  success?: boolean;
  msg?: string;
}

// Tracks matched txIds on the server to prevent double-crediting across requests (while allowing same-owner/order retry recovery)
interface ConsumedTxRecord {
  ts: number;
  ownerUid: string;
  orderId: string;
}
const consumedTxIds = new Map<string, ConsumedTxRecord>();
// Simple per-UID rate limit map to respect Binance API limits
const lastVerifyByUid = new Map<string, number>();
// Tracks early-closed trade IDs on the server to prevent duplicate close / double payout
const closedEarlyTrades = new Map<string, { closedAtMs: number; cashoutAmount: number; closePrice: number; profit: number }>();

const EARLY_CLOSE_SECRET = (process.env.EARLY_CLOSE_SECRET || '').trim() || crypto.randomBytes(32).toString('hex');
const EARLY_CLOSE_WINDOW_MS = getEarlyCloseWindowMs(
  Number(process.env.EARLY_CLOSE_WINDOW_SEC) || DEFAULT_EARLY_CLOSE_WINDOW_SEC
);
const EARLY_CLOSE_WINDOW_SEC = Math.round(EARLY_CLOSE_WINDOW_MS / 1000);
const ASSET_PAIR_BY_ID = new Map(ASSET_PAIRS.map((p) => [p.id, p]));
const TRADE_ID_RE = /^[a-zA-Z0-9_-]{4,80}$/;

const ALLOWED_CURRENCIES = new Set(['USDT', 'USDC', 'BUSD']);
const ORDER_ID_RE = /^[a-zA-Z0-9_-]{4,32}$/;
const FOUR_HOURS_MS = 4 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const CLOCK_SKEW_BUFFER_MS = 2 * 60 * 1000;

function pruneInMemoryMaps() {
  const now = Date.now();
  for (const [txId, rec] of consumedTxIds.entries()) {
    if (now - rec.ts > DAY_MS) consumedTxIds.delete(txId);
  }
  for (const [uid, ts] of lastVerifyByUid.entries()) {
    if (now - ts > 60 * 1000) lastVerifyByUid.delete(uid);
  }
  for (const [key, rec] of closedEarlyTrades.entries()) {
    if (now - rec.closedAtMs > DAY_MS) closedEarlyTrades.delete(key);
  }
}

interface ValidatedEarlyCloseInput {
  tradeId: string;
  pairId: string;
  timeframe: TimeframeKey;
  direction: 'buy' | 'sell';
  amount: number;
  payoutRate: number;
  entryPrice: number;
  openTime: number;
  expiryTime: number;
  accountMode: 'live' | 'demo';
}

function validateEarlyCloseBody(
  raw: Record<string, unknown>
): { ok: true; value: ValidatedEarlyCloseInput } | { ok: false; error: string } {
  const tradeId = typeof raw.tradeId === 'string' ? raw.tradeId.trim() : '';
  if (!TRADE_ID_RE.test(tradeId)) {
    return { ok: false, error: 'Invalid trade ID.' };
  }
  const pairId = typeof raw.pairId === 'string' ? raw.pairId.trim() : '';
  if (!ASSET_PAIR_BY_ID.has(pairId)) {
    return { ok: false, error: 'Unknown trading asset.' };
  }
  const tfRaw = typeof raw.timeframe === 'string' ? raw.timeframe.trim() : '1m';
  const timeframe: TimeframeKey =
    tfRaw in TIMEFRAME_MS ? (tfRaw as TimeframeKey) : '1m';
  const direction = raw.direction === 'buy' || raw.direction === 'sell' ? raw.direction : null;
  if (!direction) {
    return { ok: false, error: 'Invalid trade direction.' };
  }
  const amount = Number(raw.amount);
  if (!Number.isFinite(amount) || amount < 0.01 || amount > 10000) {
    return { ok: false, error: 'Invalid trade investment amount.' };
  }
  const payoutRate = Number(raw.payoutRate);
  if (!Number.isFinite(payoutRate) || payoutRate < 1 || payoutRate > 200) {
    return { ok: false, error: 'Invalid payout rate.' };
  }
  const entryPrice = Number(raw.entryPrice);
  if (!Number.isFinite(entryPrice) || entryPrice <= 0) {
    return { ok: false, error: 'Invalid trade entry price.' };
  }
  const openTime = Number(raw.openTime);
  const expiryTime = Number(raw.expiryTime);
  if (
    !Number.isFinite(openTime) ||
    !Number.isFinite(expiryTime) ||
    openTime < 1_700_000_000_000 ||
    expiryTime <= openTime + 1000 ||
    expiryTime - openTime > DAY_MS
  ) {
    return { ok: false, error: 'Invalid trade timestamps.' };
  }
  const accountMode: 'live' | 'demo' = raw.accountMode === 'live' ? 'live' : 'demo';
  return {
    ok: true,
    value: {
      tradeId,
      pairId,
      timeframe,
      direction,
      amount: Number(amount.toFixed(2)),
      payoutRate: Number(payoutRate.toFixed(2)),
      entryPrice,
      openTime: Math.round(openTime),
      expiryTime: Math.round(expiryTime),
      accountMode,
    },
  };
}

function signEarlyCloseQuote(payload: {
  tradeId: string;
  cashoutAmount: number;
  closePrice: number;
  quotedAtMs: number;
}): string {
  const data = `${payload.tradeId}|${payload.cashoutAmount.toFixed(2)}|${payload.closePrice}|${payload.quotedAtMs}`;
  const sig = crypto.createHmac('sha256', EARLY_CLOSE_SECRET).update(data).digest('hex').slice(0, 24);
  return `${payload.quotedAtMs}.${sig}`;
}

async function fetchBinancePayHistory(
  apiKey: string,
  apiSecret: string,
  startTimeMs: number
): Promise<{ ok: true; transactions: BinancePayTransaction[] } | { ok: false; error: string }> {
  const timestamp = Date.now();
  const safeStartTime = Math.max(timestamp - 7 * DAY_MS, Math.floor(startTimeMs));
  const queryParams = new URLSearchParams({
    startTime: String(safeStartTime),
    limit: '100',
    recvWindow: '60000',
    timestamp: String(timestamp),
  });
  const queryString = queryParams.toString();
  const signature = crypto
    .createHmac('sha256', apiSecret)
    .update(queryString)
    .digest('hex');

  const url = `https://api.binance.com/sapi/v1/pay/transactions?${queryString}&signature=${signature}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);

  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        'X-MBX-APIKEY': apiKey,
        Accept: 'application/json',
      },
      signal: controller.signal,
    });
    const text = await res.text();
    let json: BinancePayApiResponse = {};
    try {
      json = JSON.parse(text) as BinancePayApiResponse;
    } catch {
      console.warn('[binance-pay] Non-JSON response received, HTTP', res.status);
      return { ok: false, error: 'Invalid response from Binance API.' };
    }

    if (!res.ok) {
      const apiMsg =
        typeof json.msg === 'string' && json.msg
          ? json.msg
          : typeof json.message === 'string' && json.message
          ? json.message
          : `HTTP ${res.status}`;
      console.warn('[binance-pay] HTTP error', res.status, 'code:', json.code ?? 'n/a');
      return { ok: false, error: apiMsg.slice(0, 180) };
    }

    if (json.code && json.code !== '000000') {
      const apiMsg = json.message || json.msg || `Binance error ${json.code}`;
      console.warn('[binance-pay] API error code:', String(json.code));
      return { ok: false, error: String(apiMsg).slice(0, 180) };
    }

    const list = Array.isArray(json.data) ? json.data : [];
    return { ok: true, transactions: list };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Network error contacting Binance.';
    console.warn('[binance-pay] Request failed:', err instanceof Error ? err.name : 'unknown');
    return { ok: false, error: message.slice(0, 180) };
  } finally {
    clearTimeout(timer);
  }
}
async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  // Authoritative UTC clock endpoint for exact global candlestick & price synchronization
  app.get('/api/time', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.json({
      serverUtcMs: Date.now(),
    });
  });

  // Real client IP endpoint for trade history table
  app.get('/api/client-ip', (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const forwarded = req.headers['x-forwarded-for'];
    const rawIp =
      typeof forwarded === 'string'
        ? forwarded.split(',')[0].trim()
        : Array.isArray(forwarded) && forwarded.length > 0
        ? String(forwarded[0]).split(',')[0].trim()
        : req.ip || req.socket.remoteAddress || '';
    const cleanIp = rawIp.replace(/^::ffff:/, '').slice(0, 64);
    res.json({ ip: cleanIp || '' });
  });

  // Public live Payment Policy endpoint synced with Firestore paymentPolicies/global
  app.get('/api/payment-policy', async (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const policy = await getLivePaymentPolicy();
    res.json(policy);
  });

  // Authoritative Early Close eligibility window configuration
  app.get('/api/early-close/config', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      windowSec: EARLY_CLOSE_WINDOW_SEC,
      windowMs: EARLY_CLOSE_WINDOW_MS,
      serverUtcMs: Date.now(),
    });
  });

  // Retrieve authoritative live early-close quote for an active trade
  app.post('/api/trades/early-close/quote', (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    pruneInMemoryMaps();

    const parsed = validateEarlyCloseBody((req.body || {}) as Record<string, unknown>);
    if (!parsed.ok) {
      res.status(400).json({ ok: false, eligible: false, error: parsed.error });
      return;
    }

    const input = parsed.value;
    const pair = ASSET_PAIR_BY_ID.get(input.pairId)!;
    const nowMs = Date.now();

    // Check if this trade was already early-closed on the server
    const existingClose =
      closedEarlyTrades.get(`global:${input.tradeId}`) || null;
    if (existingClose) {
      res.status(409).json({
        ok: false,
        eligible: false,
        alreadyClosed: true,
        error: 'This trade has already been closed.',
        serverUtcMs: nowMs,
      });
      return;
    }

    const eligibility = getEarlyCloseEligibility(
      { status: 'open', openTime: input.openTime, expiryTime: input.expiryTime },
      nowMs,
      EARLY_CLOSE_WINDOW_MS
    );

    if (!eligibility.eligible) {
      res.json({
        ok: true,
        eligible: false,
        reason: eligibility.reason,
        tradeId: input.tradeId,
        remainingEligibilityMs: 0,
        remainingEligibilitySec: 0,
        windowMs: EARLY_CLOSE_WINDOW_MS,
        serverUtcMs: nowMs,
      });
      return;
    }

    const authPrice = getAuthoritativeMarketPrice(pair, input.timeframe, nowMs);
    const calc = calculateEarlyCloseValue({
      direction: input.direction,
      amount: input.amount,
      payoutRate: input.payoutRate,
      entryPrice: input.entryPrice,
      currentPrice: authPrice,
      openTime: input.openTime,
      expiryTime: input.expiryTime,
      nowMs,
      volatility: pair.volatility,
      priceStep: pair.priceStep,
      decimals: pair.decimals,
      windowMs: EARLY_CLOSE_WINDOW_MS,
    });

    if (calc.cashoutAmount <= 0) {
      res.json({
        ok: true,
        eligible: false,
        reason: 'value_depleted',
        tradeId: input.tradeId,
        cashoutAmount: 0,
        remainingEligibilityMs: 0,
        remainingEligibilitySec: 0,
        windowMs: EARLY_CLOSE_WINDOW_MS,
        serverUtcMs: nowMs,
      });
      return;
    }

    const quoteToken = signEarlyCloseQuote({
      tradeId: input.tradeId,
      cashoutAmount: calc.cashoutAmount,
      closePrice: calc.currentPrice,
      quotedAtMs: nowMs,
    });

    res.json({
      ok: true,
      eligible: true,
      tradeId: input.tradeId,
      cashoutAmount: calc.cashoutAmount,
      profit: calc.profit,
      currentPrice: calc.currentPrice,
      remainingEligibilityMs: eligibility.remainingEligibilityMs,
      remainingEligibilitySec: eligibility.remainingEligibilitySec,
      windowMs: EARLY_CLOSE_WINDOW_MS,
      serverUtcMs: nowMs,
      quoteToken,
    });
  });

  // Atomically validate and execute early close for a single active trade
  app.post('/api/trades/early-close/execute', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    pruneInMemoryMaps();

    const parsed = validateEarlyCloseBody((req.body || {}) as Record<string, unknown>);
    if (!parsed.ok) {
      res.status(400).json({ ok: false, error: parsed.error });
      return;
    }
    const input = parsed.value;

    // Require verified Firebase Auth ID token for Live account early closes
    const authHeader = req.headers.authorization || '';
    const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    let ownerKey = 'guest';
    if (bearerToken) {
      const verified = await verifyFirebaseIdToken(bearerToken);
      if (!verified) {
        res.status(401).json({
          ok: false,
          error: 'Session verification failed. Please sign in again.',
        });
        return;
      }
      ownerKey = verified.uid;
    } else if (input.accountMode === 'live') {
      res.status(401).json({
        ok: false,
        error: 'Please sign in to close live trades early.',
      });
      return;
    }

    const globalLockKey = `global:${input.tradeId}`;
    const ownerLockKey = `${ownerKey}:${input.tradeId}`;
    const existingOwnerClose = ownerKey !== 'guest' ? closedEarlyTrades.get(ownerLockKey) : undefined;
    if (existingOwnerClose) {
      res.json({
        ok: true,
        recovered: true,
        tradeId: input.tradeId,
        status: 'early_closed',
        closePrice: existingOwnerClose.closePrice,
        closedAtMs: existingOwnerClose.closedAtMs,
        cashoutAmount: existingOwnerClose.cashoutAmount,
        profit: existingOwnerClose.profit,
        windowMs: EARLY_CLOSE_WINDOW_MS,
        serverUtcMs: Date.now(),
      });
      return;
    }
    if (closedEarlyTrades.has(globalLockKey) || closedEarlyTrades.has(ownerLockKey)) {
      res.status(409).json({
        ok: false,
        alreadyClosed: true,
        error: 'This trade has already been closed.',
      });
      return;
    }

    const pair = ASSET_PAIR_BY_ID.get(input.pairId)!;
    const nowMs = Date.now();
    const eligibility = getEarlyCloseEligibility(
      { status: 'open', openTime: input.openTime, expiryTime: input.expiryTime },
      nowMs,
      EARLY_CLOSE_WINDOW_MS
    );

    if (!eligibility.eligible) {
      res.status(409).json({
        ok: false,
        expired: true,
        reason: eligibility.reason,
        error:
          eligibility.reason === 'near_expiry'
            ? 'Trade is too close to expiry for early sell.'
            : `Early sell window (${EARLY_CLOSE_WINDOW_SEC}s) has expired.`,
        serverUtcMs: nowMs,
      });
      return;
    }

    // Recompute settlement strictly on the server — never trust client payout values
    const closePrice = getAuthoritativeMarketPrice(pair, input.timeframe, nowMs);
    const calc = calculateEarlyCloseValue({
      direction: input.direction,
      amount: input.amount,
      payoutRate: input.payoutRate,
      entryPrice: input.entryPrice,
      currentPrice: closePrice,
      openTime: input.openTime,
      expiryTime: input.expiryTime,
      nowMs,
      volatility: pair.volatility,
      priceStep: pair.priceStep,
      decimals: pair.decimals,
      windowMs: EARLY_CLOSE_WINDOW_MS,
    });

    if (calc.cashoutAmount <= 0) {
      res.status(409).json({
        ok: false,
        expired: true,
        reason: 'value_depleted',
        error: 'Early sell is no longer available for this trade.',
        serverUtcMs: nowMs,
      });
      return;
    }

    const record = {
      closedAtMs: nowMs,
      cashoutAmount: calc.cashoutAmount,
      closePrice: calc.currentPrice,
      profit: calc.profit,
    };
    closedEarlyTrades.set(globalLockKey, record);
    closedEarlyTrades.set(ownerLockKey, record);

    res.json({
      ok: true,
      tradeId: input.tradeId,
      status: 'early_closed',
      closePrice: calc.currentPrice,
      closedAtMs: nowMs,
      cashoutAmount: calc.cashoutAmount,
      profit: calc.profit,
      windowMs: EARLY_CLOSE_WINDOW_MS,
      serverUtcMs: nowMs,
    });
  });

  // Public non-secret display config for the Complete Payment screen
  app.get('/api/binance/config', async (_req: Request, res: Response) => {
    const cfg = getBinanceConfig();
    const policy = await getLivePaymentPolicy();
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      configured: cfg.configured,
      payId: policy.binancePayId || cfg.payId,
      qrUrl: cfg.qrUrl,
      pollIntervalMs: Math.max(4000, policy.pollIntervalSec * 1000),
      minDepositAmount: policy.minDepositAmount,
      maxDepositAmount: policy.maxDepositAmount,
      minWithdrawalAmount: policy.minWithdrawalAmount,
      maxWithdrawalAmount: policy.maxWithdrawalAmount,
      withdrawalFeePercent: policy.withdrawalFeePercent,
      depositsEnabled: policy.depositsEnabled,
      withdrawalsEnabled: policy.withdrawalsEnabled,
      binancePayEnabled: policy.binancePayEnabled,
      maintenanceMode: policy.maintenanceMode,
      autoVerifyEnabled: policy.autoVerifyEnabled,
      orderExpiryMinutes: policy.orderExpiryMinutes,
    });
  });

  // Server-side Binance Pay exact-amount deposit verifier
  app.post('/api/binance/verify-deposit', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    pruneInMemoryMaps();

    const cfg = getBinanceConfig();
    if (!cfg.configured) {
      res.json({
        status: 'unconfigured',
        configured: false,
        matched: false,
        message: 'Binance API keys are not set on the server yet.',
      });
      return;
    }

    // Authenticate caller using Firebase Auth ID token
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!token) {
      res.status(401).json({
        status: 'error',
        matched: false,
        message: 'Please sign in to verify your deposit automatically.',
      });
      return;
    }

    const verifiedUser = await verifyFirebaseIdToken(token);
    if (!verifiedUser) {
      res.status(401).json({
        status: 'error',
        matched: false,
        message: 'Session verification failed. Please sign in again.',
      });
      return;
    }
    if (!verifiedUser.emailVerified) {
      res.status(403).json({
        status: 'error',
        matched: false,
        message: 'Please verify your email or sign in with Google to enable automatic balance credit.',
      });
      return;
    }

    // Validate request body strictly
    const body = (req.body || {}) as Record<string, unknown>;
    const orderId = typeof body.orderId === 'string' ? body.orderId.trim() : '';
    const expectedAmount = Number(body.expectedAmount);
    const createdAtMs = Number(body.createdAtMs);
    const currencyRaw = typeof body.currency === 'string' ? body.currency.trim().toUpperCase() : 'USDT';
    const excludeRaw = Array.isArray(body.excludeTxIds) ? body.excludeTxIds : [];

    const livePolicy = await getLivePaymentPolicy();
    if (livePolicy.maintenanceMode || !livePolicy.depositsEnabled || !livePolicy.binancePayEnabled) {
      res.status(403).json({
        status: 'error',
        matched: false,
        policyBlocked: true,
        message: livePolicy.maintenanceMode
          ? 'Payments are temporarily under maintenance.'
          : 'Binance Pay deposits are currently disabled by Payment Policy.',
      });
      return;
    }

    if (!ORDER_ID_RE.test(orderId)) {
      res.status(400).json({ status: 'error', matched: false, message: 'Invalid order ID.' });
      return;
    }
    if (
      !Number.isFinite(expectedAmount) ||
      expectedAmount < livePolicy.minDepositAmount ||
      expectedAmount > livePolicy.maxDepositAmount
    ) {
      res.status(400).json({
        status: 'error',
        matched: false,
        policyBlocked: true,
        message: `Deposit amount must be between $${livePolicy.minDepositAmount.toFixed(
          2
        )} and $${livePolicy.maxDepositAmount.toFixed(2)}.`,
      });
      return;
    }
    const now = Date.now();
    const policyWindowMs = Math.max(15, livePolicy.orderExpiryMinutes) * 60 * 1000 + 30 * 60 * 1000;
    const maxWindowMs = Math.max(FOUR_HOURS_MS, policyWindowMs);
    if (
      !Number.isFinite(createdAtMs) ||
      createdAtMs > now + 5 * 60 * 1000 ||
      now - createdAtMs > maxWindowMs
    ) {
      res.status(400).json({
        status: 'error',
        matched: false,
        message: 'Order window expired. Please start a new deposit order.',
      });
      return;
    }
    if (!ALLOWED_CURRENCIES.has(currencyRaw)) {
      res.status(400).json({ status: 'error', matched: false, message: 'Unsupported asset.' });
      return;
    }

    // Per-user cooldown to stay well within Binance rate limits
    const lastCheck = lastVerifyByUid.get(verifiedUser.uid) || 0;
    if (now - lastCheck < 3500) {
      res.json({
        status: 'pending',
        configured: true,
        matched: false,
        throttled: true,
      });
      return;
    }
    lastVerifyByUid.set(verifiedUser.uid, now);

    const excludeSet = new Set<string>();
    for (const item of excludeRaw.slice(0, 100)) {
      if (typeof item === 'string' && item.trim() && item.length <= 128) {
        excludeSet.add(item.trim());
      }
    }

    // Verify authoritative depositRequests/{orderId} in Firestore before scanning Binance
    if (!firebaseProjectId || !firebaseDatabaseId) {
      res.status(503).json({
        status: 'error',
        configured: true,
        matched: false,
        message: 'Verification storage is not configured.',
      });
      return;
    }

    let authExpectedAmount = expectedAmount;
    let authTotalCredit = expectedAmount;
    let docCreatedAtMs = 0;
    try {
      const depUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
        firebaseProjectId
      )}/databases/${encodeURIComponent(
        firebaseDatabaseId
      )}/documents/depositRequests/${encodeURIComponent(orderId)}${
        firebaseApiKey ? `?key=${encodeURIComponent(firebaseApiKey)}` : ''
      }`;
      const depRes = await fetch(depUrl, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!depRes.ok) {
        res.json({
          status: 'pending',
          configured: true,
          matched: false,
          message: 'Waiting for deposit order registration...',
        });
        return;
      }
      const depDoc = (await depRes.json()) as { fields?: Record<string, unknown> };
      const df = depDoc.fields && typeof depDoc.fields === 'object' ? depDoc.fields : {};
      const docOwner = readFsString(df, 'ownerUid');
      const docStatus = readFsString(df, 'status');
      const docCredited = readFsBool(df, 'balanceCredited', false);
      const docCurrency = readFsString(df, 'currency').toUpperCase();
      const docAmount = readFsNumber(df, 'amount', 0, 0, 1_000_000);
      const docTotalCredit = readFsNumber(df, 'totalCredit', docAmount, 0, 2_000_000);
      docCreatedAtMs = readFsNumber(df, 'createdAtMs', 0, 0, 9_000_000_000_000);

      if (docOwner !== verifiedUser.uid) {
        res.status(403).json({
          status: 'error',
          configured: true,
          matched: false,
          message: 'Deposit order ownership mismatch.',
        });
        return;
      }
      if (docStatus === 'succeeded' && docCredited) {
        const safeCredit = docTotalCredit >= docAmount && docAmount > 0 ? docTotalCredit : expectedAmount;
        res.json({
          status: 'paid',
          configured: true,
          matched: true,
          alreadyCredited: true,
          orderId,
          txId: readFsString(df, 'matchedTxId') || orderId,
          paidAmount: docAmount > 0 ? docAmount : expectedAmount,
          creditAmount: Number(safeCredit.toFixed(2)),
          currency: docCurrency || currencyRaw,
          transactionTime: readFsNumber(df, 'verifiedAtMs', now, 0, 9_000_000_000_000) || now,
        });
        return;
      }
      if (docStatus !== 'pending' || docCredited) {
        res.json({
          status: 'pending',
          configured: true,
          matched: false,
          alreadyProcessed: true,
        });
        return;
      }
      if (docCurrency && docCurrency !== currencyRaw) {
        res.status(400).json({
          status: 'error',
          configured: true,
          matched: false,
          message: 'Deposit currency mismatch.',
        });
        return;
      }
      if (docAmount <= 0 || Math.abs(docAmount - expectedAmount) >= 0.005) {
        res.status(400).json({
          status: 'error',
          configured: true,
          matched: false,
          message: 'Deposit amount mismatch.',
        });
        return;
      }
      authExpectedAmount = docAmount;
      authTotalCredit = docTotalCredit >= docAmount ? docTotalCredit : docAmount;
    } catch {
      res.status(503).json({
        status: 'error',
        configured: true,
        matched: false,
        message: 'Could not verify deposit order right now. Retrying...',
      });
      return;
    }

    // Use authoritative order creation timestamp with clock-skew buffer so phone/PC drift never drops real payments
    const safeOrderStartMs = Math.min(
      createdAtMs,
      docCreatedAtMs > 0 ? docCreatedAtMs : createdAtMs,
      now
    );
    const windowStartMs = Math.max(0, safeOrderStartMs - CLOCK_SKEW_BUFFER_MS);

    // Query Binance Pay incoming history including clock-skew buffer
    const result = await fetchBinancePayHistory(
      cfg.apiKey,
      cfg.apiSecret,
      windowStartMs
    );

    if (!result.ok) {
      res.status(502).json({
        status: 'error',
        configured: true,
        matched: false,
        message: result.error,
      });
      return;
    }

    // Atomically claim matched TxID hash in Firestore via server REQUEST_TIME so other users/orders can never reuse it.
    // If already claimed by THIS exact user & order, allow recovery so a transient client credit failure never locks the payment.
    const claimTxAtomic = async (
      txId: string,
      amt: number
    ): Promise<'claimed' | 'recovered' | 'duplicate' | 'error'> => {
      if (!firebaseProjectId || !firebaseDatabaseId) {
        return 'error';
      }
      const txHash = crypto.createHash('sha256').update(txId).digest('hex');
      const docName = `projects/${firebaseProjectId}/databases/${firebaseDatabaseId}/documents/consumedDeposits/${txHash}`;
      const commitBase = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
        firebaseProjectId
      )}/databases/${encodeURIComponent(firebaseDatabaseId)}/documents:commit`;
      const commitUrl = firebaseApiKey
        ? `${commitBase}?key=${encodeURIComponent(firebaseApiKey)}`
        : commitBase;
      const checkExistingClaimForRecovery = async (): Promise<'recovered' | 'duplicate'> => {
        try {
          const existingUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
            firebaseProjectId
          )}/databases/${encodeURIComponent(
            firebaseDatabaseId
          )}/documents/consumedDeposits/${encodeURIComponent(txHash)}${
            firebaseApiKey ? `?key=${encodeURIComponent(firebaseApiKey)}` : ''
          }`;
          const existingRes = await fetch(existingUrl, {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (!existingRes.ok) return 'duplicate';
          const existingDoc = (await existingRes.json()) as { fields?: Record<string, unknown> };
          const ef =
            existingDoc.fields && typeof existingDoc.fields === 'object' ? existingDoc.fields : {};
          const existingOwner = readFsString(ef, 'ownerUid');
          const existingOrderId = readFsString(ef, 'orderId');
          if (existingOwner === verifiedUser.uid && existingOrderId === orderId) {
            return 'recovered';
          }
          return 'duplicate';
        } catch {
          return 'duplicate';
        }
      };

      try {
        const fsRes = await fetch(commitUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            writes: [
              {
                update: {
                  name: docName,
                  fields: {
                    txHash: { stringValue: txHash },
                    ownerUid: { stringValue: verifiedUser.uid },
                    orderId: { stringValue: orderId.slice(0, 64) },
                    amount: { doubleValue: Number(amt.toFixed(6)) },
                    currency: { stringValue: currencyRaw },
                    createdAtMs: { integerValue: String(now) },
                  },
                },
                currentDocument: { exists: false },
                updateTransforms: [
                  {
                    fieldPath: 'createdAt',
                    setToServerValue: 'REQUEST_TIME',
                  },
                ],
              },
            ],
          }),
        });
        if (fsRes.ok) return 'claimed';
        if (fsRes.status === 409) {
          return checkExistingClaimForRecovery();
        }
        const errBody = await fsRes.text().catch(() => '');
        if (errBody.includes('ALREADY_EXISTS') || errBody.includes('already exists')) {
          return checkExistingClaimForRecovery();
        }
        console.warn('[binance-pay] Claim commit failed, HTTP', fsRes.status);
        return 'error';
      } catch {
        console.warn('[binance-pay] Claim commit threw network error');
        return 'error';
      }
    };

    const BLOCKED_ORDER_TYPES = new Set([
      'PAY_REFUND',
      'CRYPTO_BOX_RF',
      'C2C_HOLDING_RF',
      'PAYOUT',
      'REFUND',
    ]);
    let matchedTx: BinancePayTransaction | null = null;
    let matchedTxId = '';
    let matchedAmount = 0;
    let matchedRecovered = false;

    for (const tx of result.transactions) {
      const txId = typeof tx.transactionId === 'string' ? tx.transactionId.trim() : '';
      if (!txId || excludeSet.has(txId)) continue;

      const memClaim = consumedTxIds.get(txId);
      if (memClaim && (memClaim.ownerUid !== verifiedUser.uid || memClaim.orderId !== orderId)) {
        continue;
      }

      const orderType = typeof tx.orderType === 'string' ? tx.orderType.trim().toUpperCase() : '';
      if (BLOCKED_ORDER_TYPES.has(orderType)) continue;

      const txTime = Number(tx.transactionTime);
      if (!Number.isFinite(txTime) || txTime < windowStartMs) continue;

      // Positive amount strictly represents incoming funds on Binance Pay history.
      // Fallback to fundsDetail if top-level amount/currency is omitted on multi-asset entries.
      const topCurrency = typeof tx.currency === 'string' ? tx.currency.trim().toUpperCase() : '';
      const topAmount = Number(tx.amount);
      let effectiveAmount = 0;
      if (topCurrency === currencyRaw && Number.isFinite(topAmount) && topAmount > 0) {
        effectiveAmount = topAmount;
      } else if (Array.isArray(tx.fundsDetail) && tx.fundsDetail.length > 0) {
        let sum = 0;
        for (const fd of tx.fundsDetail) {
          const fdCurr = typeof fd?.currency === 'string' ? fd.currency.trim().toUpperCase() : '';
          const fdAmt = Number(fd?.amount);
          if (fdCurr === currencyRaw && Number.isFinite(fdAmt) && fdAmt > 0) {
            sum += fdAmt;
          }
        }
        effectiveAmount = sum;
      }
      if (!Number.isFinite(effectiveAmount) || effectiveAmount <= 0) continue;

      // If payer added a note/memo referencing a different 8-10 digit order ID, never cross-match it
      const txNote = [tx.note, tx.memo, tx.remark]
        .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
        .join(' ');
      if (txNote) {
        const mentionedIds = txNote.match(/\b\d{8,10}\b/g);
        if (mentionedIds && mentionedIds.length > 0 && !mentionedIds.includes(orderId)) {
          continue;
        }
      }

      // Exact authoritative amount match (tiny float rounding tolerance < 0.005)
      if (Math.abs(effectiveAmount - authExpectedAmount) < 0.005) {
        const claimStatus = await claimTxAtomic(txId, effectiveAmount);
        if (claimStatus === 'duplicate') {
          if (!memClaim) {
            consumedTxIds.set(txId, { ts: now, ownerUid: 'other', orderId: '' });
          }
          continue;
        }
        if (claimStatus === 'error') {
          res.status(503).json({
            status: 'error',
            configured: true,
            matched: false,
            message: 'Unable to record payment confirmation right now. Please retry shortly.',
          });
          return;
        }
        matchedTx = tx;
        matchedTxId = txId;
        matchedAmount = effectiveAmount;
        matchedRecovered = claimStatus === 'recovered';
        break;
      }
    }

    if (!matchedTx || !matchedTxId) {
      res.json({
        status: 'pending',
        configured: true,
        matched: false,
      });
      return;
    }

    consumedTxIds.set(matchedTxId, { ts: now, ownerUid: verifiedUser.uid, orderId });
    res.json({
      status: 'paid',
      configured: true,
      matched: true,
      recovered: matchedRecovered,
      orderId,
      txId: matchedTxId,
      paidAmount: matchedAmount,
      creditAmount: Number(authTotalCredit.toFixed(2)),
      currency: currencyRaw,
      transactionTime: Number(matchedTx.transactionTime) || now,
    });
  });

  const ADMIN_KEYS = new Set(['qxinfo_admin', 'admin_panel']);
  const matchesRouteKeys = (req: Request, keys: Set<string>): boolean => {
    const pathSegs = req.path
      .split('/')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    if (pathSegs.some((seg) => keys.has(seg))) return true;
    const query = req.query || {};
    for (const key of keys) {
      if (Object.prototype.hasOwnProperty.call(query, key)) return true;
    }
    for (const paramName of ['panel', 'admin', 'key', 'code', 'route']) {
      const val = query[paramName];
      if (typeof val === 'string' && keys.has(val.trim().toLowerCase().replace(/^\/+|\/+$/g, ''))) {
        return true;
      }
    }
    return false;
  };
  const isAdminHtmlRequest = (req: Request): boolean => matchesRouteKeys(req, ADMIN_KEYS);

  const injectAdminBrandingHtml = (html: string): string =>
    html
      .replace(
        /<title>[\s\S]*?<\/title>/i,
        '<title>QX Admin Panel — Control Center</title>'
      )
      .replace(
        /(<meta\s+name="description"\s+content=")[^"]*(")/i,
        '$1Standalone live control center for QUOTEX PRO.$2'
      )
      .replace(
        /(<meta\s+name="theme-color"\s+content=")[^"]*(")/i,
        '$1#1B2139$2'
      )
      .replace(
        /(<meta\s+name="apple-mobile-web-app-title"\s+content=")[^"]*(")/i,
        '$1QX Admin$2'
      )
      .replace(
        /(<link\s+rel="manifest"\s+href=")[^"]*(")/i,
        '$1/admin-manifest.json?v=4$2'
      )
      .replace(
        /(<link\s+rel="icon"\s+type="image\/png"\s+sizes="32x32"\s+href=")[^"]*(")/i,
        '$1/admin-favicon-32x32.png?v=4$2'
      )
      .replace(
        /(<link\s+rel="icon"\s+type="image\/png"\s+sizes="64x64"\s+href=")[^"]*(")/i,
        '$1/admin-favicon-64x64.png?v=4$2'
      )
      .replace(
        /(<link\s+rel="shortcut icon"\s+href=")[^"]*(")/i,
        '$1/admin-favicon-32x32.png?v=4$2'
      )
      .replace(
        /(<link\s+rel="apple-touch-icon"\s+sizes="180x180"\s+href=")[^"]*(")/i,
        '$1/admin-apple-touch-icon.png?v=4$2'
      )
      .replace(
        /(<link\s+rel="apple-touch-icon-precomposed"\s+sizes="180x180"\s+href=")[^"]*(")/i,
        '$1/admin-apple-touch-icon.png?v=4$2'
      )
      .replace(
        /(<meta\s+property="og:title"\s+content=")[^"]*(")/i,
        '$1QX Admin Panel — Control Center$2'
      )
      .replace(
        /(<meta\s+property="og:description"\s+content=")[^"]*(")/i,
        '$1Standalone live control center for QUOTEX PRO.$2'
      )
      .replace(
        /(<meta\s+property="og:image"\s+content=")[^"]*(")/i,
        '$1/admin-pwa-512x512.png?v=4$2'
      )
      .replace(
        /(<meta\s+name="twitter:image"\s+content=")[^"]*(")/i,
        '$1/admin-pwa-512x512.png?v=4$2'
      );

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(async (req: Request, res: Response, next) => {
      if (
        req.method === 'GET' &&
        !req.path.startsWith('/api/') &&
        (req.headers.accept || '').includes('text/html') &&
        isAdminHtmlRequest(req)
      ) {
        try {
          const rawHtml = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8');
          const brandedHtml = injectAdminBrandingHtml(rawHtml);
          const transformed = await vite.transformIndexHtml(req.originalUrl, brandedHtml);
          res.status(200).setHeader('Content-Type', 'text/html; charset=utf-8').end(transformed);
          return;
        } catch (err) {
          next(err);
          return;
        }
      }
      next();
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    const indexPath = path.join(distDir, 'index.html');
    app.use(express.static(distDir));
    app.get('*', (req: Request, res: Response) => {
      if (isAdminHtmlRequest(req)) {
        try {
          const rawHtml = fs.readFileSync(indexPath, 'utf8');
          const brandedHtml = injectAdminBrandingHtml(rawHtml);
          res
            .status(200)
            .setHeader('Content-Type', 'text/html; charset=utf-8')
            .setHeader('Cache-Control', 'no-cache')
            .end(brandedHtml);
          return;
        } catch {
          // Fall through to sendFile
        }
      }
      res.sendFile(indexPath);
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server startup error:', err);
  process.exit(1);
});
