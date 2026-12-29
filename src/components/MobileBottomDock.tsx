import React, { useState, useEffect, useRef } from 'react';
import { ChevronDown, Minus, Plus } from 'lucide-react';
import { AssetPair } from '../types/trading';
import { SidebarSection } from './LeftSidebar';
import { useSettings, formatTzHm } from '../context/SettingsContext';
import { MobileBottomNav, MobileNavKey } from './MobileBottomNav';

// Exact 3x4 preset grids matching mobile TIMER & TIME screenshots
const MOBILE_TIMER_PRESETS = [
  5, 10, 15,
  30, 60, 120,
  300, 600, 900,
  1800, 3600, 7200,
];

const MOBILE_CLOCK_OFFSETS_MIN = [
  1, 2, 3,
  4, 5, 10,
  15, 30, 45,
  60, 120, 240,
];

interface MobileBottomDockProps {
  activePair: AssetPair;
  utcNowMs: number;
  tradeDurationSec: number;
  timeAsClock: boolean;
  expiryTimestampMs: number;
  investment: number;
  investPercent: number;
  investPercentMode: boolean;
  pendingTrade: boolean;
  accountBalance: number;
  currencySymbol: string;
  dailyLimitBlocked?: boolean;
  activeSection: SidebarSection;
  helpOpen?: boolean;
  onOpenPairPicker: () => void;
  onTogglePending: () => void;
  onToggleTimeMode: () => void;
  onSetDurationSec: (sec: number) => void;
  onChangeDuration: (deltaSec: number) => void;
  onChangeInvestment: (newVal: number) => void;
  onChangeInvestPercent: (newPct: number) => void;
  onToggleInvestPercentMode: () => void;
  onPlaceTrade: (direction: 'buy' | 'sell') => void;
  onSelectSection: (section: SidebarSection) => void;
  onMobileNavSelect?: (key: MobileNavKey) => void;
}

export const MobileBottomDock: React.FC<MobileBottomDockProps> = ({
  activePair,
  utcNowMs,
  tradeDurationSec,
  timeAsClock,
  expiryTimestampMs,
  investment,
  investPercent,
  investPercentMode,
  pendingTrade,
  accountBalance,
  currencySymbol,
  dailyLimitBlocked,
  activeSection,
  helpOpen = false,
  onOpenPairPicker,
  onTogglePending,
  onToggleTimeMode,
  onSetDurationSec,
  onChangeDuration,
  onChangeInvestment,
  onChangeInvestPercent,
  onToggleInvestPercentMode,
  onPlaceTrade,
  onSelectSection,
  onMobileNavSelect,
}) => {
  const { settings, t } = useSettings();
  const [timePickerOpen, setTimePickerOpen] = useState(false);
  const [timeEditing, setTimeEditing] = useState(false);
  const [investEditing, setInvestEditing] = useState(false);
  const lastPointerTradeAtRef = useRef<number>(0);

  const handleTradePress = (dir: 'buy' | 'sell') => {
    if (dailyLimitBlocked) return;
    onPlaceTrade(dir);
  };

  const handleTradePointerDown = (
    e: React.PointerEvent<HTMLButtonElement>,
    dir: 'buy' | 'sell'
  ) => {
    if (dailyLimitBlocked) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    lastPointerTradeAtRef.current = performance.now();
    handleTradePress(dir);
  };

  const handleTradeClick = (
    e: React.MouseEvent<HTMLButtonElement>,
    dir: 'buy' | 'sell'
  ) => {
    if (e.detail !== 0 && performance.now() - lastPointerTradeAtRef.current < 450) {
      return;
    }
    handleTradePress(dir);
  };

  const effectiveStake = investPercentMode
    ? Number(((Math.max(0, accountBalance) * investPercent) / 100).toFixed(2))
    : investment;
  const effectiveStakeDisplay =
    Math.abs(effectiveStake - Math.round(effectiveStake)) < 0.005
      ? String(Math.round(effectiveStake))
      : effectiveStake.toFixed(2);
  const payoutRaw = effectiveStake * (1 + activePair.payout / 100);
  const payoutAmount =
    Math.abs(payoutRaw - Math.round(payoutRaw)) < 0.005
      ? String(Math.round(payoutRaw))
      : payoutRaw.toFixed(2);

  const formatTimerHms = (sec: number) => {
    const s = Math.max(0, Math.floor(sec));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const r = s % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  };

  const formatTimerButton = (sec: number) => {
    const s = Math.max(0, Math.floor(sec));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const r = s % 60;
    if (h > 0) {
      return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
    }
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  };

  const displayTime = timeAsClock
    ? formatTzHm(expiryTimestampMs, settings.timezoneOffsetMin)
    : formatTimerHms(tradeDurationSec);

  const investmentDisplay =
    Math.abs(investment - Math.round(investment)) < 0.005
      ? String(Math.round(investment))
      : investment.toFixed(2);
  const [timeDraft, setTimeDraft] = useState(displayTime);
  const [investDraft, setInvestDraft] = useState(
    investPercentMode ? String(investPercent) : investmentDisplay
  );
  const activeInvestText = investEditing
    ? investDraft
    : investPercentMode
    ? String(investPercent)
    : investmentDisplay;
  const timeBoxRef = useRef<HTMLDivElement>(null);
  const timeInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!timeEditing) setTimeDraft(displayTime);
  }, [displayTime, timeEditing]);

  useEffect(() => {
    if (!investEditing) {
      setInvestDraft(investPercentMode ? String(investPercent) : investmentDisplay);
    }
  }, [investmentDisplay, investPercent, investPercentMode, investEditing]);

  useEffect(() => {
    if (!timePickerOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (timeBoxRef.current && !timeBoxRef.current.contains(e.target as Node)) {
        setTimePickerOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [timePickerOpen]);

  const commitTimeDraft = () => {
    setTimeEditing(false);
    const raw = timeDraft.trim().toLowerCase();
    if (!raw) return;
    if (timeAsClock) {
      const m = raw.match(/^(\d{1,2}):(\d{2})$/);
      if (m) {
        const hh = Math.min(23, Math.max(0, parseInt(m[1], 10)));
        const mm = Math.min(59, Math.max(0, parseInt(m[2], 10)));
        const tzMin = settings.timezoneOffsetMin;
        const nowShifted = utcNowMs + tzMin * 60_000;
        const nowD = new Date(nowShifted);
        let targetShifted = Date.UTC(nowD.getUTCFullYear(), nowD.getUTCMonth(), nowD.getUTCDate(), hh, mm, 0);
        if (targetShifted <= nowShifted) targetShifted += 86_400_000;
        const targetMs = targetShifted - tzMin * 60_000;
        const curMinOpenNow = Math.floor(utcNowMs / 60_000) * 60_000;
        const rolloverOffsetSec = utcNowMs - curMinOpenNow >= 30_000 ? 60 : 0;
        onSetDurationSec(
          Math.max(60, Math.min(14400, Math.round((targetMs - curMinOpenNow) / 1000) - rolloverOffsetSec))
        );
        return;
      }
    }
    const hms = raw.match(/^(\d{1,2}):(\d{1,2}):(\d{1,2})$/);
    if (hms) {
      const total =
        parseInt(hms[1], 10) * 3600 +
        parseInt(hms[2], 10) * 60 +
        parseInt(hms[3], 10);
      onSetDurationSec(Math.max(5, Math.min(14400, total)));
      return;
    }
    const ms = raw.match(/^(\d+):(\d{1,2})$/);
    if (ms) {
      const total = parseInt(ms[1], 10) * 60 + parseInt(ms[2], 10);
      onSetDurationSec(Math.max(5, Math.min(14400, total)));
      return;
    }
    const num = parseFloat(raw.replace('m', ''));
    if (!Number.isNaN(num) && num > 0) {
      const sec = raw.includes('s') ? Math.round(num) : Math.round(num * 60);
      onSetDurationSec(Math.max(5, Math.min(14400, sec)));
    }
  };

  const commitInvestDraft = (valStr: string) => {
    const n = parseFloat(valStr);
    if (Number.isNaN(n) || n <= 0) {
      setInvestDraft(investPercentMode ? String(investPercent) : investmentDisplay);
      return;
    }
    if (investPercentMode) {
      const clampedPct = Math.max(1, Math.min(100, Math.round(n)));
      onChangeInvestPercent(clampedPct);
      setInvestDraft(String(clampedPct));
    } else {
      const clampedAmt = Math.max(1, Number(n.toFixed(2)));
      onChangeInvestment(clampedAmt);
      setInvestDraft(
        Math.abs(clampedAmt - Math.round(clampedAmt)) < 0.005
          ? String(Math.round(clampedAmt))
          : clampedAmt.toFixed(2)
      );
    }
  };

  const handleInvestStep = (dir: -1 | 1) => {
    if (investPercentMode) {
      const nextPct = Math.max(1, Math.min(100, investPercent + dir));
      onChangeInvestPercent(nextPct);
    } else {
      const nextAmt =
        dir > 0
          ? investment < 3000
            ? Math.min(3000, Number((investment + 1).toFixed(2)))
            : investment
          : Math.max(1, Number((investment - 1).toFixed(2)));
      onChangeInvestment(nextAmt);
    }
  };

  const curMinOpen = Math.floor(utcNowMs / 60_000) * 60_000;
  const rolloverSlot = utcNowMs - curMinOpen >= 30_000 ? 1 : 0;

  return (
    <div className="qx-dock-container flex md:hidden flex-col w-full max-w-full bg-[#2B3040] font-['Roboto',Arial,Helvetica,sans-serif] shrink-0 select-none z-30">
      {/* Mobile Trade Ticket — exact DevTools box model: 375.27 × 173.64, p-[10px] */}
      <div className="mob-dock-inner p-[10px] flex flex-col">
        {/* Row 1: Pair Selector + PENDING TRADE */}
        <div className="flex flex-wrap min-[340px]:flex-nowrap items-center justify-between gap-x-2 gap-y-1 min-w-0 h-[26px]">
          <button
            id="mobile-asset-btn"
            type="button"
            onClick={onOpenPairPicker}
            className="mob-press h-[26px] max-w-[200px] min-w-0 px-[8px] py-[5px] rounded-[4px] bg-[#2B3040] font-['Roboto',Arial,Helvetica,sans-serif] flex items-center gap-[6px] cursor-pointer shrink"
          >
            <img
              src={activePair.largeIcon ?? activePair.icon}
              alt={activePair.symbol}
              className="w-[20px] h-[16px] object-contain shrink-0"
            />
            <span className="qx-dock-pair-name max-w-[104px] text-[12px] font-bold leading-[16px] text-white truncate whitespace-nowrap min-w-0">
              {activePair.symbol.replace(/\(\s*OTC\s*\)/i, '(O...')}
            </span>
            <span className="text-[12.8px] font-bold leading-[16px] text-[#FF8A00] tabular-nums whitespace-nowrap shrink-0">
              {activePair.payout}%
            </span>
            <ChevronDown className="w-[14px] h-[14px] text-white stroke-[2.2] shrink-0" />
          </button>

          <div className="flex items-center gap-[6px] shrink-0 ml-auto">
            <span
              onClick={onTogglePending}
              className="text-[10px] font-bold tracking-[0.01em] text-[#2B99FF] whitespace-nowrap leading-[12px] cursor-pointer"
            >
              {t('pendingTrade')}
            </span>
            <div id="pending-checkbox" className="flex items-center shrink-0">
              <button
                type="button"
                role="switch"
                aria-checked={pendingTrade}
                aria-label="Toggle pending trade"
                onClick={onTogglePending}
                className={`mob-press w-[29px] h-[17px] rounded-full border-[1.5px] border-[#0085FC] transition-colors duration-200 relative cursor-pointer shrink-0 ${
                  pendingTrade
                    ? 'bg-[#0085FC]/20'
                    : 'bg-transparent hover:bg-[#0085FC]/10'
                }`}
              >
                <span
                  className={`absolute top-[2px] left-[2px] w-[10px] h-[10px] rounded-full bg-[#0085FC] transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    pendingTrade ? 'translate-x-[12px]' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>
        </div>

        {/* Row 2: Time & Investment side-by-side — exact DevTools: 171.64px each, 12px gap */}
        <div
          data-tutorial-target="trade-settings"
          className="mt-[6px] grid grid-cols-1 min-[240px]:grid-cols-2 gap-2 min-[360px]:gap-[12px] min-w-0"
        >
          {/* Time Fieldset — exact DevTools: 171.64 × 47.73, radius 4px, border rgba(255,255,255,0.5), value centered vertically */}
          <div className="relative min-w-0 group" ref={timeBoxRef}>
            <fieldset
              aria-hidden="true"
              className={`qx-fieldset-time mob-dock-input-box m-0 p-0 min-w-0 w-full h-[48px] border border-solid rounded-[4px] px-[12px] pointer-events-none transition-colors ${
                timePickerOpen || timeEditing
                  ? 'border-[#2B99FF]'
                  : 'border-[rgba(255,255,255,0.3)] group-hover:border-[rgba(255,255,255,0.5)]'
              }`}
            >
              <legend className="qx-fieldset-legend px-[4px] -ml-[4px] h-[10px] text-[10px] font-normal text-[rgba(255,255,255,0.5)] leading-[10px] whitespace-nowrap max-w-[calc(100%-8px)] truncate pointer-events-none">
                {timeAsClock ? t('timeLabel') : t('timerLabel')}
              </legend>
            </fieldset>
            <div
              onClick={() => {
                if (!timeEditing) {
                  setTimePickerOpen((v) => !v);
                }
              }}
              className="mob-press absolute inset-x-0 top-[5px] bottom-0 px-[12px] flex items-center justify-start cursor-pointer min-w-0"
            >
              {timeEditing ? (
                <input
                  ref={timeInputRef}
                  type="text"
                  value={timeDraft}
                  onChange={(e) => setTimeDraft(e.target.value)}
                  onBlur={commitTimeDraft}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      commitTimeDraft();
                      setTimePickerOpen(false);
                      e.currentTarget.blur();
                    }
                  }}
                  aria-label="Trade time"
                  className="w-full min-w-0 bg-transparent text-left text-[14px] min-[340px]:text-[15px] leading-[18px] tracking-[0.01em] font-normal font-['Roboto',Arial,Helvetica,sans-serif] text-white tabular-nums focus:text-white focus:outline-none cursor-text"
                />
              ) : (
                <span
                  aria-label="Trade time"
                  className="min-w-[47px] h-[18px] inline-flex items-center text-left text-[14px] min-[340px]:text-[15px] leading-[18px] tracking-[0.01em] font-normal font-['Roboto',Arial,Helvetica,sans-serif] text-white tabular-nums whitespace-nowrap select-none"
                >
                  {displayTime}
                </span>
              )}
            </div>

            {timePickerOpen && (
              <div className="mob-fade-pop absolute left-0 bottom-[calc(100%+12px)] w-[200px] max-w-[calc(100vw-20px)] max-h-[min(320px,65dvh)] overflow-y-auto no-scrollbar bg-[#272A37] border-0 rounded-[4px] shadow-[0_12px_28px_rgba(0,0,0,0.45)] p-[15px] z-50 font-['Roboto',Arial,Helvetica,sans-serif]">
                {/* Top Segmented Tabs: TIMER | TIME (85×24 each, 170×24 total, mb-[15px]) */}
                <div className="flex w-full h-[24px] rounded-[4px] overflow-hidden bg-[#353A4D] mb-[15px]">
                  <button
                    type="button"
                    onClick={() => {
                      if (timeAsClock) onToggleTimeMode();
                    }}
                    className={`flex-1 h-[24px] py-[6px] px-0 border-0 text-[10px] leading-[12px] font-bold tracking-[0.02em] uppercase text-white flex items-center justify-center transition-colors cursor-pointer ${
                      !timeAsClock
                        ? 'bg-[#026FD3]'
                        : 'bg-[#353A4D] hover:bg-[#3F455B]'
                    }`}
                  >
                    TIMER
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!timeAsClock) onToggleTimeMode();
                    }}
                    className={`flex-1 h-[24px] py-[6px] px-0 border-0 text-[10px] leading-[12px] font-bold tracking-[0.02em] uppercase text-white flex items-center justify-center transition-colors cursor-pointer ${
                      timeAsClock
                        ? 'bg-[#026FD3]'
                        : 'bg-[#353A4D] hover:bg-[#3F455B]'
                    }`}
                  >
                    TIME
                  </button>
                </div>

                {/* 3x4 Preset Grid (170×161.82px, 6px gap, cells 52.66×35.95px) */}
                <div className="grid grid-cols-3 gap-[6px]">
                  {!timeAsClock
                    ? MOBILE_TIMER_PRESETS.map((sec) => {
                        const isSelected = tradeDurationSec === sec;
                        return (
                          <button
                            key={sec}
                            type="button"
                            onClick={() => {
                              onSetDurationSec(sec);
                              setTimeEditing(false);
                              setTimePickerOpen(false);
                            }}
                            className={`h-[36px] py-[10px] px-0 border-0 rounded-[4px] text-[12px] leading-[16px] font-normal text-white tabular-nums flex items-center justify-center transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-[#026FD3]'
                                : 'bg-[rgba(255,255,255,0.15)] hover:bg-[rgba(255,255,255,0.22)]'
                            }`}
                          >
                            {formatTimerButton(sec)}
                          </button>
                        );
                      })
                    : MOBILE_CLOCK_OFFSETS_MIN.map((offsetMin) => {
                        const sec = offsetMin * 60;
                        const isSelected = Math.max(60, Math.round(tradeDurationSec / 60) * 60) === sec;
                        const clockLabel = formatTzHm(
                          curMinOpen + (offsetMin + rolloverSlot) * 60_000,
                          settings.timezoneOffsetMin
                        );
                        return (
                          <button
                            key={offsetMin}
                            type="button"
                            onClick={() => {
                              onSetDurationSec(sec);
                              setTimeEditing(false);
                              setTimePickerOpen(false);
                            }}
                            className={`h-[36px] py-[10px] px-0 border-0 rounded-[4px] text-[12px] leading-[16px] font-normal text-white tabular-nums flex items-center justify-center transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-[#026FD3]'
                                : 'bg-[rgba(255,255,255,0.15)] hover:bg-[rgba(255,255,255,0.22)]'
                            }`}
                          >
                            {clockLabel}
                          </button>
                        );
                      })}
                </div>

                {/* Full-width Set manually button (170×35.95px, mt-[6px], py-[10px]) */}
                <button
                  type="button"
                  onClick={() => {
                    setTimePickerOpen(false);
                    setTimeDraft(displayTime);
                    setTimeEditing(true);
                    window.requestAnimationFrame(() => {
                      timeInputRef.current?.focus();
                      timeInputRef.current?.select();
                    });
                  }}
                  className="w-full h-[36px] mt-[6px] py-[10px] px-0 border-0 rounded-[4px] bg-[rgba(255,255,255,0.15)] hover:bg-[rgba(255,255,255,0.22)] text-[12px] leading-[16px] font-normal text-white flex items-center justify-center transition-colors cursor-pointer"
                >
                  Set manually
                </button>
              </div>
            )}
          </div>

          {/* Investment Fieldset — exact DevTools: 171.64 × 49.73, radius 4px, border rgba(255,255,255,0.3), controls centered vertically */}
          <div className="relative min-w-0 group">
            <fieldset
              aria-hidden="true"
              className="qx-fieldset-invest mob-dock-input-box m-0 p-0 min-w-0 w-full h-[48px] border border-solid border-[rgba(255,255,255,0.3)] group-hover:border-[rgba(255,255,255,0.5)] group-focus-within:border-[#2B99FF] transition-colors rounded-[4px] px-[8px] pointer-events-none"
            >
              <legend className="qx-fieldset-legend ml-[4px] px-[4px] h-[10px] text-[10px] font-normal text-[rgba(255,255,255,0.5)] leading-[10px] whitespace-nowrap max-w-[calc(100%-8px)] truncate pointer-events-none">
                {t('investment')}
              </legend>
            </fieldset>
            <div className="absolute inset-x-0 top-[5px] bottom-0 px-[8px] flex items-center justify-between min-w-0 overflow-hidden">
              <button
                type="button"
                onClick={() => handleInvestStep(-1)}
                aria-label="Decrease investment"
                className="mob-press-strong w-[22px] h-[22px] rounded-full bg-[#414553] hover:bg-[#4F5464] text-white flex items-center justify-center cursor-pointer shrink-0 transition-colors"
              >
                <Minus className="w-3 h-3 stroke-[2.5]" />
              </button>
              <div className="flex items-center justify-start gap-[4px] mx-[6px] flex-1 min-w-0 overflow-hidden">
                <div className="relative inline-flex items-center min-w-[10px]">
                  <span
                    aria-hidden="true"
                    className="invisible whitespace-pre text-[13px] min-[340px]:text-[15px] leading-[18px] tracking-[0.01em] font-normal font-['Roboto',Arial,Helvetica,sans-serif] tabular-nums pr-[1px]"
                  >
                    {activeInvestText || '0'}
                  </span>
                  <input
                    type="text"
                    size={1}
                    inputMode="decimal"
                    value={activeInvestText}
                    onFocus={(e) => {
                      setInvestEditing(true);
                      setInvestDraft(investPercentMode ? String(investPercent) : investmentDisplay);
                      e.currentTarget.select();
                    }}
                    onChange={(e) => {
                      if (investPercentMode) {
                        const cleaned = e.target.value.replace(/[^0-9]/g, '');
                        if (!cleaned) {
                          setInvestDraft('');
                          return;
                        }
                        const n = parseInt(cleaned, 10);
                        if (Number.isNaN(n)) return;
                        if (n > 100) {
                          setInvestDraft('100');
                          onChangeInvestPercent(100);
                        } else {
                          setInvestDraft(cleaned);
                          if (n >= 1) onChangeInvestPercent(n);
                        }
                      } else {
                        const raw = e.target.value.replace(/[^0-9.]/g, '');
                        const dotIdx = raw.indexOf('.');
                        const cleaned =
                          dotIdx === -1
                            ? raw
                            : `${raw.slice(0, dotIdx + 1)}${raw.slice(dotIdx + 1).replace(/\./g, '')}`;
                        setInvestDraft(cleaned);
                        const n = parseFloat(cleaned);
                        if (!Number.isNaN(n) && n >= 1) {
                          onChangeInvestment(Number(n.toFixed(2)));
                        }
                      }
                    }}
                    onBlur={() => {
                      setInvestEditing(false);
                      commitInvestDraft(investDraft);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        setInvestEditing(false);
                        commitInvestDraft(investDraft);
                        e.currentTarget.blur();
                      }
                    }}
                    aria-label="Mobile investment amount"
                    className="absolute inset-0 w-full min-w-0 bg-transparent text-left text-[13px] min-[340px]:text-[15px] leading-[18px] tracking-[0.01em] font-normal font-['Roboto',Arial,Helvetica,sans-serif] text-white tabular-nums focus:outline-none"
                  />
                </div>
                <span className="text-[12.5px] min-[340px]:text-[15px] leading-[18px] tracking-[0.01em] font-normal font-['Roboto',Arial,Helvetica,sans-serif] text-white tabular-nums shrink-0">
                  {investPercentMode ? '%' : currencySymbol}
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleInvestStep(1)}
                aria-label="Increase investment"
                className="mob-press-strong w-[22px] h-[22px] rounded-full bg-[#414553] hover:bg-[#4F5464] text-white flex items-center justify-center cursor-pointer shrink-0 transition-colors"
              >
                <Plus className="w-3 h-3 stroke-[2.5]" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                setInvestEditing(false);
                onToggleInvestPercentMode();
              }}
              className="mob-press absolute left-1/2 -translate-x-1/2 bottom-0 translate-y-1/2 px-[6px] bg-[#2B3040] text-[10px] font-bold tracking-[0.02em] uppercase leading-none text-[#2B99FF] hover:text-[#55AEFF] transition-colors cursor-pointer whitespace-nowrap z-10"
            >
              {t('switchLabel')}
            </button>
          </div>
        </div>

        {/* Row 3: Payout (and Investment row directly underneath when in % mode) */}
        <div className="mt-[10px] flex flex-col gap-1 min-w-0 font-['Roboto',Arial,Helvetica,sans-serif]">
          <div className="flex items-baseline justify-between text-[12px] leading-[16px] min-w-0 gap-[4px]">
            <span className="text-[rgba(255,255,255,0.5)] font-normal shrink-0">{t('payout')}</span>
            <span aria-hidden="true" className="qx-payout-dots mb-[1px]" />
            <span className="text-white font-bold tabular-nums text-[12px] leading-[16px] whitespace-nowrap shrink-0">
              {payoutAmount} {currencySymbol}
            </span>
          </div>
          {investPercentMode && (
            <div className="flex items-baseline justify-between text-[8.5px] leading-[11px] min-w-0 gap-[4px]">
              <span className="text-[rgba(255,255,255,0.5)] font-normal shrink-0">{t('investment')}</span>
              <span aria-hidden="true" className="qx-payout-dots mb-[1px]" />
              <span className="text-[#E6EAF2] font-normal tabular-nums text-[8px] min-[340px]:text-[8.5px] leading-[11px] whitespace-nowrap shrink-0">
                {effectiveStakeDisplay} {currencySymbol}
              </span>
            </div>
          )}
        </div>

        {/* Row 4: Side-by-side Buy & Sell — exact DevTools spec: 172.64×38px, 10px gap, 0 12px padding, 4px radius, 14px Roboto, 20×20px svg (18.95px circle + solid #FFFFFF arrow) */}
        <div
          id="trade-button"
          data-tutorial-target="buy-sell-controls"
          className="mt-[10px] grid grid-cols-2 gap-[10px] min-w-0 font-['Roboto',Arial,Helvetica,sans-serif]"
        >
          <button
            id="trade-button-up"
            type="button"
            disabled={dailyLimitBlocked}
            onPointerDown={(e) => handleTradePointerDown(e, 'buy')}
            onClick={(e) => handleTradeClick(e, 'buy')}
            className={`mob-dock-action-btn mob-press-strong h-[38px] min-w-0 rounded-[4px] border-0 bg-[#0FAF59] hover:bg-[#12BD61] active:bg-[#0D9D50] disabled:cursor-not-allowed touch-manipulation select-none transition-colors px-[12px] flex items-center justify-between gap-[6px] text-white font-bold text-[14px] leading-[18px] cursor-pointer ${
              dailyLimitBlocked ? 'opacity-50' : ''
            }`}
          >
            <span className="truncate leading-[18px] text-[14px] text-white">{t('buy')}</span>
            <svg
              aria-hidden="true"
              viewBox="0 0 20 20"
              className="w-[20px] h-[20px] my-[9px] shrink-0 block"
            >
              <circle cx="10" cy="10" r="9.474" fill="rgba(255,255,255,0.3)" />
              <path
                d="M10 14.2V5.9M6.65 9.25L10 5.9l3.35 3.35"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>

          <button
            id="trade-button-down"
            type="button"
            disabled={dailyLimitBlocked}
            onPointerDown={(e) => handleTradePointerDown(e, 'sell')}
            onClick={(e) => handleTradeClick(e, 'sell')}
            className={`mob-dock-action-btn mob-press-strong h-[38px] min-w-0 rounded-[4px] border-0 bg-[#DB4635] hover:bg-[#E45140] active:bg-[#C63D2D] disabled:cursor-not-allowed touch-manipulation select-none transition-colors px-[12px] flex items-center justify-between gap-[6px] text-white font-bold text-[14px] leading-[18px] cursor-pointer ${
              dailyLimitBlocked ? 'opacity-50' : ''
            }`}
          >
            <span className="truncate leading-[18px] text-[14px] text-white">{t('sell')}</span>
            <svg
              aria-hidden="true"
              viewBox="0 0 20 20"
              className="w-[20px] h-[20px] my-[9px] shrink-0 block"
            >
              <circle cx="10" cy="10" r="9.474" fill="rgba(255,255,255,0.3)" />
              <path
                d="M10 5.8v8.3M6.65 10.75L10 14.1l3.35-3.35"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </div>
      </div>

      {/* Exact 5-Icon Bottom Nav Bar with badges 5 & 4 */}
      <MobileBottomNav
        activeSection={activeSection}
        helpOpen={helpOpen}
        onSelect={(key) => {
          if (onMobileNavSelect) {
            onMobileNavSelect(key);
          } else {
            onSelectSection(key === 'help' ? 'support' : key);
          }
        }}
      />
    </div>
  );
};

