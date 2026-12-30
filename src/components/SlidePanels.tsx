import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  ChevronLeft,
  ChevronRight,
  ArrowLeft,
  ArrowRight,
  Send,
  CheckCircle2,
  Lock,
} from 'lucide-react';
import { AssetPair, TradeOrder } from '../types/trading';
import {
  AutoSignalItem,
  LeaderboardTrader,
  formatLeaderboardPosition,
  getDailyLeaderboardCycle,
  getDemoLeaderboardForCycle,
  mergeLeaderboardWithVipOverrides,
} from '../data/signalsAndLeaderboard';
import { getLeaderboardFlagIcon } from '../data/countryFlags';
import type { PublicLeaderboardOverride } from '../firebase';
import { useSettings } from '../context/SettingsContext';
import { MobileBottomNav, MobileNavKey } from './MobileBottomNav';
import { GlossyNeonIcon } from './GlossyNeonIcon';
import { useBackHandler } from '../utils/backNavigation';
import {
  fetchExternalLeaderboard,
  readCachedExternalLeaderboard,
} from '../utils/externalLeaderboard';
import type { ExternalLeaderboardResponse } from '../utils/externalLeaderboard';

interface SupportSlidePanelProps {
  onClose: () => void;
  onMobileNavSelect?: (key: MobileNavKey) => void;
  onStartInteractiveTutorial?: () => void;
}

type SupportSubView = 'menu' | 'faq' | 'tutorials' | 'ticket';

export const SupportSlidePanel: React.FC<SupportSlidePanelProps> = ({
  onClose,
  onMobileNavSelect,
  onStartInteractiveTutorial,
}) => {
  const [subView, setSubView] = useState<SupportSubView>('menu');
  const [topic, setTopic] = useState('Trading & Chart Execution');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sentTickets, setSentTickets] = useState<
    Array<{ id: string; topic: string; subject: string; time: string }>
  >([]);
  const [sentSuccess, setSentSuccess] = useState(false);

  const { t } = useSettings();

  useBackHandler(subView !== 'menu', () => setSubView('menu'), 10);

  const handleSendTicket = (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return;
    setSentTickets((prev) => [
      {
        id: `#TK-${Math.floor(100000 + Math.random() * 899999)}`,
        topic,
        subject: subject.trim() || 'Support inquiry',
        time: 'Just now (Demo)',
      },
      ...prev,
    ]);
    setSubject('');
    setMessage('');
    setSentSuccess(true);
    setTimeout(() => setSentSuccess(false), 3500);
  };

  return (
    <div className="slide-panel-120fps fixed md:static inset-0 md:inset-auto w-full md:w-[292px] h-full bg-[#1C1F2D] md:bg-[#212534] md:border-r md:border-[#2C3144] flex flex-col justify-between shrink-0 z-40 md:z-30 shadow-2xl select-none">
      {/* Header */}
      <div className="px-5 pt-4 pb-3 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          {subView !== 'menu' && (
            <button
              type="button"
              onClick={() => {
                setSubView('menu');
                setSentSuccess(false);
              }}
              aria-label="Back to Help menu"
              className="text-[#8E96B0] hover:text-white cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <h2 className="text-[22px] md:text-[17px] font-bold text-white leading-tight">
            {subView === 'menu'
              ? t('helpTitle')
              : subView === 'faq'
              ? 'FAQ Database'
              : subView === 'tutorials'
              ? 'Tutorials'
              : 'Contact Support'}
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Help panel"
          className="text-[#7D859F] hover:text-white cursor-pointer p-1 -mr-1"
        >
          <X className="w-5 h-5 md:w-4 md:h-4" />
        </button>
      </div>

      {/* Main Menu — exact vertical rhythm matching IMG_0291_615a7471.PNG on mobile */}
      {subView === 'menu' && (
        <>
          <div className="flex-1 flex flex-col justify-evenly md:justify-start px-7 md:px-5 overflow-y-auto dark-scroll">
            <button
              type="button"
              onClick={() => setSubView('faq')}
              className="py-8 md:py-7 flex flex-col items-center text-center gap-3 md:gap-2.5 border-b border-[#3A4052] md:border-[#2E3448] hover:bg-[#252A3C]/40 transition-colors cursor-pointer"
            >
              <img
                src="/assets/icons/help_faq.png"
                alt="FAQ"
                className="w-[34px] h-[34px] md:w-[30px] md:h-[30px] object-contain"
              />
              <div>
                <div className="text-[18px] md:text-[14px] font-bold text-white">FAQ</div>
                <div className="text-[14px] md:text-[11.5px] text-[#6E768E] md:text-[#78809B] mt-1 md:mt-0.5">
                  Open the database
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setSubView('tutorials')}
              className="py-8 md:py-7 flex flex-col items-center text-center gap-3 md:gap-2.5 border-b border-[#3A4052] md:border-[#2E3448] hover:bg-[#252A3C]/40 transition-colors cursor-pointer"
            >
              <img
                src="/assets/icons/help_tutorials.png"
                alt="Tutorials"
                className="w-[36px] h-[32px] md:w-[33px] md:h-[29px] object-contain"
              />
              <div>
                <div className="text-[18px] md:text-[14px] font-bold text-white">Tutorials</div>
                <div className="text-[14px] md:text-[11.5px] text-[#6E768E] md:text-[#78809B] mt-1 md:mt-0.5">
                  Use the hints
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setSubView('ticket')}
              className="py-8 md:py-7 flex flex-col items-center text-center gap-3 md:gap-2.5 hover:bg-[#252A3C]/40 transition-colors cursor-pointer"
            >
              <img
                src="/assets/icons/help_support.png"
                alt="Support"
                className="w-[32px] h-[36px] md:w-[29px] md:h-[33px] object-contain"
              />
              <div>
                <div className="text-[18px] md:text-[14px] font-bold text-white">Support</div>
                <div className="text-[14px] md:text-[11.5px] text-[#6E768E] md:text-[#78809B] mt-1 md:mt-0.5">
                  Submit a ticket
                </div>
              </div>
            </button>
          </div>

          <div className="px-6 pb-5 pt-2 md:p-4 shrink-0">
            <div className="bg-[#202433] md:bg-[#272C3F] rounded-[8px] md:rounded-[6px] px-5 py-6 md:p-4 flex flex-col items-center text-center">
              <img
                src="/assets/icons/help_contact_badge.png"
                alt="Contact support"
                className="w-[34px] h-[34px] md:w-[28px] md:h-[28px] object-contain mb-3 md:mb-2.5"
              />
              <div className="text-[14px] md:text-[12px] font-medium md:font-semibold text-[#D6DBE8] leading-snug">
                Didn&apos;t find an answer to your question?
              </div>
              <button
                type="button"
                onClick={() => setSubView('ticket')}
                className="mt-1.5 text-[14px] md:text-[12px] font-bold text-[#0095FF] hover:text-[#3DB1FF] cursor-pointer"
              >
                Contact support
              </button>
            </div>
          </div>
        </>
      )}

      {subView === 'faq' && (
        <div className="flex-1 px-4 pb-4 overflow-y-auto dark-scroll flex flex-col gap-2.5">
          {[
            [
              'How do I start trading on QUOTEX PRO?',
              'Choose an asset pair from the top + button, select your trade time and investment amount, then press Buy (Up) or Sell (Down).',
            ],
            [
              'How does Demo vs Live Account work?',
              'Practice safely with a refillable Demo balance or switch anytime to Live Account from the top-right balance dropdown.',
            ],
            [
              'How can I change my account currency?',
              'Open the Account menu from the header balance button and click CHANGE next to Currency to open the Exchange Form.',
            ],
            [
              'What is the minimum investment amount?',
              'You can open trades starting from $1 (or equivalent in your chosen currency) with payouts up to 95%.',
            ],
          ].map(([q, a]) => (
            <div
              key={q}
              className="p-3 rounded-[6px] bg-[#262B3D] border border-[#32384F] text-left"
            >
              <div className="text-[12px] font-bold text-white mb-1">{q}</div>
              <div className="text-[11px] text-[#8E96B0] leading-relaxed">{a}</div>
            </div>
          ))}
        </div>
      )}

      {subView === 'tutorials' && (
        <div className="flex-1 px-4 pb-4 overflow-y-auto dark-scroll flex flex-col gap-2.5">
          {onStartInteractiveTutorial && (
            <div className="p-3.5 rounded-[8px] bg-[#202B42] border border-[#0095FF]/45 mb-1">
              <div className="text-[12.5px] font-bold text-white mb-1">
                Interactive Welcome Guide
              </div>
              <div className="text-[11px] text-[#C6CDE0] leading-relaxed mb-3">
                Take a guided 2-minute walkthrough: pick an asset, try a risk-free demo prediction, and explore the terminal.
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onStartInteractiveTutorial();
                }}
                className="w-full h-[36px] rounded-[6px] bg-[#0FAF59] hover:bg-[#13C264] transition-all text-[12px] font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>Start Interactive Tutorial</span>
                <ChevronRight className="w-3.5 h-3.5 stroke-[2.6]" />
              </button>
            </div>
          )}
          {[
            [
              '1. Select Pair & Payout',
              'Use the + button to add multiple currency/OTC pairs and monitor live payout %.',
            ],
            [
              '2. Pan & Zoom Chart',
              'Drag in all 4 directions smoothly, pinch or scroll to zoom, and double-click to snap back to live candles.',
            ],
            [
              '3. Switch Time & Presets',
              'Click the Time input box to pick 1m to 4h expiry presets or type any custom duration.',
            ],
            [
              '4. Set Price Alerts',
              'Hover on the chart right scale and click the white bell icon to set a live price alert.',
            ],
          ].map(([title, desc]) => (
            <div
              key={title}
              className="p-3 rounded-[6px] bg-[#262B3D] border border-[#32384F]"
            >
              <div className="text-[12px] font-bold text-[#0095FF] mb-1">{title}</div>
              <div className="text-[11px] text-[#B6BED4] leading-relaxed">{desc}</div>
            </div>
          ))}
        </div>
      )}

      {subView === 'ticket' && (
        <div className="flex-1 px-4 pb-4 overflow-y-auto dark-scroll flex flex-col gap-3">
          <form onSubmit={handleSendTicket} className="flex flex-col gap-2.5">
            <div className="text-[11px] text-[#8E96B0] leading-relaxed">
              Send a message to{' '}
              <span className="text-white font-semibold">QUOTEX PRO Support</span> (demo mode).
            </div>

            <div>
              <label className="block text-[10.5px] font-semibold text-[#8E96B0] mb-1">
                Topic
              </label>
              <select
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="w-full h-[34px] px-2.5 rounded-[5px] bg-[#1A1D29] border border-[#353C54] text-[12px] text-white focus:outline-none focus:border-[#0095FF]"
              >
                <option>Trading & Chart Execution</option>
                <option>Deposit / Withdrawal</option>
                <option>Account Verification</option>
                <option>Promo Codes & Bonuses</option>
              </select>
            </div>

            <div>
              <label className="block text-[10.5px] font-semibold text-[#8E96B0] mb-1">
                Subject
              </label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Brief subject..."
                className="w-full h-[34px] px-2.5 rounded-[5px] bg-[#1A1D29] border border-[#353C54] text-[12px] text-white placeholder-[#5D6580] focus:outline-none focus:border-[#0095FF]"
              />
            </div>

            <div>
              <label className="block text-[10.5px] font-semibold text-[#8E96B0] mb-1">
                Message
              </label>
              <textarea
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Write your support message here..."
                className="w-full p-2.5 rounded-[5px] bg-[#1A1D29] border border-[#353C54] text-[12px] text-white placeholder-[#5D6580] focus:outline-none focus:border-[#0095FF] resize-none"
              />
            </div>

            <button
              type="submit"
              className="h-[36px] rounded-[5px] bg-[#0095FF] hover:bg-[#1AA1FF] text-white text-[12.5px] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Send Message</span>
            </button>

            {sentSuccess && (
              <div className="p-2.5 rounded-[5px] bg-[#0FAF59]/15 border border-[#0FAF59]/40 text-[#13C264] text-[11px] font-semibold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Demo support ticket submitted to quotexpro@support.mail</span>
              </div>
            )}
          </form>

          {sentTickets.length > 0 && (
            <div className="pt-2 border-t border-[#2E3448] flex flex-col gap-2">
              <div className="text-[10.5px] font-bold text-[#7D859F] uppercase">
                Recent Tickets (Demo)
              </div>
              {sentTickets.map((tk) => (
                <div
                  key={tk.id}
                  className="p-2.5 rounded-[5px] bg-[#262B3D] border border-[#32384F] text-[11px]"
                >
                  <div className="flex items-center justify-between font-bold text-white">
                    <span>{tk.id}</span>
                    <span className="text-[#0FAF59] text-[10px]">Open</span>
                  </div>
                  <div className="text-[#B6BED4] truncate mt-0.5">{tk.subject}</div>
                  <div className="text-[#78809B] text-[10px] mt-0.5">
                    {tk.topic} · {tk.time}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {onMobileNavSelect && (
        <MobileBottomNav
          activeSection="help"
          helpOpen
          onSelect={onMobileNavSelect}
        />
      )}
    </div>
  );
};

interface MoreSlidePanelProps {
  allPairs: AssetPair[];
  utcNowMs: number;
  accountId: string;
  userNickname: string;
  userCountry: string;
  userAvatarUrl?: string | null;
  currencySymbol: string;
  liveCycleTrades: TradeOrder[];
  vipLeaderboardOverrides: PublicLeaderboardOverride[];
  currentAuthUid: string | null;
  personalResetAtMs?: number;
  globalRefreshAtMs?: number;
  leaderboardRefreshNonce?: number;
  onClose: () => void;
  onOpenAnalytics: () => void;
  onOpenMarket?: () => void;
  onOpenDeposit?: () => void;
  onOpenWithdrawal?: () => void;
  onOpenPayments?: () => void;
  onOpenTrades?: () => void;
  onOpenSettings?: () => void;
  onOpenLogout?: () => void;
  onOpenJoinUs?: () => void;
  canAccessVipTools?: boolean;
  canAccessAdvancedCharts?: boolean;
  canAccessVipIndicators?: boolean;
  onOpenAdvancedCharts?: () => void;
  onOpenVipIndicators?: () => void;
  demoSignalStatus?: 'available' | 'active' | 'used';
  demoSignalRemainingMs?: number;
  onTryDemoSignal?: () => { ok: boolean; message?: string };
  onMobileNavSelect?: (key: MobileNavKey) => void;
  onExecuteSignal?: (signal: AutoSignalItem) => void;
  initialSubMode?: MoreSubMode;
}

type MoreSubMode =
  | 'menu'
  | 'leaderboard'
  | 'signals'
  | 'signals_advance_charts'
  | 'signals_vip_indicators';

const formatUtcHm = (ms: number) => {
  const d = new Date(ms);
  return `${String(d.getUTCHours()).padStart(2, '0')}:${String(
    d.getUTCMinutes()
  ).padStart(2, '0')}`;
};

export const MoreSlidePanel: React.FC<MoreSlidePanelProps> = ({
  allPairs,
  utcNowMs,
  accountId,
  userNickname,
  userCountry,
  userAvatarUrl,
  currencySymbol,
  liveCycleTrades,
  vipLeaderboardOverrides,
  currentAuthUid,
  personalResetAtMs = 0,
  globalRefreshAtMs = 0,
  leaderboardRefreshNonce = 0,
  onClose,
  onOpenAnalytics,
  onOpenMarket,
  onOpenDeposit,
  onOpenWithdrawal,
  onOpenPayments,
  onOpenTrades,
  onOpenSettings,
  onOpenLogout,
  onOpenJoinUs,
  canAccessVipTools = false,
  canAccessAdvancedCharts,
  canAccessVipIndicators,
  onOpenAdvancedCharts,
  onOpenVipIndicators,
  demoSignalStatus = 'available',
  demoSignalRemainingMs = 0,
  onTryDemoSignal,
  onMobileNavSelect,
  initialSubMode = 'menu',
}) => {
  const { settings, t } = useSettings();
  const [subMode, setSubMode] = useState<MoreSubMode>(initialSubMode);
  const [showRatingInfo, setShowRatingInfo] = useState(false);
  const [inspectedTrader, setInspectedTrader] = useState<LeaderboardTrader | null>(null);
  const [installNotice, setInstallNotice] = useState<string | null>(null);
  const [demoSignalNotice, setDemoSignalNotice] = useState<string | null>(null);
  const [externalLeaderboardState, setExternalLeaderboardState] =
    useState<ExternalLeaderboardResponse | null>(() => readCachedExternalLeaderboard());
  const deferredInstallPromptRef = useRef<{
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
  } | null>(null);
  const installNoticeTimerRef = useRef<number | null>(null);

  useBackHandler(subMode !== 'menu', () => setSubMode('menu'), 10);
  useBackHandler(showRatingInfo, () => setShowRatingInfo(false), 40);
  useBackHandler(inspectedTrader !== null, () => setInspectedTrader(null), 40);

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      deferredInstallPromptRef.current = e as unknown as {
        prompt: () => Promise<void>;
        userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
      };
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      if (installNoticeTimerRef.current !== null) {
        window.clearTimeout(installNoticeTimerRef.current);
      }
    };
  }, []);

  const handleInstallAppClick = async () => {
    const promptEvent = deferredInstallPromptRef.current;
    if (promptEvent) {
      try {
        await promptEvent.prompt();
        await promptEvent.userChoice;
      } catch {
        // Ignore cancelled prompt errors
      }
      deferredInstallPromptRef.current = null;
      return;
    }
    const isIos = /iPhone|iPad|iPod/i.test(navigator.userAgent);
    setInstallNotice(
      isIos
        ? 'Tap Share, then "Add to Home Screen" to install.'
        : 'Open your browser menu and select "Install app" or "Add to Home screen".'
    );
    if (installNoticeTimerRef.current !== null) {
      window.clearTimeout(installNoticeTimerRef.current);
    }
    installNoticeTimerRef.current = window.setTimeout(() => {
      setInstallNotice(null);
      installNoticeTimerRef.current = null;
    }, 3600);
  };

  // Daily 06:00 AM -> 06:00 AM local timezone Leaderboard calculation
  const cycleInfo = useMemo(
    () => getDailyLeaderboardCycle(utcNowMs, settings.timezoneOffsetMin),
    [utcNowMs, settings.timezoneOffsetMin]
  );
  const userTradeCutoffMs = Math.max(
    cycleInfo.cycleStartMs,
    personalResetAtMs,
    globalRefreshAtMs
  );
  const overrideCutoffMs = Math.max(cycleInfo.cycleStartMs, globalRefreshAtMs);
  const effectiveCycleSeed = cycleInfo.cycleIndex + leaderboardRefreshNonce * 17;

  const TWO_HOURS_MS = 7_200_000;
  const lbTickBucket = Math.floor(Math.max(0, utcNowMs - overrideCutoffMs) / TWO_HOURS_MS);
  const demoTraders = useMemo(
    () =>
      getDemoLeaderboardForCycle(effectiveCycleSeed, {
        utcNowMs: overrideCutoffMs + lbTickBucket * TWO_HOURS_MS,
        cycleStartMs: cycleInfo.cycleStartMs,
        cycleEndMs: cycleInfo.cycleEndMs,
        anchorMs: overrideCutoffMs,
      }),
    [effectiveCycleSeed, lbTickBucket, cycleInfo.cycleStartMs, cycleInfo.cycleEndMs, overrideCutoffMs]
  );

  // Poll authorized read-only external leaderboard snapshot without wiping last valid data on errors/stale status.
  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    const syncExternal = async () => {
      const next = await fetchExternalLeaderboard(controller.signal);
      if (!active || !next) return;
      setExternalLeaderboardState((prev) => {
        if (!next.snapshot) {
          return prev?.snapshot ? prev : next;
        }
        return next;
      });
    };

    void syncExternal();
    if (subMode !== 'leaderboard') {
      return () => {
        active = false;
        controller.abort();
      };
    }

    const timer = window.setInterval(() => {
      void syncExternal();
    }, 30_000);

    return () => {
      active = false;
      controller.abort();
      window.clearInterval(timer);
    };
  }, [subMode]);

  const externalTraders = useMemo<LeaderboardTrader[] | undefined>(() => {
    const snapshot = externalLeaderboardState?.snapshot;
    if (!snapshot || snapshot.entries.length === 0) return undefined;
    return snapshot.entries.map((entry) => {
      const tradesCount = entry.tradesCount ?? 0;
      const profitableTrades = Math.min(
        tradesCount,
        entry.profitableTrades ?? (entry.profit > 0 ? Math.round(tradesCount * 0.6) : 0)
      );
      const avgProfit =
        entry.avgProfit ??
        (profitableTrades > 0 ? Number((entry.profit / profitableTrades).toFixed(2)) : 0);
      return {
        rank: entry.rank,
        name: entry.name,
        country: entry.country,
        flagIcon: getLeaderboardFlagIcon(entry.country),
        avatarIcon: entry.avatarUrl || '/assets/icons/more/lb_user_default.png',
        profit: entry.profit,
        profitDisplay: entry.profit >= 30000 ? '$30,000.00+' : undefined,
        tradesCount,
        profitableTrades,
        avgProfit,
        minTrade: entry.minTrade ?? 0,
        maxTrade: entry.maxTrade ?? 0,
        externalId: entry.externalId,
        source: 'external' as const,
      };
    });
  }, [externalLeaderboardState]);

  const userLiveStats = useMemo(() => {
    const settled = liveCycleTrades.filter((t) => {
      if (
        (t.accountMode ?? 'live') !== 'live' ||
        (t.status !== 'won' && t.status !== 'lost' && t.status !== 'early_closed')
      ) {
        return false;
      }
      const settledAtMs =
        t.status === 'early_closed' && typeof t.closedAtMs === 'number' && t.closedAtMs > 0
          ? t.closedAtMs
          : t.expiryTime;
      return settledAtMs >= userTradeCutoffMs && settledAtMs < cycleInfo.cycleEndMs;
    });

    const profitTotal = settled.reduce(
      (sum, t) => ((t.profit ?? 0) > 0 ? sum + (t.profit ?? 0) : sum),
      0
    );
    const lossTotal = settled.reduce(
      (sum, t) => ((t.profit ?? 0) < 0 ? sum + Math.abs(t.profit ?? 0) : sum),
      0
    );
    const netProfit = settled.length > 0 ? Number((profitTotal - lossTotal).toFixed(2)) : 0;
    const profitableCount = settled.filter((t) => (t.profit ?? 0) > 0).length;
    const avgProfit =
      settled.length > 0 ? Number((netProfit / settled.length).toFixed(2)) : 0;
    const minTrade =
      settled.length > 0 ? Math.min(...settled.map((t) => t.amount)) : 0;
    const maxTrade =
      settled.length > 0 ? Math.max(...settled.map((t) => t.amount)) : 0;

    return {
      tradesCount: settled.length,
      profitableTrades: profitableCount,
      netProfit,
      avgProfit,
      minTrade,
      maxTrade,
    };
  }, [liveCycleTrades, userTradeCutoffMs, cycleInfo.cycleEndMs]);

  const {
    rankedList,
    userRank,
    userDisplayProfit,
    userDisplayCountry,
    userDisplayName,
    userDisplayAvatar,
  } = useMemo(() => {
    const nick = userNickname.trim() || `#${accountId}`;
    return mergeLeaderboardWithVipOverrides({
      demoTraders,
      externalTraders,
      vipOverrides: vipLeaderboardOverrides,
      currentAuthUid,
      cycleIndex: effectiveCycleSeed,
      cycleStartMs: overrideCutoffMs,
      currentUser: {
        accountId,
        name: nick,
        country: userCountry || 'Bangladesh',
        avatarUrl: userAvatarUrl,
        netProfit: userLiveStats.netProfit,
        tradesCount: userLiveStats.tradesCount,
        profitableTrades: userLiveStats.profitableTrades,
        avgProfit: userLiveStats.avgProfit,
        minTrade: userLiveStats.minTrade,
        maxTrade: userLiveStats.maxTrade,
      },
    });
  }, [
    demoTraders,
    externalTraders,
    vipLeaderboardOverrides,
    currentAuthUid,
    effectiveCycleSeed,
    overrideCutoffMs,
    accountId,
    userNickname,
    userCountry,
    userAvatarUrl,
    userLiveStats,
  ]);

  const liveInspectedTrader = useMemo(() => {
    if (!inspectedTrader) return null;
    if (inspectedTrader.isCurrentUser) {
      const meInList = rankedList.find((r) => r.isCurrentUser);
      return (
        meInList ?? {
          ...inspectedTrader,
          rank: userRank ?? 0,
          name: userDisplayName,
          country: userDisplayCountry,
          flagIcon: getLeaderboardFlagIcon(userDisplayCountry),
          avatarIcon: userDisplayAvatar,
          profit: userDisplayProfit,
          tradesCount: userLiveStats.tradesCount,
          profitableTrades: userLiveStats.profitableTrades,
          avgProfit: userLiveStats.avgProfit,
          minTrade: userLiveStats.minTrade,
          maxTrade: userLiveStats.maxTrade,
        }
      );
    }
    return (
      rankedList.find(
        (r) => !r.isCurrentUser && r.name === inspectedTrader.name && r.country === inspectedTrader.country
      ) ?? inspectedTrader
    );
  }, [
    inspectedTrader,
    rankedList,
    userRank,
    userDisplayName,
    userDisplayCountry,
    userDisplayAvatar,
    userDisplayProfit,
    userLiveStats,
  ]);

  const fmtMoney = (amt: number, forceSign = false) => {
    const abs = Math.abs(amt).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    if (amt < 0) return `-${currencySymbol}${abs}`;
    if (forceSign && amt > 0) return `+${currencySymbol}${abs}`;
    return `${currencySymbol}${abs}`;
  };

  return (
    <div className="slide-panel-120fps mob-more-slide-fade fixed md:relative inset-0 md:inset-auto w-full max-w-full overflow-x-hidden md:w-[280px] h-full bg-[#1C1F2D] flex flex-col shrink-0 z-40 md:z-30 shadow-2xl md:shadow-none select-none">
      {/* MENU VIEW — Desktop shows Analytics/TOP/Signals; Mobile matches reference iPhone 12 Pro More page */}
      {subMode === 'menu' && (
        <>
          <div className="px-[10px] md:px-4 pt-[12px] pb-[15px] md:pt-4 md:pb-3 h-[54px] md:h-auto flex items-center justify-between shrink-0">
            <h2 className="text-[22px] md:text-[17px] font-bold text-white leading-tight">
              {t('moreTitle')}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close More panel"
              className="mob-press text-[#61636C] md:text-[#7D859F] hover:text-white cursor-pointer p-1 -mr-1 transition-colors"
            >
              <X className="w-[19px] h-[19px] md:w-4 md:h-4 stroke-[1.75]" />
            </button>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto dark-scroll px-[10px] md:px-4 pb-[12px] md:pb-4 flex flex-col">
            {/* Cards: Market (mobile only, blue badge 5), Analytics, TOP, Signals */}
            <div className="flex flex-col gap-[10px] md:gap-3">
              <button
                type="button"
                onClick={() => onOpenMarket?.()}
                className="mob-press flex md:hidden w-full h-[50px] px-[16px] rounded-[6px] bg-[#282A38] hover:bg-[#313445] transition-colors items-center justify-between cursor-pointer group"
              >
                <div className="flex items-center gap-[9px]">
                  <img
                    src="/assets/icons/more/more_market.png"
                    alt="Market"
                    className="w-[21px] h-[21px] object-contain shrink-0"
                    draggable={false}
                  />
                  <span className="text-[14.2px] font-bold text-white">
                    {t('navMarket') === 'MARKET' ? 'Market' : t('navMarket')}
                  </span>
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="min-w-[19px] h-[19px] px-1 rounded-full bg-[#2B99FF] text-white text-[11px] font-bold flex items-center justify-center leading-none tabular-nums">
                    5
                  </span>
                  <ChevronRight className="w-[15px] h-[15px] text-[#C8CDD8] shrink-0" />
                </div>
              </button>

              {[
                {
                  id: 'analytics',
                  label: t('analyticsTitle'),
                  mobileIcon: '/assets/icons/more/more_analytics.png',
                  desktopIcon: '/assets/icons/more_analytics.png',
                },
                {
                  id: 'top',
                  label: t('topTitle'),
                  mobileIcon: '/assets/icons/more/more_top.png',
                  desktopIcon: '/assets/icons/more_top.png',
                },
                {
                  id: 'signals',
                  label: t('signalsTitle'),
                  mobileIcon: '/assets/icons/more/more_signals.png',
                  desktopIcon: '/assets/icons/more_signals.png',
                },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (item.id === 'analytics') onOpenAnalytics();
                    else if (item.id === 'top') setSubMode('leaderboard');
                    else if (item.id === 'signals') setSubMode('signals');
                  }}
                  className="mob-press w-full h-[50px] md:h-[56px] px-[16px] md:px-4 rounded-[6px] bg-[#282A38] md:bg-[#282D3E] hover:bg-[#313445] md:hover:bg-[#31384D] transition-colors flex items-center justify-between cursor-pointer group"
                >
                  <div className="flex items-center gap-[9px]">
                    <img
                      src={item.mobileIcon}
                      alt={item.label}
                      className="w-[21px] h-[21px] md:hidden object-contain shrink-0"
                      draggable={false}
                    />
                    <img
                      src={item.desktopIcon}
                      alt={item.label}
                      className="hidden md:block w-[32px] h-[20px] object-contain shrink-0"
                      draggable={false}
                    />
                    <span className="text-[14.2px] md:text-[12.8px] font-bold text-white">
                      {item.label}
                    </span>
                  </div>
                  <ChevronRight className="w-[15px] h-[15px] md:w-4 md:h-4 text-[#C8CDD8] md:text-[#8E96B0] group-hover:text-white transition-colors shrink-0" />
                </button>
              ))}
            </div>

            {/* Mobile Extra Links + Settings/Logout + Install App / Join Us matching reference */}
            <div className="flex md:hidden flex-col mt-[4px]">
              {(
                [
                  [t('deposit'), onOpenDeposit],
                  [t('withdrawal'), onOpenWithdrawal],
                  [t('payments'), onOpenPayments],
                  [t('trades'), onOpenTrades],
                ] as const
              ).map(([label, handler]) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => handler?.()}
                  className="mob-press w-full text-left px-[16px] h-[37px] flex items-center text-[14.8px] font-[435] text-white hover:bg-[#282A38]/55 rounded-[5px] transition-colors cursor-pointer"
                >
                  {label}
                </button>
              ))}

              <div className="border-t border-[#333642] mt-[5px]" />

              <div className="flex items-center justify-between px-[16px] py-[15px]">
                <button
                  type="button"
                  onClick={() => onOpenSettings?.()}
                  className="mob-press flex items-center gap-2 text-[#026FD3] hover:text-[#2B99FF] text-[12.75px] font-normal cursor-pointer transition-colors"
                >
                  <img
                    src="/assets/icons/more/more_settings.png"
                    alt=""
                    aria-hidden="true"
                    className="w-[17px] h-[17px] object-contain shrink-0"
                    draggable={false}
                  />
                  <span>{t('settingsTitle')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenLogout?.()}
                  className="mob-press flex items-center gap-1.5 text-[#DB4635] hover:text-[#EB5F4E] text-[12.75px] font-normal cursor-pointer transition-colors"
                >
                  <img
                    src="/assets/icons/more/more_logout.png"
                    alt=""
                    aria-hidden="true"
                    className="w-[13.6px] h-[13.6px] object-contain shrink-0"
                    draggable={false}
                  />
                  <span>{t('logout')}</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-[16px]">
                <button
                  type="button"
                  onClick={handleInstallAppClick}
                  className="mob-press-strong h-[36px] px-3 rounded-[5px] bg-[#162F4E] hover:bg-[#1C3B62] transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <img
                    src="/assets/icons/more/more_android.png"
                    alt=""
                    aria-hidden="true"
                    className="w-[18px] h-[18px] object-contain shrink-0"
                    draggable={false}
                  />
                  <span className="text-[13.5px] font-bold text-white whitespace-nowrap">
                    Install App
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenJoinUs?.()}
                  className="mob-press-strong h-[36px] px-3 rounded-[5px] bg-[#162F4E] hover:bg-[#1C3B62] transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <img
                    src="/assets/icons/more/more_join_us.png"
                    alt=""
                    aria-hidden="true"
                    className="w-[18px] h-[18px] object-contain shrink-0"
                    draggable={false}
                  />
                  <span className="text-[13.5px] font-bold text-white whitespace-nowrap">
                    Join Us
                  </span>
                </button>
              </div>

              {installNotice && (
                <div className="mob-fade-pop mt-3 px-3 py-2 rounded-[6px] bg-[#282A38] border border-[#333642] text-[12px] text-[#D8DFEE] text-center">
                  {installNotice}
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* TOP -> LEADER BOARD OF THE DAY */}
      {subMode === 'leaderboard' && (
        <>
          <div
            key="lb-view"
            className="mob-more-slide-fade flex flex-col flex-1 min-h-0 overflow-hidden"
          >
          {/* Header matching IMG_0555 on mobile & compact 280px panel on desktop */}
          <div className="px-[10px] md:px-3.5 pt-[18px] pb-[15px] md:pt-3 md:pb-2 flex items-start justify-between shrink-0">
            <div className="flex items-start gap-2.5 md:gap-2">
              <button
                type="button"
                onClick={() => {
                  setInspectedTrader(null);
                  setShowRatingInfo(false);
                  setSubMode('menu');
                }}
                aria-label="Back to More"
                className="mob-press mt-0.5 md:mt-1 w-[24px] h-[24px] md:w-auto md:h-auto rounded-full bg-[#2A2E3E] md:bg-transparent hover:bg-[#34394D] md:hover:bg-transparent text-[#D7DCE8] md:text-[#8E96B0] hover:text-white flex items-center justify-center cursor-pointer transition-colors shrink-0"
              >
                <ChevronLeft className="w-[15px] h-[15px] stroke-[2.2]" />
              </button>
              <div>
                <h2 className="text-[21px] md:text-[17px] font-bold text-white leading-[1.12] md:leading-[1.15]">
                  {t('leaderboardTitle')}
                </h2>
                <div className="text-[12.5px] md:text-[10.5px] font-semibold md:font-medium text-[#6F768C] md:text-[#7D859F] leading-tight mt-[4px] md:mt-0.5">
                  {t('ofTheDay')}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Leader Board"
              className="mob-press text-[#7D859F] hover:text-white cursor-pointer p-1 -mr-1 md:p-0 md:mr-0 mt-0.5 md:mt-1 transition-colors"
            >
              <X className="w-[19px] h-[19px] md:w-[14px] md:h-[14px] stroke-[1.8]" />
            </button>
          </div>

          {/* Current User Summary Card + How does this rating work? */}
          <div className="px-[10px] md:px-3.5 pb-[16px] md:pb-2 shrink-0">
            <div
              onMouseEnter={() => {
                const meInList = rankedList.find((r) => r.isCurrentUser);
                setInspectedTrader(
                  meInList ?? {
                    rank: userRank ?? 0,
                    name: userDisplayName,
                    country: userDisplayCountry,
                    flagIcon: getLeaderboardFlagIcon(userDisplayCountry),
                    avatarIcon: userDisplayAvatar,
                    profit: userDisplayProfit,
                    tradesCount: userLiveStats.tradesCount,
                    profitableTrades: userLiveStats.profitableTrades,
                    avgProfit: userLiveStats.avgProfit,
                    minTrade: userLiveStats.minTrade,
                    maxTrade: userLiveStats.maxTrade,
                    isCurrentUser: true,
                  }
                );
              }}
              onMouseLeave={() => setInspectedTrader(null)}
              className="rounded-[6px] bg-[#262936] md:bg-[#282A38] hover:bg-[#2E3141] px-[14px] md:px-3 py-0 md:py-2.5 cursor-pointer transition-colors"
            >
              <div className="h-[38px] md:h-auto flex items-center justify-between gap-2 md:pb-2 border-b border-[#383C4C] md:border-[#3D404E] relative">
                <div className="flex items-center gap-2.5 md:gap-2 min-w-0">
                  <img
                    src={getLeaderboardFlagIcon(userDisplayCountry)}
                    alt={userDisplayCountry}
                    className="w-[21px] h-[21px] md:w-[16px] md:h-[16px] rounded-full object-cover shrink-0"
                  />
                  <span className="text-[12.6px] md:text-[10.4px] font-normal text-[#F2F4F8] md:text-[#EBEEF5] truncate md:whitespace-normal md:break-words leading-tight">
                    {userDisplayName}
                  </span>
                </div>
                <span
                  className={`font-['Roboto',sans-serif] text-[13.8px] md:text-[11px] font-bold tabular-nums tracking-[0.01em] whitespace-nowrap shrink-0 ${
                    userDisplayProfit < 0 ? 'text-[#EC5543]' : 'text-[#0FAF59]'
                  }`}
                >
                  {fmtMoney(userDisplayProfit)}
                </span>
              </div>
              <div className="h-[32px] md:h-auto md:pt-2 flex items-center justify-start">
                <div className="flex items-baseline">
                  <span className="text-[10.8px] md:text-[5.25px] text-[#8D94A8] md:text-[#8E96B0] font-semibold md:font-medium">
                    Your position:
                  </span>
                  <span className="font-['Roboto',sans-serif] text-[11.2px] md:text-[8.4px] font-bold text-white tabular-nums ml-2 md:ml-1.5">
                    {formatLeaderboardPosition(userRank)}
                  </span>
                </div>
              </div>
            </div>

            {/* How does this rating work? */}
            <button
              type="button"
              onClick={() => setShowRatingInfo((v) => !v)}
              className="mob-press mt-[6px] md:mt-2 w-full h-[40px] md:h-[36px] rounded-[6px] md:rounded-[5px] bg-[#19273E] hover:bg-[#1E3150] flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <img
                src="/assets/icons/more/lb_gift_box.png"
                alt="Rating Info"
                className="w-[20px] h-[19px] md:w-[16px] md:h-[15px] object-contain"
              />
              <span className="text-[13px] md:text-[11px] font-bold text-[#0095FF]">
                How does this rating work?
              </span>
            </button>

            {/* Desktop inline info box */}
            {showRatingInfo && (
              <div className="hidden md:block mt-2 p-2.5 rounded-[5px] bg-[#19273E] text-[10px] text-[#B6BED4] leading-relaxed">
                Leaderboard ranks top 20 daily traders by Live Balance net profit only and
                refreshes automatically every morning at 06:00 AM. Losses subtract from your daily
                profit, and Demo Account trades never count.
              </div>
            )}
          </div>

          {/* Leaderboard Top 20 Rows — rankings 1–9 cleanly visible above bottom nav matching IMG_0555 */}
          <div
            onMouseLeave={() => setInspectedTrader(null)}
            className="flex-1 min-h-0 overflow-y-auto dark-scroll px-[10px] md:px-3 md:pr-1.5 pb-1 md:pb-3"
          >
            {rankedList.map((tr) => {
              const isHighlighted = liveInspectedTrader?.name === tr.name || tr.isCurrentUser;
              return (
                <div
                  key={tr.isCurrentUser ? '__current_user__' : `${tr.name}-${tr.country}`}
                  onMouseEnter={() => setInspectedTrader(tr)}
                  onMouseLeave={() => setInspectedTrader(null)}
                  className={`w-full h-[45px] min-h-[45px] md:h-auto md:min-h-0 md:py-1.5 px-[2px] md:px-1.5 md:rounded-[5px] border-b border-[#2A2E3D] md:border-[#262938] flex items-center justify-between gap-2 md:gap-1.5 text-left transition-colors md:cursor-pointer ${
                    isHighlighted
                      ? 'bg-[#262936] md:bg-[#2B3040] md:border-b-transparent'
                      : 'bg-[#1C1F2D] md:hover:bg-[#2B3040]'
                  }`}
                >
                  <div className="flex items-center gap-[6px] md:gap-[5px] min-w-0 flex-1">
                    {/* Rank Medal / Number */}
                    <div className="w-[17px] md:w-[14px] flex items-center justify-center shrink-0">
                      {tr.rank === 1 ? (
                        <img
                          src="/assets/icons/more/lb_medal_1_clean.png"
                          alt="#1"
                          className="w-[16px] h-[16px] md:w-[13.5px] md:h-[13.5px] object-contain"
                        />
                      ) : tr.rank === 2 ? (
                        <img
                          src="/assets/icons/more/lb_medal_2_clean.png"
                          alt="#2"
                          className="w-[16px] h-[16px] md:w-[13.5px] md:h-[13.5px] object-contain"
                        />
                      ) : tr.rank === 3 ? (
                        <img
                          src="/assets/icons/more/lb_medal_3_clean.png"
                          alt="#3"
                          className="w-[16px] h-[16px] md:w-[13.5px] md:h-[13.5px] object-contain"
                        />
                      ) : (
                        <span className="font-['Roboto',sans-serif] text-[12px] md:text-[9.5px] font-medium md:font-semibold text-[#7A8197] md:text-[#7D859F] tabular-nums">
                          {tr.rank}
                        </span>
                      )}
                    </div>

                    {/* Overlapping Country Flag + Avatar (-20% size, tight spacing) */}
                    <div className="flex items-center shrink-0 -space-x-[6px] md:-space-x-[5px]">
                      <img
                        src={tr.flagIcon}
                        alt={tr.country}
                        className="w-[15.2px] h-[15.2px] md:w-[12px] md:h-[12px] rounded-full object-cover border border-[#1C1F2D] z-10"
                      />
                      <img
                        src={tr.avatarIcon}
                        alt={tr.name}
                        className="w-[16px] h-[16px] md:w-[13.6px] md:h-[13.6px] rounded-full object-cover border border-[#1C1F2D]"
                      />
                    </div>

                    <span
                      className={`font-[system-ui,-apple-system,'Segoe_UI',Arial,sans-serif] text-[12.2px] md:text-[9.6px] font-normal tracking-normal leading-[1.2] truncate md:whitespace-normal md:break-words min-w-0 ${
                        tr.isCurrentUser ? 'text-[#3DB1FF]' : 'text-[#F0F2F7] md:text-[#EBEEF5]'
                      }`}
                    >
                      {tr.name}
                    </span>
                  </div>

                  <span
                    className={`font-['Roboto',sans-serif] text-[12.4px] md:text-[10.6px] font-bold tabular-nums tracking-[0.01em] whitespace-nowrap shrink-0 ${
                      tr.profit < 0 ? 'text-[#EC5543]' : 'text-[#0FAF59]'
                    }`}
                  >
                    {tr.profit >= 30000 ? `${fmtMoney(30000)}+` : tr.profitDisplay ?? fmtMoney(tr.profit)}
                  </span>
                </div>
              );
            })}
          </div>
          </div>

          {/* Mobile Full-Screen "Top / How does it work?" Overlay matching Screenshot 2 */}
          {showRatingInfo && (
            <div className="md:hidden fixed inset-0 z-[70] bg-[#2C303F] mob-more-slide-fade flex flex-col px-4 pt-5 pb-6 overflow-y-auto select-none">
              <button
                type="button"
                onClick={() => setShowRatingInfo(false)}
                aria-label="Close rating info"
                className="mob-press absolute top-4 right-4 p-1 text-[#8E96AB] hover:text-white cursor-pointer transition-colors"
              >
                <X className="w-[22px] h-[22px] stroke-[1.9]" />
              </button>

              <div className="flex items-center gap-4 pr-8">
                <div className="w-[56px] h-[56px] rounded-[10px] bg-[#3E4354] flex items-center justify-center shrink-0">
                  <img
                    src="/assets/icons/more/lb_gift_box.png"
                    alt="Top"
                    className="w-[34px] h-[32px] object-contain"
                  />
                </div>
                <div className="min-w-0">
                  <div className="text-[14.5px] font-medium text-[#8B92A6] leading-tight">
                    Top
                  </div>
                  <h2 className="text-[24px] font-bold text-white leading-[1.15] mt-1">
                    How does it work?
                  </h2>
                </div>
              </div>

              <div className="mt-5 rounded-[10px] border border-dashed border-[#494F64] px-4 py-4">
                <p className="text-[14.5px] text-[#9EA6BA] leading-[1.45]">
                  All traders on our platform participate in this rating. Main features of the rating:
                </p>
                <ul className="mt-4 space-y-3.5 text-[14.5px] text-[#E6E9F2] leading-[1.4]">
                  <li className="flex items-start gap-3">
                    <span className="w-[6px] h-[6px] rounded-full bg-[#0088F0] shrink-0 mt-[8px]" />
                    <span>Calculated every day, from 00:00 UTC to 23:59 UTC</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="w-[6px] h-[6px] rounded-full bg-[#0088F0] shrink-0 mt-[8px]" />
                    <span>Participants can only be those who trade in live mode</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="w-[6px] h-[6px] rounded-full bg-[#0088F0] shrink-0 mt-[8px]" />
                    <span>Your position depends on the amount of earned money</span>
                  </li>
                </ul>
              </div>

              <div className="mt-6">
                <h3 className="text-[16px] font-bold text-white">
                  My rating in the Leader Board
                </h3>

                <div className="mt-6 h-[18px] w-full rounded-full bg-[#44495A] overflow-hidden">
                  {userDisplayProfit > 0 && (
                    <div
                      className="h-full rounded-full bg-[#0FAF59] transition-all duration-300"
                      style={{
                        width: `${Math.min(
                          100,
                          Math.max(
                            4,
                            (userDisplayProfit /
                              Math.max(30000, rankedList[0]?.profit || 30000)) *
                              100
                          )
                        )}%`,
                      }}
                    />
                  )}
                </div>

                <div className="mt-5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={getLeaderboardFlagIcon(userDisplayCountry)}
                      alt={userDisplayCountry}
                      className="w-[18px] h-[18px] rounded-full object-cover shrink-0"
                    />
                    <span className="text-[14px] text-[#DCE0EC] tabular-nums truncate">
                      {accountId}
                    </span>
                  </div>
                  <div className="text-[13.5px] whitespace-nowrap shrink-0 tabular-nums">
                    <span className="text-[#8B92A6]">Your position:</span>
                    <span className="text-[#DCE0EC] font-medium ml-1">
                      {formatLeaderboardPosition(userRank)}
                    </span>
                    <span className="mx-1.5 text-[#8B92A6]">•</span>
                    <span className="font-['Roboto',sans-serif] text-[#DCE0EC] font-bold">
                      {fmtMoney(userDisplayProfit)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Floating Trader Detail Popover — Desktop (PC) Hover Only, Auto-Hides on Mouse Leave */}
          {liveInspectedTrader && (
            <div className="hidden md:block pointer-events-none absolute left-[calc(100%+12px)] top-[165px] w-[272px] bg-[#282D3E] border border-[#363D54] rounded-[8px] p-4 shadow-2xl z-50">
              <div className="flex items-center gap-3 pb-3.5 border-b border-[#343B50]">
                <img
                  src={liveInspectedTrader.avatarIcon}
                  alt={liveInspectedTrader.name}
                  className="w-[38px] h-[38px] rounded-full object-cover border border-[#444C66] shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-[11px] text-[#8E96B0]">{liveInspectedTrader.country}</div>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span className="text-[14px] font-extrabold text-white truncate">
                      {liveInspectedTrader.name}
                    </span>
                    <img
                      src="/assets/icons/more/lb_diamond.png"
                      alt="VIP"
                      className="w-[15px] h-[13px] object-contain shrink-0"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-x-4 gap-y-3.5 pt-3.5">
                <div>
                  <div className="font-['Roboto',sans-serif] text-[14.5px] font-bold text-white tabular-nums">
                    {liveInspectedTrader.tradesCount}
                  </div>
                  <div className="text-[11px] text-[#7D859F] mt-0.5">Trades count</div>
                </div>
                <div>
                  <div className="font-['Roboto',sans-serif] text-[14.5px] font-bold text-white tabular-nums">
                    {liveInspectedTrader.profitableTrades}
                  </div>
                  <div className="text-[11px] text-[#7D859F] mt-0.5">Profitable trades</div>
                </div>
                <div>
                  <div
                    className={`font-['Roboto',sans-serif] text-[14.5px] font-bold tabular-nums ${
                      liveInspectedTrader.profit < 0 ? 'text-[#EC5543]' : 'text-[#0FAF59]'
                    }`}
                  >
                    {liveInspectedTrader.profit >= 30000
                      ? `${fmtMoney(30000)}+`
                      : liveInspectedTrader.profitDisplay ?? fmtMoney(liveInspectedTrader.profit)}
                  </div>
                  <div className="text-[11px] text-[#7D859F] mt-0.5">Trades profit</div>
                </div>
                <div>
                  <div
                    className={`font-['Roboto',sans-serif] text-[14.5px] font-bold tabular-nums ${
                      liveInspectedTrader.avgProfit < 0 ? 'text-[#EC5543]' : 'text-white'
                    }`}
                  >
                    {fmtMoney(liveInspectedTrader.avgProfit)}
                  </div>
                  <div className="text-[11px] text-[#7D859F] mt-0.5">Average profit</div>
                </div>
                <div>
                  <div className="font-['Roboto',sans-serif] text-[14.5px] font-bold text-white tabular-nums">
                    {fmtMoney(liveInspectedTrader.minTrade)}
                  </div>
                  <div className="text-[11px] text-[#7D859F] mt-0.5">Min trade amount</div>
                </div>
                <div>
                  <div className="font-['Roboto',sans-serif] text-[14.5px] font-bold text-white tabular-nums">
                    {fmtMoney(liveInspectedTrader.maxTrade)}
                  </div>
                  <div className="text-[11px] text-[#7D859F] mt-0.5">Max trade amount</div>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* SIGNALS PAGES — ADVANCE CHARTS & VIP INDICATORS */}
      {(subMode === 'signals' ||
        subMode === 'signals_advance_charts' ||
        subMode === 'signals_vip_indicators') && (
        <>
          {/* Shared Header */}
          <div className="px-3.5 md:px-4 pt-[clamp(10px,1.7svh,14px)] md:pt-3.5 pb-[clamp(8px,1.3svh,12px)] md:pb-3 flex items-center justify-between border-b border-[#2A3042] shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() =>
                  setSubMode(subMode === 'signals' ? 'menu' : 'signals')
                }
                aria-label={subMode === 'signals' ? 'Back to More' : 'Back to Signals'}
                className="text-[#D7DCE8] md:text-[#8E96B0] hover:text-white cursor-pointer p-0.5 md:p-0 shrink-0"
              >
                <ArrowLeft className="w-[18px] h-[18px] md:w-4 md:h-4" />
              </button>
              <h2 className="text-[20px] md:text-[16px] font-bold text-white leading-tight truncate">
                {subMode === 'signals_advance_charts'
                  ? 'Advance Charts'
                  : subMode === 'signals_vip_indicators'
                  ? 'VIP Indicators'
                  : t('signalsTitle')}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Signals"
              className="text-[#7D859F] hover:text-white cursor-pointer p-1 -mr-1 md:p-0 md:mr-0 shrink-0"
            >
              <X className="w-[20px] h-[20px] md:w-4 md:h-4 stroke-[1.8]" />
            </button>
          </div>

          {/* 1. Signals Main Menu */}
          {subMode === 'signals' && (() => {
            const hasAdvChartsAccess = canAccessAdvancedCharts ?? canAccessVipTools;
            const hasVipIndAccess = canAccessVipIndicators ?? canAccessVipTools;
            return (
            <div className="flex-1 min-h-0 overflow-y-auto dark-scroll px-4 py-5 flex flex-col gap-3">
              <button
                type="button"
                onClick={() => {
                  if (hasAdvChartsAccess) {
                    onOpenAdvancedCharts?.();
                  } else {
                    setSubMode('signals_advance_charts');
                  }
                }}
                className="group w-full min-h-[76px] px-4 py-3.5 rounded-[10px] bg-[#24293B] border border-[#343B52] hover:bg-[#2A3147] hover:border-[#0095FF]/70 flex items-center justify-between gap-3 transition-all text-left cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <GlossyNeonIcon variant="advanceCharts" size={44} />
                  <div className="min-w-0">
                    <div className="text-[13.5px] font-extrabold text-white tracking-[0.03em] truncate">
                      ADVANCE CHARTS
                    </div>
                    {!hasAdvChartsAccess && (
                      <div className="text-[11px] text-[#8E96B0] truncate mt-0.5">
                        2 candles ahead &bull; Min $500
                      </div>
                    )}
                  </div>
                </div>
                {hasAdvChartsAccess ? (
                  <ArrowRight className="w-4 h-4 text-[#7D859F] group-hover:text-[#7AC7FF] transition-colors shrink-0" />
                ) : (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Lock className="w-3.5 h-3.5 text-[#7D859F]" />
                    <ArrowRight className="w-4 h-4 text-[#7D859F] group-hover:text-[#7AC7FF] transition-colors" />
                  </div>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  if (hasVipIndAccess) {
                    onOpenVipIndicators?.();
                  } else {
                    setSubMode('signals_vip_indicators');
                  }
                }}
                className="group w-full min-h-[76px] px-4 py-3.5 rounded-[10px] bg-[#24293B] border border-[#343B52] hover:bg-[#2A3147] hover:border-[#0FAF59]/70 flex items-center justify-between gap-3 transition-all text-left cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <GlossyNeonIcon variant="vipIndicators" size={44} />
                  <div className="min-w-0">
                    <div className="text-[13.5px] font-extrabold text-white tracking-[0.03em] truncate">
                      VIP INDICATORS
                    </div>
                    {!hasVipIndAccess && (
                      <div className="text-[11px] text-[#8E96B0] truncate mt-0.5">
                        BUY / SELL signals &bull; Min $300
                      </div>
                    )}
                  </div>
                </div>
                {hasVipIndAccess ? (
                  <ArrowRight className="w-4 h-4 text-[#7D859F] group-hover:text-[#2CE07F] transition-colors shrink-0" />
                ) : (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Lock className="w-3.5 h-3.5 text-[#7D859F]" />
                    <ArrowRight className="w-4 h-4 text-[#7D859F] group-hover:text-[#2CE07F] transition-colors" />
                  </div>
                )}
              </button>

              <div
                role="alert"
                className="mt-2 w-full px-[18px] py-[20px] rounded-[5px] border border-[#743D3F] bg-[#382C37] flex items-start gap-[14px]"
              >
                <span
                  aria-hidden="true"
                  className="w-[28px] h-[28px] mt-[2px] rounded-full bg-[#FF6251] text-white flex items-center justify-center shrink-0 text-[16px] font-extrabold leading-none select-none"
                >
                  !
                </span>
                <div className="flex flex-col items-start min-w-0">
                  <p className="text-[13.5px] font-medium text-white leading-[1.48]">
                    To get free access to VIP Indicators and Advance Charts facilities, please
                    make a deposit first. After your deposit is verified, our team will activate
                    access for your account from VIP Access.
                  </p>
                  <button
                    type="button"
                    onClick={() => onOpenDeposit?.()}
                    className="mt-[12px] text-[14px] font-bold text-[#0FAF59] hover:text-[#16C667] leading-tight transition-colors cursor-pointer text-left"
                  >
                    Make a deposit
                  </button>
                </div>
              </div>

              {/* Live Chat + Soft Glowing Telegram Logo right under the red Make Deposit box */}
              <div className="mt-1 pt-2 px-1 overflow-visible flex items-center justify-end gap-3">
                <div className="qx-live-chat-nudge-120 flex items-center gap-1.5 pointer-events-none select-none">
                  <img
                    src="/assets/aistudio/5d4934c5cf824ede17dd91b5ee9ce382__1__7afb9c35.jpg"
                    alt=""
                    aria-hidden="true"
                    className="w-[22px] h-[22px] object-contain shrink-0 mix-blend-screen rounded-[4px]"
                    draggable={false}
                  />
                  <span className="text-[12px] font-semibold tracking-[0.02em] text-white whitespace-nowrap">
                    Live Chat
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 text-white shrink-0" />
                </div>

                <a
                  href="https://t.me/qxpro_info"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Live Chat on Telegram"
                  className="relative w-[40px] h-[40px] rounded-full flex items-center justify-center shrink-0 group cursor-pointer"
                >
                  <span
                    aria-hidden="true"
                    className="qx-telegram-glow-120 absolute -inset-1.5 rounded-full bg-[#229ED9]/35 blur-[7px] pointer-events-none"
                  />
                  <span className="relative w-[40px] h-[40px] rounded-full bg-[#229ED9] group-hover:bg-[#29B0EE] flex items-center justify-center shadow-[0_0_12px_rgba(34,158,217,0.38)] transition-colors">
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      aria-hidden="true"
                      className="w-[22px] h-[22px] -translate-x-[1px]"
                    >
                      <path
                        d="M21.2 4.6 3.5 11.4c-1.2.5-1.2 1.2-.2 1.5l4.5 1.4 10.5-6.6c.5-.3 1-.1.6.2l-8.5 7.7-.3 4.7c.5 0 .7-.2 1-.5l2.2-2.1 4.6 3.4c.8.5 1.4.2 1.6-.8l3-14.1c.3-1.2-.4-1.8-1.3-1.6Z"
                        fill="#FFFFFF"
                      />
                    </svg>
                  </span>
                </a>
              </div>
            </div>
            );
          })()}

          {/* 2. Normal User Promo Page: Advance Charts (2 Candles Ahead • Min $500 Deposit) */}
          {subMode === 'signals_advance_charts' && (
            <div className="flex-1 min-h-0 overflow-y-auto dark-scroll px-4 py-4 flex flex-col gap-3.5">
              {/* Larger Live Animated 2-Candle Ahead Preview */}
              <div className="relative rounded-[12px] bg-[#111622] border border-[#0095FF]/40 p-3.5 overflow-hidden shadow-[0_10px_28px_rgba(0,118,255,0.16)]">
                <div className="flex items-center justify-between mb-3">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.06em] text-[#7AC7FF]">
                    <span className="w-[7px] h-[7px] rounded-full bg-[#0095FF] animate-pulse shadow-[0_0_8px_#0095FF]" />
                    2 Candles Ahead Live
                  </span>
                  <span className="px-2 py-[2px] rounded-[4px] bg-[#0095FF]/15 border border-[#0095FF]/40 text-[9.5px] font-extrabold text-[#9BD6FF] uppercase tracking-[0.05em]">
                    Live Feed
                  </span>
                </div>

                <div className="relative h-[196px] rounded-[9px] bg-[#161C2B] border border-[#28334C] overflow-hidden flex items-end pl-3 pr-11 pb-4 pt-7 gap-2">
                  {/* Subtle scan beam across advance zone */}
                  <div
                    aria-hidden="true"
                    className="qx-adv-scan-sweep absolute inset-y-0 w-[68px] bg-gradient-to-r from-transparent via-[#0095FF]/22 to-transparent pointer-events-none"
                  />

                  {/* Subtle horizontal price grid + right-side labels */}
                  {[
                    { top: '18%', label: '1.0846' },
                    { top: '40%', label: '1.0844' },
                    { top: '62%', label: '1.0842' },
                    { top: '84%', label: '1.0840' },
                  ].map((g) => (
                    <div
                      key={g.label}
                      aria-hidden="true"
                      className="absolute inset-x-0 border-t border-white/[0.06] flex justify-end items-start pointer-events-none"
                      style={{ top: g.top }}
                    >
                      <span className="text-[8.5px] font-mono-num text-[#6E7A96] pr-1.5 -mt-2 bg-[#161C2B]/80 px-0.5 rounded">
                        {g.label}
                      </span>
                    </div>
                  ))}

                  {/* Soft shaded zone behind the 2 advance projection candles */}
                  <div
                    aria-hidden="true"
                    className="absolute top-0 bottom-0 right-10 w-[86px] bg-gradient-to-l from-[#0095FF]/12 via-[#0095FF]/08 to-transparent pointer-events-none"
                  />

                  {/* Past / Current Market Candles (realistic staggered chart heights) */}
                  <div className="flex items-end gap-2 flex-1 h-full relative z-10">
                    {[
                      { bodyB: 16, bodyH: 22, wickB: 10, wickH: 36, up: true },
                      { bodyB: 24, bodyH: 18, wickB: 18, wickH: 30, up: false },
                      { bodyB: 28, bodyH: 28, wickB: 20, wickH: 42, up: true },
                      { bodyB: 42, bodyH: 16, wickB: 36, wickH: 30, up: false },
                      { bodyB: 40, bodyH: 26, wickB: 32, wickH: 40, up: true },
                    ].map((c, idx) => (
                      <div key={idx} className="relative flex-1 h-full">
                        <div
                          className={`absolute left-1/2 -translate-x-1/2 w-[2px] rounded-full ${
                            c.up ? 'bg-[#0FAF59]/80' : 'bg-[#EC5543]/80'
                          }`}
                          style={{ bottom: `${c.wickB}%`, height: `${c.wickH}%` }}
                        />
                        <div
                          className={`absolute left-1/2 -translate-x-1/2 w-full max-w-[14px] rounded-[2.5px] ${
                            c.up ? 'bg-[#0FAF59]' : 'bg-[#EC5543]'
                          }`}
                          style={{ bottom: `${c.bodyB}%`, height: `${c.bodyH}%` }}
                        />
                      </div>
                    ))}
                  </div>

                  {/* LIVE Divider */}
                  <div className="relative h-full flex flex-col items-center justify-between px-0.5 z-20 shrink-0">
                    <span className="px-1.5 py-[2px] rounded-[3px] bg-[#0095FF]/25 border border-[#0095FF]/65 text-[8px] font-extrabold tracking-[0.06em] text-[#9BD6FF] -mt-5 uppercase">
                      Now
                    </span>
                    <div className="flex-1 border-l-[1.5px] border-dashed border-[#38A8FF]/85 my-1" />
                  </div>

                  {/* 2 Larger Animated Advance Projection Candles */}
                  <div className="flex items-end gap-2.5 w-[72px] h-full relative z-20 shrink-0">
                    <div className="qx-adv-candle-1 relative flex-1 h-full">
                      <span className="absolute left-1/2 -translate-x-1/2 bottom-[80%] text-[9.5px] font-extrabold text-[#7AC7FF] whitespace-nowrap">
                        +1
                      </span>
                      <div
                        className="absolute left-1/2 -translate-x-1/2 w-[2px] bg-[#5CC0FF] rounded-full"
                        style={{ bottom: '46%', height: '32%' }}
                      />
                      <div
                        className="absolute left-1/2 -translate-x-1/2 w-[16px] rounded-[3px] bg-[#0FAF59] border border-[#7AC7FF] shadow-[0_0_16px_rgba(0,149,255,0.58)]"
                        style={{ bottom: '52%', height: '22%' }}
                      />
                    </div>
                    <div className="qx-adv-candle-2 relative flex-1 h-full">
                      <span className="absolute left-1/2 -translate-x-1/2 bottom-[93%] text-[9.5px] font-extrabold text-[#7AC7FF] whitespace-nowrap">
                        +2
                      </span>
                      <div
                        className="absolute left-1/2 -translate-x-1/2 w-[2px] bg-[#7AD6FF] rounded-full"
                        style={{ bottom: '56%', height: '34%' }}
                      />
                      <div
                        className="absolute left-1/2 -translate-x-1/2 w-[16px] rounded-[3px] bg-[#16C96A] border border-[#9BE0FF] shadow-[0_0_20px_rgba(22,201,106,0.62)]"
                        style={{ bottom: '62%', height: '24%' }}
                      />
                    </div>
                  </div>

                  {/* Subtle horizontal live price tracker dot */}
                  <div
                    aria-hidden="true"
                    className="absolute inset-x-0 border-t border-dotted border-[#2CE07F]/55 pointer-events-none z-10"
                    style={{ bottom: '66%' }}
                  >
                    <span className="absolute right-1 -top-[9px] px-1 py-[1px] rounded-[3px] bg-[#0FAF59] text-white text-[8px] font-extrabold font-mono-num">
                      1.0845
                    </span>
                  </div>
                </div>

                <div className="mt-2.5 flex items-center justify-between text-[10px] font-bold text-[#8E96B0]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-[2px] bg-[#0FAF59]" />
                    Live Candles
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[#7AC7FF]">
                    <span className="w-2 h-2 rounded-[2px] bg-[#16C96A] ring-1 ring-[#7AC7FF]" />
                    Advance Preview (+1 / +2)
                  </span>
                </div>
              </div>

              {/* Description & Key Highlights */}
              <div className="rounded-[10px] bg-[#24293B] border border-[#343B52] p-3.5 flex flex-col gap-2.5">
                <h3 className="text-[14px] font-extrabold text-white leading-snug">
                  See 2 Candles Ahead of the Live Market
                </h3>
                <p className="text-[12px] text-[#B6BED4] leading-[1.5]">
                  Advance Charts runs 2 candles ahead of the standard live chart so you can
                  preview upcoming price direction and plan every trade with stronger timing.
                </p>
                <div className="pt-1 flex flex-col gap-1.5 text-[11.5px] text-[#DCE1EE]">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#0095FF] shrink-0" />
                    <span>Real-time 2-candle advance movement</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#0095FF] shrink-0" />
                    <span>Early trend &amp; reversal structure preview</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#0095FF] shrink-0" />
                    <span>Works seamlessly while trading on live pairs</span>
                  </div>
                </div>
              </div>

              {/* Minimum $500 Deposit Unlock Notice & CTA */}
              <div
                role="alert"
                className="w-full px-[16px] py-[16px] rounded-[5px] border border-[#743D3F] bg-[#382C37] flex items-start gap-[12px]"
              >
                <span
                  aria-hidden="true"
                  className="w-[24px] h-[24px] mt-[2px] rounded-full bg-[#FF6251] text-white flex items-center justify-center shrink-0 text-[14px] font-extrabold leading-none select-none"
                >
                  !
                </span>
                <div className="flex flex-col items-start min-w-0">
                  <div className="text-[12.5px] font-extrabold text-white mb-1">
                    Minimum Deposit: $500
                  </div>
                  <p className="text-[12px] font-medium text-[#EFE6EA] leading-[1.48]">
                    Deposit a minimum of $500 to qualify for free Advance Charts access. Access
                    is not turned on automatically — once your deposit is verified, our team will
                    activate it manually from VIP Access.
                  </p>
                  <button
                    type="button"
                    onClick={() => onOpenDeposit?.()}
                    className="mt-3 w-full h-[40px] rounded-[6px] bg-[#0FAF59] hover:bg-[#13C264] text-white text-[13px] font-extrabold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <span>Make a deposit</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Live Chat + Telegram Logo right below the deposit notice */}
              <div className="mt-1 pt-2 px-1 overflow-visible flex items-center justify-end gap-3">
                <div className="qx-live-chat-nudge-120 flex items-center gap-1.5 pointer-events-none select-none">
                  <img
                    src="/assets/aistudio/5d4934c5cf824ede17dd91b5ee9ce382__1__7afb9c35.jpg"
                    alt=""
                    aria-hidden="true"
                    className="w-[22px] h-[22px] object-contain shrink-0 mix-blend-screen rounded-[4px]"
                    draggable={false}
                  />
                  <span className="text-[12px] font-semibold tracking-[0.02em] text-white whitespace-nowrap">
                    Live Chat
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 text-white shrink-0" />
                </div>
                <a
                  href="https://t.me/qxpro_info"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Live Chat on Telegram"
                  className="relative w-[40px] h-[40px] rounded-full flex items-center justify-center shrink-0 group cursor-pointer"
                >
                  <span
                    aria-hidden="true"
                    className="qx-telegram-glow-120 absolute -inset-1.5 rounded-full bg-[#229ED9]/35 blur-[7px] pointer-events-none"
                  />
                  <span className="relative w-[40px] h-[40px] rounded-full bg-[#229ED9] group-hover:bg-[#29B0EE] flex items-center justify-center shadow-[0_0_12px_rgba(34,158,217,0.38)] transition-colors">
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      aria-hidden="true"
                      className="w-[22px] h-[22px] -translate-x-[1px]"
                    >
                      <path
                        d="M21.2 4.6 3.5 11.4c-1.2.5-1.2 1.2-.2 1.5l4.5 1.4 10.5-6.6c.5-.3 1-.1.6.2l-8.5 7.7-.3 4.7c.5 0 .7-.2 1-.5l2.2-2.1 4.6 3.4c.8.5 1.4.2 1.6-.8l3-14.1c.3-1.2-.4-1.8-1.3-1.6Z"
                        fill="#FFFFFF"
                      />
                    </svg>
                  </span>
                </a>
              </div>
            </div>
          )}

          {/* 3. Normal User Promo Page: VIP Indicators (BUY / SELL • Min $300 Deposit) */}
          {subMode === 'signals_vip_indicators' && (
            <div className="flex-1 min-h-0 overflow-y-auto dark-scroll px-4 py-4 flex flex-col gap-3.5">
              {/* Larger Live Animated BUY / SELL Signal Preview */}
              <div className="relative rounded-[12px] bg-[#111622] border border-[#0FAF59]/40 p-3.5 overflow-hidden shadow-[0_10px_28px_rgba(15,175,89,0.15)]">
                <div className="flex items-center justify-between mb-3">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.06em] text-[#2CE07F]">
                    <span className="w-[7px] h-[7px] rounded-full bg-[#0FAF59] animate-pulse shadow-[0_0_8px_#0FAF59]" />
                    BUY / SELL Live Indicator
                  </span>
                  <span className="px-2 py-[2px] rounded-[4px] bg-[#0FAF59]/15 border border-[#0FAF59]/40 text-[9.5px] font-extrabold text-[#7CF0AF] uppercase tracking-[0.05em]">
                    VIP Tool
                  </span>
                </div>

                <div className="relative h-[196px] rounded-[9px] bg-[#161C2B] border border-[#28334C] overflow-hidden flex items-end pl-3 pr-11 pb-4 pt-8 gap-2">
                  {/* Subtle horizontal price grid + right-side labels */}
                  {[
                    { top: '18%', label: '1.0852' },
                    { top: '40%', label: '1.0849' },
                    { top: '62%', label: '1.0847' },
                    { top: '84%', label: '1.0844' },
                  ].map((g) => (
                    <div
                      key={g.label}
                      aria-hidden="true"
                      className="absolute inset-x-0 border-t border-white/[0.06] flex justify-end items-start pointer-events-none"
                      style={{ top: g.top }}
                    >
                      <span className="text-[8.5px] font-mono-num text-[#6E7A96] pr-1.5 -mt-2 bg-[#161C2B]/80 px-0.5 rounded">
                        {g.label}
                      </span>
                    </div>
                  ))}

                  {[
                    { bodyB: 42, bodyH: 20, wickB: 34, wickH: 34, up: false, signal: null as null | 'buy' | 'sell' },
                    { bodyB: 26, bodyH: 26, wickB: 18, wickH: 40, up: true, signal: 'buy' as const },
                    { bodyB: 48, bodyH: 18, wickB: 42, wickH: 30, up: true, signal: null },
                    { bodyB: 40, bodyH: 24, wickB: 32, wickH: 38, up: false, signal: 'sell' as const },
                    { bodyB: 22, bodyH: 28, wickB: 14, wickH: 42, up: true, signal: 'buy' as const },
                    { bodyB: 46, bodyH: 20, wickB: 38, wickH: 34, up: true, signal: null },
                  ].map((c, idx) => (
                    <div key={idx} className="relative flex-1 h-full">
                      {c.signal === 'buy' && (
                        <div
                          className="qx-vip-arrow-buy absolute left-1/2 -translate-x-1/2 px-1.5 py-[3px] rounded-[5px] bg-[#0FAF59]/25 border border-[#2CE07F]/80 text-[#69FFAD] text-[8.5px] font-extrabold leading-none whitespace-nowrap z-20 shadow-[0_0_12px_rgba(44,224,127,0.45)]"
                          style={{ bottom: `${Math.max(4, c.wickB - 15)}%` }}
                        >
                          ▲ BUY
                        </div>
                      )}
                      {c.signal === 'sell' && (
                        <div
                          className="qx-vip-arrow-sell absolute left-1/2 -translate-x-1/2 px-1.5 py-[3px] rounded-[5px] bg-[#EC5543]/25 border border-[#FF7B6B]/85 text-[#FFB0A7] text-[8.5px] font-extrabold leading-none whitespace-nowrap z-20 shadow-[0_0_12px_rgba(236,85,67,0.45)]"
                          style={{ bottom: `${Math.min(86, c.wickB + c.wickH + 4)}%` }}
                        >
                          ▼ SELL
                        </div>
                      )}
                      <div
                        className={`absolute left-1/2 -translate-x-1/2 w-[2px] rounded-full ${
                          c.up ? 'bg-[#0FAF59]/85' : 'bg-[#EC5543]/85'
                        }`}
                        style={{ bottom: `${c.wickB}%`, height: `${c.wickH}%` }}
                      />
                      <div
                        className={`absolute left-1/2 -translate-x-1/2 w-full max-w-[16px] rounded-[2.5px] ${
                          c.up ? 'bg-[#0FAF59]' : 'bg-[#EC5543]'
                        } ${
                          c.signal === 'buy'
                            ? 'ring-1 ring-[#69FFAD]/70 shadow-[0_0_14px_rgba(44,224,127,0.45)]'
                            : c.signal === 'sell'
                            ? 'ring-1 ring-[#FF9E94]/70 shadow-[0_0_14px_rgba(236,85,67,0.45)]'
                            : ''
                        }`}
                        style={{ bottom: `${c.bodyB}%`, height: `${c.bodyH}%` }}
                      />
                    </div>
                  ))}
                </div>

                <div className="mt-2.5 flex items-center justify-between text-[10px] font-bold">
                  <span className="inline-flex items-center gap-1.5 text-[#2CE07F]">
                    <span className="px-1.5 py-[1px] rounded-[3px] bg-[#0FAF59]/20 border border-[#0FAF59]/50 text-[8.5px]">▲ BUY</span>
                    Up Entry Signal
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[#FF9B92]">
                    <span className="px-1.5 py-[1px] rounded-[3px] bg-[#EC5543]/20 border border-[#EC5543]/50 text-[8.5px]">▼ SELL</span>
                    Down Entry Signal
                  </span>
                </div>
              </div>

              {/* Description & Key Highlights */}
              <div className="rounded-[10px] bg-[#24293B] border border-[#343B52] p-3.5 flex flex-col gap-2.5">
                <h3 className="text-[14px] font-extrabold text-white leading-snug">
                  Smart VIP BUY / SELL Indicator Signals
                </h3>
                <p className="text-[12px] text-[#B6BED4] leading-[1.5]">
                  Get clear next-candle BUY and SELL signal arrows directly on your chart before
                  each candle closes, with flexible timing and frequency controls.
                </p>
                <div className="pt-1 flex flex-col gap-1.5 text-[11.5px] text-[#DCE1EE]">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#2CE07F] shrink-0" />
                    <span>Next-candle BUY &amp; SELL arrow alerts</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#2CE07F] shrink-0" />
                    <span>Custom signal timing (20s / 30s / 1m)</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#2CE07F] shrink-0" />
                    <span>Built-in sound alerts &amp; frequency modes</span>
                  </div>
                </div>
              </div>

              {/* Minimum $300 Deposit Unlock Notice & CTA */}
              <div
                role="alert"
                className="w-full px-[16px] py-[16px] rounded-[5px] border border-[#743D3F] bg-[#382C37] flex items-start gap-[12px]"
              >
                <span
                  aria-hidden="true"
                  className="w-[24px] h-[24px] mt-[2px] rounded-full bg-[#FF6251] text-white flex items-center justify-center shrink-0 text-[14px] font-extrabold leading-none select-none"
                >
                  !
                </span>
                <div className="flex flex-col items-start min-w-0">
                  <div className="text-[12.5px] font-extrabold text-white mb-1">
                    Minimum Deposit: $300
                  </div>
                  <p className="text-[12px] font-medium text-[#EFE6EA] leading-[1.48]">
                    Deposit a minimum of $300 to qualify for free VIP Indicators access. Access
                    is not turned on automatically — once your deposit is verified, our team will
                    activate it manually from VIP Access.
                  </p>
                  <button
                    type="button"
                    onClick={() => onOpenDeposit?.()}
                    className="mt-3 w-full h-[40px] rounded-[6px] bg-[#0FAF59] hover:bg-[#13C264] text-white text-[13px] font-extrabold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <span>Make a deposit</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Live Chat + Telegram Logo right below the deposit notice */}
              <div className="mt-1 pt-2 px-1 overflow-visible flex items-center justify-end gap-3">
                <div className="qx-live-chat-nudge-120 flex items-center gap-1.5 pointer-events-none select-none">
                  <img
                    src="/assets/aistudio/5d4934c5cf824ede17dd91b5ee9ce382__1__7afb9c35.jpg"
                    alt=""
                    aria-hidden="true"
                    className="w-[22px] h-[22px] object-contain shrink-0 mix-blend-screen rounded-[4px]"
                    draggable={false}
                  />
                  <span className="text-[12px] font-semibold tracking-[0.02em] text-white whitespace-nowrap">
                    Live Chat
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 text-white shrink-0" />
                </div>
                <a
                  href="https://t.me/qxpro_info"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Live Chat on Telegram"
                  className="relative w-[40px] h-[40px] rounded-full flex items-center justify-center shrink-0 group cursor-pointer"
                >
                  <span
                    aria-hidden="true"
                    className="qx-telegram-glow-120 absolute -inset-1.5 rounded-full bg-[#229ED9]/35 blur-[7px] pointer-events-none"
                  />
                  <span className="relative w-[40px] h-[40px] rounded-full bg-[#229ED9] group-hover:bg-[#29B0EE] flex items-center justify-center shadow-[0_0_12px_rgba(34,158,217,0.38)] transition-colors">
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      aria-hidden="true"
                      className="w-[22px] h-[22px] -translate-x-[1px]"
                    >
                      <path
                        d="M21.2 4.6 3.5 11.4c-1.2.5-1.2 1.2-.2 1.5l4.5 1.4 10.5-6.6c.5-.3 1-.1.6.2l-8.5 7.7-.3 4.7c.5 0 .7-.2 1-.5l2.2-2.1 4.6 3.4c.8.5 1.4.2 1.6-.8l3-14.1c.3-1.2-.4-1.8-1.3-1.6Z"
                        fill="#FFFFFF"
                      />
                    </svg>
                  </span>
                </a>
              </div>
            </div>
          )}

          {/* Bottom Try Demo Signal Button (visible on Signals main page) */}
          {subMode === 'signals' && (
            <div className="shrink-0 px-4 pt-2 pb-5 flex flex-col gap-2">
              {demoSignalNotice && (
                <div
                  role="alert"
                  className="w-full px-3 py-2 rounded-[8px] bg-[#3A2226] border border-[#EC5543]/55 text-[#FF9B92] text-[12px] font-bold text-center"
                >
                  {demoSignalNotice}
                </div>
              )}
              <button
                type="button"
                onClick={() => {
                  if (demoSignalStatus === 'used') {
                    setDemoSignalNotice('You have already used.');
                    return;
                  }
                  setDemoSignalNotice(null);
                  const res = onTryDemoSignal?.();
                  if (res && !res.ok) {
                    setDemoSignalNotice(res.message || 'You have already used.');
                  }
                }}
                className={`w-full h-[50px] px-4 rounded-[10px] border flex items-center justify-center gap-2.5 text-[13.5px] font-extrabold tracking-[0.02em] transition-all cursor-pointer ${
                  demoSignalStatus === 'used'
                    ? 'bg-[#232838] border-[#343C54] text-[#8E96B0] hover:bg-[#282E40]'
                    : demoSignalStatus === 'active'
                    ? 'bg-[#0FAF59]/20 border-[#0FAF59]/75 text-[#2CE07F] hover:bg-[#0FAF59]/28'
                    : 'bg-[#0088FF] hover:bg-[#1996FF] border-[#39A6FF]/70 text-white shadow-[0_8px_22px_rgba(0,136,255,0.28)]'
                }`}
              >
                {demoSignalStatus === 'used' ? (
                  <>
                    <GlossyNeonIcon variant="demoSignalLocked" size={30} />
                    <span>Try Demo Signal</span>
                  </>
                ) : demoSignalStatus === 'active' ? (
                  <>
                    <GlossyNeonIcon variant="demoSignalActive" size={30} />
                    <span>Demo Signal Active</span>
                    <span className="ml-1 text-[11.5px] font-bold tabular-nums opacity-90">
                      ({Math.floor(Math.max(0, demoSignalRemainingMs) / 60000)}:
                      {String(Math.floor((Math.max(0, demoSignalRemainingMs) % 60000) / 1000)).padStart(2, '0')})
                    </span>
                  </>
                ) : (
                  <>
                    <GlossyNeonIcon variant="demoSignal" size={30} />
                    <span>Try Demo Signal</span>
                    <span className="ml-1 text-[11px] font-bold text-white/80">
                      (15 min)
                    </span>
                  </>
                )}
              </button>
            </div>
          )}
        </>
      )}

      {onMobileNavSelect && (
        <MobileBottomNav
          activeSection="more"
          onSelect={onMobileNavSelect}
        />
      )}
    </div>
  );
};
