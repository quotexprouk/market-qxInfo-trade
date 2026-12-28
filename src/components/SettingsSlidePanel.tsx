import React, { useRef, useState } from 'react';
import {
  X,
  Globe,
  ChevronDown,
  Minus,
  Plus,
  Check,
  Trash2,
  ArrowLeft,
  ArrowRight,
} from 'lucide-react';
import {
  useSettings,
  LANGUAGE_OPTIONS,
  TIMEZONE_OPTIONS,
  UP_TREND_COLORS,
  DOWN_TREND_COLORS,
} from '../context/SettingsContext';
import { LanguageCode, ThemeMode } from '../types/trading';
import { GlossyNeonIcon } from './GlossyNeonIcon';
import { useBackHandler } from '../utils/backNavigation';

interface SettingsSlidePanelProps {
  onClose: () => void;
  canAccessSetBalance?: boolean;
  ownLiveBalance?: number;
  currencySymbol?: string;
  onOpenSetBalance?: () => void;
  ownPendingDepositsCount?: number;
  ownPendingWithdrawalsCount?: number;
  onOpenDepositService?: () => void;
  onOpenWithdrawalService?: () => void;
  onOpenLeaderboardReset?: () => void;
  unreadChatOwnerCount?: number;
  onOpenChatOwner?: () => void;
  showVipAccess?: boolean;
  vipAccessReadOnly?: boolean;
  onOpenVipAccess?: () => void;
}

export const SettingsSlidePanel: React.FC<SettingsSlidePanelProps> = ({
  onClose,
  canAccessSetBalance = false,
  ownLiveBalance = 0,
  currencySymbol = '$',
  onOpenSetBalance,
  ownPendingDepositsCount = 0,
  ownPendingWithdrawalsCount = 0,
  onOpenDepositService,
  onOpenWithdrawalService,
  onOpenLeaderboardReset,
  unreadChatOwnerCount = 0,
  onOpenChatOwner,
  showVipAccess = false,
  vipAccessReadOnly = true,
  onOpenVipAccess,
}) => {
  const { settings, updateSettings, t } = useSettings();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [view, setView] = useState<'menu' | 'quotex'>('menu');
  const hasSubmenu = canAccessSetBalance || showVipAccess;
  const activeView = hasSubmenu ? view : 'quotex';

  useBackHandler(hasSubmenu && view === 'quotex', () => setView('menu'), 25);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    if (file.size > 2 * 1024 * 1024) {
      setUploadError('Max file size is 2 Mb');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateSettings({
          chartBackgroundImage: reader.result,
          chartBackgroundName: file.name,
        });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleGridStep = (delta: number) => {
    const next = Math.max(0, Math.min(100, settings.gridOpacity + delta));
    updateSettings({ gridOpacity: next });
  };

  const handleBgOpacityStep = (delta: number) => {
    const next = Math.max(1, Math.min(100, settings.chartBackgroundOpacity + delta));
    updateSettings({ chartBackgroundOpacity: next });
  };

  const isLight = settings.theme === 'light';

  const templateItems: Array<{ id: ThemeMode; label: string; icon: string }> = [
    { id: 'light', label: t('lightMode'), icon: '/assets/icons/theme_light.png' },
    { id: 'twilight', label: t('twilightMode'), icon: '/assets/icons/theme_twilight.png' },
    { id: 'night', label: t('fullNightMode'), icon: '/assets/icons/theme_night.png' },
  ];

  const platformCheckboxes: Array<{
    key:
      | 'autoScrolling'
      | 'oneClickTrade'
      | 'performanceMode'
      | 'shortOrderLabel'
      | 'hideTradeResults'
      | 'skipSignalConfirmation';
    title: string;
    desc: string;
  }> = [
    {
      key: 'autoScrolling',
      title: t('autoScrolling'),
      desc: t('autoScrollingDesc'),
    },
    {
      key: 'oneClickTrade',
      title: t('oneClickTrade'),
      desc: t('oneClickTradeDesc'),
    },
    {
      key: 'performanceMode',
      title: t('performanceMode'),
      desc: t('performanceModeDesc'),
    },
    {
      key: 'shortOrderLabel',
      title: t('shortOrderLabel'),
      desc: t('shortOrderLabelDesc'),
    },
    {
      key: 'hideTradeResults',
      title: t('hideTradeResults'),
      desc: t('hideTradeResultsDesc'),
    },
    {
      key: 'skipSignalConfirmation',
      title: t('skipSignalConfirm'),
      desc: t('skipSignalConfirmDesc'),
    },
  ];

  const needsDarkCheck = (hex: string) =>
    hex.toUpperCase() === '#FFFFFF' || hex.toUpperCase() === '#7BFFF7';

  const portfolioCredit = (
    <div className="shrink-0 pt-1.5 pb-[max(4px,env(safe-area-inset-bottom,0px))] flex items-center justify-center">
      <a
        href="https://tinyurl.com/portfolio-webfx"
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Visit CEO_RIFAT_LLC portfolio"
        className={`group ceo-portal-badge inline-flex items-center gap-1.5 px-2.5 py-[5px] rounded-full border transition-all duration-200 cursor-pointer active:scale-[0.97] ${
          isLight
            ? 'bg-[#F1FBF5] hover:bg-[#E1F6EA] border-[#33C87D]/55 hover:border-[#1E9B5B]'
            : 'bg-[#141926]/92 hover:bg-[#192233] border-[#33C87D]/40 hover:border-[#33C87D]/85'
        }`}
      >
        <svg
          viewBox="0 0 24 24"
          className="w-[15px] h-[15px] shrink-0 ceo-check-wrap"
          aria-hidden="true"
        >
          <circle
            cx="12"
            cy="12"
            r="10"
            fill="none"
            stroke="#33C87D"
            strokeWidth="2.3"
            className="ceo-check-ring"
          />
          <circle
            cx="12"
            cy="12"
            r="10.2"
            fill="#33C87D"
            className="ceo-check-fill"
          />
          <path
            d="M7.5 12.2L10.6 15.3L16.7 8.9"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="ceo-check-mark"
          />
        </svg>
        <span
          className={`text-[10.5px] font-extrabold tracking-[0.06em] underline decoration-[#33C87D]/60 underline-offset-[2px] ${
            isLight ? 'ceo-brand-text-live-light' : 'ceo-brand-text-live'
          }`}
        >
          CEO_RIFAT_LLC
        </span>
        {/* Unique animated portal-launch redirect emblem */}
        <span
          className={`w-[16px] h-[16px] rounded-[5px] rotate-45 flex items-center justify-center shrink-0 border transition-colors ${
            isLight
              ? 'bg-[#33C87D]/18 border-[#24A966]/65 text-[#18864E]'
              : 'bg-[#33C87D]/16 border-[#33C87D]/60 text-[#57E89E]'
          }`}
          aria-hidden="true"
        >
          <span className="-rotate-45 flex items-center justify-center">
            <svg
              viewBox="0 0 16 16"
              className="w-[11px] h-[11px] ceo-launch-arrow"
              fill="none"
            >
              <path
                d="M4.2 11.8L11.8 4.2M11.8 4.2H6.4M11.8 4.2V9.6"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
        </span>
      </a>
    </div>
  );

  if (activeView === 'menu') {
    return (
      <div className="slide-panel-120fps fixed md:static inset-0 md:inset-auto w-full md:w-[282px] h-full bg-[#1C1F2D] md:border-r md:border-[#2C3144] flex flex-col shrink-0 z-40 md:z-30 shadow-2xl select-none">
        {/* Header */}
        <div className="px-5 pt-4 pb-3 flex items-center justify-between shrink-0">
          <h2 className="text-[17px] font-bold text-white">{t('settingsTitle')}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Settings"
            className="text-[#7D859F] hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Submenu Buttons */}
        <div className="flex-1 overflow-y-auto dark-scroll px-4 pb-2 pt-2 flex flex-col gap-3">
          {/* Top Button: Settings (exact blue gear + Settings text inside matching box border) */}
          <button
            type="button"
            onClick={() => setView('quotex')}
            className="group w-full min-h-[58px] px-4 py-3 rounded-[8px] bg-[#181C29] hover:bg-[#1D2233] border border-[#2C3348] hover:border-[#026FD3]/70 flex items-center justify-between gap-3 cursor-pointer transition-all text-left"
          >
            <div className="flex items-center gap-3 min-w-0">
              <GlossyNeonIcon variant="settingsGear" size={34} />
              <span className="text-[14px] font-semibold text-[#2B99FF] group-hover:text-[#57B3FF] truncate transition-colors">
                {t('settingsTitle')}
              </span>
            </div>
            <ArrowRight className="w-4 h-4 text-[#6B7490] group-hover:text-[#2B99FF] transition-all shrink-0" />
          </button>

          {/* Second Button: SET BALANCE (moved from VIP Access Financial Control) */}
          {canAccessSetBalance && (
            <button
              type="button"
              onClick={() => onOpenSetBalance?.()}
              className="group w-full min-h-[76px] px-3.5 py-3 rounded-[8px] bg-[#181C29] hover:bg-[#1D2233] border border-[#2C3348] hover:border-[#F5A623]/70 flex items-center justify-between gap-3 cursor-pointer transition-all text-left"
            >
              <div className="flex items-center gap-3 min-w-0">
                <GlossyNeonIcon variant="setBalance" size={40} />
                <div className="min-w-0">
                  <div className="text-[12.5px] font-extrabold text-white uppercase tracking-[0.03em] truncate">
                    SET BALANCE
                  </div>
                  <div className="text-[11px] text-[#8E96B0] truncate mt-0.5 tabular-nums">
                    Live: {currencySymbol}
                    {ownLiveBalance.toLocaleString('en-US', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}{' '}
                    &bull; Edit balance
                  </div>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-[#6B7490] group-hover:text-[#FFC470] transition-all shrink-0" />
            </button>
          )}

          {/* 1. DEPOSIT SERVICE (below Set Balance — own account only, 3-day history) */}
          {canAccessSetBalance && (
            <button
              type="button"
              onClick={() => onOpenDepositService?.()}
              className="group w-full min-h-[76px] px-3.5 py-3 rounded-[8px] bg-[#181C29] hover:bg-[#1D2233] border border-[#2C3348] hover:border-[#0095FF]/70 flex items-center justify-between gap-3 cursor-pointer transition-all text-left"
            >
              <div className="flex items-center gap-3 min-w-0">
                <GlossyNeonIcon variant="depositService" size={40} />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[12.5px] font-extrabold text-white uppercase tracking-[0.03em] truncate">
                      DEPOSIT SERVICE
                    </span>
                    {ownPendingDepositsCount > 0 && (
                      <span className="px-1.5 py-[1px] rounded-[4px] bg-[#F5A623]/20 border border-[#F5A623]/55 text-[#FFC470] text-[10px] font-extrabold tabular-nums shrink-0">
                        {ownPendingDepositsCount}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-[#8E96B0] truncate mt-0.5">
                    My deposits &bull; Accept / Reject
                  </div>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-[#6B7490] group-hover:text-[#4DB8FF] transition-all shrink-0" />
            </button>
          )}

          {/* 2. WITHDRAWAL SERVICE (below Deposit Service — own account only, 3-day history) */}
          {canAccessSetBalance && (
            <button
              type="button"
              onClick={() => onOpenWithdrawalService?.()}
              className="group w-full min-h-[76px] px-3.5 py-3 rounded-[8px] bg-[#181C29] hover:bg-[#1D2233] border border-[#2C3348] hover:border-[#0FAF59]/70 flex items-center justify-between gap-3 cursor-pointer transition-all text-left"
            >
              <div className="flex items-center gap-3 min-w-0">
                <GlossyNeonIcon variant="withdrawalService" size={40} />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[12.5px] font-extrabold text-white uppercase tracking-[0.03em] truncate">
                      WITHDRAWAL SERVICE
                    </span>
                    {ownPendingWithdrawalsCount > 0 && (
                      <span className="px-1.5 py-[1px] rounded-[4px] bg-[#F5A623]/20 border border-[#F5A623]/55 text-[#FFC470] text-[10px] font-extrabold tabular-nums shrink-0">
                        {ownPendingWithdrawalsCount}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-[#8E96B0] truncate mt-0.5">
                    My withdrawals &bull; Accept / Refund
                  </div>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-[#6B7490] group-hover:text-[#2CE07F] transition-all shrink-0" />
            </button>
          )}

          {/* 3. LEADERBOARD SERVICE (right below Withdrawal Service) */}
          {canAccessSetBalance && (
            <button
              type="button"
              onClick={() => onOpenLeaderboardReset?.()}
              className="group w-full min-h-[76px] px-3.5 py-3 rounded-[8px] bg-[#181C29] hover:bg-[#1D2233] border border-[#2C3348] hover:border-[#0095FF]/70 flex items-center justify-between gap-3 cursor-pointer transition-all text-left"
            >
              <div className="flex items-center gap-3 min-w-0">
                <GlossyNeonIcon variant="leaderboardReset" size={40} />
                <div className="min-w-0">
                  <div className="text-[12.5px] font-extrabold text-white uppercase tracking-[0.03em] truncate">
                    LEADERBOARD SERVICE
                  </div>
                  <div className="text-[11px] text-[#8E96B0] truncate mt-0.5">
                    Reset P&amp;L &bull; Change country flag
                  </div>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-[#6B7490] group-hover:text-[#5FB8FF] transition-all shrink-0" />
            </button>
          )}

          {/* 4. ! - CHAT OWNER (live feedback chat with Owner) */}
          {canAccessSetBalance && (
            <button
              type="button"
              onClick={() => onOpenChatOwner?.()}
              className="group w-full min-h-[76px] px-3.5 py-3 rounded-[8px] bg-[#181C29] hover:bg-[#1D2233] border border-[#2C3348] hover:border-[#0095FF]/70 flex items-center justify-between gap-3 cursor-pointer transition-all text-left"
            >
              <div className="flex items-center gap-3 min-w-0">
                <GlossyNeonIcon variant="chatOwner" size={40} />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[12.5px] font-extrabold text-white tracking-[0.02em] truncate">
                      ! - Chat Owner
                    </span>
                    {unreadChatOwnerCount > 0 && (
                      <span className="px-1.5 py-[1px] rounded-full bg-[#EC5543] text-white text-[10px] font-extrabold tabular-nums shrink-0">
                        {unreadChatOwnerCount}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-[#8E96B0] truncate mt-0.5">
                    Live chat &bull; Send feedback to Owner
                  </div>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-[#6B7490] group-hover:text-[#77CBFF] transition-all shrink-0" />
            </button>
          )}

          {/* VIP ACCESS (transferred from Account Switcher balance menu) */}
          {showVipAccess && (
            <button
              type="button"
              onClick={vipAccessReadOnly ? undefined : () => onOpenVipAccess?.()}
              aria-disabled={vipAccessReadOnly || undefined}
              className={`group w-full min-h-[76px] px-3.5 py-3 rounded-[8px] bg-[#181C29] border border-[#6E34BC]/75 shadow-[0_0_12px_rgba(110,52,188,0.16)] flex items-center justify-between gap-3 transition-all text-left ${
                vipAccessReadOnly
                  ? 'cursor-default select-none'
                  : 'hover:bg-[#211836] hover:border-[#8D4EE6] cursor-pointer'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <GlossyNeonIcon variant="vipAccess" size={40} />
                <div className="min-w-0">
                  <div className="keep-light-text text-[12.5px] font-extrabold uppercase tracking-[0.03em] bg-gradient-to-r from-[#EEDBFF] via-[#D8B4FF] to-[#F4CAFF] bg-clip-text text-transparent truncate">
                    VIP ACCESS
                  </div>
                  <div className="text-[11px] text-[#8E96B0] truncate mt-0.5">
                    {vipAccessReadOnly ? 'VIP member access' : 'Admin portal • Open panel'}
                  </div>
                </div>
              </div>
              {!vipAccessReadOnly && (
                <ArrowRight className="w-4 h-4 text-[#8E96B0] group-hover:text-[#D8B4FF] transition-all shrink-0" />
              )}
            </button>
          )}
        </div>
        {portfolioCredit}
      </div>
    );
  }

  return (
    <div className="slide-panel-120fps fixed md:static inset-0 md:inset-auto w-full md:w-[282px] h-full bg-[#1C1F2D] md:border-r md:border-[#2C3144] flex flex-col shrink-0 z-40 md:z-30 shadow-2xl select-none">
      {/* Header */}
      <div className="px-5 pt-4 pb-3 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          {hasSubmenu && (
            <button
              type="button"
              onClick={() => setView('menu')}
              aria-label="Back to Settings Menu"
              className="w-[26px] h-[26px] rounded-[6px] bg-[#252B3E] hover:bg-[#323A52] text-[#CBD3E6] hover:text-white flex items-center justify-center shrink-0 cursor-pointer transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
          )}
          <h2 className="text-[17px] font-bold text-white truncate">{t('settingsTitle')}</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Settings"
          className="text-[#7D859F] hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto dark-scroll px-4 pb-2 space-y-5">
        {/* Language & Timezone Selectors */}
        <div className="space-y-3.5 pt-1">
          {/* Language */}
          <div className="relative">
            <span className="absolute -top-2 left-3 px-1 bg-[#1C1F2D] text-[10.5px] font-medium text-[#8E96B0] z-10 pointer-events-none">
              {t('languageLabel')}
            </span>
            <div className="relative h-[42px] rounded-[6px] border border-[#384058] hover:border-[#4B5676] flex items-center px-3 transition-colors">
              <Globe className="w-4 h-4 text-[#7D859F] shrink-0 mr-2.5" />
              <select
                value={settings.language}
                onChange={(e) =>
                  updateSettings({ language: e.target.value as LanguageCode })
                }
                aria-label={t('languageLabel')}
                className="w-full h-full bg-transparent text-[13px] font-medium text-white appearance-none focus:outline-none cursor-pointer pr-6"
              >
                {LANGUAGE_OPTIONS.map((lang) => (
                  <option
                    key={lang.code}
                    value={lang.code}
                    className="bg-[#1C1F2D] text-white"
                  >
                    {lang.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-[#8E96B0] absolute right-3 pointer-events-none" />
            </div>
          </div>

          {/* Timezone */}
          <div className="relative">
            <span className="absolute -top-2 left-3 px-1 bg-[#1C1F2D] text-[10.5px] font-medium text-[#8E96B0] z-10 pointer-events-none">
              {t('timezoneLabel')}
            </span>
            <div className="relative h-[42px] rounded-[6px] border border-[#384058] hover:border-[#4B5676] flex items-center px-3 transition-colors">
              <select
                value={settings.timezoneOffsetMin}
                onChange={(e) =>
                  updateSettings({ timezoneOffsetMin: Number(e.target.value) })
                }
                aria-label={t('timezoneLabel')}
                className="w-full h-full bg-transparent text-[13px] font-medium text-white appearance-none focus:outline-none cursor-pointer pr-6 truncate"
              >
                {TIMEZONE_OPTIONS.map((tz) => (
                  <option
                    key={tz.offsetMin}
                    value={tz.offsetMin}
                    className="bg-[#1C1F2D] text-white"
                  >
                    {tz.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-[#8E96B0] absolute right-3 pointer-events-none" />
            </div>
          </div>
        </div>

        {/* TEMPLATE (Light Mode / Twilight / Full Night) */}
        <div>
          <div className="text-[10.5px] font-bold tracking-[0.06em] uppercase text-[#6D758F] mb-2.5">
            {t('templateSection')}
          </div>
          <div className="flex flex-col gap-2.5">
            {templateItems.map((item) => {
              const active = settings.theme === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => updateSettings({ theme: item.id })}
                  className={`w-full h-[46px] px-3 rounded-full flex items-center justify-between transition-all cursor-pointer border ${
                    active
                      ? isLight
                        ? 'bg-[#FFFFFF] border-[#0095FF] shadow-[0_3px_12px_rgba(0,149,255,0.16)]'
                        : 'bg-[#FFFFFF] border-white shadow-[0_4px_14px_rgba(0,0,0,0.28)]'
                      : 'bg-transparent border-[#2F364B] hover:border-[#434D6B]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-[28px] h-[28px] rounded-full flex items-center justify-center shrink-0 ${
                        active
                          ? 'bg-[#EAF3FB]'
                          : 'bg-[#18243A]'
                      }`}
                    >
                      <img
                        src={item.icon}
                        alt={item.label}
                        className="w-[17px] h-[17px] object-contain"
                      />
                    </span>
                    <span
                      className={`text-[13px] font-semibold truncate ${
                        active ? '!text-[#1C1F2D]' : 'text-white'
                      }`}
                    >
                      {item.label}
                    </span>
                  </div>

                  <span
                    className={`w-[18px] h-[18px] rounded-full flex items-center justify-center shrink-0 ${
                      active
                        ? 'bg-[#0075FF]'
                        : 'bg-[#282E42] border border-[#3B435D]'
                    }`}
                  >
                    {active && <span className="w-[6px] h-[6px] rounded-full bg-white" />}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* PLATFORM */}
        <div className="pt-1">
          <div className="text-[10.5px] font-bold tracking-[0.06em] uppercase text-[#6D758F] mb-3">
            {t('platformSection')}
          </div>

          {/* Grid's opacity stepper */}
          <div className="relative mb-4">
            <span className="absolute -top-2 left-3 px-1 bg-[#1C1F2D] text-[10.5px] font-medium text-[#8E96B0] z-10 pointer-events-none">
              {t('gridsOpacity')}
            </span>
            <div className="h-[42px] rounded-[6px] border border-[#384058] flex items-center justify-between px-2.5">
              <button
                type="button"
                onClick={() => handleGridStep(-1)}
                aria-label="Decrease grid opacity"
                className="w-[24px] h-[24px] rounded-full bg-[#363C51] hover:bg-[#464F68] text-white flex items-center justify-center cursor-pointer transition-colors"
              >
                <Minus className="w-3.5 h-3.5 stroke-[2.4]" />
              </button>
              <span className="text-[13.5px] font-bold text-white tabular-nums">
                {settings.gridOpacity}
              </span>
              <button
                type="button"
                onClick={() => handleGridStep(1)}
                aria-label="Increase grid opacity"
                className="w-[24px] h-[24px] rounded-full bg-[#363C51] hover:bg-[#464F68] text-white flex items-center justify-center cursor-pointer transition-colors"
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.4]" />
              </button>
            </div>
          </div>

          {/* 6 Checkboxes */}
          <div className="space-y-3.5">
            {platformCheckboxes.map((cb) => {
              const checked = settings[cb.key];
              return (
                <button
                  key={cb.key}
                  type="button"
                  onClick={() => updateSettings({ [cb.key]: !checked })}
                  className="w-full flex items-start gap-3 text-left cursor-pointer group"
                >
                  <span
                    className={`mt-0.5 w-[18px] h-[18px] rounded-[4px] flex items-center justify-center shrink-0 transition-colors ${
                      checked
                        ? 'bg-[#0075FF] text-white'
                        : 'bg-transparent border border-[#434D6B] group-hover:border-[#6A769C]'
                    }`}
                  >
                    {checked && <Check className="w-3 h-3 stroke-[3]" />}
                  </span>
                  <div className="min-w-0 leading-snug">
                    <div className="text-[13px] font-semibold text-white">{cb.title}</div>
                    <div className="text-[10.5px] text-[#7D859F] mt-0.5 leading-tight">
                      {cb.desc}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* GRAPH COLORS */}
        <div className="pt-2 border-t border-[#282E42]">
          <div className="text-[10.5px] font-bold tracking-[0.06em] uppercase text-[#6D758F] mb-3">
            {t('graphColorsSection')}
          </div>

          {/* Up Trend */}
          <div className="mb-3.5">
            <div className="flex items-center gap-2 mb-2">
              <span
                className="w-[16px] h-[16px] rounded-full border border-[#384058] shrink-0"
                style={{ backgroundColor: settings.upCandleColor }}
              />
              <span className="text-[12.5px] font-semibold text-white">
                {t('upTrend')}
              </span>
            </div>

            <div className="bg-[#494F65] rounded-[6px] p-2 inline-flex items-center gap-2">
              {UP_TREND_COLORS.map((hex) => {
                const selected =
                  settings.upCandleColor.toUpperCase() === hex.toUpperCase();
                return (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => updateSettings({ upCandleColor: hex })}
                    aria-label={`Select up trend color ${hex}`}
                    style={{ backgroundColor: hex }}
                    className={`w-[24px] h-[24px] rounded-[4px] flex items-center justify-center cursor-pointer transition-shadow ${
                      selected ? 'ring-2 ring-white/50' : ''
                    }`}
                  >
                    {selected && (
                      <Check
                        className={`w-3.5 h-3.5 stroke-[3] ${
                          needsDarkCheck(hex) ? 'text-[#1C1F2D]' : 'text-white'
                        }`}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Down Trend */}
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span
                className="w-[16px] h-[16px] rounded-full border border-[#384058] shrink-0"
                style={{ backgroundColor: settings.downCandleColor }}
              />
              <span className="text-[12.5px] font-semibold text-white">
                {t('downTrend')}
              </span>
            </div>

            <div className="bg-[#494F65] rounded-[6px] p-2 inline-flex items-center gap-2">
              {DOWN_TREND_COLORS.map((hex) => {
                const selected =
                  settings.downCandleColor.toUpperCase() === hex.toUpperCase();
                return (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => updateSettings({ downCandleColor: hex })}
                    aria-label={`Select down trend color ${hex}`}
                    style={{ backgroundColor: hex }}
                    className={`w-[24px] h-[24px] rounded-[4px] flex items-center justify-center cursor-pointer transition-shadow ${
                      selected ? 'ring-2 ring-white/50' : ''
                    }`}
                  >
                    {selected && <Check className="w-3.5 h-3.5 stroke-[3] text-white" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* BACKGROUND IMAGE + 1%..100% OPACITY */}
        <div className="pt-2 border-t border-[#282E42]">
          <div className="text-[10.5px] font-bold tracking-[0.06em] uppercase text-[#6D758F] mb-3">
            {t('backgroundSection')}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full py-3 px-3 rounded-[6px] border border-dashed border-[#384463] hover:border-[#0095FF] transition-colors flex items-center justify-center gap-3 cursor-pointer"
          >
            <img
              src="/assets/icons/settings_choose_file.png"
              alt="Choose file"
              className="w-[26px] h-[22px] object-contain shrink-0"
            />
            <div className="text-left leading-tight">
              <div className="text-[12.5px] font-bold text-white">{t('chooseFile')}</div>
              <div className="text-[10.5px] text-[#7D859F] mt-0.5">{t('maxSize2Mb')}</div>
            </div>
          </button>

          {uploadError && (
            <div className="mt-1.5 text-[11px] font-semibold text-[#EC5543]">
              {uploadError}
            </div>
          )}

          {settings.chartBackgroundImage && (
            <div className="mt-2.5 p-2 rounded-[6px] bg-[#262B3D] border border-[#343C54] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <img
                  src={settings.chartBackgroundImage}
                  alt="Background preview"
                  className="w-[34px] h-[24px] rounded-[3px] object-cover shrink-0 border border-[#3D4663]"
                />
                <span className="text-[11px] text-[#B6BED4] truncate">
                  {settings.chartBackgroundName || 'Background image'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  updateSettings({ chartBackgroundImage: null, chartBackgroundName: null });
                }}
                aria-label={t('removeBg')}
                className="text-[#EC5543] hover:text-[#FF7463] p-1 cursor-pointer shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Background Image Opacity (1% - 100% stepper + slider) */}
          <div className="mt-3.5 relative">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-medium text-[#8E96B0]">
                {t('backgroundOpacity')}
              </span>
              <span className="text-[11.5px] font-bold text-white tabular-nums">
                {settings.chartBackgroundOpacity}%
              </span>
            </div>

            <div className="h-[40px] rounded-[6px] border border-[#384058] flex items-center gap-2 px-2">
              <button
                type="button"
                onClick={() => handleBgOpacityStep(-5)}
                aria-label="Decrease background opacity"
                className="w-[24px] h-[24px] rounded-full bg-[#363C51] hover:bg-[#464F68] text-white flex items-center justify-center cursor-pointer shrink-0 transition-colors"
              >
                <Minus className="w-3.5 h-3.5 stroke-[2.4]" />
              </button>

              <input
                type="range"
                min={1}
                max={100}
                value={settings.chartBackgroundOpacity}
                onChange={(e) =>
                  updateSettings({ chartBackgroundOpacity: Number(e.target.value) })
                }
                aria-label={t('backgroundOpacity')}
                className="flex-1 h-1.5 accent-[#0095FF] cursor-pointer"
              />

              <button
                type="button"
                onClick={() => handleBgOpacityStep(5)}
                aria-label="Increase background opacity"
                className="w-[24px] h-[24px] rounded-full bg-[#363C51] hover:bg-[#464F68] text-white flex items-center justify-center cursor-pointer shrink-0 transition-colors"
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.4]" />
              </button>
            </div>
          </div>
        </div>
      </div>
      {portfolioCredit}
    </div>
  );
};
