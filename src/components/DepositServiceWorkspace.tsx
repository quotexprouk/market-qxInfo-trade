import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useManualPullRefresh } from '../utils/manualPullRefresh';
import {
  AlertCircle,
  ArrowDownToLine,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Cloud,
  Copy,
  Edit3,
  History,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import { CurrencyCode, ManagedUserRecord } from '../types/trading';
import { getCurrencyConfig } from '../data/currencies';
import { CloudDepositRequest, DepositRequestStatus } from '../firebase';
import {
  CRYPTO_DEPOSIT_METHODS,
  DepositPaymentMethod,
  EPAY_DEPOSIT_METHODS,
  POPULAR_DEPOSIT_METHODS,
} from '../data/depositMethods';
import {
  DEPOSIT_PENDING_EXPIRY_MS,
  DEPOSIT_RECENT_HISTORY_MS,
  formatDateParts,
  isDepositPendingExpired,
} from '../utils/financialHistory';

const PAYMENT_ICON_MAP: Record<string, { src: string; wide?: boolean }> = {
  'binance-pay': { src: '/assets/icons/payments/binance_pay.png' },
  'bybit-pay': { src: '/assets/icons/payments/bybit_pay.png' },
  bkash: { src: '/assets/icons/payments/bkash.png' },
  nagad: { src: '/assets/icons/payments/nagad.png' },
  'usdt-trc20': { src: '/assets/icons/payments/usdt_trc20.png', wide: true },
  'usdt-erc20': { src: '/assets/icons/payments/usdt_erc20.png', wide: true },
  'usdt-bep20': { src: '/assets/icons/payments/usdt_bep20.png', wide: true },
  'usdt-polygon': { src: '/assets/icons/payments/usdt_polygon.png', wide: true },
  'usdc-erc20': { src: '/assets/icons/payments/usdc_erc20.png', wide: true },
  btc: { src: '/assets/icons/payments/btc.png' },
  eth: { src: '/assets/icons/payments/eth.png' },
  ltc: { src: '/assets/icons/payments/ltc.png' },
  bch: { src: '/assets/icons/payments/bch.png' },
  trx: { src: '/assets/icons/payments/trx.png' },
};

function buildUniquePaymentMethods(): DepositPaymentMethod[] {
  const seen = new Set<string>();
  const out: DepositPaymentMethod[] = [];
  for (const m of [
    ...POPULAR_DEPOSIT_METHODS,
    ...EPAY_DEPOSIT_METHODS,
    ...CRYPTO_DEPOSIT_METHODS,
  ]) {
    const key = m.name.trim().toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(m);
  }
  return out;
}

const ALL_PAYMENT_METHODS = buildUniquePaymentMethods();

function resolveMethodId(methodName: string, providedId?: string): string {
  if (providedId && PAYMENT_ICON_MAP[providedId]) return providedId;
  const lower = (methodName || '').trim().toLowerCase();
  const matched = ALL_PAYMENT_METHODS.find((m) => lower.includes(m.name.toLowerCase()));
  if (matched) return matched.id;
  if (lower.includes('binance')) return 'binance-pay';
  if (lower.includes('bybit')) return 'bybit-pay';
  if (lower.includes('bkash')) return 'bkash';
  if (lower.includes('nagad')) return 'nagad';
  if (lower.includes('trc20') || lower.includes('trc-20')) return 'usdt-trc20';
  if (lower.includes('bep20') || lower.includes('bep-20')) return 'usdt-bep20';
  if (lower.includes('erc20') || lower.includes('erc-20')) return 'usdt-erc20';
  return providedId || 'binance-pay';
}

type DepositSubTab = null | 'pending' | 'edit' | 'recent';

interface DepositUserSummary {
  key: string;
  accountUid: string;
  ownerUid?: string;
  email: string;
  nickname: string;
  firstName: string;
  lastName: string;
  fullName: string;
  country: string;
  currency: string;
  liveBalance: number;
  avatarUrl?: string;
  isOnline: boolean;
  requests: CloudDepositRequest[];
  pendingCount: number;
  succeededCount: number;
  failedCount: number;
  latestRequestAtMs: number;
}

export interface DepositServiceOverlayProps {
  open: boolean;
  isCloudAdminConnected: boolean;
  cloudAuthEmail: string | null;
  managedUsers: ManagedUserRecord[];
  depositRequests: CloudDepositRequest[];
  rulesPending?: boolean;
  historyLoading?: boolean;
  onLoadHistory?: (force?: boolean) => Promise<void> | void;
  onRefreshAll?: () => Promise<void>;
  onRefreshPending?: () => Promise<void>;
  onClose: () => void;
  onConnectCloudAdmin?: () => Promise<boolean>;
  onReviewDeposit: (
    request: CloudDepositRequest,
    nextStatus: DepositRequestStatus,
    options?: { adminNote?: string; creditLiveBalance?: boolean; refundLiveBalance?: boolean }
  ) => Promise<{ ok: boolean; message: string }>;
  onDeleteDeposit: (
    request: CloudDepositRequest
  ) => Promise<{ ok: boolean; message: string }>;
}

function formatMoney(amount: number, currency: string): string {
  const mappedCurrency = currency === 'USDT' || currency === 'USDC' ? 'USD' : currency;
  const sym = getCurrencyConfig(mappedCurrency as CurrencyCode)?.symbol || '$';
  return `${sym}${Number(amount || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatReviewedTime(ms?: number): string {
  if (!ms) return '';
  try {
    return new Date(ms).toLocaleString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

function formatRemainingTime(createdAtMs: number, nowMs: number): {
  label: string;
  urgent: boolean;
} {
  if (!createdAtMs || createdAtMs <= 0) {
    return { label: '60m left', urgent: false };
  }
  const remainMs = Math.max(0, DEPOSIT_PENDING_EXPIRY_MS - (nowMs - createdAtMs));
  const totalSec = Math.floor(remainMs / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return {
    label: `${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s left`,
    urgent: mins < 10,
  };
}

function isBinanceAutoVerified(req: CloudDepositRequest): boolean {
  return (
    req.status === 'succeeded' &&
    (req.verificationSource === 'binance_auto' ||
      (typeof req.matchedTxId === 'string' && req.matchedTxId.trim().length >= 6))
  );
}

function getEffectiveStatus(req: CloudDepositRequest, nowMs: number): DepositRequestStatus {
  return isDepositPendingExpired(req.createdAtMs, req.status, nowMs) ? 'failed' : req.status;
}

function statusMeta(req: CloudDepositRequest, nowMs: number): {
  label: string;
  className: string;
  dotColor: string;
} {
  const status = getEffectiveStatus(req, nowMs);
  if (status === 'succeeded') {
    if (isBinanceAutoVerified(req)) {
      return {
        label: 'Auto Success',
        className: 'bg-[#0FAF59]/18 border-[#0FAF59]/50 text-[#2CE07F]',
        dotColor: 'bg-[#2CE07F]',
      };
    }
    return {
      label: 'Succeeded',
      className: 'bg-[#0FAF59]/18 border-[#0FAF59]/50 text-[#2CE07F]',
      dotColor: 'bg-[#2CE07F]',
    };
  }
  if (status === 'failed') {
    return {
      label: req.status === 'pending' ? 'Expired / Failed' : 'Failed',
      className: 'bg-[#EC5543]/18 border-[#EC5543]/50 text-[#FF8C82]',
      dotColor: 'bg-[#FF6F61]',
    };
  }
  return {
    label: 'Pending',
    className: 'bg-[#F5A623]/18 border-[#F5A623]/50 text-[#FFC470]',
    dotColor: 'bg-[#F5A623]',
  };
}

function getDateTimeParts(req: CloudDepositRequest): { dateStr: string; timeStr: string } {
  if (req.dateStr && req.timeStr) {
    return { dateStr: req.dateStr, timeStr: req.timeStr };
  }
  const dt = new Date(req.createdAtMs || Date.now());
  const parts = formatDateParts(dt);
  return {
    dateStr: req.dateStr || parts.dateStr,
    timeStr: req.timeStr || parts.timeStr,
  };
}

function PaymentMethodIcon({ methodId, methodName }: { methodId: string; methodName: string }) {
  const info = PAYMENT_ICON_MAP[resolveMethodId(methodName, methodId)];
  if (info) {
    return (
      <div className="w-[36px] h-[36px] rounded-[7px] bg-[#131722] border border-[#2C3348] flex items-center justify-center shrink-0 overflow-hidden p-1">
        <img
          src={info.src}
          alt={methodName}
          className={
            info.wide ? 'w-full h-auto max-h-[22px] object-contain' : 'w-[24px] h-[24px] object-contain'
          }
        />
      </div>
    );
  }
  return (
    <div className="w-[36px] h-[36px] rounded-[7px] bg-[#131722] border border-[#2C3348] flex items-center justify-center shrink-0">
      <ArrowDownToLine className="w-4 h-4 text-[#0095FF]" />
    </div>
  );
}

const MODAL_TRANSITION = { duration: 0.2, ease: 'easeOut' as const };

export const DepositServiceOverlay: React.FC<DepositServiceOverlayProps> = ({
  open,
  isCloudAdminConnected,
  cloudAuthEmail,
  managedUsers,
  depositRequests,
  rulesPending = false,
  historyLoading = false,
  onLoadHistory,
  onRefreshAll,
  onRefreshPending,
  onClose,
  onConnectCloudAdmin,
  onReviewDeposit,
  onDeleteDeposit,
}) => {
  const [activeTab, setActiveTab] = useState<DepositSubTab>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedUserKey, setExpandedUserKey] = useState<string | null>(null);
  const [expandedReqId, setExpandedReqId] = useState<string | null>(null);
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [savingReqId, setSavingReqId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [connectingCloud, setConnectingCloud] = useState(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  // Delete-only confirmation modal state (User History Edit)
  const [deletingReq, setDeletingReq] = useState<CloudDepositRequest | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const handleManualRefresh = async () => {
    if (activeTab === 'pending') {
      if (onRefreshPending) await onRefreshPending();
      else if (onRefreshAll) await onRefreshAll();
    } else if (activeTab === 'edit' || activeTab === 'recent') {
      if (onLoadHistory) await onLoadHistory(true);
      else if (onRefreshAll) await onRefreshAll();
    } else if (onRefreshAll) {
      await onRefreshAll();
    } else if (onRefreshPending) {
      await onRefreshPending();
    }
  };

  useManualPullRefresh(
    open && Boolean(onRefreshAll || onRefreshPending || onLoadHistory),
    'deposit-service',
    activeTab === 'pending'
      ? 'Refreshing pending deposits...'
      : activeTab === 'edit' || activeTab === 'recent'
      ? 'Refreshing deposit history...'
      : 'Refreshing deposits...',
    handleManualRefresh
  );

  useEffect(() => {
    if (!open) return;
    setNowMs(Date.now());
    setActiveTab(null);
    setSearchQuery('');
    setExpandedUserKey(null);
    setExpandedReqId(null);
    setDeletingReq(null);
    setDeleteError(null);
    setFeedback(null);
  }, [open]);

  useEffect(() => {
    setSearchQuery('');
    setExpandedUserKey(null);
    setExpandedReqId(null);
    setFeedback(null);
    if (!open || !activeTab) return;
    if (activeTab === 'pending') {
      if (onRefreshPending) void onRefreshPending();
      else if (onRefreshAll) void onRefreshAll();
    } else if (activeTab === 'edit' || activeTab === 'recent') {
      if (onLoadHistory) void onLoadHistory(true);
      else if (onRefreshAll) void onRefreshAll();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, open]);

  // Local clock tick for 1-hour pending countdown and 3-day retention (zero Firestore reads)
  useEffect(() => {
    if (!open) return;
    const intervalMs = activeTab === 'pending' ? 1000 : 15000;
    const timer = window.setInterval(() => setNowMs(Date.now()), intervalMs);
    return () => window.clearInterval(timer);
  }, [open, activeTab]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (deletingReq) {
        if (!deleteBusy) setDeletingReq(null);
      } else if (activeTab) {
        setActiveTab(null);
      } else {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, deletingReq, deleteBusy, activeTab, onClose]);

  const sortedRequests = useMemo(
    () =>
      [...depositRequests].sort(
        (a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0)
      ),
    [depositRequests]
  );

  // Strictly unverified pending deposits within 1 hour for ALL users (admins + normal users)
  const pendingRequests = useMemo(
    () =>
      sortedRequests.filter(
        (r) => r.status === 'pending' && !isDepositPendingExpired(r.createdAtMs, r.status, nowMs)
      ),
    [sortedRequests, nowMs]
  );

  // Strictly last 3 days of deposit history (used by both User History Edit & All Recent History)
  const recentThreeDayRequests = useMemo(() => {
    const cutoffMs = nowMs - DEPOSIT_RECENT_HISTORY_MS;
    return sortedRequests.filter((r) => !r.createdAtMs || r.createdAtMs >= cutoffMs);
  }, [sortedRequests, nowMs]);

  const userLookup = useMemo(() => {
    const userByUid = new Map<string, ManagedUserRecord>();
    const userByOwnerUid = new Map<string, ManagedUserRecord>();
    const userByEmail = new Map<string, ManagedUserRecord>();

    for (const u of managedUsers) {
      if (u.uid) userByUid.set(u.uid, u);
      if (u.cloudOwnerUid) userByOwnerUid.set(u.cloudOwnerUid, u);
      if (u.email) userByEmail.set(u.email.trim().toLowerCase(), u);
    }
    return { userByUid, userByOwnerUid, userByEmail };
  }, [managedUsers]);

  // Users with at least 1 deposit in the last 3 days (for User History Edit)
  const recentDepositUsers = useMemo<DepositUserSummary[]>(() => {
    const { userByUid, userByOwnerUid, userByEmail } = userLookup;
    const grouped = new Map<string, DepositUserSummary>();

    for (const req of recentThreeDayRequests) {
      const matched =
        (req.accountUid ? userByUid.get(req.accountUid) : undefined) ||
        (req.ownerUid ? userByOwnerUid.get(req.ownerUid) : undefined) ||
        (req.userEmail ? userByEmail.get(req.userEmail.trim().toLowerCase()) : undefined);

      const groupKey =
        matched?.uid || req.accountUid || req.ownerUid || req.userEmail || req.orderId;
      let summary = grouped.get(groupKey);
      if (!summary) {
        const firstName = matched?.firstName || req.firstName || '';
        const lastName = matched?.lastName || req.lastName || '';
        const displayUid = matched?.uid || req.accountUid || req.ownerUid.slice(0, 8) || '-';
        const fullName =
          `${firstName} ${lastName}`.trim() || matched?.nickname || `#${displayUid}`;
        summary = {
          key: groupKey,
          accountUid: displayUid,
          ownerUid: matched?.cloudOwnerUid || req.ownerUid,
          email: matched?.email || req.userEmail || '-',
          nickname: matched?.nickname || fullName,
          firstName,
          lastName,
          fullName,
          country: matched?.country || 'Not set',
          currency: matched?.currency || req.currency || 'USD',
          liveBalance: matched?.liveBalance ?? 0,
          avatarUrl: matched?.avatarUrl ?? undefined,
          isOnline: Boolean(matched?.isOnline && !matched?.isClosed),
          requests: [],
          pendingCount: 0,
          succeededCount: 0,
          failedCount: 0,
          latestRequestAtMs: 0,
        };
        grouped.set(groupKey, summary);
      }

      summary.requests.push(req);
      const eff = getEffectiveStatus(req, nowMs);
      if (eff === 'pending') {
        summary.pendingCount += 1;
      } else if (eff === 'succeeded') {
        summary.succeededCount += 1;
      } else {
        summary.failedCount += 1;
      }
      if ((req.createdAtMs || 0) > summary.latestRequestAtMs) {
        summary.latestRequestAtMs = req.createdAtMs || 0;
      }
    }

    return Array.from(grouped.values()).sort(
      (a, b) => b.latestRequestAtMs - a.latestRequestAtMs
    );
  }, [userLookup, recentThreeDayRequests, nowMs]);

  const userInfoByReq = useMemo(() => {
    const { userByUid, userByOwnerUid, userByEmail } = userLookup;
    const map = new Map<
      string,
      { fullName: string; email: string; accountUid: string; liveBalance: number; currency: string }
    >();
    for (const req of sortedRequests) {
      const matched =
        (req.accountUid ? userByUid.get(req.accountUid) : undefined) ||
        (req.ownerUid ? userByOwnerUid.get(req.ownerUid) : undefined) ||
        (req.userEmail ? userByEmail.get(req.userEmail.trim().toLowerCase()) : undefined);
      const displayUid = matched?.uid || req.accountUid || req.ownerUid.slice(0, 8) || '-';
      const fullName =
        `${matched?.firstName || req.firstName || ''} ${matched?.lastName || req.lastName || ''}`.trim() ||
        matched?.nickname ||
        `#${displayUid}`;
      map.set(req.orderId, {
        fullName,
        email: matched?.email || req.userEmail || '-',
        accountUid: displayUid,
        liveBalance: matched?.liveBalance ?? 0,
        currency: matched?.currency || req.currency || 'USD',
      });
    }
    return map;
  }, [userLookup, sortedRequests]);

  const normalizedSearch = searchQuery.trim().toLowerCase();

  const matchesReqSearch = (req: CloudDepositRequest): boolean => {
    if (!normalizedSearch) return true;
    const u = userInfoByReq.get(req.orderId);
    const { dateStr } = getDateTimeParts(req);
    const haystack = [
      req.orderId,
      req.accountUid || u?.accountUid || '',
      req.userEmail || u?.email || '',
      req.firstName || '',
      req.lastName || '',
      req.method,
      req.promoCode,
      req.matchedTxId,
      getEffectiveStatus(req, nowMs),
      dateStr,
      u?.fullName || '',
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(normalizedSearch);
  };

  const matchesUserSearch = (u: DepositUserSummary): boolean => {
    if (!normalizedSearch) return true;
    const haystack = [u.accountUid, u.email, u.nickname, u.fullName, u.country]
      .join(' ')
      .toLowerCase();
    return haystack.includes(normalizedSearch);
  };

  const handleCopy = (id: string, text: string) => {
    if (!text) return;
    try {
      void navigator.clipboard?.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1500);
    } catch {
      // Ignore clipboard restriction
    }
  };

  const handleReviewAction = async (
    req: CloudDepositRequest,
    nextStatus: DepositRequestStatus,
    options?: { creditLiveBalance?: boolean; refundLiveBalance?: boolean }
  ) => {
    setSavingReqId(req.orderId);
    setFeedback(null);
    try {
      const note = (noteDrafts[req.orderId] ?? req.adminNote ?? '').trim();
      const res = await onReviewDeposit(req, nextStatus, {
        adminNote: note,
        creditLiveBalance: options?.creditLiveBalance ?? false,
        refundLiveBalance: options?.refundLiveBalance ?? false,
      });
      setFeedback({ ok: res.ok, msg: res.message });
    } finally {
      setSavingReqId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingReq || deleteBusy) return;
    setDeleteBusy(true);
    setDeleteError(null);
    try {
      const res = await onDeleteDeposit(deletingReq);
      if (res.ok) {
        setFeedback({ ok: true, msg: res.message });
        setDeletingReq(null);
      } else {
        setDeleteError(res.message);
      }
    } finally {
      setDeleteBusy(false);
    }
  };

  const handleConnectCloud = async () => {
    if (!onConnectCloudAdmin || connectingCloud) return;
    setConnectingCloud(true);
    try {
      await onConnectCloudAdmin();
    } finally {
      setConnectingCloud(false);
    }
  };

  const renderDepositRow = (
    req: CloudDepositRequest,
    opts?: {
      showReviewButtons?: boolean;
      serialNo?: number;
    }
  ) => {
    const isExpanded = expandedReqId === req.orderId;
    const meta = statusMeta(req, nowMs);
    const isAutoBinance = isBinanceAutoVerified(req);
    const userInfo = userInfoByReq.get(req.orderId);
    const isSaving = savingReqId === req.orderId;
    const dt = getDateTimeParts(req);
    const displayName =
      userInfo?.fullName ||
      `${req.firstName || ''} ${req.lastName || ''}`.trim() ||
      `#${req.accountUid || req.orderId}`;
    const displayEmail = req.userEmail || userInfo?.email || '-';
    const displayUid = req.accountUid || userInfo?.accountUid || '-';
    const effStatus = getEffectiveStatus(req, nowMs);
    const remaining =
      effStatus === 'pending' ? formatRemainingTime(req.createdAtMs, nowMs) : null;

    return (
      <div
        key={req.orderId}
        className="bg-[#1D2231] border border-[#2C3348] rounded-[9px] overflow-hidden transition-colors hover:border-[#3A435E]"
      >
        <div
          role="button"
          tabIndex={0}
          onClick={() =>
            setExpandedReqId((prev) => (prev === req.orderId ? null : req.orderId))
          }
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setExpandedReqId((prev) => (prev === req.orderId ? null : req.orderId));
            }
          }}
          className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0 flex-1">
            {opts?.serialNo !== undefined && (
              <span className="w-[26px] h-[26px] rounded-[6px] bg-[#141824] border border-[#2B3247] text-[11px] font-mono-num font-extrabold text-[#9BA3BC] flex items-center justify-center shrink-0">
                {opts.serialNo}
              </span>
            )}
            <PaymentMethodIcon methodId={req.methodId || ''} methodName={req.method} />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[13px] font-extrabold text-white truncate">
                  {displayName}
                </span>
                <span className="text-[11px] font-mono-num text-[#8E96B0]">
                  #{req.orderId}
                </span>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-[1px] rounded-[4px] border text-[10px] font-extrabold uppercase ${meta.className}`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${meta.dotColor}`} />
                  {meta.label}
                </span>
                {remaining && (
                  <span
                    className={`inline-flex items-center gap-1 px-1.5 py-[1px] rounded-[4px] border text-[10px] font-mono-num font-extrabold ${
                      remaining.urgent
                        ? 'bg-[#EC5543]/18 border-[#EC5543]/50 text-[#FF8C82]'
                        : 'bg-[#F5A623]/12 border-[#F5A623]/35 text-[#FFC470]'
                    }`}
                  >
                    <Clock className="w-2.5 h-2.5" />
                    {remaining.label}
                  </span>
                )}
                {isAutoBinance ? (
                  <span className="inline-flex items-center gap-1 px-1.5 py-[1px] rounded-[4px] bg-[#F3BA2F]/18 border border-[#F3BA2F]/50 text-[#FCD535] text-[10px] font-extrabold uppercase">
                    <Sparkles className="w-2.5 h-2.5" />
                    Binance Auto
                  </span>
                ) : effStatus === 'succeeded' && req.verificationSource === 'manual_admin' ? (
                  <span className="px-1.5 py-[1px] rounded-[4px] bg-[#0095FF]/15 border border-[#0095FF]/40 text-[#66C2FF] text-[10px] font-extrabold uppercase">
                    Manual Admin
                  </span>
                ) : null}
                {req.balanceCredited && (
                  <span className="px-1.5 py-[1px] rounded-[4px] bg-[#0FAF59]/12 border border-[#0FAF59]/35 text-[#2CE07F] text-[10px] font-extrabold uppercase">
                    Credited
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-[#8E96B0] mt-1">
                <span className="truncate">{displayEmail}</span>
                <span className="font-mono-num">UID: {displayUid}</span>
                <span>{req.method}</span>
                <span className="font-mono-num">
                  {dt.dateStr} {dt.timeStr}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0">
            <div className="text-left sm:text-right">
              <div className="text-[14px] font-extrabold font-mono-num text-white">
                {formatMoney(req.totalCredit || req.amount, req.currency)}
              </div>
              {req.bonusAmount > 0 ? (
                <div className="text-[10.5px] font-mono-num text-[#2CE07F]">
                  +{formatMoney(req.bonusAmount, req.currency)} bonus
                </div>
              ) : userInfo ? (
                <div className="text-[10.5px] font-mono-num text-[#8E96B0]">
                  Live: {formatMoney(userInfo.liveBalance, userInfo.currency)}
                </div>
              ) : null}
            </div>

            <div className="w-7 h-7 rounded-[6px] bg-[#141824] border border-[#2B3247] flex items-center justify-center text-[#8E96B0] shrink-0">
              {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </div>
          </div>
        </div>

        {/* Pending Verification Controls: Approve, Reject, Reject & Refund */}
        {opts?.showReviewButtons && effStatus === 'pending' && (
          <div className="px-4 py-2.5 bg-[#161A26] border-t border-[#262C3F] flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2 text-[11px] min-w-0">
              <span className="text-[#FFC470] font-bold">Pending (1h window):</span>
              <span className="text-[#E6EBF5] font-semibold">
                Auto-fails after 1 hour if unverified
              </span>
              {req.matchedTxId && (
                <button
                  type="button"
                  onClick={() => handleCopy(req.orderId, req.matchedTxId)}
                  className="inline-flex items-center gap-1 px-1.5 py-[2px] rounded-[4px] bg-[#252B3E] hover:bg-[#313954] text-[#B8C0D6] text-[10px] font-bold cursor-pointer"
                >
                  {copiedId === req.orderId ? (
                    <>
                      <Check className="w-3 h-3 text-[#2CE07F]" />
                      <span className="text-[#2CE07F]">Copied TX</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>Copy TX</span>
                    </>
                  )}
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={isSaving}
                onClick={() =>
                  void handleReviewAction(req, 'succeeded', {
                    creditLiveBalance: !req.balanceCredited,
                  })
                }
                className="h-[34px] px-3.5 rounded-[6px] bg-[#0FAF59] hover:bg-[#13C264] disabled:opacity-55 text-white text-[12px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Approve</span>
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={() =>
                  void handleReviewAction(req, 'failed', {
                    creditLiveBalance: false,
                    refundLiveBalance: false,
                  })
                }
                className="h-[34px] px-3.5 rounded-[6px] bg-[#DE4A3F] hover:bg-[#EC5A4F] disabled:opacity-55 text-white text-[12px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <XCircle className="w-3.5 h-3.5" />
                <span>Reject</span>
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={() =>
                  void handleReviewAction(req, 'failed', {
                    creditLiveBalance: false,
                    refundLiveBalance: true,
                  })
                }
                className="h-[34px] px-3.5 rounded-[6px] bg-[#C97B16] hover:bg-[#DF8A1E] disabled:opacity-55 text-white text-[12px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reject &amp; Refund</span>
              </button>
            </div>
          </div>
        )}

        {/* Expandable Full Details */}
        {isExpanded && (
          <div className="px-4 py-4 bg-[#141824] border-t border-[#262C3F] flex flex-col gap-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-[11.5px]">
              <div className="px-3 py-2 rounded-[6px] bg-[#1B2030] border border-[#2A3147]">
                <div className="text-[10px] font-bold text-[#7D859F] uppercase">Depositor</div>
                <div className="text-white font-bold mt-0.5">{displayName}</div>
              </div>
              <div className="px-3 py-2 rounded-[6px] bg-[#1B2030] border border-[#2A3147]">
                <div className="text-[10px] font-bold text-[#7D859F] uppercase">Email</div>
                <div className="text-white font-semibold mt-0.5 break-all">{displayEmail}</div>
              </div>
              <div className="px-3 py-2 rounded-[6px] bg-[#1B2030] border border-[#2A3147]">
                <div className="text-[10px] font-bold text-[#7D859F] uppercase">Account UID</div>
                <div className="text-white font-mono-num font-bold mt-0.5">{displayUid}</div>
              </div>
              <div className="px-3 py-2 rounded-[6px] bg-[#1B2030] border border-[#2A3147]">
                <div className="text-[10px] font-bold text-[#7D859F] uppercase">Payment Method</div>
                <div className="text-white font-bold mt-0.5">{req.method}</div>
              </div>
              <div className="px-3 py-2 rounded-[6px] bg-[#1B2030] border border-[#2A3147]">
                <div className="text-[10px] font-bold text-[#7D859F] uppercase">
                  Amount / Bonus / Total
                </div>
                <div className="text-[#2CE07F] font-mono-num font-bold mt-0.5">
                  {formatMoney(req.amount, req.currency)}
                  {req.bonusAmount > 0 ? ` + ${formatMoney(req.bonusAmount, req.currency)}` : ''} ={' '}
                  {formatMoney(req.totalCredit || req.amount, req.currency)}
                </div>
              </div>
              <div className="px-3 py-2 rounded-[6px] bg-[#1B2030] border border-[#2A3147]">
                <div className="text-[10px] font-bold text-[#7D859F] uppercase">Date &amp; Time</div>
                <div className="text-white font-mono-num font-bold mt-0.5">
                  {dt.dateStr} &bull; {dt.timeStr}
                </div>
              </div>
              <div className="px-3 py-2 rounded-[6px] bg-[#1B2030] border border-[#2A3147]">
                <div className="text-[10px] font-bold text-[#7D859F] uppercase">
                  Verification Mode
                </div>
                <div className="font-bold mt-0.5">
                  {isAutoBinance ? (
                    <span className="text-[#FCD535]">Binance Pay Auto-Verified</span>
                  ) : effStatus === 'pending' ? (
                    <span className="text-[#FFC470]">Waiting for Verification</span>
                  ) : (
                    <span className="text-[#5CC2FF]">Manual Super Admin Review</span>
                  )}
                </div>
              </div>
              <div className="px-3 py-2 rounded-[6px] bg-[#1B2030] border border-[#2A3147]">
                <div className="text-[10px] font-bold text-[#7D859F] uppercase">
                  Matched Binance TX ID
                </div>
                <div className="flex items-center justify-between gap-2 mt-0.5">
                  <span className="text-[#2CE07F] font-mono-num font-bold break-all">
                    {req.matchedTxId || 'Not matched'}
                  </span>
                  {req.matchedTxId && (
                    <button
                      type="button"
                      onClick={() => handleCopy(`exp-${req.orderId}`, req.matchedTxId)}
                      className="text-[#8E96B0] hover:text-white cursor-pointer shrink-0"
                    >
                      {copiedId === `exp-${req.orderId}` ? (
                        <Check className="w-3.5 h-3.5 text-[#2CE07F]" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  )}
                </div>
              </div>
              <div className="px-3 py-2 rounded-[6px] bg-[#1B2030] border border-[#2A3147]">
                <div className="text-[10px] font-bold text-[#7D859F] uppercase">Promo Code</div>
                <div className="text-white font-mono-num font-bold mt-0.5">
                  {req.promoCode || 'None'}
                </div>
              </div>
            </div>

            {(req.reviewedByEmail || req.verifiedAtMs > 0 || req.adminNote) && (
              <div className="px-3 py-2 rounded-[6px] bg-[#1B2030] border border-[#2A3147] text-[11px] text-[#AEB6CC] flex flex-wrap items-center gap-x-4 gap-y-1">
                {req.reviewedByEmail ? (
                  <span>
                    <strong className="text-white">Reviewed by:</strong> {req.reviewedByEmail}
                  </span>
                ) : isAutoBinance ? (
                  <span>
                    <strong className="text-[#FCD535]">Verified by:</strong> Binance Pay API (Auto)
                  </span>
                ) : null}
                {(req.reviewedAtMs || req.verifiedAtMs) ? (
                  <span className="font-mono-num">
                    <strong className="text-white">At:</strong>{' '}
                    {formatReviewedTime(req.reviewedAtMs || req.verifiedAtMs)}
                  </span>
                ) : null}
                {req.adminNote && (
                  <span>
                    <strong className="text-white">Note:</strong> {req.adminNote}
                  </span>
                )}
              </div>
            )}

            {opts?.showReviewButtons && effStatus === 'pending' && (
              <input
                type="text"
                maxLength={300}
                value={noteDrafts[req.orderId] ?? req.adminNote ?? ''}
                onChange={(e) =>
                  setNoteDrafts((prev) => ({ ...prev, [req.orderId]: e.target.value }))
                }
                placeholder="Optional admin verification note..."
                className="w-full h-[36px] px-3 rounded-[6px] bg-[#1B2030] border border-[#2F3750] focus:border-[#0095FF] text-[12px] text-white placeholder-[#5F6882] focus:outline-none"
              />
            )}
          </div>
        )}
      </div>
    );
  };

  const renderUserDeleteCard = (u: DepositUserSummary, serialNo: number) => {
    const isExpanded = expandedUserKey === u.key;
    return (
      <div
        key={u.key}
        className="bg-[#1D2231] border border-[#2C3348] rounded-[9px] overflow-hidden transition-colors hover:border-[#3A435E]"
      >
        <div
          role="button"
          tabIndex={0}
          onClick={() => setExpandedUserKey((prev) => (prev === u.key ? null : u.key))}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setExpandedUserKey((prev) => (prev === u.key ? null : u.key));
            }
          }}
          className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <span className="w-[28px] h-[28px] rounded-[6px] bg-[#141824] border border-[#2B3247] text-[11px] font-mono-num font-extrabold text-[#9BA3BC] flex items-center justify-center shrink-0">
              {serialNo}
            </span>
            <div className="w-[40px] h-[40px] rounded-full bg-[#242B3E] border border-[#343E59] flex items-center justify-center overflow-hidden shrink-0">
              {u.avatarUrl ? (
                <img src={u.avatarUrl} alt={u.nickname} className="w-full h-full object-cover" />
              ) : (
                <span className="text-[14px] font-extrabold text-[#4DB8FF]">
                  {(u.fullName || u.email || 'U').charAt(0).toUpperCase()}
                </span>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[13.5px] font-extrabold text-white truncate">
                  {u.fullName}
                </span>
                <span
                  className={`px-1.5 py-[1px] rounded-[4px] text-[9.5px] font-extrabold uppercase ${
                    u.isOnline ? 'bg-[#0FAF59]/20 text-[#2CE07F]' : 'bg-[#2C3348] text-[#9BA3BC]'
                  }`}
                >
                  {u.isOnline ? 'Online' : 'Offline'}
                </span>
                <span className="px-1.5 py-[1px] rounded-[4px] bg-[#16263A] border border-[#0095FF]/40 text-[#5CC2FF] text-[10px] font-bold">
                  {u.requests.length} {u.requests.length === 1 ? 'deposit' : 'deposits'} (3d)
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-[#8E96B0] mt-0.5">
                <span className="truncate">{u.email}</span>
                <span className="font-mono-num">UID: {u.accountUid}</span>
                <span>{u.country}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
            <div className="flex items-center gap-1.5 text-[10.5px] font-mono-num font-extrabold">
              <span className="px-2 py-1 rounded-[5px] bg-[#F5A623]/15 text-[#FFC470]">
                P:{u.pendingCount}
              </span>
              <span className="px-2 py-1 rounded-[5px] bg-[#0FAF59]/15 text-[#2CE07F]">
                S:{u.succeededCount}
              </span>
              <span className="px-2 py-1 rounded-[5px] bg-[#EC5543]/15 text-[#FF8C82]">
                F:{u.failedCount}
              </span>
            </div>
            <div className="w-7 h-7 rounded-[6px] bg-[#141824] border border-[#2B3247] flex items-center justify-center text-[#8E96B0] shrink-0">
              {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </div>
          </div>
        </div>

        {isExpanded && (
          <div className="px-4 py-4 bg-[#141824] border-t border-[#262C3F] flex flex-col gap-2.5">
            <div className="text-[11px] font-extrabold uppercase tracking-[0.04em] text-[#8E96B0]">
              Last 3 Days Deposit History ({u.requests.length}) &mdash; Delete Only
            </div>

            {u.requests.map((req, rIdx) => {
              const sm = statusMeta(req, nowMs);
              const dt = getDateTimeParts(req);
              return (
                <div
                  key={req.orderId}
                  className="px-3.5 py-2.5 rounded-[7px] bg-[#1B2030] border border-[#2A3147] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="text-[10.5px] font-mono-num font-bold text-[#7D859F] w-5 shrink-0">
                      {rIdx + 1}.
                    </span>
                    <PaymentMethodIcon methodId={req.methodId || ''} methodName={req.method} />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[12.5px] font-extrabold text-white">
                          {req.method}
                        </span>
                        <span className="text-[11px] font-mono-num text-[#8E96B0]">
                          #{req.orderId}
                        </span>
                        <span
                          className={`px-1.5 py-[1px] rounded-[4px] border text-[9.5px] font-extrabold uppercase ${sm.className}`}
                        >
                          {sm.label}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#8E96B0] mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5">
                        <span className="font-mono-num">
                          {dt.dateStr} {dt.timeStr}
                        </span>
                        {req.matchedTxId && (
                          <span className="break-all">TX: {req.matchedTxId}</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0">
                    <span className="text-[13.5px] font-extrabold font-mono-num text-white">
                      {formatMoney(req.totalCredit || req.amount, req.currency)}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setDeleteError(null);
                        setDeletingReq(req);
                      }}
                      className="h-[32px] px-3 rounded-[6px] bg-[#2E1A1B] hover:bg-[#3F2022] border border-[#EC5543]/55 text-[#FF8C82] text-[11.5px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  const tabHeaderInfo: Record<
    Exclude<DepositSubTab, null>,
    { title: string; subtitle: string; icon: React.ReactNode }
  > = {
    pending: {
      title: 'All Pending Diposit',
      subtitle:
        'Unverified pending deposit requests for all users (1-hour window). Expired deposits auto-fail and leave this list.',
      icon: <Clock className="w-4 h-4 text-[#FFC470]" />,
    },
    edit: {
      title: 'User History Edite',
      subtitle:
        'Shows users and their deposits from the last 3 days only. Click Edit to permanently delete a history record.',
      icon: <Edit3 className="w-4 h-4 text-[#2CE07F]" />,
    },
    recent: {
      title: 'All Recent History',
      subtitle:
        'Recent deposit history from the last 3 days. Records older than 3 days are automatically removed from this list.',
      icon: <History className="w-4 h-4 text-[#D8B8FF]" />,
    },
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="deposit-service-hub"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 10 }}
          transition={MODAL_TRANSITION}
          className="keep-light-text fixed inset-0 z-[115] bg-[#151824] flex flex-col overflow-hidden select-none"
        >
          {/* Main Deposit Service Header */}
          <header className="shrink-0 bg-[#1B2030] border-b border-[#2D344A] px-4 sm:px-6 py-3.5">
            <div className="max-w-[1320px] mx-auto flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Back to Admin Dashboard"
                  className="w-[36px] h-[36px] rounded-[8px] bg-[#262C3F] hover:bg-[#333B54] border border-[#3A435C] text-white flex items-center justify-center cursor-pointer transition-colors shrink-0"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <div className="flex items-center gap-2 shrink-0">
                  <img
                    src="/assets/aistudio/quotex-white-logo-transparent_3de1cf84.png"
                    alt="QUOTEX PRO Logo"
                    className="w-[24px] h-[24px] object-contain shrink-0 theme-invert-icon"
                  />
                  <span className="text-[15px] sm:text-[16px] font-extrabold tracking-[0.04em] text-white leading-none">
                    QUOTEX PRO
                  </span>
                </div>
                <span className="h-4 w-[1px] bg-[#323A52] hidden sm:inline-block" />
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[5px] bg-[#162721] border border-[#0FAF59]/60 text-[#2CE07F] text-[10.5px] font-extrabold uppercase tracking-[0.04em]">
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                  <span>VERIFIED ADMIN</span>
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {(onRefreshAll || onRefreshPending) && (
                  <button
                    type="button"
                    onClick={() => void handleManualRefresh()}
                    disabled={historyLoading}
                    aria-label="Refresh deposits"
                    className="h-[36px] px-3 rounded-[7px] bg-[#262C3F] hover:bg-[#333B54] disabled:opacity-60 text-[#D2D8E8] hover:text-white flex items-center gap-1.5 text-[12px] font-semibold cursor-pointer transition-colors"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${historyLoading ? 'animate-spin' : ''}`} />
                    <span className="hidden sm:inline">{historyLoading ? 'Loading...' : 'Refresh'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close Deposit Service"
                  className="w-[36px] h-[36px] rounded-[7px] bg-[#262C3F] hover:bg-[#333B54] text-[#D2D8E8] hover:text-white flex items-center justify-center cursor-pointer transition-colors shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          </header>

          <div className="flex-1 min-h-0 overflow-y-auto dark-scroll overscroll-contain px-3.5 py-4 sm:p-6">
            <div className="max-w-[1320px] mx-auto flex flex-col gap-4 sm:gap-5 pb-8">
              <section className="bg-[#212636] border border-[#2E354B] rounded-[10px] p-4 sm:p-6 flex flex-col gap-4 sm:gap-5 shadow-[0_10px_30px_rgba(0,0,0,0.28)]">
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3.5 pb-4 border-b border-[#2C3348]">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h1 className="text-[17px] sm:text-[19px] font-extrabold text-white leading-snug">
                        Deposit Service
                      </h1>
                      <span className="px-2 py-[2px] rounded-[4px] bg-[#8F4DFF]/20 border border-[#A36BFF]/45 text-[#D8B8FF] text-[10px] font-extrabold uppercase">
                        Super Admin
                      </span>
                    </div>
                    <p className="text-[12px] text-[#8E96B0] mt-0.5 leading-relaxed">
                      Pending deposits stay active for 1 hour (auto-failed after expiry). History views retain the last 3 days.
                    </p>
                  </div>

                  {!isCloudAdminConnected && onConnectCloudAdmin && (
                    <button
                      type="button"
                      disabled={connectingCloud}
                      onClick={() => void handleConnectCloud()}
                      className="h-[36px] px-3.5 rounded-[6px] bg-[#0095FF] hover:bg-[#1AA1FF] disabled:opacity-60 text-white text-[12px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0 self-start lg:self-auto"
                    >
                      <Cloud className="w-3.5 h-3.5 shrink-0" />
                      <span>{connectingCloud ? 'Connecting...' : 'Connect Google Admin'}</span>
                    </button>
                  )}
                </div>

                {rulesPending && (
                  <div className="flex items-start gap-2.5 px-3.5 py-2.5 rounded-[7px] bg-[#F5A623]/12 border border-[#F5A623]/40 text-[#FFC470] text-[12px] font-semibold">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      Updated Firestore security rules are ready in the project. Publish them in Firebase Console if cloud deposit reviews show permission errors.
                    </span>
                  </div>
                )}

                {/* ONLY 3 Options inside Deposit Service */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-3.5">
                  {/* OPTION 1: ALL PENDING DIPOSIT */}
                  <button
                    type="button"
                    onClick={() => setActiveTab('pending')}
                    className="group min-h-[92px] px-4 py-4 rounded-[8px] bg-[#181C29] hover:bg-[#1D2233] border border-[#2C3348] hover:border-[#F5A623]/75 flex items-center justify-between gap-3 cursor-pointer transition-all text-left w-full"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-[44px] h-[44px] rounded-[8px] bg-[#2B2214] border border-[#F5A623]/55 flex items-center justify-center shrink-0">
                        <Clock className="w-[19px] h-[19px] text-[#FFC470]" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[13px] font-extrabold text-white tracking-[0.02em] truncate">
                          All Pending Diposit
                        </div>
                        <div className="text-[11.5px] text-[#8E96B0] truncate mt-0.5 tabular-nums">
                          {pendingRequests.length} pending &bull; 1h timer
                        </div>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-[#6B7490] group-hover:text-[#FFC470] transition-all shrink-0" />
                  </button>

                  {/* OPTION 2: USER HISTORY EDITE */}
                  <button
                    type="button"
                    onClick={() => setActiveTab('edit')}
                    className="group min-h-[92px] px-4 py-4 rounded-[8px] bg-[#181C29] hover:bg-[#1D2233] border border-[#2C3348] hover:border-[#2CE07F]/75 flex items-center justify-between gap-3 cursor-pointer transition-all text-left w-full"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-[44px] h-[44px] rounded-[8px] bg-[#132920] border border-[#0FAF59]/50 flex items-center justify-center shrink-0">
                        <Edit3 className="w-[19px] h-[19px] text-[#2CE07F]" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[13px] font-extrabold text-white tracking-[0.02em] truncate">
                          User History Edite
                        </div>
                        <div className="text-[11.5px] text-[#8E96B0] truncate mt-0.5 tabular-nums">
                          {recentDepositUsers.length} users (last 3 days) &bull; Delete only
                        </div>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-[#6B7490] group-hover:text-[#2CE07F] transition-all shrink-0" />
                  </button>

                  {/* OPTION 3: ALL RECENT HISTORY */}
                  <button
                    type="button"
                    onClick={() => setActiveTab('recent')}
                    className="group min-h-[92px] px-4 py-4 rounded-[8px] bg-[#181C29] hover:bg-[#1D2233] border border-[#2C3348] hover:border-[#8F4DFF]/75 flex items-center justify-between gap-3 cursor-pointer transition-all text-left w-full"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-[44px] h-[44px] rounded-[8px] bg-[#211836] border border-[#6E34BC]/70 flex items-center justify-center shrink-0">
                        <History className="w-[19px] h-[19px] text-[#D8B8FF]" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[13px] font-extrabold text-white tracking-[0.02em] truncate">
                          All Recent History
                        </div>
                        <div className="text-[11.5px] text-[#8E96B0] truncate mt-0.5 tabular-nums">
                          {recentThreeDayRequests.length} records (last 3 days)
                        </div>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-[#6B7490] group-hover:text-[#D8B8FF] transition-all shrink-0" />
                  </button>
                </div>

                {/* Minimal Cloud Status Footer */}
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-3 border-t border-[#2C3348] text-[11px] text-[#8E96B0]">
                  <span className="flex items-center gap-1.5">
                    <Wallet className="w-3.5 h-3.5 text-[#2CE07F]" />
                    <strong className="text-white">Cloud Admin:</strong>{' '}
                    <span className="text-[#2CE07F] font-semibold">
                      {cloudAuthEmail || 'Not connected'}
                    </span>
                  </span>
                </div>
              </section>
            </div>
          </div>

          {/* SUB-TAB FULLSCREEN OVERLAYS */}
          <AnimatePresence>
            {activeTab && (
              <motion.div
                key={`dep-subtab-${activeTab}`}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 10 }}
                transition={MODAL_TRANSITION}
                className="fixed inset-0 z-[118] bg-[#151824] flex flex-col overflow-hidden"
              >
                <header className="shrink-0 bg-[#1B2030] border-b border-[#2D344A] px-4 sm:px-6 py-3.5">
                  <div className="max-w-[1320px] mx-auto flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-[38px] h-[38px] rounded-[8px] bg-[#212636] border border-[#343E59] flex items-center justify-center shrink-0">
                        {tabHeaderInfo[activeTab].icon}
                      </div>
                      <div className="min-w-0">
                        <h2 className="text-[15px] sm:text-[17px] font-extrabold text-white truncate">
                          {tabHeaderInfo[activeTab].title}
                        </h2>
                        <p className="text-[11px] sm:text-[11.5px] text-[#8E96B0] truncate">
                          {tabHeaderInfo[activeTab].subtitle}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {(onLoadHistory || onRefreshAll || onRefreshPending) && (
                        <button
                          type="button"
                          onClick={() => void handleManualRefresh()}
                          disabled={historyLoading}
                          aria-label="Refresh deposits"
                          className="h-[36px] px-3 rounded-[7px] bg-[#262C3F] hover:bg-[#333B54] disabled:opacity-60 text-[#D2D8E8] hover:text-white flex items-center gap-1.5 text-[12px] font-semibold cursor-pointer transition-colors"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${historyLoading ? 'animate-spin' : ''}`} />
                          <span className="hidden sm:inline">{historyLoading ? 'Loading...' : 'Refresh'}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setActiveTab(null)}
                        aria-label="Back to Deposit Service"
                        className="w-[36px] h-[36px] rounded-[7px] bg-[#262C3F] hover:bg-[#333B54] text-[#D2D8E8] hover:text-white flex items-center justify-center cursor-pointer transition-colors shrink-0"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </header>

                <div className="flex-1 min-h-0 overflow-y-auto dark-scroll overscroll-contain px-3.5 py-4 sm:p-6">
                  <div className="max-w-[1320px] mx-auto flex flex-col gap-4 pb-8">
                    <div className="relative">
                      <Search className="w-4 h-4 text-[#7D859F] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={
                          activeTab === 'edit'
                            ? 'Search by email, UID, name, or country...'
                            : 'Search by email, UID, order ID, method, promo, or TX ID...'
                        }
                        className="w-full h-[42px] pl-10 pr-4 rounded-[8px] bg-[#1D2231] border border-[#2F3750] focus:border-[#0095FF] text-[13px] text-white placeholder-[#5F6882] focus:outline-none"
                      />
                    </div>

                    {feedback && (
                      <div
                        className={`flex items-center justify-between gap-2 px-4 py-2.5 rounded-[7px] border text-[12.5px] font-bold ${
                          feedback.ok
                            ? 'bg-[#0FAF59]/15 border-[#0FAF59]/45 text-[#2CE07F]'
                            : 'bg-[#EC5543]/15 border-[#EC5543]/45 text-[#FF8C82]'
                        }`}
                      >
                        <span>{feedback.msg}</span>
                        <button
                          type="button"
                          onClick={() => setFeedback(null)}
                          className="p-0.5 opacity-80 hover:opacity-100 cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    )}

                    {/* OPTION 1: ALL PENDING DIPOSIT */}
                    {activeTab === 'pending' && (() => {
                      const list = pendingRequests.filter(matchesReqSearch);
                      if (list.length === 0) {
                        return (
                          <div className="py-16 text-center text-[#8E96B0] text-[13px] bg-[#1D2231] border border-[#2C3348] rounded-[9px]">
                            {historyLoading
                              ? 'Loading pending deposit requests...'
                              : 'No pending deposit requests loaded. Pull down from the top or tap Refresh.'}
                          </div>
                        );
                      }
                      return (
                        <div className="flex flex-col gap-3">
                          {list.map((req, idx) =>
                            renderDepositRow(req, {
                              serialNo: idx + 1,
                              showReviewButtons: true,
                            })
                          )}
                        </div>
                      );
                    })()}

                    {/* OPTION 2: USER HISTORY EDITE (Last 3 days, Delete only) */}
                    {activeTab === 'edit' && (() => {
                      const list = recentDepositUsers.filter(matchesUserSearch);
                      if (list.length === 0) {
                        return (
                          <div className="py-16 text-center text-[#8E96B0] text-[13px] bg-[#1D2231] border border-[#2C3348] rounded-[9px]">
                            {historyLoading
                              ? 'Loading deposit history...'
                              : 'No users with deposit history loaded. Pull down from the top or tap Refresh.'}
                          </div>
                        );
                      }
                      return (
                        <div className="flex flex-col gap-2.5">
                          {list.map((u, idx) => renderUserDeleteCard(u, idx + 1))}
                        </div>
                      );
                    })()}

                    {/* OPTION 3: ALL RECENT HISTORY (Last 3 days only) */}
                    {activeTab === 'recent' && (() => {
                      const list = recentThreeDayRequests.filter(matchesReqSearch);
                      if (list.length === 0) {
                        return (
                          <div className="py-16 text-center text-[#8E96B0] text-[13px] bg-[#1D2231] border border-[#2C3348] rounded-[9px]">
                            {historyLoading
                              ? 'Loading recent deposit history...'
                              : 'No deposit history loaded. Pull down from the top or tap Refresh.'}
                          </div>
                        );
                      }
                      return (
                        <div className="flex flex-col gap-2.5">
                          {list.map((req, idx) =>
                            renderDepositRow(req, {
                              serialNo: idx + 1,
                            })
                          )}
                        </div>
                      );
                    })()}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* DELETE-ONLY CONFIRMATION MODAL (Triggered by Edit button in User History Edite) */}
          <AnimatePresence>
            {deletingReq && (
              <motion.div
                key="dep-delete-modal"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16 }}
                className="fixed inset-0 z-[124] bg-black/78 backdrop-blur-[2px] flex items-center justify-center p-4"
                onClick={() => !deleteBusy && setDeletingReq(null)}
              >
                <motion.div
                  initial={{ opacity: 0, scale: 0.95, y: 12 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96, y: 10 }}
                  transition={MODAL_TRANSITION}
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-[440px] bg-[#1B2030] border border-[#313A54] rounded-[10px] shadow-[0_28px_80px_rgba(0,0,0,0.88)] flex flex-col overflow-hidden"
                >
                  <div className="px-5 py-4 bg-[#161A26] border-b border-[#2A3147] flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-[34px] h-[34px] rounded-[7px] bg-[#2E1A1B] border border-[#EC5543]/55 flex items-center justify-center shrink-0">
                        <Trash2 className="w-4 h-4 text-[#FF8C82]" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-[14.5px] font-extrabold text-white truncate">
                          Delete Deposit History
                        </h3>
                        <p className="text-[11px] text-[#8E96B0] font-mono-num truncate">
                          #{deletingReq.orderId}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={deleteBusy}
                      onClick={() => setDeletingReq(null)}
                      aria-label="Close delete confirmation"
                      className="w-[32px] h-[32px] rounded-[6px] bg-[#262C3F] hover:bg-[#333B54] text-[#D2D8E8] flex items-center justify-center cursor-pointer shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="p-5 flex flex-col gap-3.5 text-[12.5px]">
                    <p className="text-[#C8D0E4] leading-relaxed">
                      This will permanently delete this deposit history record. This action cannot be undone.
                    </p>

                    <div className="p-3.5 rounded-[7px] bg-[#141824] border border-[#2A3147] flex flex-col gap-1.5 text-[12px]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#7D859F]">Method</span>
                        <span className="font-bold text-white">{deletingReq.method}</span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#7D859F]">Amount</span>
                        <span className="font-mono-num font-extrabold text-[#2CE07F]">
                          {formatMoney(deletingReq.totalCredit || deletingReq.amount, deletingReq.currency)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#7D859F]">User</span>
                        <span className="font-semibold text-white truncate max-w-[230px]">
                          {deletingReq.userEmail || deletingReq.accountUid || '-'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#7D859F]">Date &amp; Time</span>
                        <span className="font-mono-num text-[#C8D0E4]">
                          {getDateTimeParts(deletingReq).dateStr} {getDateTimeParts(deletingReq).timeStr}
                        </span>
                      </div>
                    </div>

                    {deleteError && (
                      <div className="flex items-start gap-2 px-3 py-2 rounded-[6px] bg-[#EC5543]/15 border border-[#EC5543]/40 text-[#FF8C82] text-[12px] font-semibold">
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{deleteError}</span>
                      </div>
                    )}
                  </div>

                  <div className="px-5 py-3.5 bg-[#161A26] border-t border-[#2A3147] flex items-center justify-end gap-2.5">
                    <button
                      type="button"
                      disabled={deleteBusy}
                      onClick={() => setDeletingReq(null)}
                      className="h-[36px] px-4 rounded-[6px] bg-[#262C3F] hover:bg-[#333B54] text-[#D2D8E8] text-[12px] font-bold cursor-pointer transition-colors"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={deleteBusy}
                      onClick={() => void handleConfirmDelete()}
                      className="h-[36px] px-4 rounded-[6px] bg-[#DE4A3F] hover:bg-[#EC5A4F] disabled:opacity-60 text-white text-[12px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{deleteBusy ? 'Deleting...' : 'Delete History'}</span>
                    </button>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
