import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  ChevronDown,
  Plus,
  Menu,
  Eye,
  EyeOff,
  Pencil,
  RotateCw,
  Check,
  X,
  LogOut,
} from 'lucide-react';
import { AccountMode, CurrencyCode } from '../types/trading';
import { getCurrencyConfig } from '../data/currencies';
import { NotificationsPopover } from './NotificationsPopover';
import { useSettings } from '../context/SettingsContext';
import { GlobalNotificationRecord } from '../firebase';

interface TopHeaderProps {
  accountMode: AccountMode;
  liveBalance: number;
  demoBalance: number;
  accountCurrency: CurrencyCode;
  balanceHidden: boolean;
  dailyLossLimit: number | null;
  dailyNetLoss: number;
  accountEmail: string;
  accountId: string;
  unreadNotifications: number;
  globalNotifications?: GlobalNotificationRecord[];
  alerts: Array<{ id: string; symbol: string; price: number }>;
  showVipSection?: boolean;
  vipSectionReadOnly?: boolean;
  showAdvancedCharts?: boolean;
  onToggleAccountMode: (mode: AccountMode) => void;
  onToggleBalanceHidden: () => void;
  onOpenExchangeCurrency: () => void;
  onOpenDailyLimit: () => void;
  onRefillDemo: () => void;
  onSetDemoBalance: (val: number) => void;
  onOpenDeposit: () => void;
  onOpenWithdrawal: () => void;
  onOpenPayments: () => void;
  onOpenTrades: () => void;
  onOpenMyAccount: () => void;
  onOpenVipIndicators: () => void;
  onOpenAdvancedCharts?: () => void;
  onOpenVipMembers: () => void;
  onOpenVipAccess: () => void;
  onOpenLogout: () => void;
  onClearNotifications: () => void;
  onDecrementNotification: () => void;
  onNotificationAction: (action: 'deposit' | 'trader2026' | 'tournaments') => void;
  onToggleSidebar: () => void;
}

interface LiveTierInfo {
  id: 'standard' | 'pro' | 'vip';
  label: string;
  profitText: string;
  icon: string;
}

const getLiveTierInfo = (liveBalance: number, accountCurrency: CurrencyCode): LiveTierInfo => {
  const usdRate = getCurrencyConfig(accountCurrency).usdRate || 1;
  const liveUsd = liveBalance / usdRate;
  if (liveUsd >= 10000) {
    return {
      id: 'vip',
      label: 'VIP',
      profitText: '+4% profit',
      icon: '/assets/icons/icon_live_vip.png',
    };
  }
  if (liveUsd >= 5000) {
    return {
      id: 'pro',
      label: 'PRO',
      profitText: '+2% profit',
      icon: '/assets/icons/icon_live_pro.png',
    };
  }
  return {
    id: 'standard',
    label: 'STANDARD',
    profitText: '+0% profit',
    icon: '/assets/icons/icon_live_plane.png?v=2',
  };
};

function usePanelTransition(open: boolean, durationMs: number) {
  const [rendered, setRendered] = useState(open);
  const [visible, setVisible] = useState(false);
  const closeTimerRef = useRef<number | null>(null);
  const raf1Ref = useRef<number | null>(null);
  const raf2Ref = useRef<number | null>(null);

  useEffect(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    if (raf1Ref.current !== null) {
      window.cancelAnimationFrame(raf1Ref.current);
      raf1Ref.current = null;
    }
    if (raf2Ref.current !== null) {
      window.cancelAnimationFrame(raf2Ref.current);
      raf2Ref.current = null;
    }

    if (open) {
      if (!rendered) {
        setRendered(true);
        raf1Ref.current = window.requestAnimationFrame(() => {
          raf1Ref.current = null;
          raf2Ref.current = window.requestAnimationFrame(() => {
            raf2Ref.current = null;
            setVisible(true);
          });
        });
      } else {
        setVisible(true);
      }
    } else if (rendered) {
      setVisible(false);
      closeTimerRef.current = window.setTimeout(() => {
        closeTimerRef.current = null;
        setRendered(false);
      }, durationMs);
    }

    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
      if (raf1Ref.current !== null) {
        window.cancelAnimationFrame(raf1Ref.current);
        raf1Ref.current = null;
      }
      if (raf2Ref.current !== null) {
        window.cancelAnimationFrame(raf2Ref.current);
        raf2Ref.current = null;
      }
    };
  }, [open, rendered, durationMs]);

  return { rendered, visible };
}

interface AccountSwitcherPanelProps {
  isOpen: boolean;
  accountMode: AccountMode;
  liveBalance: number;
  demoBalance: number;
  accountCurrency: CurrencyCode;
  currencySymbol: string;
  balanceHidden: boolean;
  dailyLossLimit: number | null;
  dailyNetLoss: number;
  accountEmail: string;
  accountId: string;
  showVipSection: boolean;
  vipSectionReadOnly: boolean;
  showAdvancedCharts: boolean;
  onSelectMode: (mode: AccountMode) => void;
  onToggleBalanceHidden: () => void;
  onOpenExchangeCurrency: () => void;
  onOpenDailyLimit: () => void;
  onRefillDemo: () => void;
  onSetDemoBalance: (val: number) => void;
  onNavAction: (
    act:
      | 'deposit'
      | 'withdrawal'
      | 'payments'
      | 'trades'
      | 'account'
      | 'vipIndicators'
      | 'advancedCharts'
      | 'vipMembers'
      | 'vipAccess'
      | 'logout'
  ) => void;
}

const AccountSwitcherPanel: React.FC<AccountSwitcherPanelProps> = ({
  isOpen,
  accountMode,
  liveBalance,
  demoBalance,
  accountCurrency,
  currencySymbol,
  balanceHidden,
  dailyLossLimit,
  dailyNetLoss,
  accountEmail,
  accountId,
  showVipSection,
  vipSectionReadOnly,
  showAdvancedCharts,
  onSelectMode,
  onToggleBalanceHidden,
  onOpenExchangeCurrency,
  onOpenDailyLimit,
  onRefillDemo,
  onSetDemoBalance,
  onNavAction,
}) => {
  const { t } = useSettings();
  const [editingDemo, setEditingDemo] = useState(false);
  const [demoInput, setDemoInput] = useState(demoBalance.toFixed(2));
  const [refillSpinning, setRefillSpinning] = useState(false);

  const fmt = (n: number) =>
    `${currencySymbol}${n.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  const handleSaveDemo = () => {
    const parsed = parseFloat(demoInput.replace(/[^0-9.]/g, ''));
    if (!Number.isNaN(parsed) && parsed >= 0) {
      onSetDemoBalance(Math.min(9_999_999, Number(parsed.toFixed(2))));
    }
    setEditingDemo(false);
  };

  const handleTriggerRefill = (e: React.MouseEvent) => {
    e.stopPropagation();
    setRefillSpinning(true);
    onRefillDemo();
    setTimeout(() => setRefillSpinning(false), 500);
  };

  const limitReached = dailyLossLimit !== null && dailyNetLoss >= dailyLossLimit;
  const liveTier = getLiveTierInfo(liveBalance, accountCurrency);

  return (
    <div
      data-open={isOpen ? 'true' : 'false'}
      aria-hidden={!isOpen}
      onClick={(e) => e.stopPropagation()}
      className="qx-account-panel fixed md:absolute left-[10px] top-[calc(36px+env(safe-area-inset-top,0px))] md:left-auto md:right-0 md:top-auto md:mt-1.5 right-auto w-[min(260px,calc(100vw-20px))] md:w-[404px] md:max-w-none max-h-[calc(100dvh-48px-env(safe-area-inset-top,0px))] overflow-y-auto overflow-x-hidden dark-scroll bg-[#000000] md:border md:border-[#1E2230] md:shadow-[0_18px_46px_rgba(0,0,0,0.72)] rounded-[4px] md:rounded-[8px] p-[8px] font-['Roboto',Arial,Helvetica,sans-serif] flex items-stretch gap-1.5 md:gap-[8px] z-50 select-none"
    >
      {/* Inner Dark Navy Card (244px wide on mobile inside 8px #000000 frame) */}
      <div className="qx-acc-card flex-1 bg-[#1C1F2D] rounded-[4px] flex flex-col min-w-0 overflow-hidden">
        {/* Section 1: Account Header + User Info — exact DevTools: 244 × 150.73 (204 × 122 content, 14px 20px padding) */}
        <div className="qx-acc-divider px-[20px] py-[14px] border-b border-solid border-[rgba(255,255,255,0.1)] flex flex-col min-w-0">
          {/* Top Tier Status (156×42 left + 48×42 eye button = 204×42) */}
          <div className="h-[42px] flex items-stretch overflow-hidden rounded-[4px]">
            <div className="qx-acc-tier-box w-[156px] flex-1 min-w-0 py-[2px] px-[4px] bg-[rgba(255,255,255,0.05)] rounded-l-[4px] flex items-center gap-[8px]">
              {balanceHidden ? (
                <img
                  src="/assets/aistudio/quotex-white-logo-transparent_3de1cf84.png"
                  alt="QUOTEX"
                  className="w-[21px] h-[21px] object-contain shrink-0 ml-[4px]"
                />
              ) : (
                <img
                  src={liveTier.icon}
                  alt={liveTier.label}
                  className="w-[20px] h-[20px] object-contain shrink-0 ml-[4px]"
                />
              )}
              <div className="leading-[1.2] min-w-0 flex flex-col justify-center">
                <div className="text-[10px] font-normal text-[rgba(255,255,255,0.5)] tracking-[0.02em] leading-[12px] truncate">
                  {balanceHidden ? '***:' : `${liveTier.label}:`}
                </div>
                <div className="text-[12px] font-bold text-white tracking-[0.01em] leading-[15px] truncate mt-[1px]">
                  {balanceHidden ? '*******' : liveTier.profitText}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleBalanceHidden();
              }}
              aria-label={balanceHidden ? 'Show balance' : 'Hide balance'}
              title={balanceHidden ? 'Show balance' : 'Hide balance'}
              className="qx-acc-eye-btn w-[48px] h-[42px] bg-[rgba(255,255,255,0.03)] hover:bg-[rgba(255,255,255,0.08)] border-l border-[rgba(255,255,255,0.06)] rounded-r-[4px] flex items-center justify-center text-white/90 hover:text-white transition-colors cursor-pointer shrink-0"
            >
              {balanceHidden ? <EyeOff className="w-[15px] h-[15px]" /> : <Eye className="w-[15px] h-[15px]" />}
            </button>
          </div>

          {/* Email & Account ID — exact DevTools: 204 × 40 */}
          <div className="min-h-[40px] mt-[10px] flex flex-col justify-center min-w-0">
            <div className="text-[12px] font-bold text-white leading-[18px] truncate tracking-[0.01em]">
              {balanceHidden ? '***************' : accountEmail}
            </div>
            <div className="text-[12px] font-normal text-[rgba(255,255,255,0.5)] leading-[18px] tabular-nums tracking-[0.01em]">
              ID: {balanceHidden ? '*******' : accountId}
            </div>
          </div>

          {/* Currency Row + CHANGE button (22px height → 42+10+40+8+22 = 122px content) */}
          <div className="flex items-center gap-[8px] mt-[8px] h-[22px] min-w-0">
            <span className="text-[12px] font-normal text-[rgba(255,255,255,0.5)] leading-none whitespace-nowrap">
              {t('currencyLabel')}{' '}
              <strong className="text-white font-bold">{accountCurrency}</strong>
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenExchangeCurrency();
              }}
              className="h-[20px] px-[8px] rounded-[3px] bg-[#2B99FF] hover:bg-[#3FA4FF] text-white text-[9.5px] font-bold tracking-[0.03em] leading-none uppercase cursor-pointer transition-colors shrink-0 inline-flex items-center justify-center"
            >
              {t('change')}
            </button>
          </div>
        </div>

        {/* Section 2: Live Account — exact DevTools: 244 × 121.73 (204 × 93 content, 14px 20px padding) */}
        <div
          role="radio"
          aria-checked={accountMode === 'live'}
          tabIndex={0}
          onClick={(e) => {
            e.stopPropagation();
            onSelectMode('live');
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              e.stopPropagation();
              onSelectMode('live');
            }
          }}
          className="qx-acc-divider px-[20px] py-[14px] min-h-[121px] border-b border-solid border-[rgba(255,255,255,0.1)] flex flex-col justify-between cursor-pointer group focus:outline-none"
        >
          <div className="flex items-center gap-[10px] h-[23px] pb-[3px]">
            <span
              className={`w-[16px] h-[16px] rounded-full flex items-center justify-center shrink-0 transition-colors ${
                accountMode === 'live'
                  ? 'border-[1.8px] border-white bg-transparent'
                  : 'border-[1.5px] border-[rgba(255,255,255,0.45)] group-hover:border-white/75'
              }`}
            >
              {accountMode === 'live' && <span className="w-[8px] h-[8px] rounded-full bg-white" />}
            </span>
            <span className="text-[13.5px] font-normal text-white leading-[20px]">
              {t('liveAccountTitle')}
            </span>
          </div>

          <div className="pl-[26px] flex flex-col flex-1 justify-between">
            <div className="text-[13px] font-bold text-white leading-[19px] tabular-nums tracking-[0.01em]">
              {balanceHidden ? '*******' : fmt(liveBalance)}
            </div>
            <div
              className={`text-[11.5px] leading-[15px] mt-[4px] ${
                limitReached
                  ? 'text-[#EC5543] font-semibold'
                  : dailyLossLimit !== null
                  ? 'text-[rgba(255,255,255,0.75)]'
                  : 'text-[rgba(255,255,255,0.5)]'
              }`}
            >
              {dailyLossLimit === null
                ? t('limitNotSet')
                : limitReached
                ? `Daily limit reached (${fmt(dailyLossLimit)})`
                : `Daily limit: ${fmt(dailyLossLimit)}`}
            </div>
            <div className="mt-[8px]">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenDailyLimit();
                }}
                className="text-[10px] font-bold tracking-[0.03em] leading-none text-[#2B99FF] hover:text-[#55AEFF] uppercase cursor-pointer transition-colors"
              >
                {dailyLossLimit === null ? t('setLimit') : t('editLimit')}
              </button>
            </div>
          </div>
        </div>

        {/* Section 3: Demo Account — exact DevTools: 244 × 69 (204 × 41 content, 14px 20px padding) */}
        <div
          role="radio"
          aria-checked={accountMode === 'demo'}
          tabIndex={0}
          onClick={(e) => {
            e.stopPropagation();
            onSelectMode('demo');
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              e.stopPropagation();
              onSelectMode('demo');
            }
          }}
          className="px-[20px] py-[14px] min-h-[69px] flex flex-col justify-center cursor-pointer group focus:outline-none"
        >
          {/* Row 1 (a.ovamb): 204 × 23 (padding-bottom: 3px) */}
          <div className="h-[23px] pb-[3px] flex items-center justify-between gap-[8px] min-w-0">
            <div className="flex items-center gap-[10px] min-w-0">
              <span
                className={`w-[16px] h-[16px] rounded-full flex items-center justify-center shrink-0 transition-colors ${
                  accountMode === 'demo'
                    ? 'border-[1.8px] border-white bg-transparent'
                    : 'border-[1.5px] border-[rgba(255,255,255,0.45)] group-hover:border-white/75'
                }`}
              >
                {accountMode === 'demo' && <span className="w-[8px] h-[8px] rounded-full bg-white" />}
              </span>
              <span className="text-[13.5px] font-normal text-white leading-[20px] truncate">
                {t('demoAccountTitle')}
              </span>
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setDemoInput(demoBalance.toFixed(2));
                setEditingDemo((v) => !v);
              }}
              aria-label="Edit demo balance"
              title="Edit demo balance"
              className="text-[rgba(255,255,255,0.5)] hover:text-white p-0.5 cursor-pointer shrink-0 transition-colors"
            >
              <Pencil className="w-[13px] h-[13px]" />
            </button>
          </div>

          {/* Row 2: Demo Balance + Refill icon (18px height → 23+18 = 41px content, 41+28 = 69px total) */}
          <div className="pl-[26px] min-h-[18px] flex items-center" onClick={(e) => editingDemo && e.stopPropagation()}>
            {editingDemo ? (
              <div className="flex items-center gap-1 mt-1">
                <input
                  type="text"
                  inputMode="decimal"
                  autoFocus
                  value={demoInput}
                  onChange={(e) => setDemoInput(e.target.value.replace(/[^0-9.]/g, ''))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSaveDemo();
                    else if (e.key === 'Escape') setEditingDemo(false);
                  }}
                  className="w-[96px] h-[24px] px-2 rounded-[4px] bg-[#161925] border border-[#2B99FF] text-[12px] font-bold text-white tabular-nums focus:outline-none"
                />
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleSaveDemo();
                  }}
                  aria-label="Save demo balance"
                  className="w-[22px] h-[22px] rounded-[4px] bg-[#0FAF59] hover:bg-[#13C264] text-white flex items-center justify-center cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setEditingDemo(false);
                  }}
                  aria-label="Cancel"
                  className="w-[22px] h-[22px] rounded-[4px] bg-[#32394E] hover:bg-[#3F4761] text-[#B6BED4] flex items-center justify-center cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-[7px]">
                <span className="text-[13px] font-bold text-white leading-[18px] tabular-nums tracking-[0.01em]">
                  {balanceHidden ? '*******' : fmt(demoBalance)}
                </span>
                {!balanceHidden && (
                  <button
                    type="button"
                    onClick={handleTriggerRefill}
                    aria-label="Refill demo balance"
                    title="Refill Demo Account"
                    className="text-[rgba(255,255,255,0.65)] hover:text-white cursor-pointer transition-colors"
                  >
                    <RotateCw
                      className={`w-[12.5px] h-[12.5px] transition-transform duration-500 ${
                        refillSpinning ? 'rotate-[360deg]' : ''
                      }`}
                    />
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Right Column: Quick Links & Logout — desktop/tablet/Windows large screens ONLY (mobile untouched) */}
      <div className="hidden md:flex w-[144px] bg-[#000000] px-[18px] py-[18px] flex-col shrink-0">
        <div className="flex flex-col gap-[14px]">
          {(
            [
              [t('deposit'), 'deposit'],
              [t('withdrawal'), 'withdrawal'],
              [t('payments'), 'payments'],
              [t('trades'), 'trades'],
              [t('myAccount'), 'account'],
            ] as const
          ).map(([label, act]) => (
            <button
              key={act}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onNavAction(act);
              }}
              className="text-left text-[13.5px] font-bold text-white hover:text-[#BFC7DC] leading-[1.25] cursor-pointer transition-colors"
            >
              {label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onNavAction('logout');
          }}
          className="flex items-center gap-2 text-[#DE5346] hover:text-[#FF6D5F] text-[13px] font-semibold mt-[18px] pt-[14px] border-t border-[#1E202B] cursor-pointer transition-colors"
        >
          <LogOut className="w-[15px] h-[15px] shrink-0 stroke-[2]" />
          <span>{t('logout')}</span>
        </button>
      </div>
    </div>
  );
};

export const TopHeader: React.FC<TopHeaderProps> = ({
  accountMode,
  liveBalance,
  demoBalance,
  accountCurrency,
  balanceHidden,
  dailyLossLimit,
  dailyNetLoss,
  accountEmail,
  accountId,
  unreadNotifications,
  globalNotifications = [],
  alerts,
  showVipSection = false,
  vipSectionReadOnly = true,
  showAdvancedCharts = false,
  onToggleAccountMode,
  onToggleBalanceHidden,
  onOpenExchangeCurrency,
  onOpenDailyLimit,
  onRefillDemo,
  onSetDemoBalance,
  onOpenDeposit,
  onOpenWithdrawal,
  onOpenPayments,
  onOpenTrades,
  onOpenMyAccount,
  onOpenVipIndicators,
  onOpenAdvancedCharts,
  onOpenVipMembers,
  onOpenVipAccess,
  onOpenLogout,
  onClearNotifications,
  onDecrementNotification,
  onNotificationAction,
  onToggleSidebar,
}) => {
  const { t } = useSettings();
  const [accountDropdownOpen, setAccountDropdownOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const accountPanel = usePanelTransition(accountDropdownOpen, 275);
  const desktopNotifPanel = usePanelTransition(notificationsOpen, 210);
  const mobileNotifPanel = usePanelTransition(notificationsOpen, 265);
  const [readNotifIds, setReadNotifIds] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem('qx_read_global_notifs_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') return parsed as Record<string, boolean>;
      }
    } catch {
      // ignore storage errors
    }
    return {};
  });
  const [allNotifsRead, setAllNotifsRead] = useState(false);

  const unreadGlobalCount = globalNotifications.reduce(
    (acc, gn) => (readNotifIds[gn.id] ? acc : acc + 1),
    0
  );
  const totalUnreadBadge = unreadNotifications + unreadGlobalCount;

  const mobileDropdownRef = useRef<HTMLDivElement>(null);
  const desktopDropdownRef = useRef<HTMLDivElement>(null);
  const mobileNotifRef = useRef<HTMLDivElement>(null);
  const desktopNotifRef = useRef<HTMLDivElement>(null);
  const mobileNotifPortalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      const inAccount =
        mobileDropdownRef.current?.contains(target) ||
        desktopDropdownRef.current?.contains(target);
      if (!inAccount) {
        setAccountDropdownOpen(false);
      }
      const inNotif =
        mobileNotifRef.current?.contains(target) ||
        mobileNotifPortalRef.current?.contains(target) ||
        desktopNotifRef.current?.contains(target);
      if (!inNotif) {
        setNotificationsOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAccountDropdownOpen(false);
        setNotificationsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const persistReadMap = (next: Record<string, boolean>) => {
    try {
      localStorage.setItem('qx_read_global_notifs_v1', JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  };

  const handleMarkAllRead = () => {
    setAllNotifsRead(true);
    setReadNotifIds((prev) => {
      const next = { ...prev };
      for (const gn of globalNotifications) {
        next[gn.id] = true;
      }
      persistReadMap(next);
      return next;
    });
    onClearNotifications();
  };

  const handleMarkOneRead = (id: string) => {
    const isGlobal = globalNotifications.some((gn) => gn.id === id);
    setReadNotifIds((prev) => {
      const next = { ...prev, [id]: true };
      persistReadMap(next);
      return next;
    });
    if (!isGlobal) {
      onDecrementNotification();
    }
  };

  const currencyCfg = getCurrencyConfig(accountCurrency);
  const activeBalance = accountMode === 'live' ? liveBalance : demoBalance;
  const formattedBalance = activeBalance.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const headerDisplayBalance = balanceHidden
    ? '*******'
    : `${currencyCfg.symbol}${formattedBalance}`;

  const handleNavAction = (
    act:
      | 'deposit'
      | 'withdrawal'
      | 'payments'
      | 'trades'
      | 'account'
      | 'vipIndicators'
      | 'advancedCharts'
      | 'vipMembers'
      | 'vipAccess'
      | 'logout'
  ) => {
    if (vipSectionReadOnly && act === 'vipAccess') {
      return;
    }
    setAccountDropdownOpen(false);
    if (act === 'deposit') onOpenDeposit();
    else if (act === 'withdrawal') onOpenWithdrawal();
    else if (act === 'payments') onOpenPayments();
    else if (act === 'trades') onOpenTrades();
    else if (act === 'account') onOpenMyAccount();
    else if (act === 'vipIndicators') onOpenVipIndicators();
    else if (act === 'advancedCharts') onOpenAdvancedCharts?.();
    else if (act === 'vipMembers') onOpenVipMembers();
    else if (act === 'vipAccess') onOpenVipAccess();
    else onOpenLogout();
  };

  const liveTier = getLiveTierInfo(liveBalance, accountCurrency);
  const accountIconSrc =
    accountMode === 'live' ? liveTier.icon : '/assets/icons/icon_demo_cap.png?v=2';

  return (
    <header
      className="mob-header-bar pt-[env(safe-area-inset-top,0px)] h-[calc(36px+env(safe-area-inset-top,0px))] md:pt-0 md:h-[63px] bg-[#1C1F2D] font-['Roboto',Arial,Helvetica,sans-serif] border-0 shrink-0 z-40 relative"
    >
      {/* MOBILE HEADER (< 768px) — exact DevTools spec: 375×36px, padding 6px 10px, 24px controls, 6px gap */}
      <div className="mob-header-bar-inner flex md:hidden items-center justify-between flex-nowrap h-[36px] w-full max-w-full overflow-hidden py-[6px] px-[10px] gap-[6px]">
        <div className="flex items-center flex-nowrap gap-[6px] min-w-0 flex-1 overflow-hidden h-[24px]">
          <div className="relative min-w-0 max-w-full flex-shrink flex items-center h-[24px]" ref={mobileDropdownRef}>
            <button
              type="button"
              aria-haspopup="true"
              aria-expanded={accountDropdownOpen}
              data-open={accountDropdownOpen ? 'true' : 'false'}
              onClick={() => {
                setNotificationsOpen(false);
                setAccountDropdownOpen((v) => !v);
              }}
              className="mob-press qx-account-trigger h-[24px] py-0 px-[7px] rounded-[4px] border-0 bg-[#2B3040] hover:bg-[#343B4F] flex items-center flex-nowrap gap-[8px] cursor-pointer min-w-0 max-w-full leading-none text-white"
            >
              {!balanceHidden && (
                <img
                  src={accountIconSrc}
                  alt="Account"
                  className="w-[15px] h-[15px] object-contain shrink-0 block self-center"
                />
              )}
              <span className="flex items-center flex-nowrap gap-[7px] min-w-0 h-full">
                <span
                  className={`hidden min-[290px]:block text-[10px] min-[340px]:text-[10.5px] font-bold tracking-[0.02em] leading-none uppercase shrink-0 whitespace-nowrap ${
                    balanceHidden
                      ? 'text-[#73798B]'
                      : accountMode === 'live'
                      ? 'text-[#0FAF59]'
                      : 'text-[#FF8A00]'
                  }`}
                >
                  {balanceHidden ? '*******' : accountMode === 'live' ? 'LIVE' : 'DEMO'}
                </span>
                <span
                  className={`block text-[12px] font-bold tabular-nums tracking-[0.01em] leading-none truncate min-w-0 whitespace-nowrap ${
                    balanceHidden ? 'text-[#8C93A8]' : 'text-white'
                  }`}
                >
                  {headerDisplayBalance}
                </span>
              </span>
              <ChevronDown
                data-open={accountDropdownOpen ? 'true' : 'false'}
                className="qx-account-chevron w-[12px] h-[12px] stroke-[2.2] text-white shrink-0"
              />
            </button>
            {accountPanel.rendered && (
              <>
                <div
                  data-open={accountPanel.visible ? 'true' : 'false'}
                  className="md:hidden fixed inset-0 top-[calc(36px+env(safe-area-inset-top,0px))] bg-black/45 qx-account-backdrop z-40"
                  onClick={() => setAccountDropdownOpen(false)}
                  aria-hidden="true"
                />
                <AccountSwitcherPanel
                  isOpen={accountPanel.visible}
                  accountMode={accountMode}
                  liveBalance={liveBalance}
                  demoBalance={demoBalance}
                  accountCurrency={accountCurrency}
                  currencySymbol={currencyCfg.symbol}
                  balanceHidden={balanceHidden}
                  dailyLossLimit={dailyLossLimit}
                  dailyNetLoss={dailyNetLoss}
                  accountEmail={accountEmail}
                  accountId={accountId}
                  showVipSection={false}
                  vipSectionReadOnly={vipSectionReadOnly}
                  showAdvancedCharts={showAdvancedCharts}
                  onSelectMode={(m) => {
                    onToggleAccountMode(m);
                  }}
                  onToggleBalanceHidden={onToggleBalanceHidden}
                  onOpenExchangeCurrency={() => {
                    setAccountDropdownOpen(false);
                    onOpenExchangeCurrency();
                  }}
                  onOpenDailyLimit={() => {
                    setAccountDropdownOpen(false);
                    onOpenDailyLimit();
                  }}
                  onRefillDemo={onRefillDemo}
                  onSetDemoBalance={onSetDemoBalance}
                  onNavAction={handleNavAction}
                />
              </>
            )}
          </div>

          <div className="relative shrink-0 flex items-center h-[24px]" ref={mobileNotifRef}>
            <button
              onClick={() => {
                setAccountDropdownOpen(false);
                setNotificationsOpen((v) => !v);
              }}
              aria-label="Notifications"
              className={`mob-press h-[24px] min-w-[50px] px-[6px] rounded-[4px] border-0 transition-colors flex items-center justify-center flex-nowrap gap-[4px] cursor-pointer shrink-0 leading-none ${
                notificationsOpen ? 'bg-[#363E54]' : 'bg-[#2B3040] hover:bg-[#343B4F]'
              }`}
            >
              <img
                src="/assets/icons/icon_bell.png?v=2"
                alt="Notifications"
                className="w-[14px] h-[14px] object-contain theme-invert-icon shrink-0"
              />
              {totalUnreadBadge > 0 && (
                <span className="min-w-[18px] h-[16px] px-[4px] rounded-full bg-[#E64D3D] text-white text-[10px] font-bold flex items-center justify-center tabular-nums leading-none">
                  {totalUnreadBadge}
                </span>
              )}
            </button>

            {mobileNotifPanel.rendered &&
              typeof document !== 'undefined' &&
              createPortal(
                <div
                  ref={mobileNotifPortalRef}
                  data-open={mobileNotifPanel.visible ? 'true' : 'false'}
                  className="md:hidden fixed inset-0 z-[90] bg-[#1D1F2D] qx-notif-mobile-sheet"
                >
                  <NotificationsPopover
                    fullScreen
                    alerts={alerts}
                    globalNotifications={globalNotifications}
                    unreadCount={totalUnreadBadge}
                    readIds={readNotifIds}
                    allRead={allNotifsRead}
                    onMarkAllRead={handleMarkAllRead}
                    onMarkOneRead={handleMarkOneRead}
                    onClose={() => setNotificationsOpen(false)}
                    onAction={(act) => {
                      setNotificationsOpen(false);
                      onNotificationAction(act);
                    }}
                  />
                </div>,
                document.body
              )}
          </div>
        </div>

        <button
          onClick={onOpenDeposit}
          className="mob-press-strong h-[24px] px-[12px] rounded-[4px] border-0 bg-[#0FAF59] hover:bg-[#13C264] transition-all flex items-center justify-center text-white text-[12px] font-bold leading-none cursor-pointer whitespace-nowrap shrink-0"
        >
          {t('deposit')}
        </button>
      </div>

      {/* WINDOWS / DESKTOP HEADER (>= 768px) — Exact 63px height, 15px 10px 10px bar padding, 38px controls */}
      <div className="hidden md:flex items-stretch h-full relative">
        {/* Far-Left Hamburger aligned with adaptive sidebar width (60px tablet, 72px desktop) */}
        <button
          onClick={onToggleSidebar}
          aria-label="Open navigation menu"
          className="qx-left-sidebar h-full pt-[5px] flex items-center justify-center text-[#9BA3BC] hover:text-white transition-colors shrink-0 cursor-pointer"
        >
          <Menu className="w-[21px] h-[21px] stroke-[1.8]" />
        </button>

        {/* Main Top Header Bar (height 63px, padding: 15px 10px 10px 10px -> 38px inner track) */}
        <div className="qx-header-desktop-inner flex-1 flex items-center justify-between min-w-0 pt-[15px] pr-[10px] pb-[10px] pl-[10px] gap-2">
          {/* Left: QUOTEX Brand + Descriptor */}
          <div className="flex items-center gap-[9px] min-w-0 shrink-0">
            <img
              src="/assets/icons/logo_mark.png"
              alt="QUOTEX Logo"
              className="w-[23px] h-[23px] object-contain shrink-0 theme-invert-icon"
            />
            <span className="text-[18px] font-black tracking-[0.04em] text-white whitespace-nowrap shrink-0 leading-none">
              QUOTEX
            </span>
            <span className="hidden lg:inline-block w-[4px] h-[4px] rounded-full bg-[#4B5268] mx-[3px] shrink-0" />
            <span className="hidden lg:inline text-[11px] font-bold tracking-[0.06em] text-[#687089] whitespace-nowrap shrink-0 leading-none">
              {t('webTradingPlatform')}
            </span>
          </div>

          {/* Right Action Cluster (38px height, exact Bell + Account + Deposit/Withdrawal sizing) */}
          <div className="ml-auto flex items-center gap-2 lg:gap-[12px] h-[38px] shrink-0 z-10">
            {/* Notification Bell (66 x 38, bg #2B3040, padding 0 12px) */}
            <div className="relative" ref={desktopNotifRef}>
              <button
                onClick={() => {
                  setAccountDropdownOpen(false);
                  setNotificationsOpen((v) => !v);
                }}
                aria-label="Notifications"
                className={`h-[38px] px-[12px] rounded-[4px] transition-colors flex items-center gap-[8px] cursor-pointer shrink-0 ${
                  notificationsOpen ? 'bg-[#363E54]' : 'bg-[#2B3040] hover:bg-[#343B4F]'
                }`}
              >
                <img
                  src="/assets/icons/icon_bell.png?v=2"
                  alt="Notifications"
                  className="w-[16px] h-[18px] object-contain theme-invert-icon shrink-0"
                />
                {totalUnreadBadge > 0 && (
                  <span className="min-w-[19px] h-[19px] px-[5px] rounded-full bg-[#E64D3D] text-white text-[10.5px] font-bold flex items-center justify-center tabular-nums leading-none">
                    {totalUnreadBadge}
                  </span>
                )}
              </button>

              {desktopNotifPanel.rendered && (
                <div
                  data-open={desktopNotifPanel.visible ? 'true' : 'false'}
                  className="qx-notif-dropdown absolute right-0 top-[46px] z-50"
                >
                  <NotificationsPopover
                    alerts={alerts}
                    globalNotifications={globalNotifications}
                    unreadCount={totalUnreadBadge}
                    readIds={readNotifIds}
                    allRead={allNotifsRead}
                    onMarkAllRead={handleMarkAllRead}
                    onMarkOneRead={handleMarkOneRead}
                    onAction={(act) => {
                      setNotificationsOpen(false);
                      onNotificationAction(act);
                    }}
                  />
                </div>
              )}
            </div>

            {/* Account Switcher (~150 x 38, bg #2B3040, padding 4px 12px) */}
            <div className="relative" ref={desktopDropdownRef}>
              <button
                type="button"
                aria-haspopup="true"
                aria-expanded={accountDropdownOpen}
                data-open={accountDropdownOpen ? 'true' : 'false'}
                onClick={() => {
                  setNotificationsOpen(false);
                  setAccountDropdownOpen((v) => !v);
                }}
                className="qx-account-trigger h-[38px] min-w-[118px] lg:min-w-[150px] py-[4px] px-2 lg:px-[12px] rounded-[4px] bg-[#2B3040] hover:bg-[#343B4F] flex items-center justify-between gap-1.5 lg:gap-[10px] cursor-pointer shrink-0"
              >
                <div className="flex items-center gap-[9px] min-w-0">
                  {!balanceHidden && (
                    <img
                      src={accountIconSrc}
                      alt="Account"
                      className="w-[19px] h-[19px] object-contain shrink-0"
                    />
                  )}
                  <div className="flex flex-col items-start text-left leading-[1.15] min-w-0">
                    <span
                      className={`text-[10px] font-bold tracking-[0.03em] uppercase whitespace-nowrap ${
                        balanceHidden
                          ? 'text-[#73798B]'
                          : accountMode === 'live'
                          ? 'text-[#0FAF59]'
                          : 'text-[#FF8A00]'
                      }`}
                    >
                      {balanceHidden
                        ? '*******'
                        : accountMode === 'live'
                        ? t('liveAccount')
                        : t('demoAccount')}
                    </span>
                    <span
                      className={`text-[13.5px] font-bold tabular-nums tracking-[0.02em] whitespace-nowrap mt-[1px] ${
                        balanceHidden ? 'text-[#8C93A8]' : 'text-white'
                      }`}
                    >
                      {headerDisplayBalance}
                    </span>
                  </div>
                </div>
                <ChevronDown
                  data-open={accountDropdownOpen ? 'true' : 'false'}
                  className="qx-account-chevron w-[13px] h-[13px] text-[#9BA3BC] shrink-0"
                />
              </button>

              {accountPanel.rendered && (
                <AccountSwitcherPanel
                  isOpen={accountPanel.visible}
                  accountMode={accountMode}
                  liveBalance={liveBalance}
                  demoBalance={demoBalance}
                  accountCurrency={accountCurrency}
                  currencySymbol={currencyCfg.symbol}
                  balanceHidden={balanceHidden}
                  dailyLossLimit={dailyLossLimit}
                  dailyNetLoss={dailyNetLoss}
                  accountEmail={accountEmail}
                  accountId={accountId}
                  showVipSection={showVipSection}
                  vipSectionReadOnly={vipSectionReadOnly}
                  showAdvancedCharts={showAdvancedCharts}
                  onSelectMode={(m) => {
                    onToggleAccountMode(m);
                  }}
                  onToggleBalanceHidden={onToggleBalanceHidden}
                  onOpenExchangeCurrency={() => {
                    setAccountDropdownOpen(false);
                    onOpenExchangeCurrency();
                  }}
                  onOpenDailyLimit={() => {
                    setAccountDropdownOpen(false);
                    onOpenDailyLimit();
                  }}
                  onRefillDemo={onRefillDemo}
                  onSetDemoBalance={onSetDemoBalance}
                  onNavAction={handleNavAction}
                />
              )}
            </div>

            {/* Deposit + Withdrawal Group (194 x 38, 14px Roboto bold) */}
            <div className="flex items-center gap-1.5 lg:gap-[8px] h-[38px] shrink-0">
              <button
                onClick={onOpenDeposit}
                className="h-[38px] px-2.5 lg:px-[14px] rounded-[4px] bg-[#0FAF59] hover:bg-[#13C264] transition-colors text-white text-[13px] lg:text-[14px] font-bold leading-[18px] flex items-center gap-[6px] cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-[14px] h-[14px] stroke-[2.6] shrink-0" />
                <span className="leading-[18px]">{t('deposit')}</span>
              </button>

              <button
                onClick={onOpenWithdrawal}
                className="h-[38px] px-2.5 lg:px-[14px] rounded-[4px] bg-[#3A4155] hover:bg-[#464F68] transition-colors text-white text-[13px] lg:text-[14px] font-bold leading-[18px] flex items-center justify-center cursor-pointer whitespace-nowrap shrink-0"
              >
                <span className="leading-[18px]">{t('withdrawal')}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};
