import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowDownToLine,
  ArrowLeft,
  ArrowUpFromLine,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import {
  CloudDepositRequest,
  CloudWithdrawalRequest,
  DepositRequestStatus,
  SELF_SERVICE_HISTORY_RETENTION_DAYS,
  SELF_SERVICE_HISTORY_RETENTION_MS,
  WithdrawalRequestStatus,
} from '../firebase';
import { getCurrencyConfig } from '../data/currencies';
import { CurrencyCode } from '../types/trading';
import { formatPaymentsDateTime } from '../utils/financialHistory';

type ServiceFilter = 'all' | 'pending' | 'succeeded' | 'failed';

export interface AdminSelfServiceActionResult {
  ok: boolean;
  message: string;
}

interface AdminSelfServiceOverlayProps {
  mode: 'deposit' | 'withdrawal' | null;
  ownAccountUid: string;
  ownAccountEmail: string;
  ownRoleLabel: 'SUPER ADMIN' | 'SUB-ADMIN';
  ownCurrency: string;
  ownLiveBalance: number;
  ownDeposits: CloudDepositRequest[];
  ownWithdrawals: CloudWithdrawalRequest[];
  onClose: () => void;
  onReviewOwnDeposit: (
    req: CloudDepositRequest,
    nextStatus: DepositRequestStatus,
    options?: { creditLiveBalance?: boolean }
  ) => Promise<AdminSelfServiceActionResult>;
  onReviewOwnWithdrawal: (
    req: CloudWithdrawalRequest,
    nextStatus: WithdrawalRequestStatus,
    options?: { refundLiveBalance?: boolean }
  ) => Promise<AdminSelfServiceActionResult>;
}

function formatMoney(value: number, currency: string): string {
  const sym = getCurrencyConfig((currency || 'USD') as CurrencyCode)?.symbol || '$';
  return `${sym}${Number(value || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export const AdminSelfServiceOverlay: React.FC<AdminSelfServiceOverlayProps> = ({
  mode,
  ownAccountUid,
  ownAccountEmail,
  ownRoleLabel,
  ownCurrency,
  ownLiveBalance,
  ownDeposits,
  ownWithdrawals,
  onClose,
  onReviewOwnDeposit,
  onReviewOwnWithdrawal,
}) => {
  const [filter, setFilter] = useState<ServiceFilter>('all');
  const [query, setQuery] = useState('');
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  const isDeposit = mode === 'deposit';
  const cutoffMs = Date.now() - SELF_SERVICE_HISTORY_RETENTION_MS;

  const recentDeposits = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ownDeposits
      .filter((d) => d.createdAtMs >= cutoffMs)
      .filter((d) => (filter === 'all' ? true : d.status === filter))
      .filter((d) => {
        if (!q) return true;
        return (
          d.orderId.toLowerCase().includes(q) ||
          d.method.toLowerCase().includes(q) ||
          d.matchedTxId.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  }, [ownDeposits, cutoffMs, filter, query]);

  const recentWithdrawals = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ownWithdrawals
      .filter((w) => w.createdAtMs >= cutoffMs)
      .filter((w) => (filter === 'all' ? true : w.status === filter))
      .filter((w) => {
        if (!q) return true;
        return (
          w.requestId.toLowerCase().includes(q) ||
          w.method.toLowerCase().includes(q) ||
          w.accountDetails.toLowerCase().includes(q) ||
          w.receiveType.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  }, [ownWithdrawals, cutoffMs, filter, query]);

  const depositCounts = useMemo(() => {
    const base = ownDeposits.filter((d) => d.createdAtMs >= cutoffMs);
    return {
      all: base.length,
      pending: base.filter((d) => d.status === 'pending').length,
      succeeded: base.filter((d) => d.status === 'succeeded').length,
      failed: base.filter((d) => d.status === 'failed').length,
    };
  }, [ownDeposits, cutoffMs]);

  const withdrawalCounts = useMemo(() => {
    const base = ownWithdrawals.filter((w) => w.createdAtMs >= cutoffMs);
    return {
      all: base.length,
      pending: base.filter((w) => w.status === 'pending').length,
      succeeded: base.filter((w) => w.status === 'succeeded').length,
      failed: base.filter((w) => w.status === 'failed').length,
    };
  }, [ownWithdrawals, cutoffMs]);

  const counts = isDeposit ? depositCounts : withdrawalCounts;

  const handleCopy = (id: string) => {
    try {
      void navigator.clipboard.writeText(id);
    } catch {
      // Ignore clipboard failure
    }
    setCopiedId(id);
    window.setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1400);
  };

  const runDepositAction = async (
    req: CloudDepositRequest,
    nextStatus: DepositRequestStatus,
    creditLiveBalance: boolean,
    actionKey: string
  ) => {
    setBusyKey(`${req.orderId}:${actionKey}`);
    setFeedback(null);
    try {
      const res = await onReviewOwnDeposit(req, nextStatus, { creditLiveBalance });
      setFeedback({ ok: res.ok, msg: res.message });
    } finally {
      setBusyKey(null);
    }
  };

  const runWithdrawalAction = async (
    req: CloudWithdrawalRequest,
    nextStatus: WithdrawalRequestStatus,
    refundLiveBalance: boolean,
    actionKey: string
  ) => {
    setBusyKey(`${req.requestId}:${actionKey}`);
    setFeedback(null);
    try {
      const res = await onReviewOwnWithdrawal(req, nextStatus, { refundLiveBalance });
      setFeedback({ ok: res.ok, msg: res.message });
    } finally {
      setBusyKey(null);
    }
  };

  const filterTabs: Array<{ id: ServiceFilter; label: string; count: number }> = [
    { id: 'all', label: 'All', count: counts.all },
    { id: 'pending', label: 'Pending', count: counts.pending },
    { id: 'succeeded', label: 'Succeeded', count: counts.succeeded },
    { id: 'failed', label: 'Failed', count: counts.failed },
  ];

  return (
    <AnimatePresence>
      {mode && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 10 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
          className="keep-light-text fixed inset-0 z-[120] bg-[#151824] flex flex-col overflow-hidden select-none"
        >
          {/* STICKY HEADER */}
          <header className="shrink-0 bg-[#1B2030] border-b border-[#2D344A] px-4 sm:px-6 py-3.5">
            <div className="max-w-[1180px] mx-auto flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Back"
                  className="w-[38px] h-[38px] rounded-[7px] bg-[#252B3E] hover:bg-[#323A52] border border-[#363F5B] text-[#DCE1EE] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>

                <div
                  className={`w-[40px] h-[40px] rounded-[8px] border flex items-center justify-center shrink-0 ${
                    isDeposit
                      ? 'bg-[#14253B] border-[#0095FF]/55'
                      : 'bg-[#132920] border-[#0FAF59]/55'
                  }`}
                >
                  {isDeposit ? (
                    <ArrowDownToLine className="w-5 h-5 text-[#4DB8FF]" />
                  ) : (
                    <ArrowUpFromLine className="w-5 h-5 text-[#2CE07F]" />
                  )}
                </div>

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-[16px] sm:text-[18px] font-extrabold text-white truncate">
                      {isDeposit ? 'Deposit Service' : 'Withdrawal Service'}
                    </h2>
                    <span className="px-2 py-[2px] rounded-[4px] bg-[#8F4DFF]/20 border border-[#A36BFF]/45 text-[#D8B8FF] text-[10px] font-extrabold uppercase inline-flex items-center gap-1">
                      <ShieldCheck className="w-3 h-3" />
                      <span>{ownRoleLabel}</span>
                    </span>
                    <span className="px-2 py-[2px] rounded-[4px] bg-[#232A3E] border border-[#363F5B] text-[#9FB0D0] text-[10px] font-bold inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      <span>{SELF_SERVICE_HISTORY_RETENTION_DAYS}-Day Auto-Clean</span>
                    </span>
                  </div>
                  <p className="text-[11.5px] text-[#8E96B0] truncate mt-0.5">
                    Own Account Only &bull; {ownAccountEmail} &bull; UID: {ownAccountUid}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="w-[38px] h-[38px] rounded-[7px] bg-[#282E42] hover:bg-[#EC5543] border border-[#353E58] hover:border-[#EC5543] text-[#CBD3E6] hover:text-white flex items-center justify-center shrink-0 cursor-pointer transition-all"
              >
                <X className="w-4 h-4 stroke-[2.6]" />
              </button>
            </div>
          </header>

          {/* FEEDBACK BANNER */}
          {feedback && (
            <div className="shrink-0 px-4 sm:px-6 pt-3">
              <div
                className={`max-w-[1180px] mx-auto px-4 py-2.5 rounded-[7px] border text-[12.5px] font-bold flex items-center justify-between gap-3 ${
                  feedback.ok
                    ? 'bg-[#0FAF59]/14 border-[#0FAF59]/50 text-[#6FF5AA]'
                    : 'bg-[#EC5543]/14 border-[#EC5543]/50 text-[#FF9B92]'
                }`}
              >
                <span>{feedback.msg}</span>
                <button
                  type="button"
                  onClick={() => setFeedback(null)}
                  className="opacity-80 hover:opacity-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* MAIN CONTENT */}
          <div className="flex-1 min-h-0 overflow-y-auto dark-scroll p-3 sm:p-5 lg:p-6">
            <div className="max-w-[1180px] mx-auto flex flex-col gap-4">
              {/* Summary Strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="bg-[#212636] border border-[#2E354B] rounded-[10px] p-3.5">
                  <div className="text-[10.5px] font-bold uppercase tracking-[0.05em] text-[#8E96B0]">
                    My Live Balance
                  </div>
                  <div className="text-[18px] sm:text-[20px] font-extrabold font-mono-num text-white mt-1 truncate">
                    {formatMoney(ownLiveBalance, ownCurrency)}
                  </div>
                </div>
                <div className="bg-[#212636] border border-[#2E354B] rounded-[10px] p-3.5">
                  <div className="text-[10.5px] font-bold uppercase tracking-[0.05em] text-[#FFC470]">
                    Pending (3d)
                  </div>
                  <div className="text-[18px] sm:text-[20px] font-extrabold font-mono-num text-[#FFC470] mt-1">
                    {counts.pending}
                  </div>
                </div>
                <div className="bg-[#212636] border border-[#2E354B] rounded-[10px] p-3.5">
                  <div className="text-[10.5px] font-bold uppercase tracking-[0.05em] text-[#6FF5AA]">
                    Succeeded (3d)
                  </div>
                  <div className="text-[18px] sm:text-[20px] font-extrabold font-mono-num text-[#6FF5AA] mt-1">
                    {counts.succeeded}
                  </div>
                </div>
                <div className="bg-[#212636] border border-[#2E354B] rounded-[10px] p-3.5">
                  <div className="text-[10.5px] font-bold uppercase tracking-[0.05em] text-[#FF9B92]">
                    Failed (3d)
                  </div>
                  <div className="text-[18px] sm:text-[20px] font-extrabold font-mono-num text-[#FF9B92] mt-1">
                    {counts.failed}
                  </div>
                </div>
              </div>

              {/* Filter + Search Bar */}
              <div className="bg-[#1B2030] border border-[#2D344A] rounded-[10px] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {filterTabs.map((tab) => {
                    const active = filter === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setFilter(tab.id)}
                        className={`px-3 py-1.5 rounded-[6px] text-[12px] font-bold border transition-all cursor-pointer flex items-center gap-1.5 ${
                          active
                            ? isDeposit
                              ? 'bg-[#0095FF]/18 border-[#0095FF]/60 text-[#6BC5FF]'
                              : 'bg-[#0FAF59]/18 border-[#0FAF59]/60 text-[#6FF5AA]'
                            : 'bg-[#23293B] border-[#313950] text-[#9BA5C0] hover:text-white'
                        }`}
                      >
                        <span>{tab.label}</span>
                        <span className="px-1.5 py-[1px] rounded-[4px] bg-black/25 text-[10.5px] tabular-nums">
                          {tab.count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="relative w-full sm:w-[260px]">
                  <Search className="w-3.5 h-3.5 text-[#7D859F] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={
                      isDeposit
                        ? 'Search Order ID, method...'
                        : 'Search Request ID, account...'
                    }
                    className="w-full h-[36px] pl-8 pr-3 rounded-[6px] bg-[#151824] border border-[#313950] focus:border-[#0095FF] text-[12px] text-white placeholder-[#6D758F] focus:outline-none"
                  />
                </div>
              </div>

              {/* Notice Strip */}
              <div className="px-3.5 py-2.5 rounded-[8px] bg-[#1D2436] border border-[#2F3A54] text-[11.5px] text-[#A4B0CB] leading-relaxed">
                {isDeposit
                  ? 'Only your own account deposit requests from the last 3 days are shown here. Older records are automatically removed to keep this page clean.'
                  : 'Only your own account withdrawal requests from the last 3 days are shown here. Older records are automatically removed to keep this page clean.'}
              </div>

              {/* LIST: DEPOSIT SERVICE */}
              {isDeposit && (
                <div className="flex flex-col gap-3">
                  {recentDeposits.length === 0 ? (
                    <div className="bg-[#212636] border border-[#2E354B] rounded-[10px] py-12 px-4 text-center">
                      <ArrowDownToLine className="w-8 h-8 text-[#4F5A78] mx-auto mb-2.5" />
                      <div className="text-[14px] font-bold text-white">
                        No recent deposit requests
                      </div>
                      <div className="text-[12px] text-[#7D859F] mt-1">
                        Your own deposit requests from the last {SELF_SERVICE_HISTORY_RETENTION_DAYS}{' '}
                        days will appear here instantly.
                      </div>
                    </div>
                  ) : (
                    recentDeposits.map((req) => {
                      const creditAmt = Number((req.totalCredit || req.amount || 0).toFixed(2));
                      const isPending = req.status === 'pending';
                      const isSucceeded = req.status === 'succeeded';
                      const isFailed = req.status === 'failed';
                      const acceptBusy = busyKey === `${req.orderId}:accept`;
                      const rejectBusy = busyKey === `${req.orderId}:reject`;
                      const anyBusy = busyKey?.startsWith(`${req.orderId}:`) ?? false;

                      return (
                        <div
                          key={req.orderId}
                          className="bg-[#212636] border border-[#2E354B] rounded-[10px] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                        >
                          <div className="min-w-0 flex-1 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleCopy(req.orderId)}
                                className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[5px] bg-[#171B28] border border-[#303850] text-[12px] font-extrabold font-mono-num text-white hover:border-[#0095FF] cursor-pointer"
                              >
                                <span>#{req.orderId}</span>
                                {copiedId === req.orderId ? (
                                  <Check className="w-3 h-3 text-[#6FF5AA]" />
                                ) : (
                                  <Copy className="w-3 h-3 text-[#7D859F]" />
                                )}
                              </button>

                              <span
                                className={`px-2 py-0.5 rounded-[4px] text-[10.5px] font-extrabold uppercase border ${
                                  isSucceeded
                                    ? 'bg-[#0FAF59]/16 border-[#0FAF59]/50 text-[#6FF5AA]'
                                    : isFailed
                                    ? 'bg-[#EC5543]/16 border-[#EC5543]/50 text-[#FF9B92]'
                                    : 'bg-[#F5A623]/16 border-[#F5A623]/50 text-[#FFC470]'
                                }`}
                              >
                                {isPending ? 'Pending' : isSucceeded ? 'Succeeded' : 'Failed'}
                              </span>

                              {req.balanceCredited && (
                                <span className="px-2 py-0.5 rounded-[4px] bg-[#0095FF]/15 border border-[#0095FF]/45 text-[#77CBFF] text-[10px] font-bold uppercase">
                                  Credited
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                              <span className="text-[18px] font-extrabold font-mono-num text-[#2CE07F]">
                                +{formatMoney(creditAmt, req.currency || ownCurrency)}
                              </span>
                              {req.bonusAmount > 0 && (
                                <span className="text-[11.5px] text-[#9EB2D4]">
                                  Base {formatMoney(req.amount, req.currency || ownCurrency)} + Bonus{' '}
                                  {formatMoney(req.bonusAmount, req.currency || ownCurrency)}
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11.5px] text-[#8E96B0]">
                              <span className="text-[#CBD3E6] font-semibold">{req.method}</span>
                              <span>
                                {formatPaymentsDateTime({
                                  dateStr: req.dateStr || '',
                                  timeStr: req.timeStr || '',
                                  createdAtMs: req.createdAtMs,
                                })}
                              </span>
                              {req.matchedTxId && (
                                <span className="font-mono-num text-[#9FB0D0]">
                                  Tx: {req.matchedTxId}
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Action Buttons */}
                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <button
                              type="button"
                              disabled={anyBusy || isSucceeded}
                              onClick={() =>
                                void runDepositAction(
                                  req,
                                  'succeeded',
                                  !req.balanceCredited,
                                  'accept'
                                )
                              }
                              className={`h-[36px] px-3.5 rounded-[6px] text-[12px] font-bold inline-flex items-center gap-1.5 border transition-all ${
                                isSucceeded
                                  ? 'bg-[#0FAF59]/10 border-[#0FAF59]/30 text-[#6FF5AA]/70 cursor-default'
                                  : 'bg-[#0FAF59] hover:bg-[#12C464] border-[#0FAF59] text-white cursor-pointer disabled:opacity-50'
                              }`}
                            >
                              {acceptBusy ? (
                                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              )}
                              <span>{isSucceeded ? 'Accepted' : 'Accept'}</span>
                            </button>

                            <button
                              type="button"
                              disabled={anyBusy || isFailed}
                              onClick={() =>
                                void runDepositAction(req, 'failed', false, 'reject')
                              }
                              className={`h-[36px] px-3.5 rounded-[6px] text-[12px] font-bold inline-flex items-center gap-1.5 border transition-all ${
                                isFailed
                                  ? 'bg-[#EC5543]/10 border-[#EC5543]/30 text-[#FF9B92]/70 cursor-default'
                                  : 'bg-[#EC5543]/18 hover:bg-[#EC5543] border-[#EC5543]/55 text-[#FF9B92] hover:text-white cursor-pointer disabled:opacity-50'
                              }`}
                            >
                              {rejectBusy ? (
                                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <XCircle className="w-3.5 h-3.5" />
                              )}
                              <span>{isFailed ? 'Rejected' : 'Reject'}</span>
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {/* LIST: WITHDRAWAL SERVICE */}
              {!isDeposit && (
                <div className="flex flex-col gap-3">
                  {recentWithdrawals.length === 0 ? (
                    <div className="bg-[#212636] border border-[#2E354B] rounded-[10px] py-12 px-4 text-center">
                      <ArrowUpFromLine className="w-8 h-8 text-[#4F5A78] mx-auto mb-2.5" />
                      <div className="text-[14px] font-bold text-white">
                        No recent withdrawal requests
                      </div>
                      <div className="text-[12px] text-[#7D859F] mt-1">
                        Your own withdrawal requests from the last{' '}
                        {SELF_SERVICE_HISTORY_RETENTION_DAYS} days will appear here instantly.
                      </div>
                    </div>
                  ) : (
                    recentWithdrawals.map((req) => {
                      const isPending = req.status === 'pending';
                      const isSucceeded = req.status === 'succeeded';
                      const isFailed = req.status === 'failed';
                      const isRefunded = Boolean(req.refunded);
                      const acceptBusy = busyKey === `${req.requestId}:accept`;
                      const rejectBusy = busyKey === `${req.requestId}:reject`;
                      const refundBusy = busyKey === `${req.requestId}:refund`;
                      const anyBusy = busyKey?.startsWith(`${req.requestId}:`) ?? false;

                      return (
                        <div
                          key={req.requestId}
                          className="bg-[#212636] border border-[#2E354B] rounded-[10px] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                        >
                          <div className="min-w-0 flex-1 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleCopy(req.requestId)}
                                className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[5px] bg-[#171B28] border border-[#303850] text-[12px] font-extrabold font-mono-num text-white hover:border-[#0FAF59] cursor-pointer"
                              >
                                <span>#{req.requestId}</span>
                                {copiedId === req.requestId ? (
                                  <Check className="w-3 h-3 text-[#6FF5AA]" />
                                ) : (
                                  <Copy className="w-3 h-3 text-[#7D859F]" />
                                )}
                              </button>

                              <span
                                className={`px-2 py-0.5 rounded-[4px] text-[10.5px] font-extrabold uppercase border ${
                                  isSucceeded
                                    ? 'bg-[#0FAF59]/16 border-[#0FAF59]/50 text-[#6FF5AA]'
                                    : isFailed
                                    ? 'bg-[#EC5543]/16 border-[#EC5543]/50 text-[#FF9B92]'
                                    : 'bg-[#F5A623]/16 border-[#F5A623]/50 text-[#FFC470]'
                                }`}
                              >
                                {isPending ? 'Pending' : isSucceeded ? 'Succeeded' : 'Failed'}
                              </span>

                              {isRefunded && (
                                <span className="px-2 py-0.5 rounded-[4px] bg-[#0095FF]/15 border border-[#0095FF]/45 text-[#77CBFF] text-[10px] font-bold uppercase">
                                  Refunded
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                              <span className="text-[18px] font-extrabold font-mono-num text-[#FF9B92]">
                                -{formatMoney(req.amount, req.currency || ownCurrency)}
                              </span>
                              <span className="text-[12px] font-semibold text-[#CBD3E6]">
                                {req.method}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11.5px] text-[#8E96B0]">
                              {req.accountDetails && (
                                <span className="text-[#A4B0CB]">
                                  {req.receiveType}:{' '}
                                  <strong className="text-white font-mono-num">
                                    {req.accountDetails}
                                  </strong>
                                </span>
                              )}
                              <span>
                                {formatPaymentsDateTime({
                                  dateStr: req.dateStr,
                                  timeStr: req.timeStr,
                                  createdAtMs: req.createdAtMs,
                                })}
                              </span>
                            </div>
                          </div>

                          {/* Action Buttons */}
                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <button
                              type="button"
                              disabled={anyBusy || isSucceeded}
                              onClick={() =>
                                void runWithdrawalAction(req, 'succeeded', false, 'accept')
                              }
                              className={`h-[36px] px-3.5 rounded-[6px] text-[12px] font-bold inline-flex items-center gap-1.5 border transition-all ${
                                isSucceeded
                                  ? 'bg-[#0FAF59]/10 border-[#0FAF59]/30 text-[#6FF5AA]/70 cursor-default'
                                  : 'bg-[#0FAF59] hover:bg-[#12C464] border-[#0FAF59] text-white cursor-pointer disabled:opacity-50'
                              }`}
                            >
                              {acceptBusy ? (
                                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              )}
                              <span>{isSucceeded ? 'Accepted' : 'Accept'}</span>
                            </button>

                            <button
                              type="button"
                              disabled={anyBusy || isFailed}
                              onClick={() =>
                                void runWithdrawalAction(req, 'failed', false, 'reject')
                              }
                              className={`h-[36px] px-3.5 rounded-[6px] text-[12px] font-bold inline-flex items-center gap-1.5 border transition-all ${
                                isFailed
                                  ? 'bg-[#EC5543]/10 border-[#EC5543]/30 text-[#FF9B92]/70 cursor-default'
                                  : 'bg-[#EC5543]/18 hover:bg-[#EC5543] border-[#EC5543]/55 text-[#FF9B92] hover:text-white cursor-pointer disabled:opacity-50'
                              }`}
                            >
                              {rejectBusy ? (
                                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <XCircle className="w-3.5 h-3.5" />
                              )}
                              <span>{isFailed ? 'Rejected' : 'Reject'}</span>
                            </button>

                            <button
                              type="button"
                              disabled={anyBusy || isRefunded}
                              onClick={() =>
                                void runWithdrawalAction(req, 'failed', true, 'refund')
                              }
                              className={`h-[36px] px-3.5 rounded-[6px] text-[12px] font-bold inline-flex items-center gap-1.5 border transition-all ${
                                isRefunded
                                  ? 'bg-[#0095FF]/10 border-[#0095FF]/30 text-[#77CBFF]/70 cursor-default'
                                  : 'bg-[#0095FF]/18 hover:bg-[#0095FF] border-[#0095FF]/55 text-[#77CBFF] hover:text-white cursor-pointer disabled:opacity-50'
                              }`}
                            >
                              {refundBusy ? (
                                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <RotateCcw className="w-3.5 h-3.5" />
                              )}
                              <span>{isRefunded ? 'Refunded' : 'Refund'}</span>
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
