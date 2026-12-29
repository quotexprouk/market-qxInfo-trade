import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Flag,
  Globe,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Trophy,
  X,
} from 'lucide-react';
import { getCurrencyConfig } from '../data/currencies';
import {
  ALL_LEADERBOARD_COUNTRY_OPTIONS,
  findLeaderboardCountryCode,
  getLeaderboardFlagIcon,
} from '../data/countryFlags';
import { CurrencyCode } from '../types/trading';
import { useBackHandler } from '../utils/backNavigation';

export interface LocalFakeLeaderboardPosition {
  profitBalance: number;
  lossBalance: number;
  position: number;
  updatedAtMs: number;
}

interface LeaderboardResetOverlayProps {
  open: boolean;
  accountUid: string;
  accountEmail: string;
  accountName: string;
  currency: string;
  profitBalance: number;
  lossBalance: number;
  netProfit: number;
  position: number;
  lastResetAtMs: number;
  currentCountry: string;
  loginCountry: string;
  isCustomCountry: boolean;
  localFakePosition: LocalFakeLeaderboardPosition | null;
  onSaveLocalFakePosition: (draft: {
    profitBalance: number;
    lossBalance: number;
    position: number;
  }) => void;
  onClearLocalFakePosition: () => void;
  onClose: () => void;
  onResetLeaderboard: () => Promise<void>;
  onSaveLeaderboardCountry: (countryName: string) => Promise<void>;
  onResetLeaderboardCountry: () => Promise<void>;
}

function formatMoney(value: number, currency: string): string {
  const sym = getCurrencyConfig((currency || 'USD') as CurrencyCode)?.symbol || '$';
  const abs = Math.abs(Number(value || 0)).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${value < 0 ? '-' : ''}${sym}${abs}`;
}

export const LeaderboardResetOverlay: React.FC<LeaderboardResetOverlayProps> = ({
  open,
  accountUid,
  accountEmail,
  accountName,
  currency,
  profitBalance,
  lossBalance,
  netProfit,
  position,
  lastResetAtMs,
  currentCountry,
  loginCountry,
  isCustomCountry,
  localFakePosition,
  onSaveLocalFakePosition,
  onClearLocalFakePosition,
  onClose,
  onResetLeaderboard,
  onSaveLeaderboardCountry,
  onResetLeaderboardCountry,
}) => {
  const [activeView, setActiveView] = useState<'hub' | 'fakePosition' | 'flag' | 'reset'>('hub');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const [fakeProfitInput, setFakeProfitInput] = useState('');
  const [fakeLossInput, setFakeLossInput] = useState('');
  const [fakePosition, setFakePosition] = useState(0);

  const [flagSearch, setFlagSearch] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [selectedCountry, setSelectedCountry] = useState(currentCountry || loginCountry || 'Bangladesh');
  const [savingFlag, setSavingFlag] = useState(false);
  const [revertingFlag, setRevertingFlag] = useState(false);
  const searchBoxRef = useRef<HTMLDivElement | null>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (open && !wasOpenRef.current) {
      setActiveView('hub');
      setNotice(null);
    }
    wasOpenRef.current = open;
    if (open) {
      const initProfit = localFakePosition ? localFakePosition.profitBalance : profitBalance;
      const initLoss = localFakePosition ? localFakePosition.lossBalance : lossBalance;
      const initPos = localFakePosition ? localFakePosition.position : position;
      setFakeProfitInput(Number(initProfit || 0).toFixed(2));
      setFakeLossInput(Number(initLoss || 0).toFixed(2));
      setFakePosition(initPos >= 1 && initPos <= 20 ? initPos : 0);
      setSelectedCountry(currentCountry || loginCountry || 'Bangladesh');
      setFlagSearch('');
      setDropdownOpen(false);
      setConfirmOpen(false);
    }
  }, [open, localFakePosition, profitBalance, lossBalance, position, currentCountry, loginCountry]);

  useEffect(() => {
    if (!dropdownOpen) return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [dropdownOpen]);

  useBackHandler(dropdownOpen, () => setDropdownOpen(false), 50);
  useBackHandler(confirmOpen, () => setConfirmOpen(false), 45);
  useBackHandler(open && activeView !== 'hub', () => {
    setNotice(null);
    setConfirmOpen(false);
    setDropdownOpen(false);
    setActiveView('hub');
  }, 40);

  const currentCode = useMemo(() => findLeaderboardCountryCode(currentCountry), [currentCountry]);
  const selectedCode = useMemo(() => findLeaderboardCountryCode(selectedCountry), [selectedCountry]);

  const filteredCountries = useMemo(() => {
    const q = flagSearch.trim().toLowerCase();
    if (!q) return ALL_LEADERBOARD_COUNTRY_OPTIONS;
    return ALL_LEADERBOARD_COUNTRY_OPTIONS.filter(
      (c) => c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q)
    );
  }, [flagSearch]);

  const isSelectionDirty = selectedCode !== currentCode;

  const currencySymbol = getCurrencyConfig((currency || 'USD') as CurrencyCode)?.symbol || '$';
  const parsedFakeProfit = useMemo(() => {
    const n = Number.parseFloat(fakeProfitInput);
    return Number.isFinite(n) && n >= 0 ? Number(n.toFixed(2)) : 0;
  }, [fakeProfitInput]);
  const parsedFakeLoss = useMemo(() => {
    const n = Number.parseFloat(fakeLossInput);
    return Number.isFinite(n) && n >= 0 ? Number(n.toFixed(2)) : 0;
  }, [fakeLossInput]);
  const previewFakeNet = useMemo(
    () => Number((parsedFakeProfit - parsedFakeLoss).toFixed(2)),
    [parsedFakeProfit, parsedFakeLoss]
  );

  const handleSaveFakePositionSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveLocalFakePosition({
      profitBalance: parsedFakeProfit,
      lossBalance: parsedFakeLoss,
      position: fakePosition >= 1 && fakePosition <= 20 ? fakePosition : 0,
    });
    setNotice({
      ok: true,
      text: `Fake position saved on this device only (${formatMoney(previewFakeNet, currency)}${
        fakePosition > 0 ? `, Rank #${fakePosition}` : ', Auto Rank'
      }).`,
    });
  };

  const handleClearFakePositionClick = () => {
    onClearLocalFakePosition();
    setFakeProfitInput(Number(profitBalance || 0).toFixed(2));
    setFakeLossInput(Number(lossBalance || 0).toFixed(2));
    setFakePosition(position >= 1 && position <= 20 ? position : 0);
    setNotice({
      ok: true,
      text: 'Local fake position cleared. Showing your real account leaderboard again.',
    });
  };

  const handleConfirmReset = async () => {
    setResetting(true);
    setNotice(null);
    try {
      await onResetLeaderboard();
      setConfirmOpen(false);
      setNotice({
        ok: true,
        text: 'Your personal leaderboard profit & loss has been reset to $0.00.',
      });
    } catch {
      setNotice({
        ok: false,
        text: 'Could not reset leaderboard right now. Please try again.',
      });
    } finally {
      setResetting(false);
    }
  };

  const handleSaveFlag = async () => {
    if (!selectedCountry.trim()) return;
    setSavingFlag(true);
    setNotice(null);
    try {
      await onSaveLeaderboardCountry(selectedCountry);
      setNotice({
        ok: true,
        text: `Leaderboard flag updated live to ${selectedCountry}.`,
      });
    } catch (err) {
      setNotice({
        ok: false,
        text:
          err instanceof Error
            ? err.message
            : 'Could not update leaderboard flag right now. Please try again.',
      });
    } finally {
      setSavingFlag(false);
    }
  };

  const handleRevertFlag = async () => {
    setRevertingFlag(true);
    setNotice(null);
    try {
      await onResetLeaderboardCountry();
      const fallback = loginCountry || 'Bangladesh';
      setSelectedCountry(fallback);
      setNotice({
        ok: true,
        text: `Leaderboard flag reverted to your login country (${fallback}).`,
      });
    } catch (err) {
      setNotice({
        ok: false,
        text:
          err instanceof Error
            ? err.message
            : 'Could not revert leaderboard flag right now. Please try again.',
      });
    } finally {
      setRevertingFlag(false);
    }
  };

  const formattedLastReset =
    lastResetAtMs > 0
      ? new Date(lastResetAtMs).toLocaleString('en-GB', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        })
      : 'Never';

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
          {/* Header */}
          <header className="shrink-0 bg-[#1B2030] border-b border-[#2D344A] px-4 sm:px-6 py-3.5">
            <div className="max-w-[980px] mx-auto flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    if (activeView !== 'hub') {
                      setNotice(null);
                      setConfirmOpen(false);
                      setDropdownOpen(false);
                      setActiveView('hub');
                    } else {
                      onClose();
                    }
                  }}
                  aria-label="Back"
                  className="w-[38px] h-[38px] rounded-[7px] bg-[#252B3E] hover:bg-[#323A52] border border-[#363F5B] text-[#DCE1EE] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>

                <div className="w-[40px] h-[40px] rounded-[8px] bg-[#16283E] border border-[#0095FF]/55 flex items-center justify-center shrink-0">
                  {activeView === 'flag' ? (
                    <Flag className="w-5 h-5 text-[#5FB8FF]" />
                  ) : activeView === 'reset' ? (
                    <RotateCcw className="w-5 h-5 text-[#FF8C82]" />
                  ) : (
                    <Trophy className="w-5 h-5 text-[#5FB8FF]" />
                  )}
                </div>

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-[16px] sm:text-[18px] font-extrabold text-white truncate">
                      {activeView === 'fakePosition'
                        ? 'Manage Fake Position'
                        : activeView === 'flag'
                        ? 'Change Leaderboard Flag'
                        : activeView === 'reset'
                        ? 'Leaderboard Reset'
                        : 'Leaderboard Service'}
                    </h2>
                    <span className="px-2 py-[2px] rounded-[4px] bg-[#0FAF59]/16 border border-[#0FAF59]/45 text-[#6FF5AA] text-[10px] font-extrabold uppercase inline-flex items-center gap-1">
                      <ShieldCheck className="w-3 h-3" />
                      <span>Own Account</span>
                    </span>
                  </div>
                  <p className="text-[11.5px] text-[#8E96B0] truncate mt-0.5">
                    {accountName} &bull; {accountEmail} &bull; UID: {accountUid}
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

          {/* Main Body */}
          <div className="flex-1 min-h-0 overflow-y-auto dark-scroll p-4 sm:p-6">
            <div className="max-w-[980px] mx-auto flex flex-col gap-5 pb-8">
              {notice && (
                <div
                  className={`px-4 py-3 rounded-[8px] border text-[12.5px] font-bold flex items-center justify-between gap-3 ${
                    notice.ok
                      ? 'bg-[#0FAF59]/14 border-[#0FAF59]/50 text-[#6FF5AA]'
                      : 'bg-[#EC5543]/14 border-[#EC5543]/50 text-[#FF9B92]'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {notice.ok && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                    <span className="break-words">{notice.text}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setNotice(null)}
                    className="opacity-80 hover:opacity-100 cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {activeView === 'hub' && (
                <div className="grid grid-cols-1 gap-3.5">
                  {/* Button 1: Manage Fake Position */}
                  <button
                    type="button"
                    onClick={() => {
                      setNotice(null);
                      setActiveView('fakePosition');
                    }}
                    className="group w-full min-h-[86px] px-5 py-4 rounded-[12px] bg-[#212636] hover:bg-[#262C3E] border border-[#2E354B] hover:border-[#0095FF]/70 flex items-center justify-between gap-4 cursor-pointer transition-all text-left"
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <div className="w-[48px] h-[48px] rounded-[10px] bg-[#16283E] border border-[#0095FF]/55 flex items-center justify-center shrink-0">
                        <Trophy className="w-5 h-5 text-[#5FB8FF]" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[15px] font-extrabold text-white truncate">
                            Manage Fake Position
                          </span>
                          <span className="px-2 py-[1px] rounded-[4px] bg-[#0095FF]/16 border border-[#0095FF]/45 text-[#72C4FF] text-[9.5px] font-extrabold uppercase">
                            This Device Only
                          </span>
                          {localFakePosition && (
                            <span className="px-2 py-[1px] rounded-[4px] bg-[#0FAF59]/16 border border-[#0FAF59]/45 text-[#6FF5AA] text-[9.5px] font-extrabold uppercase">
                              Active
                            </span>
                          )}
                        </div>
                        <p className="text-[12px] text-[#8E96B0] mt-1 truncate">
                          {localFakePosition
                            ? `Active: ${formatMoney(
                                localFakePosition.profitBalance - localFakePosition.lossBalance,
                                currency
                              )} • ${
                                localFakePosition.position > 0
                                  ? `Rank #${localFakePosition.position}`
                                  : 'Auto Rank'
                              }`
                            : 'Edit leaderboard profit, loss & position on this device only'}
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="w-5 h-5 text-[#6B7490] group-hover:text-[#5FB8FF] shrink-0 transition-colors" />
                  </button>

                  {/* Button 2: Change Leaderboard Flag */}
                  <button
                    type="button"
                    onClick={() => {
                      setNotice(null);
                      setActiveView('flag');
                    }}
                    className="group w-full min-h-[86px] px-5 py-4 rounded-[12px] bg-[#212636] hover:bg-[#262C3E] border border-[#2E354B] hover:border-[#0FAF59]/70 flex items-center justify-between gap-4 cursor-pointer transition-all text-left"
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <div className="w-[48px] h-[48px] rounded-[10px] bg-[#132920] border border-[#0FAF59]/55 flex items-center justify-center shrink-0">
                        <Flag className="w-5 h-5 text-[#2CE07F]" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[15px] font-extrabold text-white truncate">
                            Change Leaderboard Flag
                          </span>
                          <span className="inline-flex items-center gap-1.5 px-2 py-[1px] rounded-[4px] bg-[#161A26] border border-[#363F5B] text-[10px] font-bold text-[#DCE1EE]">
                            <img
                              src={getLeaderboardFlagIcon(currentCountry)}
                              alt={currentCountry}
                              className="w-3.5 h-3.5 rounded-full object-cover"
                            />
                            <span>{currentCountry || loginCountry || 'Bangladesh'}</span>
                          </span>
                        </div>
                        <p className="text-[12px] text-[#8E96B0] mt-1 truncate">
                          {isCustomCountry
                            ? 'Custom country flag active • Click to change or revert'
                            : 'Select any country flag for your leaderboard profile'}
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="w-5 h-5 text-[#6B7490] group-hover:text-[#2CE07F] shrink-0 transition-colors" />
                  </button>

                  {/* Button 3: Leaderboard Reset */}
                  <button
                    type="button"
                    onClick={() => {
                      setNotice(null);
                      setConfirmOpen(false);
                      setActiveView('reset');
                    }}
                    className="group w-full min-h-[86px] px-5 py-4 rounded-[12px] bg-[#212636] hover:bg-[#262C3E] border border-[#2E354B] hover:border-[#EC5543]/70 flex items-center justify-between gap-4 cursor-pointer transition-all text-left"
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <div className="w-[48px] h-[48px] rounded-[10px] bg-[#331B1C] border border-[#EC5543]/55 flex items-center justify-center shrink-0">
                        <RotateCcw className="w-5 h-5 text-[#FF8C82]" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[15px] font-extrabold text-white truncate">
                            Leaderboard Reset
                          </span>
                          <span className="px-2 py-[1px] rounded-[4px] bg-[#EC5543]/16 border border-[#EC5543]/40 text-[#FF9B92] text-[9.5px] font-extrabold uppercase">
                            $0.00
                          </span>
                        </div>
                        <p className="text-[12px] text-[#8E96B0] mt-1 truncate">
                          Reset your personal leaderboard P&amp;L to $0.00 &bull; Last reset: {formattedLastReset}
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="w-5 h-5 text-[#6B7490] group-hover:text-[#FF8C82] shrink-0 transition-colors" />
                  </button>
                </div>
              )}

              {/* Manage fake position (Strictly Local / This Device Only) */}
              {activeView === 'fakePosition' && (
              <section className="bg-[#212636] border border-[#2E354B] rounded-[12px] p-5 sm:p-6">
                <form onSubmit={handleSaveFakePositionSubmit} className="flex flex-col gap-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-[#2C3348]">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-[16px] font-extrabold text-white">
                          Manage fake position
                        </h3>
                        <span className="px-2 py-[2px] rounded-[4px] bg-[#0095FF]/16 border border-[#0095FF]/45 text-[#72C4FF] text-[10px] font-extrabold uppercase tracking-[0.04em]">
                          This Device Only
                        </span>
                        {localFakePosition && (
                          <span className="px-2 py-[2px] rounded-[4px] bg-[#0FAF59]/16 border border-[#0FAF59]/45 text-[#6FF5AA] text-[10px] font-extrabold uppercase tracking-[0.04em]">
                            Active
                          </span>
                        )}
                      </div>
                      <p className="text-[12px] text-[#8E96B0]">
                        Edit leaderboard profit, loss &amp; position strictly on this device. Never synced to other users or your Live balance.
                      </p>
                    </div>

                    <div className="shrink-0 bg-[#171B28] border border-[#2D354C] rounded-[9px] px-3.5 py-2 flex items-center gap-3">
                      <div>
                        <div className="text-[9.5px] font-bold uppercase tracking-[0.05em] text-[#8E96B0]">
                          Leaderboard Display
                        </div>
                        <div
                          className={`text-[15px] font-extrabold font-mono-num leading-tight mt-0.5 ${
                            previewFakeNet < 0 ? 'text-[#FF9B92]' : 'text-[#2CE07F]'
                          }`}
                        >
                          {formatMoney(previewFakeNet, currency)}
                          {previewFakeNet < 0 ? ' (Loss)' : ''}
                        </div>
                      </div>
                      <div className="h-7 w-px bg-[#2D354C]" />
                      <div className="text-right">
                        <div className="text-[9.5px] font-bold uppercase tracking-[0.05em] text-[#8E96B0]">
                          Rank
                        </div>
                        <div className="text-[14px] font-extrabold font-mono-num text-[#FFC470] flex items-center gap-1 mt-0.5">
                          <Trophy className="w-3.5 h-3.5 shrink-0" />
                          <span>{fakePosition > 0 ? `#${fakePosition}` : 'Auto'}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                    {/* 1. Profit Balance */}
                    <div>
                      <label
                        htmlFor="lb-fake-profit"
                        className="block text-[11.5px] font-bold text-[#9BA3BC] mb-1.5"
                      >
                        1. Leaderboard profit balance
                      </label>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[13px] font-bold text-[#0FAF59] pointer-events-none">
                          {currencySymbol}
                        </span>
                        <input
                          id="lb-fake-profit"
                          type="text"
                          inputMode="decimal"
                          value={fakeProfitInput}
                          onFocus={(e) => e.currentTarget.select()}
                          onChange={(e) => setFakeProfitInput(e.target.value.replace(/[^0-9.]/g, ''))}
                          placeholder="0.00"
                          className="w-full h-[42px] pl-7 pr-9 rounded-[7px] bg-[#161A26] border border-[#323A52] focus:border-[#0FAF59] text-[13.5px] font-mono-num font-bold text-white placeholder-[#565E78] focus:outline-none select-text transition-colors"
                        />
                        {parsedFakeProfit > 0 && (
                          <button
                            type="button"
                            onClick={() => setFakeProfitInput('0.00')}
                            title="Set profit to 0"
                            className="absolute right-2 top-1/2 -translate-y-1/2 px-1.5 py-[2px] rounded bg-[#262C3E] hover:bg-[#343C54] text-[10px] font-bold text-[#9BA3BC] hover:text-white cursor-pointer"
                          >
                            0
                          </button>
                        )}
                      </div>
                    </div>

                    {/* 2. Loss Balance */}
                    <div>
                      <label
                        htmlFor="lb-fake-loss"
                        className="block text-[11.5px] font-bold text-[#9BA3BC] mb-1.5"
                      >
                        2. Leaderboard loss balance
                      </label>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[13px] font-bold text-[#EC5543] pointer-events-none">
                          {currencySymbol}
                        </span>
                        <input
                          id="lb-fake-loss"
                          type="text"
                          inputMode="decimal"
                          value={fakeLossInput}
                          onFocus={(e) => e.currentTarget.select()}
                          onChange={(e) => setFakeLossInput(e.target.value.replace(/[^0-9.]/g, ''))}
                          placeholder="0.00"
                          className="w-full h-[42px] pl-7 pr-9 rounded-[7px] bg-[#161A26] border border-[#323A52] focus:border-[#EC5543] text-[13.5px] font-mono-num font-bold text-white placeholder-[#565E78] focus:outline-none select-text transition-colors"
                        />
                        {parsedFakeLoss > 0 && (
                          <button
                            type="button"
                            onClick={() => setFakeLossInput('0.00')}
                            title="Set loss to 0"
                            className="absolute right-2 top-1/2 -translate-y-1/2 px-1.5 py-[2px] rounded bg-[#262C3E] hover:bg-[#343C54] text-[10px] font-bold text-[#9BA3BC] hover:text-white cursor-pointer"
                          >
                            0
                          </button>
                        )}
                      </div>
                    </div>

                    {/* 3. Position */}
                    <div>
                      <label
                        htmlFor="lb-fake-position"
                        className="block text-[11.5px] font-bold text-[#9BA3BC] mb-1.5"
                      >
                        3. Leaderboard position
                      </label>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[12px] font-bold text-[#7D859F] pointer-events-none">
                          #
                        </span>
                        <select
                          id="lb-fake-position"
                          value={fakePosition}
                          onChange={(e) => setFakePosition(Number(e.target.value))}
                          className="w-full h-[42px] pl-7 pr-3 rounded-[7px] bg-[#161A26] border border-[#323A52] focus:border-[#0095FF] text-[13px] font-bold text-white focus:outline-none cursor-pointer transition-colors"
                        >
                          <option value={0} className="bg-[#1B1F2C] text-white">
                            Auto (By Net Profit)
                          </option>
                          {Array.from({ length: 20 }, (_, idx) => idx + 1).map((pos) => (
                            <option key={pos} value={pos} className="bg-[#1B1F2C] text-white">
                              Position #{pos}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-[#2C3348]">
                    <p className="text-[11.5px] text-[#7D859F]">
                      Net Leaderboard = Profit − Loss. Stored locally in this browser only.
                    </p>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {localFakePosition && (
                        <button
                          type="button"
                          onClick={handleClearFakePositionClick}
                          className="h-[40px] px-4 rounded-[8px] bg-[#282E42] hover:bg-[#333B54] border border-[#3B445E] text-[#DCE1EE] text-[12.5px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Reset Local</span>
                        </button>
                      )}
                      <button
                        type="submit"
                        className="h-[40px] px-5 rounded-[8px] bg-[#0FAF59] hover:bg-[#14C466] text-white text-[13px] font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer shadow-[0_6px_18px_rgba(15,175,89,0.28)] transition-all"
                      >
                        <Check className="w-4 h-4 stroke-[2.8]" />
                        <span>Save Position</span>
                      </button>
                    </div>
                  </div>
                </form>
              </section>
              )}

              {/* Section 1: Leaderboard Reset */}
              {activeView === 'reset' && (
              <section className="bg-[#212636] border border-[#2E354B] rounded-[12px] p-5 sm:p-6 flex flex-col gap-5">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="space-y-1.5 max-w-[600px]">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-[2px] rounded-[4px] bg-[#EC5543]/16 border border-[#EC5543]/40 text-[#FF9B92] text-[10px] font-extrabold uppercase tracking-[0.04em]">
                        System 1
                      </span>
                      <span className="text-[11px] font-bold uppercase tracking-[0.04em] text-[#8E96B0]">
                        Leaderboard Reset
                      </span>
                    </div>
                    <h3 className="text-[16px] font-extrabold text-white">
                      Reset Personal Leaderboard to $0.00
                    </h3>
                    <p className="text-[12.5px] text-[#9BA5C0] leading-relaxed">
                      Whenever you want to start fresh on the leaderboard, click the button below. Your personal leaderboard profit and loss will immediately reset to <strong className="text-white">$0.00</strong> (your Live trading balance is never affected).
                    </p>
                    <div className="text-[11.5px] text-[#7D859F] pt-1">
                      Last reset: <span className="text-[#CBD3E6] font-semibold">{formattedLastReset}</span>
                    </div>
                  </div>

                  {!confirmOpen ? (
                    <button
                      type="button"
                      onClick={() => setConfirmOpen(true)}
                      disabled={resetting}
                      className="h-[44px] px-5 rounded-[8px] bg-[#EC5543] hover:bg-[#F36756] text-white text-[13px] font-extrabold inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer shadow-[0_6px_18px_rgba(236,85,67,0.3)] transition-all disabled:opacity-60"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>Reset Leaderboard</span>
                    </button>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setConfirmOpen(false)}
                        disabled={resetting}
                        className="h-[42px] px-4 rounded-[8px] bg-[#2B3246] hover:bg-[#363E56] border border-[#3B445E] text-[#DCE1EE] text-[12.5px] font-bold cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleConfirmReset()}
                        disabled={resetting}
                        className="h-[42px] px-4 rounded-[8px] bg-[#EC5543] hover:bg-[#F36756] text-white text-[12.5px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                      >
                        {resetting ? (
                          <RefreshCw className="w-4 h-4 animate-spin" />
                        ) : (
                          <RotateCcw className="w-4 h-4" />
                        )}
                        <span>{resetting ? 'Resetting...' : 'Confirm Reset ($0.00)'}</span>
                      </button>
                    </div>
                  )}
                </div>

                {confirmOpen && (
                  <div className="px-4 py-3 rounded-[8px] bg-[#2D1A1C] border border-[#EC5543]/50 text-[12px] text-[#FFB0A8] font-semibold">
                    Confirming will clear your personal leaderboard profit/loss and custom ranking immediately, returning your leaderboard balance to $0.00.
                  </div>
                )}
              </section>
              )}

              {/* Section 2: Leaderboard Flag Change */}
              {activeView === 'flag' && (
              <section className="relative bg-[#212636] border border-[#2E354B] rounded-[12px] p-5 sm:p-6 flex flex-col gap-4 overflow-visible">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="space-y-1.5 max-w-[600px]">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-[2px] rounded-[4px] bg-[#0095FF]/16 border border-[#0095FF]/45 text-[#72C4FF] text-[10px] font-extrabold uppercase tracking-[0.04em]">
                        System 2
                      </span>
                      <span className="text-[11px] font-bold uppercase tracking-[0.04em] text-[#8E96B0]">
                        Leaderboard Flag Change
                      </span>
                    </div>
                    <h3 className="text-[16px] font-extrabold text-white flex items-center gap-2">
                      <Flag className="w-4 h-4 text-[#5FB8FF] shrink-0" />
                      <span>Change Your Leaderboard Country Flag</span>
                    </h3>
                    <p className="text-[12.5px] text-[#9BA5C0] leading-relaxed">
                      By default your leaderboard shows your login country ({loginCountry || 'Bangladesh'}). Click or search below to pick any country flag with instant live sync.
                    </p>
                  </div>

                  {/* Active Flag Preview */}
                  <div className="shrink-0 bg-[#171B28] border border-[#2D354C] rounded-[10px] px-3.5 py-2.5 flex items-center gap-3 min-w-[210px]">
                    <img
                      src={getLeaderboardFlagIcon(currentCountry)}
                      alt={currentCountry}
                      className="w-8 h-8 rounded-full object-cover border border-[#3E4865] shrink-0 bg-[#252C40]"
                    />
                    <div className="min-w-0">
                      <div className="text-[10px] font-bold uppercase tracking-[0.05em] text-[#8E96B0]">
                        {isCustomCountry ? 'Custom Flag Active' : 'Login Country (Default)'}
                      </div>
                      <div className="text-[13px] font-extrabold text-white truncate">
                        {currentCountry || loginCountry || 'Bangladesh'}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Search Bar with On-Demand Flag Dropdown + Action Buttons */}
                <div className="flex flex-col md:flex-row md:items-center gap-3 pt-1">
                  <div ref={searchBoxRef} className="relative flex-1 min-w-0">
                    <div className="relative">
                      <Search className="w-4 h-4 text-[#7D86A3] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none z-10" />
                      <input
                        type="text"
                        value={flagSearch}
                        onFocus={() => setDropdownOpen(true)}
                        onClick={() => setDropdownOpen(true)}
                        onChange={(e) => {
                          setFlagSearch(e.target.value);
                          setDropdownOpen(true);
                        }}
                        placeholder="Search or click to choose a country flag..."
                        aria-expanded={dropdownOpen}
                        aria-label="Search country flag"
                        className="w-full h-[44px] pl-10 pr-16 rounded-[9px] bg-[#161A26] border border-[#323A52] focus:border-[#0095FF] focus:outline-none text-[13px] font-medium text-white placeholder:text-[#6E7793] select-text transition-colors"
                      />
                      {flagSearch && (
                        <button
                          type="button"
                          onClick={() => {
                            setFlagSearch('');
                            setDropdownOpen(true);
                          }}
                          aria-label="Clear search"
                          className="absolute right-8 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full hover:bg-[#2B3348] text-[#8E96B0] hover:text-white flex items-center justify-center cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setDropdownOpen((prev) => !prev)}
                        aria-label={dropdownOpen ? 'Close country list' : 'Open country list'}
                        className="absolute right-2 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full hover:bg-[#2B3348] text-[#8E96B0] hover:text-white flex items-center justify-center cursor-pointer transition-transform"
                      >
                        <ChevronDown
                          className={`w-4 h-4 transition-transform duration-150 ${
                            dropdownOpen ? 'rotate-180 text-[#5FB8FF]' : ''
                          }`}
                        />
                      </button>
                    </div>

                    {/* On-demand Dropdown inside Search Bar */}
                    <AnimatePresence>
                      {dropdownOpen && (
                        <motion.div
                          initial={{ opacity: 0, y: -4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -4 }}
                          transition={{ duration: 0.14, ease: 'easeOut' }}
                          className="absolute left-0 right-0 top-[calc(100%+6px)] z-40 rounded-[10px] bg-[#161A26] border border-[#34405C] shadow-[0_18px_46px_rgba(0,0,0,0.65)] overflow-hidden"
                        >
                          <div className="px-3 py-2 border-b border-[#252D42] flex items-center justify-between text-[11px] font-semibold text-[#8E96B0]">
                            <span>
                              {flagSearch.trim()
                                ? `Matches for "${flagSearch.trim()}"`
                                : 'All Countries'}
                            </span>
                            <span className="font-mono-num">
                              {filteredCountries.length} found
                            </span>
                          </div>
                          <div className="max-h-[260px] overflow-y-auto dark-scroll p-1.5 flex flex-col gap-1">
                            {filteredCountries.length === 0 ? (
                              <div className="py-7 text-center text-[12.5px] text-[#7D86A3] font-medium">
                                No countries matched &ldquo;{flagSearch}&rdquo;.
                              </div>
                            ) : (
                              filteredCountries.map((country) => {
                                const isSelected = country.code.toUpperCase() === selectedCode;
                                const isLiveActive = country.code.toUpperCase() === currentCode;
                                return (
                                  <button
                                    key={country.code}
                                    type="button"
                                    onClick={() => {
                                      setSelectedCountry(country.name);
                                      setFlagSearch(country.name);
                                      setDropdownOpen(false);
                                    }}
                                    className={`w-full px-3 py-2 rounded-[7px] flex items-center justify-between gap-2.5 text-left cursor-pointer transition-colors ${
                                      isSelected
                                        ? 'bg-[#0FAF59]/18 text-white'
                                        : 'hover:bg-[#232A3E] text-[#D7DDEC]'
                                    }`}
                                  >
                                    <div className="flex items-center gap-2.5 min-w-0">
                                      <img
                                        src={country.icon}
                                        alt={country.name}
                                        loading="lazy"
                                        className="w-6 h-6 rounded-full object-cover border border-[#3E4865] shrink-0 bg-[#283044]"
                                      />
                                      <span className="text-[12.5px] font-bold truncate">
                                        {country.name}
                                      </span>
                                      <span className="text-[10.5px] font-mono-num text-[#7E87A3] shrink-0">
                                        {country.code}
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-2 shrink-0">
                                      {isLiveActive && (
                                        <span className="px-1.5 py-[1px] rounded-[4px] bg-[#0FAF59]/18 border border-[#0FAF59]/45 text-[#6FF5AA] text-[9.5px] font-extrabold uppercase">
                                          Live
                                        </span>
                                      )}
                                      {isSelected && (
                                        <Check className="w-4 h-4 text-[#2CE07F] stroke-[2.8]" />
                                      )}
                                    </div>
                                  </button>
                                );
                              })
                            )}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {isCustomCountry && (
                      <button
                        type="button"
                        onClick={() => void handleRevertFlag()}
                        disabled={revertingFlag || savingFlag}
                        className="h-[44px] px-3.5 rounded-[9px] bg-[#282E42] hover:bg-[#333B54] border border-[#3B445E] text-[#DCE1EE] text-[12px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60"
                      >
                        {revertingFlag ? (
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Globe className="w-3.5 h-3.5 text-[#72C4FF]" />
                        )}
                        <span>Use Login Country</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => void handleSaveFlag()}
                      disabled={savingFlag || revertingFlag || !isSelectionDirty}
                      className="h-[44px] px-5 rounded-[9px] bg-[#0FAF59] hover:bg-[#14C466] disabled:bg-[#2B3447] disabled:text-[#7E87A3] text-white text-[13px] font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed shadow-[0_6px_18px_rgba(15,175,89,0.28)] disabled:shadow-none transition-all"
                    >
                      {savingFlag ? (
                        <RefreshCw className="w-4 h-4 animate-spin" />
                      ) : (
                        <Check className="w-4 h-4 stroke-[2.8]" />
                      )}
                      <span>{savingFlag ? 'Saving...' : 'Save Flag'}</span>
                    </button>
                  </div>
                </div>

                {/* Selected Flag Summary Strip (shown cleanly without clutter) */}
                {isSelectionDirty && (
                  <div className="flex flex-wrap items-center gap-2 text-[11.5px] text-[#8E96B0]">
                    <span>Ready to save:</span>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] bg-[#161A26] border border-[#0FAF59]/45 text-white font-bold">
                      <img
                        src={getLeaderboardFlagIcon(selectedCountry)}
                        alt={selectedCountry}
                        className="w-4 h-4 rounded-full object-cover"
                      />
                      <span>{selectedCountry}</span>
                      <span className="text-[#7D86A3] font-mono-num">{selectedCode}</span>
                    </span>
                    <span className="text-[#FFC470] font-semibold">Click Save Flag to sync live</span>
                  </div>
                )}
              </section>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

