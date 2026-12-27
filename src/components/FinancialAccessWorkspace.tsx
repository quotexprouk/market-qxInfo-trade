import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowDownToLine,
  ArrowLeft,
  ArrowRight,
  ArrowUpFromLine,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Edit3,
  History,
  KeyRound,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  Trash2,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import {
  CRYPTO_DEPOSIT_METHODS,
  DepositPaymentMethod,
  EPAY_DEPOSIT_METHODS,
  POPULAR_DEPOSIT_METHODS,
} from '../data/depositMethods';
import { AccountMode, CurrencyCode } from '../types/trading';
import { getCurrencyConfig } from '../data/currencies';
import {
  FinancialTransactionRecord,
  FinancialTransactionStatus,
  FinancialTransactionType,
  formatDateParts,
  formatPaymentsDateTime,
} from '../utils/financialHistory';
import {
  AdminCreateOwnTransactionInput,
  AdminEditOwnTransactionInput,
} from './AdminFinancialAccessPanel';
import { AccountProfileState } from './WorkspacePages';

type FinancialAccessSubView = 'hub' | 'deposit' | 'withdrawal' | 'history' | 'balance';
type HistoryFilterTab = 'all' | 'pending' | 'deposit' | 'withdrawal' | 'succeeded' | 'failed';
type DepositMethodTab = 'all' | 'popular' | 'epay' | 'crypto';
type WithdrawalMethodTab = 'all' | 'core' | 'epay' | 'crypto';

interface WithdrawalMethodCatalogItem {
  id: string;
  name: string;
  icon: string;
  isWideIcon?: boolean;
  receiveTypes: string[];
  group: 'core' | 'epay' | 'crypto';
}

const CORE_WITHDRAWAL_METHODS: WithdrawalMethodCatalogItem[] = [
  {
    id: 'wd-binance-pay',
    name: 'Binance Pay',
    icon: '/assets/icons/payments/binance_pay.png',
    receiveTypes: ['Binance account ID', 'Binance account email'],
    group: 'core',
  },
  {
    id: 'wd-bybit-pay',
    name: 'Bybit Pay',
    icon: '/assets/icons/payments/bybit_pay.png',
    receiveTypes: ['Bybit UID', 'Email', 'Phone'],
    group: 'core',
  },
  {
    id: 'wd-bkash',
    name: 'Bkash (P2C)',
    icon: '/assets/icons/payments/bkash.png',
    receiveTypes: ['Personal Number', 'Agent Number'],
    group: 'core',
  },
  {
    id: 'wd-nagad',
    name: 'Nagad (P2C)',
    icon: '/assets/icons/payments/nagad.png',
    receiveTypes: ['Personal Number', 'Agent Number'],
    group: 'core',
  },
  {
    id: 'wd-usdt-trc20',
    name: 'USDT (TRC-20)',
    icon: '/assets/icons/payments/usdt_trc20.png',
    isWideIcon: true,
    receiveTypes: ['TRC-20 Wallet Address'],
    group: 'core',
  },
  {
    id: 'wd-usdt-erc20',
    name: 'USDT (ERC-20)',
    icon: '/assets/icons/payments/usdt_erc20.png',
    isWideIcon: true,
    receiveTypes: ['ERC-20 Wallet Address'],
    group: 'core',
  },
  {
    id: 'wd-usdt-bep20',
    name: 'USDT (BEP-20)',
    icon: '/assets/icons/payments/usdt_bep20.png',
    isWideIcon: true,
    receiveTypes: ['BEP-20 Wallet Address'],
    group: 'core',
  },
  {
    id: 'wd-usdt-polygon',
    name: 'USDT (Polygon)',
    icon: '/assets/icons/payments/usdt_polygon.png',
    isWideIcon: true,
    receiveTypes: ['Polygon Wallet Address'],
    group: 'core',
  },
  {
    id: 'wd-usdc-erc20',
    name: 'USDC (ERC-20)',
    icon: '/assets/icons/payments/usdc_erc20.png',
    isWideIcon: true,
    receiveTypes: ['ERC-20 Wallet Address'],
    group: 'core',
  },
  {
    id: 'wd-btc',
    name: 'Bitcoin (BTC)',
    icon: '/assets/icons/payments/btc.png',
    receiveTypes: ['BTC Wallet Address'],
    group: 'core',
  },
  {
    id: 'wd-eth',
    name: 'Ethereum (ETH)',
    icon: '/assets/icons/payments/eth.png',
    receiveTypes: ['ETH Wallet Address'],
    group: 'core',
  },
  {
    id: 'wd-ltc',
    name: 'Litecoin (LTC)',
    icon: '/assets/icons/payments/ltc.png',
    receiveTypes: ['LTC Wallet Address'],
    group: 'core',
  },
  {
    id: 'wd-bch',
    name: 'Bitcoin Cash',
    icon: '/assets/icons/payments/bch.png',
    receiveTypes: ['BCH Wallet Address'],
    group: 'core',
  },
  {
    id: 'wd-trx',
    name: 'Tron (TRX)',
    icon: '/assets/icons/payments/trx.png',
    receiveTypes: ['TRX Wallet Address'],
    group: 'core',
  },
];

function dedupeMethods(list: DepositPaymentMethod[]): DepositPaymentMethod[] {
  const seen = new Set<string>();
  const out: DepositPaymentMethod[] = [];
  for (const m of list) {
    const key = m.name.trim().toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(m);
  }
  return out;
}

const UNIQUE_POPULAR_DEPOSIT = dedupeMethods(POPULAR_DEPOSIT_METHODS);
const UNIQUE_EPAY_DEPOSIT = dedupeMethods(EPAY_DEPOSIT_METHODS);
const UNIQUE_CRYPTO_DEPOSIT = dedupeMethods(CRYPTO_DEPOSIT_METHODS);
const ALL_UNIQUE_DEPOSIT_METHODS = dedupeMethods([
  ...POPULAR_DEPOSIT_METHODS,
  ...EPAY_DEPOSIT_METHODS,
  ...CRYPTO_DEPOSIT_METHODS,
]);

function buildAllWithdrawalMethods(): WithdrawalMethodCatalogItem[] {
  const seen = new Set<string>();
  const out: WithdrawalMethodCatalogItem[] = [];
  for (const m of CORE_WITHDRAWAL_METHODS) {
    const key = m.name.trim().toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(m);
  }
  for (const m of [...UNIQUE_EPAY_DEPOSIT, ...UNIQUE_CRYPTO_DEPOSIT]) {
    const key = m.name.trim().toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      id: `wd-${m.id}`,
      name: m.name,
      icon: m.icon,
      isWideIcon: m.isWideIcon,
      receiveTypes:
        m.category === 'epay'
          ? ['Personal Number', 'Agent Number', 'Account Email']
          : [`${m.name} Wallet Address`, 'Account ID / Email'],
      group: m.category,
    });
  }
  return out;
}

const ALL_WITHDRAWAL_METHODS = buildAllWithdrawalMethods();

const ALL_UNIQUE_METHOD_NAMES = Array.from(
  new Set([
    ...ALL_UNIQUE_DEPOSIT_METHODS.map((m) => m.name),
    ...ALL_WITHDRAWAL_METHODS.map((m) => m.name),
  ])
);

const FALLBACK_RECEIVE_TYPES = [
  'Binance account ID',
  'Binance account email',
  'Wallet Address',
  'Personal Number',
  'Agent Number',
  'Bybit UID',
  'Account Email',
];

function formatMoney(amount: number, currency: CurrencyCode): string {
  const sym = getCurrencyConfig(currency)?.symbol || '$';
  return `${sym}${amount.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export interface FinancialAccessOverlayProps {
  open: boolean;
  ownAccountId: string;
  ownAccountEmail: string;
  ownAccountMode?: AccountMode;
  ownCurrency: CurrencyCode;
  ownLiveBalance: number;
  ownProfile: AccountProfileState;
  licenseKey: string | null;
  ownTransactions: FinancialTransactionRecord[];
  onClose: () => void;
  onCreateTransaction: (input: AdminCreateOwnTransactionInput) => {
    ok: boolean;
    message: string;
  };
  onReviewTransaction: (
    tx: FinancialTransactionRecord,
    nextStatus: FinancialTransactionStatus,
    options?: { refundLiveBalance?: boolean }
  ) => { ok: boolean; message: string };
  onEditTransaction: (input: AdminEditOwnTransactionInput) => {
    ok: boolean;
    message: string;
  };
  onDeleteTransaction?: (tx: FinancialTransactionRecord) => {
    ok: boolean;
    message: string;
  };
  onSaveLiveBalance?: (nextBalance: number) => void;
  onSwitchToLive?: () => void;
  onOpenMyAccount?: () => void;
}

export const FinancialAccessOverlay: React.FC<FinancialAccessOverlayProps> = ({
  open,
  ownAccountId,
  ownAccountEmail,
  ownAccountMode = 'live',
  ownCurrency,
  ownLiveBalance,
  ownProfile,
  licenseKey,
  ownTransactions,
  onClose,
  onCreateTransaction,
  onReviewTransaction,
  onEditTransaction,
  onDeleteTransaction,
  onSaveLiveBalance,
  onSwitchToLive,
  onOpenMyAccount,
}) => {
  const currencyCfg = getCurrencyConfig(ownCurrency);
  const sym = currencyCfg.symbol || '$';
  const usdRate = currencyCfg.usdRate || 1;

  const [subView, setSubView] = useState<FinancialAccessSubView>('balance');
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  // Admin Deposit state
  const [depTab, setDepTab] = useState<DepositMethodTab>('all');
  const [depSearch, setDepSearch] = useState('');
  const [depMethod, setDepMethod] = useState<string>('Binance Pay');
  const [depCustomMethod, setDepCustomMethod] = useState('');
  const [depAmount, setDepAmount] = useState('100');
  const [depDate, setDepDate] = useState('');
  const [depTime, setDepTime] = useState('');
  const [depStatus, setDepStatus] = useState<FinancialTransactionStatus>('succeeded');

  // Admin Withdrawal state
  const [wdTab, setWdTab] = useState<WithdrawalMethodTab>('all');
  const [wdSearch, setWdSearch] = useState('');
  const [wdMethod, setWdMethod] = useState<string>('Binance Pay');
  const [wdCustomMethod, setWdCustomMethod] = useState('');
  const [wdAmount, setWdAmount] = useState('100');
  const [wdDate, setWdDate] = useState('');
  const [wdTime, setWdTime] = useState('');
  const [wdReceiveType, setWdReceiveType] = useState('Binance account ID');
  const [wdAccountDetails, setWdAccountDetails] = useState('');
  const [wdStatus, setWdStatus] = useState<FinancialTransactionStatus>('succeeded');
  const [wdDeductBalance, setWdDeductBalance] = useState(true);

  // Manage History state
  const [historyFilter, setHistoryFilter] = useState<HistoryFilterTab>('all');
  const [historySearch, setHistorySearch] = useState('');
  const [expandedTxKeys, setExpandedTxKeys] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);

  // Edit transaction modal state
  const [editingTx, setEditingTx] = useState<FinancialTransactionRecord | null>(null);
  const [editType, setEditType] = useState<FinancialTransactionType>('deposit');
  const [editId, setEditId] = useState('');
  const [editMethod, setEditMethod] = useState('');
  const [editAmount, setEditAmount] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editTime, setEditTime] = useState('');
  const [editStatus, setEditStatus] = useState<FinancialTransactionStatus>('pending');
  const [editReceiveType, setEditReceiveType] = useState('');
  const [editAccountDetails, setEditAccountDetails] = useState('');

  // Set Balance state (moved from Leaderboard Control)
  const [balanceInput, setBalanceInput] = useState<string>(ownLiveBalance.toFixed(2));
  const [balanceError, setBalanceError] = useState<string | null>(null);
  const [balanceSavedNotice, setBalanceSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const nowParts = formatDateParts(new Date());
    setSubView('balance');
    setFeedback(null);
    setEditingTx(null);
    setConfirmDeleteKey(null);
    setExpandedTxKeys({});
    setDepDate(nowParts.dateStr);
    setDepTime(nowParts.timeStr);
    setWdDate(nowParts.dateStr);
    setWdTime(nowParts.timeStr);
    setBalanceInput(ownLiveBalance.toFixed(2));
    setBalanceError(null);
    setBalanceSavedNotice(null);
  }, [open, ownLiveBalance]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (editingTx) {
        setEditingTx(null);
      } else {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, editingTx, subView, onClose]);

  const counts = useMemo(() => {
    let pending = 0;
    let succeeded = 0;
    let failed = 0;
    let deposits = 0;
    let withdrawals = 0;
    for (const tx of ownTransactions) {
      if (tx.status === 'pending') pending += 1;
      else if (tx.status === 'succeeded') succeeded += 1;
      else if (tx.status === 'failed') failed += 1;
      if (tx.type === 'deposit') deposits += 1;
      else withdrawals += 1;
    }
    return { total: ownTransactions.length, pending, succeeded, failed, deposits, withdrawals };
  }, [ownTransactions]);

  const filteredDepositMethods = useMemo(() => {
    const q = depSearch.trim().toLowerCase();
    const base =
      depTab === 'popular'
        ? UNIQUE_POPULAR_DEPOSIT
        : depTab === 'epay'
        ? UNIQUE_EPAY_DEPOSIT
        : depTab === 'crypto'
        ? UNIQUE_CRYPTO_DEPOSIT
        : ALL_UNIQUE_DEPOSIT_METHODS;
    if (!q) return base;
    return base.filter((m) => m.name.toLowerCase().includes(q));
  }, [depTab, depSearch]);

  const filteredWithdrawalMethods = useMemo(() => {
    const q = wdSearch.trim().toLowerCase();
    const base =
      wdTab === 'core'
        ? CORE_WITHDRAWAL_METHODS
        : wdTab === 'epay'
        ? ALL_WITHDRAWAL_METHODS.filter((m) => m.group === 'epay')
        : wdTab === 'crypto'
        ? ALL_WITHDRAWAL_METHODS.filter((m) => m.group === 'crypto')
        : ALL_WITHDRAWAL_METHODS;
    if (!q) return base;
    return base.filter((m) => m.name.toLowerCase().includes(q));
  }, [wdTab, wdSearch]);

  const activeWdMethodObj = useMemo(
    () =>
      ALL_WITHDRAWAL_METHODS.find((m) => m.name.toLowerCase() === wdMethod.toLowerCase()) || null,
    [wdMethod]
  );

  const wdReceiveTypeOptions = useMemo(() => {
    const list = activeWdMethodObj?.receiveTypes || [];
    return Array.from(new Set([...list, ...FALLBACK_RECEIVE_TYPES]));
  }, [activeWdMethodObj]);

  const filteredHistory = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return ownTransactions.filter((tx) => {
      if (historyFilter === 'pending' && tx.status !== 'pending') return false;
      if (historyFilter === 'deposit' && tx.type !== 'deposit') return false;
      if (historyFilter === 'withdrawal' && tx.type !== 'withdrawal') return false;
      if (historyFilter === 'succeeded' && tx.status !== 'succeeded') return false;
      if (historyFilter === 'failed' && tx.status !== 'failed') return false;
      if (!q) return true;
      return (
        tx.id.toLowerCase().includes(q) ||
        tx.method.toLowerCase().includes(q) ||
        (tx.receiveType || '').toLowerCase().includes(q) ||
        (tx.accountDetails || '').toLowerCase().includes(q)
      );
    });
  }, [ownTransactions, historyFilter, historySearch]);

  const liveUsd = ownLiveBalance / usdRate;
  const currentTier =
    liveUsd >= 10000
      ? {
          label: 'VIP',
          profit: '+4% profit',
          icon: '/assets/icons/icon_live_vip.png',
          badgeClass: 'bg-[#8F4DFF]/20 border-[#A36BFF]/45 text-[#D8B8FF]',
        }
      : liveUsd >= 5000
      ? {
          label: 'PRO',
          profit: '+2% profit',
          icon: '/assets/icons/icon_live_pro.png',
          badgeClass: 'bg-[#FF8A00]/20 border-[#FF9E2C]/45 text-[#FFC470]',
        }
      : {
          label: 'STANDARD',
          profit: '+0% profit',
          icon: '/assets/icons/icon_live_plane.png',
          badgeClass: 'bg-[#2B3246] border-[#3B445E] text-[#AEB6CC]',
        };

  const openSubTab = (tab: FinancialAccessSubView) => {
    const nowParts = formatDateParts(new Date());
    setFeedback(null);
    setConfirmDeleteKey(null);
    if (tab === 'deposit') {
      setDepTab('all');
      setDepSearch('');
      setDepDate(nowParts.dateStr);
      setDepTime(nowParts.timeStr);
      setDepCustomMethod('');
      setDepStatus('succeeded');
    } else if (tab === 'withdrawal') {
      setWdTab('all');
      setWdSearch('');
      setWdDate(nowParts.dateStr);
      setWdTime(nowParts.timeStr);
      setWdCustomMethod('');
      setWdStatus('succeeded');
      setWdDeductBalance(true);
    } else if (tab === 'balance') {
      setBalanceInput(ownLiveBalance.toFixed(2));
      setBalanceError(null);
      setBalanceSavedNotice(null);
    }
    setSubView(tab);
  };

  const handleResetNow = (kind: 'deposit' | 'withdrawal' | 'edit') => {
    const nowParts = formatDateParts(new Date());
    if (kind === 'deposit') {
      setDepDate(nowParts.dateStr);
      setDepTime(nowParts.timeStr);
    } else if (kind === 'withdrawal') {
      setWdDate(nowParts.dateStr);
      setWdTime(nowParts.timeStr);
    } else {
      setEditDate(nowParts.dateStr);
      setEditTime(nowParts.timeStr);
    }
  };

  const handleSubmitDeposit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(depAmount.replace(/[^0-9.]/g, ''));
    if (!Number.isFinite(amt) || amt <= 0) {
      setFeedback({ ok: false, msg: 'Please enter a valid deposit amount greater than 0.' });
      return;
    }
    const methodName = (depCustomMethod.trim() || depMethod || 'Binance Pay').slice(0, 48);
    const nowParts = formatDateParts(new Date());
    const res = onCreateTransaction({
      type: 'deposit',
      method: methodName,
      amount: Number(amt.toFixed(2)),
      status: depStatus,
      dateStr: depDate.trim() || nowParts.dateStr,
      timeStr: depTime.trim() || nowParts.timeStr,
    });
    setFeedback({ ok: res.ok, msg: res.message });
    if (res.ok) {
      const freshParts = formatDateParts(new Date());
      setDepDate(freshParts.dateStr);
      setDepTime(freshParts.timeStr);
    }
  };

  const handleSubmitWithdrawal = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(wdAmount.replace(/[^0-9.]/g, ''));
    if (!Number.isFinite(amt) || amt <= 0) {
      setFeedback({ ok: false, msg: 'Please enter a valid withdrawal amount greater than 0.' });
      return;
    }
    const methodName = (wdCustomMethod.trim() || wdMethod || 'Binance Pay').slice(0, 48);
    const nowParts = formatDateParts(new Date());
    const res = onCreateTransaction({
      type: 'withdrawal',
      method: methodName,
      amount: Number(amt.toFixed(2)),
      status: wdStatus,
      dateStr: wdDate.trim() || nowParts.dateStr,
      timeStr: wdTime.trim() || nowParts.timeStr,
      receiveType: wdReceiveType.trim() || undefined,
      accountDetails: wdAccountDetails.trim() || undefined,
      deductLiveBalance: wdDeductBalance,
    });
    setFeedback({ ok: res.ok, msg: res.message });
    if (res.ok) {
      const freshParts = formatDateParts(new Date());
      setWdDate(freshParts.dateStr);
      setWdTime(freshParts.timeStr);
      setWdAccountDetails('');
    }
  };

  const handleSaveBalanceSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSaveLiveBalance) return;
    const cleaned = balanceInput.replace(/[^0-9.]/g, '');
    const parsed = parseFloat(cleaned);
    if (Number.isNaN(parsed) || parsed < 0) {
      setBalanceError('Please enter a valid non-negative balance amount.');
      return;
    }
    const clamped = Math.min(999_999_999.99, Number(parsed.toFixed(2)));
    setBalanceError(null);
    onSaveLiveBalance(clamped);
    setBalanceInput(clamped.toFixed(2));
    setBalanceSavedNotice('Live balance saved & activated on Live Account.');
    window.setTimeout(() => setBalanceSavedNotice(null), 3500);
  };

  const openEditModal = (tx: FinancialTransactionRecord) => {
    setEditingTx(tx);
    setEditType(tx.type);
    setEditId(tx.id);
    setEditMethod(tx.method);
    setEditAmount(String(tx.amount));
    setEditDate(tx.dateStr);
    setEditTime(tx.timeStr);
    setEditStatus(tx.status);
    setEditReceiveType(tx.receiveType || '');
    setEditAccountDetails(tx.accountDetails || '');
    setFeedback(null);
  };

  const handleSubmitEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTx) return;
    const cleanId = editId.trim().replace(/[^a-zA-Z0-9_-]/g, '');
    if (!cleanId) {
      setFeedback({ ok: false, msg: 'Please enter a valid transaction ID.' });
      return;
    }
    const amt = parseFloat(editAmount.replace(/[^0-9.]/g, ''));
    if (!Number.isFinite(amt) || amt <= 0) {
      setFeedback({ ok: false, msg: 'Please enter a valid amount greater than 0.' });
      return;
    }
    const res = onEditTransaction({
      originalId: editingTx.id,
      originalType: editingTx.type,
      type: editType,
      id: cleanId.slice(0, 32),
      method: (editMethod.trim() || editingTx.method).slice(0, 48),
      amount: Number(amt.toFixed(2)),
      status: editStatus,
      dateStr: editDate.trim() || editingTx.dateStr,
      timeStr: editTime.trim() || editingTx.timeStr,
      receiveType: editType === 'withdrawal' ? editReceiveType.trim() || undefined : undefined,
      accountDetails:
        editType === 'withdrawal' ? editAccountDetails.trim() || undefined : undefined,
    });
    setFeedback({ ok: res.ok, msg: res.message });
    if (res.ok) {
      setEditingTx(null);
    }
  };

  const handleCopy = (key: string, value: string) => {
    try {
      void navigator.clipboard.writeText(value);
    } catch {
      // Ignore clipboard failures
    }
    setCopiedId(key);
    window.setTimeout(() => setCopiedId((cur) => (cur === key ? null : cur)), 1500);
  };

  const headerMeta =
    subView === 'deposit'
      ? {
          title: 'Admin Deposit',
          subtitle: 'Create direct deposit entries synced live to Withdrawal & Payments history.',
          icon: <ArrowDownToLine className="w-5 h-5 text-[#4DB8FF]" />,
          iconBox: 'bg-[#14253B] border-[#0095FF]/55',
        }
      : subView === 'withdrawal'
      ? {
          title: 'Admin Withdrawal',
          subtitle: 'Create direct withdrawal entries synced live to Withdrawal & Payments history.',
          icon: <ArrowUpFromLine className="w-5 h-5 text-[#2CE07F]" />,
          iconBox: 'bg-[#132920] border-[#0FAF59]/55',
        }
      : subView === 'history'
      ? {
          title: 'Manage History',
          subtitle: 'Edit, review, update, or remove your own live Withdrawal & Payments history anytime.',
          icon: <History className="w-5 h-5 text-[#D8B8FF]" />,
          iconBox: 'bg-[#211836] border-[#A36BFF]/55',
        }
      : subView === 'balance'
      ? {
          title: 'Set Balance',
          subtitle: 'Edit and save your Live Account balance directly with instant status tier update.',
          icon: <Wallet className="w-5 h-5 text-[#FFC470]" />,
          iconBox: 'bg-[#2A2112] border-[#F5A623]/55',
        }
      : {
          title: 'Financial Access',
          subtitle: `${ownAccountEmail} • UID: ${ownAccountId} • Admin own-account controls only`,
          icon: <KeyRound className="w-5 h-5 text-[#D8B8FF]" />,
          iconBox: 'bg-[#211836] border-[#A36BFF]/55',
        };

  const parsedDepAmount = Math.max(0, parseFloat(depAmount.replace(/[^0-9.]/g, '')) || 0);
  const parsedWdAmount = Math.max(0, parseFloat(wdAmount.replace(/[^0-9.]/g, '')) || 0);
  const previewDepBalance =
    depStatus === 'succeeded' ? ownLiveBalance + parsedDepAmount : ownLiveBalance;
  const previewWdBalance =
    wdStatus !== 'failed' && wdDeductBalance
      ? Math.max(0, ownLiveBalance - parsedWdAmount)
      : ownLiveBalance;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 10 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
          className="keep-light-text fixed inset-0 z-[120] bg-[#151824] flex flex-col overflow-hidden select-none"
        >
          {/* STICKY TOP BAR */}
          <header className="shrink-0 bg-[#1B2030] border-b border-[#2D344A] px-4 sm:px-6 py-3.5">
            <div className="max-w-[1280px] mx-auto flex items-center justify-between gap-3">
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
                  className={`w-[40px] h-[40px] rounded-[8px] border flex items-center justify-center shrink-0 ${headerMeta.iconBox}`}
                >
                  {headerMeta.icon}
                </div>

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-[16px] sm:text-[18px] font-extrabold text-white truncate">
                      {headerMeta.title}
                    </h2>
                    <span className="px-2 py-[2px] rounded-[4px] bg-[#8F4DFF]/20 border border-[#A36BFF]/45 text-[#D8B8FF] text-[10px] font-extrabold uppercase inline-flex items-center gap-1">
                      <ShieldCheck className="w-3 h-3" />
                      <span>Admin Only</span>
                    </span>
                  </div>
                  <p className="text-[11.5px] text-[#8E96B0] truncate">{headerMeta.subtitle}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close Set Balance"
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
                className={`max-w-[1280px] mx-auto px-4 py-2.5 rounded-[7px] border text-[12.5px] font-bold flex items-center justify-between gap-3 ${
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

          {/* SUB-VIEW 5: SET BALANCE (Moved from Leaderboard Control) */}
          {subView === 'balance' && (
            <div className="flex-1 min-h-0 overflow-y-auto dark-scroll p-3 sm:p-5 lg:p-6">
              <div className="max-w-[1180px] mx-auto grid grid-cols-1 lg:grid-cols-[1.25fr_0.95fr] gap-4 sm:gap-5">
                {/* Left Panel: Current Live Balance & Edit Live Balance Control */}
                <div className="bg-[#212636] border border-[#2E354B] rounded-[10px] p-5 sm:p-6 flex flex-col gap-5">
                  <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-[#2C3348]">
                    <div>
                      <div className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#8E96B0]">
                        Current Live Balance ({ownCurrency})
                      </div>
                      <div className="text-[30px] sm:text-[36px] font-extrabold font-mono-num text-white leading-tight mt-1">
                        {formatMoney(ownLiveBalance, ownCurrency)}
                      </div>
                    </div>

                    <div
                      className={`inline-flex items-center gap-2 px-3 py-2 rounded-[6px] border ${currentTier.badgeClass}`}
                    >
                      <img
                        src={currentTier.icon}
                        alt={currentTier.label}
                        className="w-[20px] h-[20px] object-contain shrink-0"
                      />
                      <div className="leading-tight">
                        <div className="text-[10px] font-bold uppercase tracking-[0.04em] opacity-85">
                          {currentTier.label} STATUS
                        </div>
                        <div className="text-[12px] font-extrabold">{currentTier.profit}</div>
                      </div>
                    </div>
                  </div>

                  <form onSubmit={handleSaveBalanceSubmit} className="flex flex-col gap-4">
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label
                          htmlFor="fa-edit-balance-input"
                          className="text-[13px] font-bold text-white"
                        >
                          Edit Live Balance
                        </label>
                        <span className="text-[11px] text-[#7D859F]">
                          Saved directly to Live Account
                        </span>
                      </div>

                      <div className="flex flex-col sm:flex-row gap-2.5">
                        <div className="relative flex-1">
                          <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[15px] font-bold text-[#8E96B0] pointer-events-none">
                            {sym}
                          </span>
                          <input
                            id="fa-edit-balance-input"
                            type="text"
                            inputMode="decimal"
                            value={balanceInput}
                            onFocus={(e) => e.currentTarget.select()}
                            onChange={(e) => {
                              setBalanceInput(e.target.value.replace(/[^0-9.]/g, ''));
                              if (balanceError) setBalanceError(null);
                            }}
                            placeholder="Enter live balance amount..."
                            className="w-full h-[46px] pl-9 pr-3.5 rounded-[6px] bg-[#161925] border border-[#343C54] focus:border-[#0095FF] text-[16px] font-mono-num font-bold text-white placeholder-[#565E78] focus:outline-none"
                          />
                        </div>

                        <button
                          type="submit"
                          className="h-[46px] px-7 rounded-[6px] bg-[#0FAF59] hover:bg-[#13C264] text-white text-[13.5px] font-extrabold tracking-[0.03em] inline-flex items-center justify-center gap-2 cursor-pointer transition-all shrink-0"
                        >
                          <Check className="w-4 h-4 stroke-[2.6]" />
                          <span>SAVE</span>
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-semibold text-[#7D859F] mr-1">
                        Quick set:
                      </span>
                      {[1000, 5000, 10000, 25000, 50000].map((presetUsd) => {
                        const presetLocal = Number((presetUsd * usdRate).toFixed(2));
                        return (
                          <button
                            key={presetUsd}
                            type="button"
                            onClick={() => {
                              setBalanceInput(presetLocal.toFixed(2));
                              setBalanceError(null);
                            }}
                            className="px-2.5 py-1.5 rounded-[5px] bg-[#282E42] hover:bg-[#323A52] border border-[#353E58] text-[11.5px] font-mono-num font-bold text-[#D6DBE8] cursor-pointer transition-colors"
                          >
                            {sym}
                            {presetLocal.toLocaleString('en-US', {
                              maximumFractionDigits: 0,
                            })}
                          </button>
                        );
                      })}
                    </div>

                    {balanceError && (
                      <div className="text-[12px] font-semibold text-[#EC5543]">
                        {balanceError}
                      </div>
                    )}

                    {balanceSavedNotice && (
                      <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-[6px] bg-[#0FAF59]/15 border border-[#0FAF59]/40 text-[#2CE07F] text-[12.5px] font-bold">
                        <Check className="w-4 h-4 stroke-[2.8]" />
                        <span>{balanceSavedNotice}</span>
                      </div>
                    )}
                  </form>
                </div>

                {/* Right Panel: Account Details */}
                <div className="bg-[#212636] border border-[#2E354B] rounded-[10px] p-5 sm:p-6 flex flex-col justify-between gap-4">
                  <div className="flex flex-col gap-3.5">
                    <div className="flex items-center justify-between pb-3 border-b border-[#2C3348]">
                      <h3 className="text-[14px] font-bold text-white">Account Profile</h3>
                      <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-[4px] bg-[#0FAF59]/15 text-[#2CE07F] text-[10.5px] font-bold">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>Verified Admin</span>
                      </span>
                    </div>

                    <div className="grid grid-cols-1 gap-2.5 text-[12.5px]">
                      <div className="flex items-center justify-between px-3 py-2.5 rounded-[5px] bg-[#181C29]">
                        <span className="text-[#8E96B0]">Nickname</span>
                        <span className="font-bold text-white">
                          {ownProfile.nickname || `#${ownAccountId}`}
                        </span>
                      </div>
                      <div className="flex items-center justify-between px-3 py-2.5 rounded-[5px] bg-[#181C29]">
                        <span className="text-[#8E96B0]">Account UID</span>
                        <span className="font-mono-num font-bold text-white">{ownAccountId}</span>
                      </div>
                      <div className="flex items-center justify-between px-3 py-2.5 rounded-[5px] bg-[#181C29]">
                        <span className="text-[#8E96B0]">Email</span>
                        <span className="font-semibold text-white truncate max-w-[220px]">
                          {ownAccountEmail}
                        </span>
                      </div>
                      <div className="flex items-center justify-between px-3 py-2.5 rounded-[5px] bg-[#181C29]">
                        <span className="text-[#8E96B0]">Active License</span>
                        <span className="font-mono-num font-bold text-[#C89BFF]">
                          {licenseKey || 'VIP ACCESS'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {(onSwitchToLive || onOpenMyAccount) && (
                    <div className="flex flex-wrap items-center gap-2.5 pt-2">
                      {ownAccountMode !== 'live' && onSwitchToLive && (
                        <button
                          type="button"
                          onClick={onSwitchToLive}
                          className="flex-1 h-[38px] px-3 rounded-[6px] bg-[#0095FF] hover:bg-[#1AA1FF] text-white text-[12px] font-bold cursor-pointer transition-colors"
                        >
                          Switch to Live Account
                        </button>
                      )}
                      {onOpenMyAccount && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenMyAccount();
                          }}
                          className="flex-1 h-[38px] px-3 rounded-[6px] bg-[#2B3040] hover:bg-[#353C54] text-[#E4E7F0] text-[12px] font-bold cursor-pointer transition-colors"
                        >
                          Edit Profile in Account
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* EDIT TRANSACTION MODAL */}
          <AnimatePresence>
            {editingTx && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
                className="fixed inset-0 z-[135] bg-[#0B0E17]/80 backdrop-blur-[3px] flex items-center justify-center p-3 sm:p-5"
                onClick={() => setEditingTx(null)}
              >
                <motion.form
                  initial={{ opacity: 0, scale: 0.96, y: 12 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96, y: 8 }}
                  transition={{ duration: 0.18 }}
                  onClick={(e) => e.stopPropagation()}
                  onSubmit={handleSubmitEdit}
                  className="w-full max-w-[560px] max-h-[90vh] bg-[#1E2333] border border-[#3C4663] rounded-[10px] shadow-[0_24px_64px_rgba(0,0,0,0.75)] flex flex-col overflow-hidden"
                >
                  <div className="px-5 py-4 bg-[#181C2A] border-b border-[#2D344A] flex items-center justify-between gap-3 shrink-0">
                    <div className="flex items-center gap-2.5">
                      <Edit3 className="w-5 h-5 text-[#4BB5FF]" />
                      <div>
                        <h3 className="text-[15.5px] font-extrabold text-white">
                          Edit Transaction
                        </h3>
                        <p className="text-[11px] text-[#8E96B0]">
                          {editType !== editingTx.type
                            ? `Converting ${editingTx.type === 'deposit' ? 'Deposit' : 'Payout'} → ${editType === 'deposit' ? 'Deposit' : 'Payout'} • Saved across all devices.`
                            : `${editType === 'deposit' ? 'Deposit' : 'Payout'} • Updates Withdrawal & Payments history live.`}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setEditingTx(null)}
                      className="w-[32px] h-[32px] rounded-[6px] bg-[#252B3E] hover:bg-[#343C54] text-[#C8D0E4] flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex-1 overflow-y-auto dark-scroll p-5 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="sm:col-span-2">
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-[11px] font-bold text-[#8E96B0]">
                          Transaction Type (Deposit ↔ Payout)
                        </label>
                        {editType !== editingTx.type && (
                          <span className="text-[10.5px] font-bold text-[#F5B041]">
                            {editingTx.type === 'withdrawal'
                              ? 'Payout → Deposit'
                              : 'Deposit → Payout'}
                          </span>
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setEditType('deposit')}
                          className={`h-[38px] px-3 rounded-[6px] border text-[12.5px] font-extrabold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                            editType === 'deposit'
                              ? 'bg-[#0FAF59]/20 border-[#0FAF59] text-[#5CE092]'
                              : 'bg-[#131722] border-[#323A52] text-[#8E96B0] hover:text-white hover:border-[#4B5675]'
                          }`}
                        >
                          <ArrowDownToLine className="w-4 h-4" />
                          <span>Deposit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditType('withdrawal')}
                          className={`h-[38px] px-3 rounded-[6px] border text-[12.5px] font-extrabold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                            editType === 'withdrawal'
                              ? 'bg-[#FF6251]/20 border-[#FF6251] text-[#FF8C7F]'
                              : 'bg-[#131722] border-[#323A52] text-[#8E96B0] hover:text-white hover:border-[#4B5675]'
                          }`}
                        >
                          <ArrowUpFromLine className="w-4 h-4" />
                          <span>Payout</span>
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-[#8E96B0] mb-1">
                        Transaction ID
                      </label>
                      <input
                        type="text"
                        required
                        value={editId}
                        onChange={(e) => setEditId(e.target.value)}
                        className="w-full h-[38px] px-3 rounded-[6px] bg-[#131722] border border-[#323A52] focus:border-[#2D62FF] text-[13px] font-mono-num text-white focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-[#8E96B0] mb-1">
                        Amount ({sym})
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        required
                        value={editAmount}
                        onChange={(e) => setEditAmount(e.target.value)}
                        className="w-full h-[38px] px-3 rounded-[6px] bg-[#131722] border border-[#323A52] focus:border-[#0FAF59] text-[13.5px] font-medium text-white tabular-nums focus:outline-none"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-bold text-[#8E96B0] mb-1">
                        Payment / Withdrawal Method
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          required
                          value={editMethod}
                          onChange={(e) => setEditMethod(e.target.value)}
                          className="w-full h-[38px] px-3 rounded-[6px] bg-[#131722] border border-[#323A52] focus:border-[#2D62FF] text-[13px] text-white focus:outline-none"
                        />
                        <select
                          value=""
                          onChange={(e) => {
                            if (e.target.value) setEditMethod(e.target.value);
                          }}
                          className="w-full h-[38px] px-3 rounded-[6px] bg-[#131722] border border-[#323A52] text-[12.5px] text-[#B8C1D9] focus:outline-none"
                        >
                          <option value="">Quick pick method...</option>
                          {ALL_UNIQUE_METHOD_NAMES.map((name) => (
                            <option key={name} value={name}>
                              {name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-bold text-[#8E96B0]">
                          Date (DD.MM.YYYY)
                        </label>
                        <button
                          type="button"
                          onClick={() => handleResetNow('edit')}
                          className="text-[10.5px] font-bold text-[#4BB5FF] hover:text-white cursor-pointer"
                        >
                          Now
                        </button>
                      </div>
                      <input
                        type="text"
                        required
                        value={editDate}
                        onChange={(e) => setEditDate(e.target.value)}
                        className="w-full h-[38px] px-3 rounded-[6px] bg-[#131722] border border-[#323A52] text-[13px] text-white tabular-nums focus:outline-none focus:border-[#2D62FF]"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-[#8E96B0] mb-1">
                        Time (HH:MM:SS)
                      </label>
                      <input
                        type="text"
                        required
                        value={editTime}
                        onChange={(e) => setEditTime(e.target.value)}
                        className="w-full h-[38px] px-3 rounded-[6px] bg-[#131722] border border-[#323A52] text-[13px] text-white tabular-nums focus:outline-none focus:border-[#2D62FF]"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-bold text-[#8E96B0] mb-1">
                        Status
                      </label>
                      <select
                        value={editStatus}
                        onChange={(e) =>
                          setEditStatus(e.target.value as FinancialTransactionStatus)
                        }
                        className="w-full h-[38px] px-3 rounded-[6px] bg-[#131722] border border-[#323A52] text-[13px] font-bold text-white focus:outline-none focus:border-[#2D62FF]"
                      >
                        <option value="pending">Pending</option>
                        <option value="succeeded">Succeeded</option>
                        <option value="failed">Failed</option>
                      </select>
                    </div>

                    {editType === 'withdrawal' && (
                      <>
                        <div>
                          <label className="block text-[11px] font-bold text-[#8E96B0] mb-1">
                            Receive Type
                          </label>
                          <input
                            type="text"
                            value={editReceiveType}
                            onChange={(e) => setEditReceiveType(e.target.value)}
                            className="w-full h-[38px] px-3 rounded-[6px] bg-[#131722] border border-[#323A52] text-[13px] text-white focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-[#8E96B0] mb-1">
                            Account Details
                          </label>
                          <input
                            type="text"
                            value={editAccountDetails}
                            onChange={(e) => setEditAccountDetails(e.target.value)}
                            className="w-full h-[38px] px-3 rounded-[6px] bg-[#131722] border border-[#323A52] text-[13px] text-white focus:outline-none"
                          />
                        </div>
                      </>
                    )}
                  </div>

                  <div className="px-5 py-3.5 bg-[#181C2A] border-t border-[#2D344A] flex items-center justify-end gap-2.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setEditingTx(null)}
                      className="h-[38px] px-4 rounded-[6px] bg-[#2C3348] hover:bg-[#3A435D] text-white text-[12.5px] font-bold cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="h-[38px] px-5 rounded-[6px] bg-[#2D62FF] hover:bg-[#3E70FF] text-white text-[12.5px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Save className="w-4 h-4" />
                      <span>Save Changes</span>
                    </button>
                  </div>
                </motion.form>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
