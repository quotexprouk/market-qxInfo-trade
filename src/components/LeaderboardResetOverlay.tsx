import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  CheckCircle2,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Trophy,
  X,
} from 'lucide-react';
import { getCurrencyConfig } from '../data/currencies';
import { CurrencyCode } from '../types/trading';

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
  onClose: () => void;
  onResetLeaderboard: () => Promise<void>;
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
  onClose,
  onResetLeaderboard,
}) => {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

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
                  onClick={onClose}
                  aria-label="Back"
                  className="w-[38px] h-[38px] rounded-[7px] bg-[#252B3E] hover:bg-[#323A52] border border-[#363F5B] text-[#DCE1EE] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>

                <div className="w-[40px] h-[40px] rounded-[8px] bg-[#2D1A1C] border border-[#EC5543]/55 flex items-center justify-center shrink-0">
                  <RotateCcw className="w-5 h-5 text-[#FF887A]" />
                </div>

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-[16px] sm:text-[18px] font-extrabold text-white truncate">
                      Leaderboard Reset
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
            <div className="max-w-[980px] mx-auto flex flex-col gap-5">
              {notice && (
                <div
                  className={`px-4 py-3 rounded-[8px] border text-[12.5px] font-bold flex items-center justify-between gap-3 ${
                    notice.ok
                      ? 'bg-[#0FAF59]/14 border-[#0FAF59]/50 text-[#6FF5AA]'
                      : 'bg-[#EC5543]/14 border-[#EC5543]/50 text-[#FF9B92]'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    {notice.ok && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                    <span>{notice.text}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setNotice(null)}
                    className="opacity-80 hover:opacity-100 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* Current Stats Grid */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="bg-[#212636] border border-[#2E354B] rounded-[10px] p-4">
                  <div className="text-[10.5px] font-bold uppercase tracking-[0.05em] text-[#8E96B0]">
                    Current Profit
                  </div>
                  <div className="text-[20px] font-extrabold font-mono-num text-[#2CE07F] mt-1 truncate">
                    {formatMoney(profitBalance, currency)}
                  </div>
                </div>

                <div className="bg-[#212636] border border-[#2E354B] rounded-[10px] p-4">
                  <div className="text-[10.5px] font-bold uppercase tracking-[0.05em] text-[#8E96B0]">
                    Current Loss
                  </div>
                  <div className="text-[20px] font-extrabold font-mono-num text-[#FF9B92] mt-1 truncate">
                    {formatMoney(lossBalance, currency)}
                  </div>
                </div>

                <div className="bg-[#212636] border border-[#2E354B] rounded-[10px] p-4">
                  <div className="text-[10.5px] font-bold uppercase tracking-[0.05em] text-[#8E96B0]">
                    Net P&amp;L
                  </div>
                  <div
                    className={`text-[20px] font-extrabold font-mono-num mt-1 truncate ${
                      netProfit >= 0 ? 'text-white' : 'text-[#FF9B92]'
                    }`}
                  >
                    {formatMoney(netProfit, currency)}
                  </div>
                </div>

                <div className="bg-[#212636] border border-[#2E354B] rounded-[10px] p-4">
                  <div className="text-[10.5px] font-bold uppercase tracking-[0.05em] text-[#8E96B0]">
                    Current Rank
                  </div>
                  <div className="text-[20px] font-extrabold font-mono-num text-[#FFC470] mt-1 flex items-center gap-1.5">
                    <Trophy className="w-4 h-4 shrink-0" />
                    <span>{position > 0 ? `#${position}` : 'Auto'}</span>
                  </div>
                </div>
              </div>

              {/* Action Card */}
              <div className="bg-[#212636] border border-[#2E354B] rounded-[12px] p-5 sm:p-6 flex flex-col gap-5">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="space-y-1.5 max-w-[600px]">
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
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
