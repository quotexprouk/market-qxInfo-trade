import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  Check,
  Copy,
  Download,
  KeyRound,
  Lock,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Users,
  X,
} from 'lucide-react';
import type { AdminAccessKey } from '../utils/adminRoute';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface AdminDashboardShellProps {
  matchedKey: AdminAccessKey;
  authResolved: boolean;
  adminCheckResolved: boolean;
  authUid: string | null;
  authEmail: string | null;
  isCloudAdmin: boolean;
  isSuperAdmin: boolean;
  superAdminEmail: string;
  totalUsersCount: number;
  onlineUsersCount: number;
  pendingDepositsCount: number;
  pendingWithdrawalsCount: number;
  usersLoaded?: boolean;
  depositsLoaded?: boolean;
  withdrawalsLoaded?: boolean;
  onGoogleSignIn: () => Promise<{ ok: boolean; error?: string }>;
  onSwitchAccount: () => Promise<void>;
  onLogout: () => Promise<void>;
  onBack?: () => void;
  backLabel?: string;
  children: React.ReactNode;
}

export interface AdminKpiStripProps {
  totalUsersCount: number;
  onlineUsersCount: number;
  pendingDepositsCount: number;
  pendingWithdrawalsCount: number;
  usersLoaded?: boolean;
  depositsLoaded?: boolean;
  withdrawalsLoaded?: boolean;
}

export const AdminKpiStrip: React.FC<AdminKpiStripProps> = ({
  totalUsersCount,
  onlineUsersCount,
  pendingDepositsCount,
  pendingWithdrawalsCount,
  usersLoaded = false,
  depositsLoaded = false,
  withdrawalsLoaded = false,
}) => (
  <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3 min-w-0">
    <div className="rounded-[11px] sm:rounded-[12px] bg-[#101625]/88 border border-white/[0.07] px-2.5 py-2 sm:px-4 sm:py-3 flex items-center justify-between gap-1.5 sm:gap-2 shadow-[0_8px_24px_rgba(0,0,0,0.28)] min-w-0">
      <div className="min-w-0">
        <div className="text-[9.5px] sm:text-[10px] font-bold uppercase tracking-[0.05em] text-[#7D8BA7] truncate">
          Total Users
        </div>
        <div className="text-[16px] sm:text-[21px] font-extrabold text-white tabular-nums leading-tight mt-0.5">
          {usersLoaded ? totalUsersCount : '—'}
        </div>
      </div>
      <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-[9px] sm:rounded-[10px] bg-[#0095FF]/14 border border-[#0095FF]/35 flex items-center justify-center shrink-0">
        <Users className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#64C4FF]" />
      </div>
    </div>

    <div className="rounded-[11px] sm:rounded-[12px] bg-[#101625]/88 border border-white/[0.07] px-2.5 py-2 sm:px-4 sm:py-3 flex items-center justify-between gap-1.5 sm:gap-2 shadow-[0_8px_24px_rgba(0,0,0,0.28)] min-w-0">
      <div className="min-w-0">
        <div className="text-[9.5px] sm:text-[10px] font-bold uppercase tracking-[0.05em] text-[#7D8BA7] truncate">
          Online Now
        </div>
        <div className="text-[16px] sm:text-[21px] font-extrabold text-[#49EA8F] tabular-nums leading-tight mt-0.5">
          {usersLoaded ? onlineUsersCount : '—'}
        </div>
      </div>
      <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-[9px] sm:rounded-[10px] bg-[#0FAF59]/14 border border-[#0FAF59]/35 flex items-center justify-center shrink-0">
        <Activity className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#49EA8F]" />
      </div>
    </div>

    <div className="rounded-[11px] sm:rounded-[12px] bg-[#101625]/88 border border-white/[0.07] px-2.5 py-2 sm:px-4 sm:py-3 flex items-center justify-between gap-1.5 sm:gap-2 shadow-[0_8px_24px_rgba(0,0,0,0.28)] min-w-0">
      <div className="min-w-0">
        <div className="text-[9.5px] sm:text-[10px] font-bold uppercase tracking-[0.05em] text-[#7D8BA7] truncate">
          Pending Deposits
        </div>
        <div
          className={`text-[16px] sm:text-[21px] font-extrabold tabular-nums leading-tight mt-0.5 ${
            depositsLoaded && pendingDepositsCount > 0 ? 'text-[#FCD34D]' : 'text-white'
          }`}
        >
          {depositsLoaded ? pendingDepositsCount : '—'}
        </div>
      </div>
      <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-[9px] sm:rounded-[10px] bg-[#F59E0B]/14 border border-[#F59E0B]/35 flex items-center justify-center shrink-0">
        <ArrowDownLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#FCD34D]" />
      </div>
    </div>

    <div className="rounded-[11px] sm:rounded-[12px] bg-[#101625]/88 border border-white/[0.07] px-2.5 py-2 sm:px-4 sm:py-3 flex items-center justify-between gap-1.5 sm:gap-2 shadow-[0_8px_24px_rgba(0,0,0,0.28)] min-w-0">
      <div className="min-w-0">
        <div className="text-[9.5px] sm:text-[10px] font-bold uppercase tracking-[0.05em] text-[#7D8BA7] truncate">
          Pending Withdrawals
        </div>
        <div
          className={`text-[16px] sm:text-[21px] font-extrabold tabular-nums leading-tight mt-0.5 ${
            withdrawalsLoaded && pendingWithdrawalsCount > 0 ? 'text-[#FF9B92]' : 'text-white'
          }`}
        >
          {withdrawalsLoaded ? pendingWithdrawalsCount : '—'}
        </div>
      </div>
      <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-[9px] sm:rounded-[10px] bg-[#EC5543]/14 border border-[#EC5543]/35 flex items-center justify-center shrink-0">
        <ArrowUpRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#FF9B92]" />
      </div>
    </div>
  </div>
);

const GoogleLogoIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82Z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24Z"
    />
    <path
      fill="#FBBC05"
      d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09Z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96Z"
    />
  </svg>
);

export const AdminDashboardShell: React.FC<AdminDashboardShellProps> = ({
  matchedKey,
  authResolved,
  adminCheckResolved,
  authUid,
  authEmail,
  isCloudAdmin,
  isSuperAdmin,
  superAdminEmail,
  totalUsersCount,
  onlineUsersCount,
  pendingDepositsCount,
  pendingWithdrawalsCount,
  usersLoaded = false,
  depositsLoaded = false,
  withdrawalsLoaded = false,
  onGoogleSignIn,
  onSwitchAccount,
  onLogout,
  onBack,
  backLabel = 'Back',
  children,
}) => {
  const [signingIn, setSigningIn] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);

  // PWA Install Prompt state
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  useEffect(() => {
    const checkStandalone = () => {
      const displayStandalone =
        typeof window !== 'undefined' &&
        window.matchMedia('(display-mode: standalone)').matches;
      const iosStandalone =
        typeof navigator !== 'undefined' &&
        Boolean((navigator as { standalone?: boolean }).standalone);
      setIsStandalone(displayStandalone || iosStandalone);
    };

    checkStandalone();
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
    setIsIOS(/iPad|iPhone|iPod/.test(ua));

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setIsStandalone(true);
      setShowIOSGuide(false);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setDeferredPrompt(null);
      }
      return;
    }
    setShowIOSGuide(true);
  };

  const handleCopyAdminUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleGoogleLoginClick = async () => {
    setAuthError(null);
    setSigningIn(true);
    try {
      const res = await onGoogleSignIn();
      if (!res.ok && res.error) {
        setAuthError(res.error);
      }
    } catch {
      setAuthError('Google sign-in could not be completed. Please try again.');
    } finally {
      setSigningIn(false);
    }
  };

  const handleLogoutClick = async () => {
    setLoggingOut(true);
    try {
      await onLogout();
    } finally {
      setLoggingOut(false);
    }
  };

  const handleSwitchClick = async () => {
    setAuthError(null);
    setSigningIn(true);
    try {
      await onSwitchAccount();
    } finally {
      setSigningIn(false);
    }
  };

  const showInstallButton = !isStandalone;

  // Shared ambient obsidian backdrop
  const AmbientBackdrop = (
    <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
      <div
        className="absolute -top-36 -left-32 w-[460px] h-[460px] rounded-full opacity-25 blur-[110px]"
        style={{ background: 'radial-gradient(circle, #0FAF59 0%, transparent 70%)' }}
      />
      <div
        className="absolute top-1/4 -right-36 w-[520px] h-[520px] rounded-full opacity-20 blur-[120px]"
        style={{ background: 'radial-gradient(circle, #0095FF 0%, transparent 70%)' }}
      />
      <div
        className="absolute -bottom-40 left-1/3 w-[500px] h-[500px] rounded-full opacity-18 blur-[120px]"
        style={{ background: 'radial-gradient(circle, #7C3AED 0%, transparent 70%)' }}
      />
      <div
        className="absolute inset-0 opacity-[0.035]"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.28) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.28) 1px, transparent 1px)',
          backgroundSize: '42px 42px',
        }}
      />
    </div>
  );

  // iOS / Manual Home Screen Install Modal
  const InstallGuideModal = showIOSGuide ? (
    <div
      className="fixed inset-0 z-[200] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={() => setShowIOSGuide(false)}
    >
      <div
        className="w-full max-w-[400px] rounded-[16px] bg-[#111625] border border-white/12 p-5 shadow-[0_24px_80px_rgba(0,0,0,0.75)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-[11px] bg-gradient-to-br from-[#0FAF59]/25 to-[#0095FF]/25 border border-[#0FAF59]/40 flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5 text-[#49EA8F]" />
            </div>
            <div>
              <h3 className="text-[15px] font-extrabold text-white leading-tight">
                Install QX Admin App
              </h3>
              <p className="text-[11.5px] text-[#8E9BB5] mt-0.5">
                Add this dashboard to your home screen
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowIOSGuide(false)}
            aria-label="Close install guide"
            className="w-8 h-8 rounded-[8px] bg-white/[0.06] hover:bg-white/[0.12] text-[#A8B4CE] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-4 flex flex-col gap-2.5 text-[12.5px] text-[#D1D9EC]">
          {isIOS ? (
            <>
              <div className="rounded-[10px] bg-white/[0.04] border border-white/[0.07] px-3.5 py-2.5">
                <span className="font-bold text-[#49EA8F]">1.</span> Open this page in{' '}
                <strong className="text-white">Safari</strong>.
              </div>
              <div className="rounded-[10px] bg-white/[0.04] border border-white/[0.07] px-3.5 py-2.5">
                <span className="font-bold text-[#49EA8F]">2.</span> Tap the{' '}
                <strong className="text-white">Share</strong> button at the bottom of the screen.
              </div>
              <div className="rounded-[10px] bg-white/[0.04] border border-white/[0.07] px-3.5 py-2.5">
                <span className="font-bold text-[#49EA8F]">3.</span> Tap{' '}
                <strong className="text-white">Add to Home Screen</strong>, then{' '}
                <strong className="text-white">Add</strong>.
              </div>
            </>
          ) : (
            <>
              <div className="rounded-[10px] bg-white/[0.04] border border-white/[0.07] px-3.5 py-2.5">
                <span className="font-bold text-[#4DB8FF]">1.</span> Tap the browser menu{' '}
                <strong className="text-white">(⋮)</strong> in Chrome or Edge.
              </div>
              <div className="rounded-[10px] bg-white/[0.04] border border-white/[0.07] px-3.5 py-2.5">
                <span className="font-bold text-[#4DB8FF]">2.</span> Choose{' '}
                <strong className="text-white">Install app</strong> or{' '}
                <strong className="text-white">Add to Home screen</strong>.
              </div>
              <div className="rounded-[10px] bg-white/[0.04] border border-white/[0.07] px-3.5 py-2.5">
                <span className="font-bold text-[#4DB8FF]">3.</span> Launch{' '}
                <strong className="text-white">QX Admin</strong> directly as its own app.
              </div>
            </>
          )}
        </div>

        <div className="mt-4 flex items-center gap-2">
          <button
            type="button"
            onClick={() => void handleCopyAdminUrl()}
            className="flex-1 h-[38px] rounded-[9px] bg-white/[0.07] hover:bg-white/[0.12] border border-white/10 text-white text-[12px] font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            {copiedUrl ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#49EA8F]" />
                <span>Link Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-[#4DB8FF]" />
                <span>Copy Admin Link</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => setShowIOSGuide(false)}
            className="h-[38px] px-4 rounded-[9px] bg-[#0FAF59] hover:bg-[#13C767] text-white text-[12px] font-extrabold cursor-pointer transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  ) : null;

  // STATE 1: Checking Firebase persistent session
  if (!authResolved || (authUid && !adminCheckResolved)) {
    return (
      <div className="fixed inset-0 bg-[#0A0D14] text-white flex items-center justify-center p-5 select-none">
        {AmbientBackdrop}
        <div className="relative z-10 flex flex-col items-center gap-4 text-center">
          <div className="relative w-16 h-16 rounded-[18px] bg-[#1B2139] border border-white/15 flex items-center justify-center shadow-[0_18px_50px_rgba(0,0,0,0.6)]">
            <img
              src="/assets/aistudio/b9bf24571fd8591e915eabdc61aa80af_e303bfc6.jpg"
              alt="QX Admin"
              className="w-full h-full object-cover rounded-[17px]"
            />
            <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-[#0A0D14] border border-[#0FAF59]/60 flex items-center justify-center">
              <RefreshCw className="w-3 h-3 text-[#49EA8F] animate-spin" />
            </span>
          </div>
          <div>
            <p className="text-[14px] font-extrabold tracking-[0.04em] text-white">
              QX ADMIN CONSOLE
            </p>
            <p className="text-[12px] text-[#7F8CA8] mt-1">
              Restoring verified session...
            </p>
          </div>
        </div>
      </div>
    );
  }

  // STATE 2: Not signed in — GOOGLE SIGN-IN ONLY
  if (!authUid) {
    return (
      <div className="fixed inset-0 bg-[#0A0D14] text-white flex flex-col items-center justify-center p-4 sm:p-6 overflow-y-auto select-none">
        {AmbientBackdrop}

        <div className="relative z-10 w-full max-w-[430px] rounded-[22px] bg-[#0F1422]/90 backdrop-blur-xl border border-white/[0.09] shadow-[0_32px_90px_rgba(0,0,0,0.72),inset_0_1px_0_rgba(255,255,255,0.06)] overflow-hidden">
          {/* Top accent sheen */}
          <div className="h-[2px] w-full bg-gradient-to-r from-[#0FAF59] via-[#0095FF] to-[#8F4DFF]" />

          <div className="p-6 sm:p-8 flex flex-col items-center text-center">
            {/* Emblem */}
            <div className="relative mb-5">
              <div className="w-[72px] h-[72px] rounded-[20px] bg-[#1B2139] border border-white/18 flex items-center justify-center shadow-[0_14px_40px_rgba(0,0,0,0.55),0_0_32px_rgba(0,149,255,0.22)] overflow-hidden">
                <img
                  src="/assets/aistudio/b9bf24571fd8591e915eabdc61aa80af_e303bfc6.jpg"
                  alt="QX Admin"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-full bg-[#0A0D14] border border-[#0FAF59]/70 flex items-center justify-center shadow-[0_0_16px_rgba(15,175,89,0.45)]">
                <ShieldCheck className="w-4 h-4 text-[#49EA8F]" />
              </div>
            </div>

            {/* Key Badge */}
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/[0.05] border border-white/[0.09] text-[10.5px] font-mono font-semibold text-[#8EC9FF] tracking-[0.04em] mb-3.5">
              <KeyRound className="w-3 h-3 text-[#49EA8F]" />
              <span>/{matchedKey}</span>
            </div>

            <h1 className="text-[22px] sm:text-[24px] font-extrabold tracking-[-0.02em] text-white leading-tight">
              QX Admin Dashboard
            </h1>
            <p className="text-[12.5px] text-[#8E9BB5] mt-2 max-w-[320px] leading-relaxed">
              Sign in with your authorized <strong className="text-[#DCE6FA]">Super Admin</strong>{' '}
              Google account. Your session stays saved on this device until you manually log out.
            </p>

            {/* Google Sign-In ONLY CTA */}
            <div className="w-full mt-7">
              <button
                type="button"
                disabled={signingIn}
                onClick={() => void handleGoogleLoginClick()}
                className="group w-full h-[52px] px-5 rounded-[13px] bg-white hover:bg-[#F3F6FC] active:scale-[0.99] disabled:opacity-70 text-[#111827] text-[14.5px] font-extrabold flex items-center justify-center gap-3 shadow-[0_14px_34px_rgba(0,0,0,0.42)] transition-all cursor-pointer"
              >
                {signingIn ? (
                  <RefreshCw className="w-5 h-5 text-[#111827] animate-spin" />
                ) : (
                  <GoogleLogoIcon className="w-5 h-5 shrink-0" />
                )}
                <span>{signingIn ? 'Verifying Google account...' : 'Continue with Google'}</span>
              </button>
            </div>

            {authError && (
              <div className="w-full mt-4 rounded-[10px] bg-[#2D1819]/90 border border-[#EC5543]/45 px-3.5 py-2.5 text-left flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-[#FF8C82] shrink-0 mt-0.5" />
                <p className="text-[12px] text-[#FFC4BE] leading-snug">{authError}</p>
              </div>
            )}

            {/* Security + Install Footer */}
            <div className="w-full mt-6 pt-5 border-t border-white/[0.07] flex flex-col gap-3">
              <div className="flex items-center justify-center gap-2 text-[11px] font-semibold text-[#7E8BA7]">
                <Lock className="w-3.5 h-3.5 text-[#49EA8F]" />
                <span>Google OAuth Only &bull; Persistent Device Session</span>
              </div>

              {showInstallButton && (
                <button
                  type="button"
                  onClick={() => void handleInstallClick()}
                  className="w-full h-[40px] px-4 rounded-[10px] bg-white/[0.05] hover:bg-white/[0.09] border border-white/[0.09] text-[#CBD6EC] hover:text-white text-[12px] font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <Download className="w-3.5 h-3.5 text-[#4DB8FF]" />
                  <span>Install QX Admin to Home Screen</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {InstallGuideModal}
      </div>
    );
  }

  // STATE 3: Signed in with an unauthorized Google account
  if (!isCloudAdmin) {
    return (
      <div className="fixed inset-0 bg-[#0A0D14] text-white flex flex-col items-center justify-center p-4 sm:p-6 overflow-y-auto select-none">
        {AmbientBackdrop}
        <div className="relative z-10 w-full max-w-[430px] rounded-[22px] bg-[#0F1422]/92 backdrop-blur-xl border border-[#EC5543]/35 shadow-[0_32px_90px_rgba(0,0,0,0.75)] overflow-hidden">
          <div className="h-[2px] w-full bg-gradient-to-r from-[#EC5543] via-[#F59E0B] to-[#EC5543]" />
          <div className="p-6 sm:p-8 flex flex-col items-center text-center">
            <div className="w-16 h-16 rounded-[18px] bg-[#2B1718] border border-[#EC5543]/50 flex items-center justify-center mb-4">
              <Lock className="w-7 h-7 text-[#FF8C82]" />
            </div>
            <h1 className="text-[20px] font-extrabold text-white">Access Restricted</h1>
            <p className="text-[12.5px] text-[#9BA8C2] mt-2 leading-relaxed">
              This Google account is not authorized to access the QX Admin Dashboard.
            </p>
            <div className="w-full mt-4 rounded-[10px] bg-white/[0.04] border border-white/[0.08] px-3.5 py-2.5 text-[12px] font-mono text-[#DCE6FA] break-all">
              {authEmail || 'Unknown Google account'}
            </div>
            <p className="text-[11px] text-[#6E7C98] mt-3 leading-snug">
              Sign in with the verified Super Admin account ({superAdminEmail}) or an approved Sub-Admin Gmail.
            </p>

            <div className="w-full mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                disabled={signingIn}
                onClick={() => void handleSwitchClick()}
                className="w-full h-[46px] px-4 rounded-[12px] bg-white hover:bg-[#F3F6FC] text-[#111827] text-[13.5px] font-extrabold inline-flex items-center justify-center gap-2.5 cursor-pointer transition-colors"
              >
                <GoogleLogoIcon className="w-4.5 h-4.5" />
                <span>Switch Google Account</span>
              </button>
              <button
                type="button"
                disabled={loggingOut}
                onClick={() => void handleLogoutClick()}
                className="w-full h-[42px] px-4 rounded-[11px] bg-white/[0.06] hover:bg-white/[0.1] border border-white/10 text-[#CBD6EC] text-[12.5px] font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <LogOut className="w-4 h-4" />
                <span>{loggingOut ? 'Signing out...' : 'Log Out'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // STATE 4: Authenticated Premium Standalone Admin Dashboard
  return (
    <div className="fixed inset-0 w-full max-w-[100vw] h-[100dvh] bg-[#0A0D14] text-white flex flex-col overflow-hidden overscroll-none">
      {AmbientBackdrop}

      {/* Sticky Obsidian Command Bar */}
      <header className="relative z-20 shrink-0 border-b border-white/[0.08] bg-[#0D1220]/85 backdrop-blur-xl px-3 sm:px-6 pt-[calc(0.6rem+env(safe-area-inset-top,0px))] pb-2.5 overflow-x-hidden">
        <div className="max-w-[1380px] mx-auto flex items-center justify-between gap-2 min-w-0">
          {/* Back + Brand + Role */}
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                aria-label={backLabel}
                className="h-[34px] px-2.5 rounded-[9px] bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.12] text-white text-[12px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors shrink-0"
              >
                <ArrowLeft className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline">{backLabel}</span>
              </button>
            )}
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-[10px] sm:rounded-[11px] bg-[#1B2139] border border-white/18 flex items-center justify-center shrink-0 overflow-hidden shadow-[0_4px_12px_rgba(0,0,0,0.35)]">
              <img
                src="/assets/aistudio/b9bf24571fd8591e915eabdc61aa80af_e303bfc6.jpg"
                alt="QX Admin"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                <span className="text-[13.5px] sm:text-[15px] font-extrabold tracking-[0.03em] text-white leading-none truncate">
                  QX ADMIN
                </span>
                <span
                  className={`inline-flex items-center gap-1 px-1.5 sm:px-2 py-[2px] rounded-[5px] text-[9px] sm:text-[9.5px] font-extrabold uppercase tracking-[0.05em] border shrink-0 ${
                    isSuperAdmin
                      ? 'bg-[#0FAF59]/16 border-[#0FAF59]/50 text-[#49EA8F]'
                      : 'bg-[#0095FF]/16 border-[#0095FF]/50 text-[#6BC6FF]'
                  }`}
                >
                  <ShieldCheck className="w-2.5 h-2.5" />
                  <span>{isSuperAdmin ? 'Super Admin' : 'Sub-Admin'}</span>
                </span>
              </div>
              <div className="flex items-center gap-2 mt-1">
                <span className="inline-flex items-center gap-1 text-[10px] sm:text-[10.5px] font-semibold text-[#7AD0FF]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#38BDF8]" />
                  Manual Refresh
                </span>
                {authEmail && (
                  <span className="text-[10.5px] text-[#7D8BA7] truncate max-w-[160px] sm:max-w-[240px] hidden sm:inline">
                    &bull; {authEmail}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Right Actions: Install App + Feedback Inbox + Log Out */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {showInstallButton && (
              <button
                type="button"
                onClick={() => void handleInstallClick()}
                className="h-[34px] px-2.5 sm:px-3.5 rounded-[8px] bg-[#0095FF]/16 hover:bg-[#0095FF]/26 border border-[#0095FF]/45 text-[#7AD0FF] text-[11.5px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                title="Install QX Admin as standalone app"
              >
                <Download className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">Install App</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => void handleCopyAdminUrl()}
              className="h-[34px] w-[34px] rounded-[8px] bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.09] text-[#9FB0CE] hover:text-white flex items-center justify-center cursor-pointer transition-colors hidden sm:flex"
              title="Copy Admin Dashboard Link"
            >
              {copiedUrl ? (
                <Check className="w-3.5 h-3.5 text-[#49EA8F]" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
            </button>

            <button
              type="button"
              disabled={loggingOut}
              onClick={() => void handleLogoutClick()}
              className="h-[34px] px-2.5 sm:px-3 rounded-[8px] bg-[#2B1719] hover:bg-[#3A1D21] border border-[#EC5543]/40 text-[#FF9B92] text-[11.5px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              title="Log out from Admin Dashboard"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">{loggingOut ? 'Exiting...' : 'Log Out'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Scrollable Content Frame (KPI strip now renders strictly inside main dashboard scroll view) */}
      <div className="relative z-10 flex-1 min-h-0 flex flex-col overflow-hidden overscroll-none">
        {/* Workspace Slot (Full VIP Access Control Center / Nested Admin Sub-views) */}
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden overscroll-none">{children}</div>
      </div>

      {InstallGuideModal}
    </div>
  );
};
