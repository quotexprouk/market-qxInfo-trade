import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useBackHandler } from '../utils/backNavigation';
import { useManualPullRefresh } from '../utils/manualPullRefresh';
import {
  Activity,
  AlertCircle,
  ArrowDownToLine,
  ArrowLeft,
  ArrowRight,
  ArrowUpFromLine,
  Ban,
  Bell,
  CandlestickChart,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Cloud,
  CloudOff,
  Copy,
  CreditCard,
  Database,
  Eye,
  EyeOff,
  FileCheck2,
  FileX2,
  Globe,
  Headphones,
  ImagePlus,
  KeyRound,
  Landmark,
  Lock,
  LogOut,
  Mail,
  MessageSquareText,
  Percent,
  Power,
  QrCode,
  RefreshCw,
  Search,
  Send,
  Server,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  SlidersHorizontal,
  Trash2,
  Trophy,
  Unlock,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  Wallet,
  Wrench,
  X,
} from 'lucide-react';
import {
  AccountMode,
  AdvancedChartsConfig,
  ChartStyle,
  CurrencyCode,
  DEFAULT_ADVANCED_CHARTS_CONFIG,
  ManagedUserRecord,
  TimeframeKey,
  UserLockState,
  UserReminderMessage,
  VipSignalSpacingMode,
  VipSignalStrengthMode,
  VipSignalTimingMode,
} from '../types/trading';
import { ASSET_PAIRS } from '../data/pairs';
import { getCurrencyConfig } from '../data/currencies';
import {
  AdminChartsSettings,
  AdminIndicatorSettings,
  ChartVolatilityPreset,
  DEFAULT_ADMIN_CHARTS_SETTINGS,
  DEFAULT_ADMIN_INDICATOR_SETTINGS,
  loadAdminChartsSettings,
  loadAdminIndicatorSettings,
  saveAdminChartsSettings,
  saveAdminIndicatorSettings,
  subscribeAdminPlatformSettings,
} from '../utils/adminPlatformSettings';
import {
  AdvanceFeeStatus,
  CloudBrokerMaintenanceConfig,
  CloudDepositRequest,
  CloudIdentityVerification,
  CloudIdentityVerificationLog,
  CloudPaymentPolicy,
  CloudVerifiedDocumentVault,
  CloudWithdrawalRequest,
  DEFAULT_BROKER_MAINTENANCE_CONFIG,
  DEFAULT_PAYMENT_POLICY,
  DepositRequestStatus,
  GlobalNotificationAction,
  GlobalNotificationRecord,
  fetchPaymentPolicyOnce,
  IdentityRejectedSide,
  SuperAdminEditDepositInput,
  SuperAdminEditWithdrawalInput,
  VaultCaseStatus,
  VipAdminRecord,
  WithdrawalRequestStatus,
} from '../firebase';
import { MemberSupportOverlay } from './MemberSupportWorkspace';
import { BrokerMaintenanceOverlay } from './BrokerMaintenanceWorkspace';
import { PaymentPolicyOverlay, PaymentPolicyTab } from './PaymentPolicyWorkspace';
import {
  getBrokerMaintenanceConfig,
  publishBrokerMaintenanceConfig,
  refreshBrokerMaintenanceConfig,
  subscribeBrokerMaintenanceState,
} from '../utils/brokerMaintenanceStore';
import {
  FirestoreQuotaLockState,
  getFirestoreQuotaLockState,
  probeFirestoreQuotaHealth,
  subscribeFirestoreQuotaLock,
} from '../utils/firestoreQuotaMonitor';
import { DepositServiceOverlay } from './DepositServiceWorkspace';
import { WithdrawalFeeOverlay } from './WithdrawalFeeWorkspace';
import { WithdrawalServiceOverlay } from './WithdrawalServiceWorkspace';
import { calculateWithdrawalFee } from '../utils/withdrawalFee';
import {
  DocVerificationAdminTab,
  DocumentVerificationAdminOverlay,
} from './DocumentVerificationAdminOverlay';
import { ServiceAccessVaultOverlay } from './ServiceAccessVaultOverlay';
import { AdvanceDataDashboard } from './AdvanceDataDashboard';
import {
  AdminCreateOwnTransactionInput,
  AdminEditOwnTransactionInput,
} from './AdminFinancialAccessPanel';
import {
  FinancialTransactionRecord,
  FinancialTransactionStatus,
  isDepositPendingExpired,
  isWithdrawalPendingExpired,
} from '../utils/financialHistory';
import { AccountProfileState } from './WorkspacePages';
import {
  formatRemainingDuration,
} from '../data/vipLicenses';

export const VIP_ACCESS_ADMIN_EMAILS = [
  'cr24.7.support@gmail.com',
  'nonmtg32@gmail.com',
  'verified2007tr@gmail.com',
] as const;

export const VIP_ACCESS_VALID_PASSWORDS = [
  '@trader_rifat_132',
  'qxpro-Admin-access',
  'main-VIP-Access',
  'Access_for_VIP',
  'quotex-Manage-VIP',
  'Main_admin_Site',
  'controL-ofVIP',
  'quotex_VIP_Pro',
  'VIP/Trader_nabil',
  'VIP/Trader_rifat',
] as const;

export const VIP_TELEGRAM_SUPPORT_URL = 'https://t.me/Trader_rifat_132';
export const VIP_OFFICIAL_SUPPORT_EMAIL = 'quotex.pro_info@yahoo.com';

export interface VipAccessSession {
  email: string;
  licenseKey: string;
  verifiedAt: number;
}

export function isValidVipAccessEmail(raw: string): boolean {
  const normalized = raw.trim().toLowerCase();
  return (VIP_ACCESS_ADMIN_EMAILS as readonly string[]).includes(normalized);
}

export function isValidVipAccessPassword(raw: string): boolean {
  const normalized = raw.trim();
  return (VIP_ACCESS_VALID_PASSWORDS as readonly string[]).includes(normalized);
}

export function generateSixDigitDemoCode(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

export const VIP_ACCESS_TRUSTED_DEVICE_KEY = 'qx_vip_access_trusted_device_v1';

export interface TrustedVipDeviceRecord {
  trusted: boolean;
  email: string;
  licenseKey: string;
  trustedAt: number;
}

export function loadTrustedVipDevice(): TrustedVipDeviceRecord | null {
  try {
    const raw = localStorage.getItem(VIP_ACCESS_TRUSTED_DEVICE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<TrustedVipDeviceRecord>;
    if (
      parsed.trusted === true &&
      typeof parsed.email === 'string' &&
      typeof parsed.licenseKey === 'string' &&
      isValidVipAccessEmail(parsed.email) &&
      isValidVipAccessPassword(parsed.licenseKey)
    ) {
      return {
        trusted: true,
        email: parsed.email.trim().toLowerCase(),
        licenseKey: parsed.licenseKey.trim(),
        trustedAt: typeof parsed.trustedAt === 'number' ? parsed.trustedAt : Date.now(),
      };
    }
  } catch {
    // Ignore storage error
  }
  return null;
}

export function saveTrustedVipDevice(email: string, licenseKey: string): TrustedVipDeviceRecord {
  const record: TrustedVipDeviceRecord = {
    trusted: true,
    email: email.trim().toLowerCase(),
    licenseKey: licenseKey.trim(),
    trustedAt: Date.now(),
  };
  try {
    localStorage.setItem(VIP_ACCESS_TRUSTED_DEVICE_KEY, JSON.stringify(record));
  } catch {
    // Ignore storage error
  }
  return record;
}

export function clearTrustedVipDevice(): void {
  try {
    localStorage.removeItem(VIP_ACCESS_TRUSTED_DEVICE_KEY);
  } catch {
    // Ignore storage error
  }
}


function formatCountdownMs(msRemaining: number): string {
  const totalSec = Math.max(0, Math.ceil(msRemaining / 1000));
  const days = Math.floor(totalSec / 86400);
  const hrs = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (days > 0) {
    return `${days}d ${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function createInitialDemoUsers(): ManagedUserRecord[] {
  return [
    {
      id: 'demo-user-1',
      uid: '84291044',
      nickname: 'Arif_FX_Pro',
      email: 'arif.trader99@gmail.com',
      firstName: 'Ariful',
      lastName: 'Islam',
      dob: '1997-04-18',
      country: 'Bangladesh',
      address: 'Banani, Dhaka 1213',
      avatarUrl: '/assets/icons/more/lb_zoro_avatar.png',
      liveBalance: 12450.8,
      demoBalance: 10000.0,
      currency: 'USD',
      isOnline: true,
      lastSeenLabel: 'Online now',
      licenseKey: 'QUOTEXVIP132',
      vipIndicatorsEnabled: true,
      vipMembersEnabled: true,
      reminderMessage: null,
      lockState: null,
      isClosed: false,
      closedReason: '',
      closedAtMs: null,
    },
    {
      id: 'demo-user-2',
      uid: '77401829',
      nickname: 'NabilScalper',
      email: 'nabil.fx24@yahoo.com',
      firstName: 'Nabil',
      lastName: 'Hasan',
      dob: '1999-09-12',
      country: 'Bangladesh',
      address: 'Agrabad, Chattogram',
      avatarUrl: '/assets/icons/more/lb_tg_avatar.png',
      liveBalance: 5840.25,
      demoBalance: 8420.5,
      currency: 'USD',
      isOnline: true,
      lastSeenLabel: 'Online now',
      licenseKey: 'QUOTEXVIP017',
      vipIndicatorsEnabled: true,
      vipMembersEnabled: false,
      reminderMessage: null,
      lockState: null,
      isClosed: false,
      closedReason: '',
      closedAtMs: null,
    },
    {
      id: 'demo-user-3',
      uid: '63918452',
      nickname: 'RohanOptions',
      email: 'rohan.kumar.trade@gmail.com',
      firstName: 'Rohan',
      lastName: 'Verma',
      dob: '1995-11-03',
      country: 'India',
      address: 'Andheri West, Mumbai',
      avatarUrl: null,
      liveBalance: 2190.4,
      demoBalance: 14250.0,
      currency: 'USD',
      isOnline: true,
      lastSeenLabel: 'Online now',
      licenseKey: null,
      vipIndicatorsEnabled: false,
      vipMembersEnabled: false,
      reminderMessage: null,
      lockState: null,
      isClosed: false,
      closedReason: '',
      closedAtMs: null,
    },
    {
      id: 'demo-user-4',
      uid: '51829403',
      nickname: 'MateusSilva',
      email: 'mateus.silva.br@gmail.com',
      firstName: 'Mateus',
      lastName: 'Silva',
      dob: '1994-07-22',
      country: 'Brazil',
      address: 'Paulista Ave, São Paulo',
      avatarUrl: null,
      liveBalance: 15920.0,
      demoBalance: 9800.0,
      currency: 'USD',
      isOnline: true,
      lastSeenLabel: 'Online now',
      licenseKey: 'QUOTEXVIP018',
      vipIndicatorsEnabled: true,
      vipMembersEnabled: true,
      reminderMessage: null,
      lockState: null,
      isClosed: false,
      closedReason: '',
      closedAtMs: null,
    },
    {
      id: 'demo-user-5',
      uid: '49012735',
      nickname: 'ZayedAlMansoor',
      email: 'zayed.uae.fx@outlook.com',
      firstName: 'Zayed',
      lastName: 'Al Mansoor',
      dob: '1992-02-14',
      country: 'United Arab Emirates',
      address: 'Business Bay, Dubai',
      avatarUrl: null,
      liveBalance: 740.0,
      demoBalance: 10000.0,
      currency: 'USD',
      isOnline: false,
      lastSeenLabel: '14m ago',
      licenseKey: null,
      vipIndicatorsEnabled: false,
      vipMembersEnabled: false,
      reminderMessage: null,
      lockState: null,
      isClosed: false,
      closedReason: '',
      closedAtMs: null,
    },
  ];
}

const PRESET_MESSAGE_ICONS: Array<{ id: string; label: string; src: string }> = [
  {
    id: 'quotex',
    label: 'QUOTEX Logo',
    src: '/assets/aistudio/quotex-white-logo-transparent_3de1cf84.png',
  },
  { id: 'vip', label: 'VIP Diamond', src: '/assets/icons/icon_live_vip.png' },
  { id: 'notif', label: 'Notification', src: '/assets/icons/notif_promo_icon.png' },
  { id: 'pro', label: 'PRO Badge', src: '/assets/icons/icon_live_pro.png' },
  { id: 'support', label: 'Support', src: '/assets/icons/help_support.png' },
  { id: 'trophy', label: 'Trophy', src: '/assets/icons/more/lb_medal_1.png' },
];

/* ============================================================================
   1. TOP NOTIFICATION BANNER FOR 6-DIGIT DEMO VERIFY
   ============================================================================ */

interface VipAccessNotificationBannerProps {
  visible: boolean;
  code: string | null;
  onDismiss: () => void;
}

export const VipAccessNotificationBanner: React.FC<VipAccessNotificationBannerProps> = ({
  visible,
  code,
  onDismiss,
}) => {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCopied(false);
  }, [code, visible]);

  const handleCopy = () => {
    if (!code) return;
    try {
      void navigator.clipboard?.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard restriction
    }
  };

  return (
    <div className="fixed top-3 inset-x-0 z-[140] flex justify-center px-3 pointer-events-none select-none">
      <AnimatePresence>
        {visible && code && (
          <motion.div
            key={code}
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            role="status"
            aria-live="polite"
            className="w-full max-w-[540px] pointer-events-auto"
          >
            <div className="keep-light-text rounded-[10px] bg-[#161A27]/95 backdrop-blur-md border border-[#38405C] shadow-[0_20px_54px_rgba(0,0,0,0.8)] px-3.5 py-3 flex items-center gap-3.5">
              {/* Left Side: Main Logo (3rd uploaded image) */}
              <div className="w-[44px] h-[44px] rounded-[8px] bg-[#090B11] border border-[#2C334B] flex items-center justify-center shrink-0">
                <img
                  src="/assets/aistudio/quotex-white-logo-transparent_3de1cf84.png"
                  alt="QUOTEX"
                  className="w-[29px] h-[29px] object-contain"
                />
              </div>

              {/* Center: Exact 2-Line Notification Message */}
              <div className="flex-1 min-w-0 leading-snug">
                <div className="text-[12.5px] sm:text-[13px] font-bold text-white">
                  Congratulations you have join quotex VIP Membership!
                </div>
                <div className="text-[11.5px] sm:text-[12px] font-medium text-[#C5CDE2] mt-1 flex flex-wrap items-center gap-1.5">
                  <span>Your 6-Digit authenticator secure code is</span>
                  <button
                    type="button"
                    onClick={handleCopy}
                    title="Copy 6-digit code"
                    className="inline-flex items-center gap-1 px-1.5 py-[1px] rounded-[4px] bg-[#0FAF59]/18 hover:bg-[#0FAF59]/28 border border-[#0FAF59]/45 font-mono-num font-extrabold text-[12.5px] tracking-[0.08em] text-[#2CE07F] cursor-pointer transition-colors"
                  >
                    <span>{code}</span>
                    {copied ? (
                      <Check className="w-3 h-3 text-[#2CE07F]" />
                    ) : (
                      <Copy className="w-2.5 h-2.5 opacity-75" />
                    )}
                  </button>
                </div>
              </div>

              {/* Right: Dismiss button */}
              <button
                type="button"
                onClick={onDismiss}
                aria-label="Close notification"
                className="w-7 h-7 rounded-[6px] hover:bg-white/10 text-[#8E96B0] hover:text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

/* ============================================================================
   2. VIP ACCESS 2-STEP ADMIN VERIFICATION MODAL
   ============================================================================ */

interface VipAccessGateModalProps {
  open: boolean;
  trustedDevice?: TrustedVipDeviceRecord | null;
  onClose: () => void;
  onConnectGoogleAdmin?: () => Promise<boolean>;
  onGenerateDemoCode: (code: string) => void;
  onClearDemoCode: () => void;
  onVerified: (session: VipAccessSession) => void;
}

export const VipAccessGateModal: React.FC<VipAccessGateModalProps> = ({
  open,
  trustedDevice = null,
  onClose,
  onConnectGoogleAdmin,
  onGenerateDemoCode,
  onClearDemoCode,
  onVerified,
}) => {
  const [googleLoading, setGoogleLoading] = useState(false);
  const [step, setStep] = useState<'credentials' | 'otp'>('credentials');
  const [isQuickTrustedMode, setIsQuickTrustedMode] = useState(false);
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [verifiedEmail, setVerifiedEmail] = useState('');
  const [verifiedLicense, setVerifiedLicense] = useState('');
  const [activeCode, setActiveCode] = useState<string | null>(null);
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const otpInputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const prevOpenRef = useRef(false);
  const onGenerateDemoCodeRef = useRef(onGenerateDemoCode);
  onGenerateDemoCodeRef.current = onGenerateDemoCode;

  useEffect(() => {
    const justOpened = open && !prevOpenRef.current;
    prevOpenRef.current = open;
    if (!justOpened) return;
    if (onConnectGoogleAdmin) {
      setErrorMsg(null);
      return;
    }

    const hasValidTrustedDevice = Boolean(
      trustedDevice &&
        trustedDevice.trusted &&
        isValidVipAccessEmail(trustedDevice.email) &&
        isValidVipAccessPassword(trustedDevice.licenseKey)
    );

    if (hasValidTrustedDevice && trustedDevice) {
      const demoCode = generateSixDigitDemoCode();
      setIsQuickTrustedMode(true);
      setStep('otp');
      setEmailInput('');
      setPasswordInput('');
      setShowPassword(false);
      setVerifiedEmail(trustedDevice.email);
      setVerifiedLicense(trustedDevice.licenseKey);
      setActiveCode(demoCode);
      setOtpDigits(['', '', '', '', '', '']);
      setErrorMsg(null);
      onGenerateDemoCodeRef.current(demoCode);
    } else {
      setIsQuickTrustedMode(false);
      setStep('credentials');
      setEmailInput('');
      setPasswordInput('');
      setShowPassword(false);
      setVerifiedEmail('');
      setVerifiedLicense('');
      setActiveCode(null);
      setOtpDigits(['', '', '', '', '', '']);
      setErrorMsg(null);
    }
  }, [open, trustedDevice]);

  useEffect(() => {
    if (open && step === 'otp') {
      const timer = window.setTimeout(() => {
        otpInputRefs.current[0]?.focus();
      }, 60);
      return () => window.clearTimeout(timer);
    }
  }, [open, step]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClearDemoCode();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClearDemoCode, onClose]);

  if (!open) return null;

  const handleClose = () => {
    onClearDemoCode();
    onClose();
  };

  const handleCredentialsSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedEmail = emailInput.trim().toLowerCase();
    const cleanedPassword = passwordInput.trim();

    if (!cleanedEmail) {
      setErrorMsg('Please enter your admin email address.');
      return;
    }
    if (!isValidVipAccessEmail(cleanedEmail)) {
      setErrorMsg('Unauthorized admin email. Access is restricted to project administrators.');
      return;
    }
    if (!cleanedPassword) {
      setErrorMsg('Please enter your license password.');
      return;
    }
    if (!isValidVipAccessPassword(cleanedPassword)) {
      setErrorMsg('Invalid license password. Please enter a valid admin license.');
      return;
    }

    const demoCode = generateSixDigitDemoCode();
    setVerifiedEmail(cleanedEmail);
    setVerifiedLicense(cleanedPassword);
    setActiveCode(demoCode);
    setOtpDigits(['', '', '', '', '', '']);
    setErrorMsg(null);
    setStep('otp');
    onGenerateDemoCode(demoCode);
  };

  const handleResendCode = () => {
    const demoCode = generateSixDigitDemoCode();
    setActiveCode(demoCode);
    setOtpDigits(['', '', '', '', '', '']);
    setErrorMsg(null);
    onGenerateDemoCode(demoCode);
    otpInputRefs.current[0]?.focus();
  };

  const handleOtpChange = (index: number, rawVal: string) => {
    const digitsOnly = rawVal.replace(/\D/g, '');
    if (errorMsg) setErrorMsg(null);

    if (!digitsOnly) {
      setOtpDigits((prev) => {
        const next = [...prev];
        next[index] = '';
        return next;
      });
      return;
    }

    if (digitsOnly.length > 1) {
      const chars = digitsOnly.slice(0, 6).split('');
      setOtpDigits((prev) => {
        const next = [...prev];
        for (let i = 0; i < 6; i++) {
          if (i >= index && chars[i - index] !== undefined) {
            next[i] = chars[i - index];
          }
        }
        return next;
      });
      const focusIdx = Math.min(5, index + chars.length);
      otpInputRefs.current[focusIdx]?.focus();
      return;
    }

    setOtpDigits((prev) => {
      const next = [...prev];
      next[index] = digitsOnly;
      return next;
    });
    if (index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      otpInputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 5) {
      e.preventDefault();
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    const next = ['', '', '', '', '', ''];
    for (let i = 0; i < pasted.length; i++) {
      next[i] = pasted[i];
    }
    setOtpDigits(next);
    setErrorMsg(null);
    otpInputRefs.current[Math.min(5, pasted.length)]?.focus();
  };

  const handleOtpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const entered = otpDigits.join('');
    if (entered.length < 6) {
      setErrorMsg('Please enter the complete 6-digit authenticator code.');
      return;
    }
    if (!activeCode || entered !== activeCode) {
      setErrorMsg('Incorrect 6-digit code. Please enter the exact code shown in the notification above.');
      return;
    }

    setErrorMsg(null);
    onClearDemoCode();
    onVerified({
      email: verifiedEmail,
      licenseKey: verifiedLicense,
      verifiedAt: Date.now(),
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="vip-access-modal-title"
      className="fixed inset-0 z-[135] bg-black/75 backdrop-blur-[2px] flex items-center justify-center p-4 select-none"
      onClick={handleClose}
    >
      <div
        className="w-full max-w-[420px] rounded-[8px] bg-[#1F2433] border border-[#2F364B] shadow-[0_24px_64px_rgba(0,0,0,0.85)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top QUOTEX PRO Brand Banner */}
        <div className="px-6 pt-6 pb-4 bg-[#181C29] border-b border-[#2A3145] flex flex-col items-center text-center">
          <div className="flex items-center gap-2.5 mb-2">
            <img
              src="/assets/aistudio/quotex-white-logo-transparent_3de1cf84.png"
              alt="QUOTEX PRO Logo"
              className="w-[34px] h-[34px] object-contain shrink-0 theme-invert-icon"
            />
            <span className="text-[20px] font-extrabold tracking-[0.06em] text-white leading-none">
              QUOTEX PRO
            </span>
          </div>

          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] bg-[#211836] border border-[#6E34BC] mt-1">
            <img
              src="/assets/icons/icon_live_vip.png"
              alt="VIP Access"
              className="w-[15px] h-[15px] object-contain shrink-0"
            />
            <span
              id="vip-access-modal-title"
              className="text-[11px] font-extrabold tracking-[0.06em] text-[#D8B8FF] uppercase"
            >
              {step === 'credentials' ? 'Admin Verification' : '6-Digit Verification'}
            </span>
          </div>
        </div>

        {onConnectGoogleAdmin ? (
          <div className="p-6 flex flex-col gap-4">
            <p className="text-[12.5px] text-[#9BA3BC] leading-relaxed text-center">
              Sign in with an authorized <span className="text-white font-semibold">Super Admin</span> Gmail or a Sub-Admin Gmail added in Admin Permissions.
            </p>

            {errorMsg && (
              <div className="flex items-start gap-2 px-3 py-2.5 rounded-[5px] bg-[#DE4A3F]/15 border border-[#DE4A3F]/40 text-[#FF7A70] text-[12px] font-semibold">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="button"
              disabled={googleLoading}
              onClick={async () => {
                setErrorMsg(null);
                setGoogleLoading(true);
                try {
                  const ok = await onConnectGoogleAdmin();
                  if (!ok) {
                    setErrorMsg(
                      'Access denied. Only the Main Owner or an authorized Sub-Admin Gmail can open VIP ACCESS.'
                    );
                  }
                } catch {
                  setErrorMsg('Google sign-in failed. Please allow popups and try again.');
                } finally {
                  setGoogleLoading(false);
                }
              }}
              className="w-full h-[44px] px-4 rounded-[6px] bg-white hover:bg-[#F1F5F9] disabled:opacity-60 text-[#111827] text-[13.5px] font-extrabold flex items-center justify-center gap-2.5 cursor-pointer transition-colors"
            >
              <svg className="w-[18px] h-[18px] shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
              </svg>
              <span>{googleLoading ? 'Verifying...' : 'Continue with Google'}</span>
            </button>

            <button
              type="button"
              onClick={handleClose}
              className="h-[38px] px-4 rounded-[6px] bg-[#2B3040] hover:bg-[#353C54] text-[#D6DBE8] text-[12.5px] font-bold cursor-pointer transition-colors"
            >
              Cancel
            </button>
          </div>
        ) : step === 'credentials' ? (
          <form onSubmit={handleCredentialsSubmit} className="p-6 flex flex-col gap-4">
            <p className="text-[12.5px] text-[#9BA3BC] leading-relaxed text-center">
              Enter your authorized admin email address and license password to unlock VIP Access.
            </p>

            {/* 1. Admin Gmail / Email */}
            <div>
              <label
                htmlFor="vip-access-email"
                className="block text-[11px] font-bold uppercase tracking-[0.05em] text-[#8E96B0] mb-1.5"
              >
                Admin Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#7D859F] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="vip-access-email"
                  type="email"
                  autoFocus
                  autoComplete="off"
                  spellCheck={false}
                  value={emailInput}
                  onChange={(e) => {
                    setEmailInput(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder="Enter admin email..."
                  className="w-full h-[42px] pl-9 pr-3 rounded-[6px] bg-[#141824] border border-[#323A52] focus:border-[#0095FF] text-[13px] font-semibold text-white placeholder-[#565E78] focus:outline-none"
                />
              </div>
            </div>

            {/* 2. License Password */}
            <div>
              <label
                htmlFor="vip-access-password"
                className="block text-[11px] font-bold uppercase tracking-[0.05em] text-[#8E96B0] mb-1.5"
              >
                License Password
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-[#7D859F] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="vip-access-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="off"
                  spellCheck={false}
                  value={passwordInput}
                  onChange={(e) => {
                    setPasswordInput(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder="Enter license password..."
                  className="w-full h-[42px] pl-9 pr-10 rounded-[6px] bg-[#141824] border border-[#323A52] focus:border-[#0095FF] text-[13px] font-mono-num font-bold text-white placeholder-[#565E78] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide license password' : 'Show license password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#7D859F] hover:text-white p-1 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {errorMsg && (
              <div className="flex items-start gap-2 px-3 py-2.5 rounded-[5px] bg-[#DE4A3F]/15 border border-[#DE4A3F]/40 text-[#FF7A70] text-[12px] font-semibold">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleClose}
                className="h-[40px] px-4 rounded-[6px] bg-[#2B3040] hover:bg-[#353C54] text-[#D6DBE8] text-[13px] font-bold cursor-pointer transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 h-[40px] px-4 rounded-[6px] bg-[#0FAF59] hover:bg-[#13C264] text-white text-[13px] font-bold flex items-center justify-center gap-2 cursor-pointer transition-all"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Verify & Continue</span>
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleOtpSubmit} className="p-6 flex flex-col gap-4">
            <div className="flex items-center justify-center gap-2 px-3 py-1.5 rounded-[5px] bg-[#141824] border border-[#2B3349] text-[11.5px] font-semibold text-[#A8B1CC]">
              <Check className="w-3.5 h-3.5 text-[#2CE07F] shrink-0" />
              <span className="truncate">{verifiedEmail}</span>
              {isQuickTrustedMode && (
                <span className="px-1.5 py-[1px] rounded-[3px] bg-[#0FAF59]/18 text-[#2CE07F] text-[9.5px] font-extrabold shrink-0">
                  TRUSTED DEVICE
                </span>
              )}
            </div>

            <p className="text-[12.5px] text-[#9BA3BC] leading-relaxed text-center">
              Enter the 6-digit authenticator code generated in the notification at the top of your screen.
            </p>

            {/* 6-Digit Code Input Grid */}
            <div className="flex items-center justify-center gap-2 py-1">
              {otpDigits.map((digit, idx) => (
                <input
                  key={idx}
                  ref={(el) => {
                    otpInputRefs.current[idx] = el;
                  }}
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  autoComplete="one-time-code"
                  aria-label={`Digit ${idx + 1}`}
                  value={digit}
                  onChange={(e) => handleOtpChange(idx, e.target.value)}
                  onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                  onPaste={handleOtpPaste}
                  onFocus={(e) => e.currentTarget.select()}
                  className="w-[44px] sm:w-[48px] h-[50px] rounded-[6px] bg-[#141824] border border-[#323A52] focus:border-[#0095FF] text-center text-[18px] font-mono-num font-extrabold text-white focus:outline-none transition-colors"
                />
              ))}
            </div>

            <div className="flex justify-center">
              <button
                type="button"
                onClick={handleResendCode}
                className="inline-flex items-center gap-1.5 text-[11.5px] font-bold text-[#0095FF] hover:text-[#3DB1FF] cursor-pointer transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Generate New 6-Digit Code</span>
              </button>
            </div>

            {errorMsg && (
              <div className="flex items-start gap-2 px-3 py-2.5 rounded-[5px] bg-[#DE4A3F]/15 border border-[#DE4A3F]/40 text-[#FF7A70] text-[12px] font-semibold">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="flex items-center gap-2.5 pt-1">
              {isQuickTrustedMode ? (
                <button
                  type="button"
                  onClick={handleClose}
                  className="h-[40px] px-4 rounded-[6px] bg-[#2B3040] hover:bg-[#353C54] text-[#D6DBE8] text-[13px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <span>Cancel</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onClearDemoCode();
                    setStep('credentials');
                    setErrorMsg(null);
                  }}
                  className="h-[40px] px-4 rounded-[6px] bg-[#2B3040] hover:bg-[#353C54] text-[#D6DBE8] text-[13px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back</span>
                </button>
              )}
              <button
                type="submit"
                className="flex-1 h-[40px] px-4 rounded-[6px] bg-[#0FAF59] hover:bg-[#13C264] text-white text-[13px] font-bold flex items-center justify-center gap-2 cursor-pointer transition-all"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Verify 6-Digit Code</span>
              </button>
            </div>

            {isQuickTrustedMode && (
              <div className="flex justify-center pt-0.5">
                <button
                  type="button"
                  onClick={() => {
                    onClearDemoCode();
                    setIsQuickTrustedMode(false);
                    setStep('credentials');
                    setErrorMsg(null);
                  }}
                  className="text-[11px] font-semibold text-[#7D859F] hover:text-[#CBD3E6] cursor-pointer transition-colors"
                >
                  Switch Admin Email / Full Verification
                </button>
              </div>
            )}
          </form>
        )}
      </div>
    </div>
  );
};

/* ============================================================================
   3. USER-SIDE CENTER REMINDER / UPDATE MESSAGE OVERLAY (EXACT TIMER)
   ============================================================================ */

interface UserReminderCenterOverlayProps {
  reminder: UserReminderMessage | null;
  utcNowMs: number;
  onDismiss: () => void;
}

export const UserReminderCenterOverlay: React.FC<UserReminderCenterOverlayProps> = ({
  reminder,
  utcNowMs,
  onDismiss,
}) => {
  const isActive = Boolean(reminder && utcNowMs < reminder.expiresAtMs);
  const remainingMs = reminder ? Math.max(0, reminder.expiresAtMs - utcNowMs) : 0;
  const totalMs = reminder ? Math.max(1000, reminder.expiresAtMs - reminder.sentAtMs) : 1000;
  const progressPct = Math.max(0, Math.min(100, (remainingMs / totalMs) * 100));

  return (
    <div className="fixed inset-0 z-[130] flex items-center justify-center p-4 pointer-events-none select-none">
      <AnimatePresence>
        {isActive && reminder && (
          <motion.div
            key={reminder.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            role="dialog"
            aria-modal="false"
            className="keep-light-text w-full max-w-[440px] pointer-events-auto rounded-[10px] bg-[#191E2D]/95 backdrop-blur-md border border-[#3B4462] shadow-[0_28px_72px_rgba(0,0,0,0.85)] overflow-hidden"
          >
            {/* Top progress bar */}
            <div className="h-[3px] w-full bg-[#262C3E]">
              <div
                className="h-full bg-[#0095FF] transition-[width] duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            <div className="p-5 flex flex-col items-center text-center relative">
              <button
                type="button"
                onClick={onDismiss}
                aria-label="Close reminder"
                className="absolute top-3 right-3 w-7 h-7 rounded-[6px] hover:bg-white/10 text-[#8E96B0] hover:text-white flex items-center justify-center cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>

              {/* Icon / Custom Uploaded Image */}
              <div className="w-[64px] h-[64px] rounded-[12px] bg-[#10131D] border border-[#2F3750] flex items-center justify-center mb-3.5 overflow-hidden shadow-inner">
                <img
                  src={reminder.iconSrc}
                  alt="Notice"
                  className="w-[46px] h-[46px] object-contain"
                />
              </div>

              <h3 className="text-[16px] font-extrabold text-white tracking-[0.01em]">
                {reminder.title}
              </h3>

              <p className="text-[13px] text-[#CBD3E6] leading-relaxed mt-2 whitespace-pre-line">
                {reminder.message}
              </p>

              <div className="mt-4 inline-flex items-center gap-1.5 px-3 py-1 rounded-[5px] bg-[#22283A] border border-[#313952] text-[11px] font-mono-num font-bold text-[#9BA3BC]">
                <Clock className="w-3.5 h-3.5 text-[#0095FF]" />
                <span>Auto-closes in {formatCountdownMs(remainingMs)}</span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

/* ============================================================================
   4. USER-SIDE ACCOUNT LOCK OVERLAY (TIMED + TELEGRAM SUPPORT LINK)
   ============================================================================ */

interface UserAccountLockOverlayProps {
  lockState: UserLockState | null;
  utcNowMs: number;
  onOpenAdminGate: () => void;
}

export const UserAccountLockOverlay: React.FC<UserAccountLockOverlayProps> = ({
  lockState,
  utcNowMs,
  onOpenAdminGate,
}) => {
  const isLocked = Boolean(
    lockState?.locked && (lockState.unlockAtMs === null || utcNowMs < lockState.unlockAtMs)
  );
  if (!isLocked || !lockState) return null;

  const remainingMs =
    lockState.unlockAtMs !== null ? Math.max(0, lockState.unlockAtMs - utcNowMs) : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="keep-light-text fixed inset-0 z-[125] bg-[#0D1019]/92 backdrop-blur-md flex items-center justify-center p-4 select-none"
    >
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-[460px] rounded-[10px] bg-[#1B2030] border border-[#EC5543]/45 shadow-[0_28px_80px_rgba(0,0,0,0.9)] overflow-hidden"
      >
        <div className="px-6 pt-6 pb-4 bg-[#151926] border-b border-[#2B3248] flex flex-col items-center text-center">
          <div className="flex items-center gap-2 mb-3">
            <img
              src="/assets/aistudio/quotex-white-logo-transparent_3de1cf84.png"
              alt="QUOTEX PRO"
              className="w-[26px] h-[26px] object-contain"
            />
            <span className="text-[17px] font-extrabold tracking-[0.06em] text-white">
              QUOTEX PRO
            </span>
          </div>

          <div className="w-[54px] h-[54px] rounded-full bg-[#EC5543]/15 border border-[#EC5543]/45 flex items-center justify-center mb-3">
            <Lock className="w-6 h-6 text-[#FF6F61]" />
          </div>

          <h2 className="text-[17px] font-extrabold text-white">
            {lockState.title || 'Account Locked by QUOTEX Official Site'}
          </h2>
        </div>

        <div className="p-6 flex flex-col gap-4 text-center">
          <p className="text-[13px] text-[#CBD3E6] leading-relaxed">
            {lockState.reason ||
              'Your trading account has been temporarily locked by administration. Please contact our official support team to review the reason and unlock your account.'}
          </p>

          <div className="px-4 py-3 rounded-[7px] bg-[#131722] border border-[#2C3349] flex items-center justify-between">
            <span className="text-[11.5px] font-bold uppercase tracking-[0.04em] text-[#8E96B0]">
              Lock Duration
            </span>
            <span className="text-[14px] font-mono-num font-extrabold text-[#FF7A70]">
              {remainingMs !== null ? formatCountdownMs(remainingMs) : 'Until Admin Unlock'}
            </span>
          </div>

          <div className="pt-1 flex flex-col gap-2.5">
            <a
              href={VIP_TELEGRAM_SUPPORT_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full h-[44px] px-4 rounded-[7px] bg-[#0095FF] hover:bg-[#1AA1FF] text-white text-[13.5px] font-extrabold inline-flex items-center justify-center gap-2 transition-all shadow-[0_6px_20px_rgba(0,149,255,0.25)]"
            >
              <Send className="w-4 h-4" />
              <span>Contact Support on Telegram</span>
            </a>

            <div className="text-[11px] text-[#7D859F]">
              Official Support: t.me/Trader_rifat_132
            </div>
          </div>

          <div className="pt-2 border-t border-[#262C3F] flex justify-center">
            <button
              type="button"
              onClick={onOpenAdminGate}
              className="text-[11px] font-semibold text-[#6F7894] hover:text-[#AEB6CC] cursor-pointer transition-colors"
            >
              Admin VIP Access
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
};

/* ============================================================================
   5. CLOSED ACCOUNT / LOGIN BLOCK SCREEN (WITH RED BANNER + SUPPORT EMAIL)
   ============================================================================ */

interface ClosedAccountLoginGateProps {
  open: boolean;
  closedEmail: string | null;
  closedReason: string | null;
  managedUsers: ManagedUserRecord[];
  onLoginSuccess: (user: ManagedUserRecord) => void;
  onOpenAdminGate: () => void;
  onClosePreview?: () => void;
  isPreview?: boolean;
}

export const ClosedAccountLoginGate: React.FC<ClosedAccountLoginGateProps> = ({
  open,
  closedEmail,
  closedReason,
  managedUsers,
  onLoginSuccess,
  onOpenAdminGate,
  onClosePreview,
  isPreview = false,
}) => {
  const [email, setEmail] = useState(closedEmail ?? '');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [loginBannerError, setLoginBannerError] = useState<string | null>(
    closedReason
      ? `Unfortunately, your account has been closed: ${closedReason}`
      : 'Unfortunately, your account has been closed due to a security or policy issue.'
  );

  useEffect(() => {
    if (open) {
      setEmail(closedEmail ?? '');
      setPassword('');
      setLoginBannerError(
        closedReason
          ? `Unfortunately, your account has been closed: ${closedReason}`
          : 'Unfortunately, your account has been closed due to a security or policy issue.'
      );
    }
  }, [open, closedEmail, closedReason]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedEmail = email.trim().toLowerCase();
    if (!cleanedEmail) {
      setLoginBannerError('Please enter your registered email address.');
      return;
    }
    if (!password.trim()) {
      setLoginBannerError('Please enter your account password.');
      return;
    }

    const matchedUser = managedUsers.find(
      (u) => u.email.trim().toLowerCase() === cleanedEmail
    );

    if (matchedUser?.isClosed) {
      setLoginBannerError(
        matchedUser.closedReason
          ? `Unfortunately, your account has been closed (${matchedUser.closedReason}). Login is blocked until reactivated by Admin.`
          : 'Unfortunately, your account has been closed due to a problem. You cannot access your account until Admin reactivates it.'
      );
      return;
    }

    if (matchedUser && !matchedUser.isClosed) {
      onLoginSuccess(matchedUser);
      return;
    }

    setLoginBannerError(
      'Unfortunately, your account has been closed or is not authorized to sign in.'
    );
  };

  const handleCopySupportEmail = () => {
    try {
      void navigator.clipboard?.writeText(VIP_OFFICIAL_SUPPORT_EMAIL);
      setCopiedEmail(true);
      window.setTimeout(() => setCopiedEmail(false), 1800);
    } catch {
      // Ignore
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="keep-light-text fixed inset-0 z-[128] bg-[#121520] flex items-center justify-center p-4 select-none overflow-y-auto"
    >
      <div className="w-full max-w-[440px] rounded-[10px] bg-[#1D2231] border border-[#2F374F] shadow-[0_28px_80px_rgba(0,0,0,0.85)] overflow-hidden my-auto">
        {/* Top Brand Header */}
        <div className="px-6 pt-5 pb-4 bg-[#161A26] border-b border-[#2A3146] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img
              src="/assets/aistudio/quotex-white-logo-transparent_3de1cf84.png"
              alt="QUOTEX PRO"
              className="w-[30px] h-[30px] object-contain"
            />
            <div>
              <div className="text-[18px] font-extrabold tracking-[0.05em] text-white leading-none">
                QUOTEX PRO
              </div>
              <div className="text-[10px] font-bold tracking-[0.05em] text-[#7D859F] mt-1">
                ACCOUNT LOGIN
              </div>
            </div>
          </div>

          {isPreview && onClosePreview && (
            <button
              type="button"
              onClick={onClosePreview}
              className="px-2.5 py-1 rounded-[5px] bg-[#2B3040] hover:bg-[#363E54] text-[11px] font-bold text-[#D6DBE8] cursor-pointer"
            >
              Exit Preview
            </button>
          )}
        </div>

        <div className="p-6 flex flex-col gap-4">
          {/* RED ACCOUNT CLOSED BANNER AT TOP OF LOGIN PAGE */}
          {loginBannerError && (
            <div className="flex items-start gap-2.5 px-3.5 py-3 rounded-[7px] bg-[#DE4A3F]/18 border border-[#EC5543]/55 text-[#FF6B5E]">
              <Ban className="w-4 h-4 shrink-0 mt-0.5 text-[#FF5E50]" />
              <div className="text-[12.5px] font-bold leading-snug">{loginBannerError}</div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
            <div>
              <label
                htmlFor="closed-login-email"
                className="block text-[11px] font-bold uppercase tracking-[0.04em] text-[#8E96B0] mb-1.5"
              >
                Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#7D859F] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="closed-login-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your email..."
                  className="w-full h-[42px] pl-9 pr-3 rounded-[6px] bg-[#131722] border border-[#323A52] focus:border-[#0095FF] text-[13px] font-semibold text-white placeholder-[#565E78] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="closed-login-password"
                className="block text-[11px] font-bold uppercase tracking-[0.04em] text-[#8E96B0] mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-[#7D859F] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="closed-login-password"
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password..."
                  className="w-full h-[42px] pl-9 pr-10 rounded-[6px] bg-[#131722] border border-[#323A52] focus:border-[#0095FF] text-[13px] font-semibold text-white placeholder-[#565E78] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#7D859F] hover:text-white p-1 cursor-pointer"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="w-full h-[42px] rounded-[6px] bg-[#0FAF59] hover:bg-[#13C264] text-white text-[13.5px] font-extrabold cursor-pointer transition-colors mt-1"
            >
              Sign In
            </button>
          </form>

          {/* Direct Support Contact Section on Login Page with Official Email */}
          <div className="mt-1 p-3.5 rounded-[7px] bg-[#141824] border border-[#2B3349] flex flex-col gap-2 text-center">
            <div className="text-[11.5px] font-bold text-[#AEB6CC]">
              Need help or want to appeal your closed account? Contact Support directly:
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <a
                href={`mailto:${VIP_OFFICIAL_SUPPORT_EMAIL}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[5px] bg-[#0095FF]/15 hover:bg-[#0095FF]/25 border border-[#0095FF]/40 text-[#4BB5FF] text-[12px] font-bold transition-colors"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>{VIP_OFFICIAL_SUPPORT_EMAIL}</span>
              </a>
              <button
                type="button"
                onClick={handleCopySupportEmail}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[5px] bg-[#252B3D] hover:bg-[#31384E] text-[#D6DBE8] text-[11px] font-bold cursor-pointer"
              >
                {copiedEmail ? <Check className="w-3.5 h-3.5 text-[#2CE07F]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedEmail ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </div>

          <div className="flex justify-center pt-1">
            <button
              type="button"
              onClick={onOpenAdminGate}
              className="text-[11px] font-semibold text-[#6E7792] hover:text-[#AEB6CC] cursor-pointer transition-colors"
            >
              Admin VIP Access
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   6. VIP ACCESS MAIN ADMIN PAGE (PERSONAL INFO + ALL ACTIVE USERS + 4 CONTROLS)
   ============================================================================ */

type ActiveControlModal =
  | null
  | { type: 'message'; userId: string }
  | { type: 'lock'; userId: string }
  | { type: 'vip'; userId: string }
  | { type: 'close'; userId: string }
  | { type: 'balance'; userId: string };

interface VipAccessPageProps {
  session: VipAccessSession;
  accountEmail: string;
  accountId: string;
  accountCurrency: CurrencyCode;
  profile: AccountProfileState;
  managedUsers: ManagedUserRecord[];
  utcNowMs: number;
  isCloudAdminConnected?: boolean;
  isSuperAdmin?: boolean;
  superAdminEmail?: string;
  cloudAuthEmail?: string | null;
  vipAdminsList?: VipAdminRecord[];
  onConnectCloudAdmin?: () => Promise<boolean>;
  onSwitchGoogleAccount?: () => Promise<void>;
  onAddVipAdmin?: (email: string, label: string) => Promise<{ ok: boolean; msg: string }>;
  onRemoveVipAdmin?: (email: string) => Promise<{ ok: boolean; msg: string }>;
  onSetUserLiveBalance?: (
    user: ManagedUserRecord,
    newLiveBalance: number
  ) => Promise<{ ok: boolean; syncedCloud: boolean; message: string }>;
  onSetUserVipIndicators?: (
    user: ManagedUserRecord,
    enabled: boolean
  ) => Promise<{ ok: boolean; syncedCloud: boolean; message: string }>;
  onSetUserVipMember?: (
    user: ManagedUserRecord,
    enabled: boolean
  ) => Promise<{ ok: boolean; syncedCloud: boolean; message: string }>;
  onSetUserAdvancedCharts?: (
    user: ManagedUserRecord,
    enabled: boolean,
    expiresAtMs: number,
    durationLabel: string
  ) => Promise<{ ok: boolean; syncedCloud: boolean; message: string }>;
  advancedChartsConfig?: AdvancedChartsConfig;
  onSaveAdvancedChartsConfig?: (
    next: AdvancedChartsConfig
  ) => Promise<{ ok: boolean; syncedCloud: boolean; message: string }>;
  onOpenAdvancedChartsPreview?: () => void;
  onUpdateUser: (userId: string, updater: (prev: ManagedUserRecord) => ManagedUserRecord) => void;
  onPreviewClosedUser: (user: ManagedUserRecord) => void;
  onOpenVipMembers?: () => void;
  onRevokeDemoLicense?: (licenseKey: string) => void;
  depositRequests?: CloudDepositRequest[];
  depositRulesPending?: boolean;
  depositHistoryLoading?: boolean;
  onLoadDepositHistory?: (force?: boolean) => Promise<void> | void;
  onReviewDeposit?: (
    request: CloudDepositRequest,
    nextStatus: DepositRequestStatus,
    options?: { adminNote?: string; creditLiveBalance?: boolean; refundLiveBalance?: boolean }
  ) => Promise<{ ok: boolean; message: string }>;
  onDeleteDeposit?: (
    request: CloudDepositRequest
  ) => Promise<{ ok: boolean; message: string }>;
  onEditDeposit?: (
    input: SuperAdminEditDepositInput
  ) => Promise<{ ok: boolean; message: string }>;
  withdrawalRequests?: CloudWithdrawalRequest[];
  withdrawalRulesPending?: boolean;
  withdrawalHistoryLoading?: boolean;
  onLoadWithdrawalHistory?: (force?: boolean) => Promise<void> | void;
  onReviewWithdrawal?: (
    request: CloudWithdrawalRequest,
    nextStatus: WithdrawalRequestStatus,
    options?: { adminNote?: string; refundLiveBalance?: boolean }
  ) => Promise<{ ok: boolean; message: string }>;
  onEditWithdrawal?: (
    input: SuperAdminEditWithdrawalInput
  ) => Promise<{ ok: boolean; message: string }>;
  onUpdateAdvanceFeeStatus?: (
    request: CloudWithdrawalRequest,
    nextFeeStatus: AdvanceFeeStatus,
    options?: { feeAmount?: number; feePaymentMethod?: string; adminNote?: string }
  ) => Promise<{ ok: boolean; message: string }>;
  accountMode?: AccountMode;
  ownLiveBalance?: number;
  ownTransactions?: FinancialTransactionRecord[];
  onCreateOwnTransaction?: (input: AdminCreateOwnTransactionInput) => {
    ok: boolean;
    message: string;
  };
  onReviewOwnTransaction?: (
    tx: FinancialTransactionRecord,
    nextStatus: FinancialTransactionStatus,
    options?: { refundLiveBalance?: boolean }
  ) => { ok: boolean; message: string };
  onEditOwnTransaction?: (input: AdminEditOwnTransactionInput) => {
    ok: boolean;
    message: string;
  };
  onDeleteOwnTransaction?: (tx: FinancialTransactionRecord) => {
    ok: boolean;
    message: string;
  };
  onSaveLiveBalance?: (nextBalance: number) => void;
  onSwitchToLive?: () => void;
  onOpenMyAccount?: () => void;
  globalNotifications?: GlobalNotificationRecord[];
  notifRulesPending?: boolean;
  onPublishGlobalNotification?: (input: {
    title: string;
    body: string;
    promoCode?: string;
    subNote?: string;
    banner?: string;
    action?: GlobalNotificationAction;
  }) => Promise<{ ok: boolean; message: string }>;
  onDeleteGlobalNotification?: (notifId: string) => Promise<{ ok: boolean; message: string }>;
  identityVerifications?: CloudIdentityVerification[];
  identityVerificationLogs?: CloudIdentityVerificationLog[];
  verifiedVaultRecords?: CloudVerifiedDocumentVault[];
  docVerificationUnavailable?: boolean;
  onReviewIdentityVerification?: (
    request: CloudIdentityVerification,
    decision: 'approved' | 'rejected',
    options?: {
      rejectionReason?: string;
      rejectedSides?: IdentityRejectedSide[];
    }
  ) => Promise<{ ok: boolean; message: string }>;
  onUpdateVaultNote?: (input: {
    targetOwnerUid: string;
    caseStatus: VaultCaseStatus;
    adminNotes: string;
  }) => Promise<{ ok: boolean; message: string }>;
  onArchiveExistingApproved?: (
    records: CloudIdentityVerification[]
  ) => Promise<{ ok: boolean; message: string }>;
  onFinancialActiveChange?: (active: boolean) => void;
  standaloneAdminMode?: boolean;
  kpiStripSlot?: React.ReactNode;
  onRefreshDeposits?: () => Promise<void>;
  onRefreshPendingDeposits?: () => Promise<void>;
  onRefreshWithdrawals?: () => Promise<void>;
  onRefreshPendingWithdrawals?: () => Promise<void>;
  onRefreshUsers?: () => Promise<void>;
  adminUsersLoading?: boolean;
  adminUsersLoaded?: boolean;
  onRefreshVipAdmins?: () => Promise<void>;
  adminAdminsLoading?: boolean;
  onRefreshDocuments?: () => Promise<void>;
  adminDocsLoading?: boolean;
  onRefreshVault?: () => Promise<void>;
  adminVaultLoading?: boolean;
  onRefreshGlobalNotifications?: () => Promise<void>;
  adminNotifsLoading?: boolean;
  onRefreshAdvancedChartsConfig?: () => Promise<void>;
  adminAdvChartsLoading?: boolean;
  adminIndicatorSettingsProp?: AdminIndicatorSettings;
  onSaveAdminIndicatorSettings?: (
    next: AdminIndicatorSettings
  ) => Promise<{ ok: boolean; syncedCloud: boolean; message: string }>;
  onRefreshAdminIndicatorSettings?: () => Promise<void>;
  adminIndicatorLoading?: boolean;
  adminChartsSettingsProp?: AdminChartsSettings;
  onSaveAdminChartsSettings?: (
    next: AdminChartsSettings
  ) => Promise<{ ok: boolean; syncedCloud: boolean; message: string }>;
  onRefreshAdminChartsSettings?: () => Promise<void>;
  adminChartsLoading?: boolean;
  onBackToTrade: () => void;
}

export const VipAccessPage: React.FC<VipAccessPageProps> = ({
  session,
  accountEmail,
  accountId,
  accountCurrency,
  profile,
  managedUsers,
  utcNowMs,
  isCloudAdminConnected = false,
  isSuperAdmin = false,
  superAdminEmail = 'cr24.7.support@gmail.com',
  cloudAuthEmail = null,
  vipAdminsList = [],
  onConnectCloudAdmin,
  onSwitchGoogleAccount,
  onAddVipAdmin,
  onRemoveVipAdmin,
  onSetUserLiveBalance,
  onSetUserVipIndicators,
  onSetUserVipMember,
  onSetUserAdvancedCharts,
  advancedChartsConfig,
  onSaveAdvancedChartsConfig,
  onOpenAdvancedChartsPreview,
  onUpdateUser,
  onPreviewClosedUser,
  onOpenVipMembers,
  onRevokeDemoLicense,
  depositRequests = [],
  depositRulesPending = false,
  depositHistoryLoading = false,
  onLoadDepositHistory,
  onReviewDeposit,
  onDeleteDeposit,
  onEditDeposit,
  withdrawalRequests = [],
  withdrawalRulesPending = false,
  withdrawalHistoryLoading = false,
  onLoadWithdrawalHistory,
  onReviewWithdrawal,
  onEditWithdrawal,
  onUpdateAdvanceFeeStatus,
  accountMode = 'live',
  ownLiveBalance = 0,
  ownTransactions = [],
  onCreateOwnTransaction,
  onReviewOwnTransaction,
  onEditOwnTransaction,
  onDeleteOwnTransaction,
  onSaveLiveBalance,
  onSwitchToLive,
  onOpenMyAccount,
  globalNotifications = [],
  notifRulesPending = false,
  onPublishGlobalNotification,
  onDeleteGlobalNotification,
  identityVerifications = [],
  identityVerificationLogs = [],
  verifiedVaultRecords = [],
  docVerificationUnavailable = false,
  onReviewIdentityVerification,
  onUpdateVaultNote,
  onArchiveExistingApproved,
  onFinancialActiveChange,
  standaloneAdminMode = false,
  kpiStripSlot,
  onRefreshDeposits,
  onRefreshPendingDeposits,
  onRefreshWithdrawals,
  onRefreshPendingWithdrawals,
  onRefreshUsers,
  adminUsersLoading = false,
  adminUsersLoaded = false,
  onRefreshVipAdmins,
  adminAdminsLoading = false,
  onRefreshDocuments,
  adminDocsLoading = false,
  onRefreshVault,
  adminVaultLoading = false,
  onRefreshGlobalNotifications,
  adminNotifsLoading = false,
  onRefreshAdvancedChartsConfig,
  adminAdvChartsLoading = false,
  adminIndicatorSettingsProp,
  onSaveAdminIndicatorSettings,
  onRefreshAdminIndicatorSettings,
  adminIndicatorLoading = false,
  adminChartsSettingsProp,
  onSaveAdminChartsSettings,
  onRefreshAdminChartsSettings,
  adminChartsLoading = false,
  onBackToTrade,
}) => {
  const isBn = false;
  const [usersPageOpen, setUsersPageOpen] = useState(false);
  const [usersSubTab, setUsersSubTab] = useState<
    null | 'details' | 'balance' | 'vip' | 'lock' | 'close'
  >(null);
  const [depositServiceOpen, setDepositServiceOpen] = useState(false);
  const [withdrawalServiceOpen, setWithdrawalServiceOpen] = useState(false);
  const [withdrawalFeeOpen, setWithdrawalFeeOpen] = useState(false);
  const [docVerificationTab, setDocVerificationTab] = useState<DocVerificationAdminTab | null>(
    null
  );
  const [serviceAccessVaultOpen, setServiceAccessVaultOpen] = useState(false);
  const [adminPermPageOpen, setAdminPermPageOpen] = useState(false);
  const [notifPageOpen, setNotifPageOpen] = useState(false);
  const [expandedSection, setExpandedSection] = useState<
    null | 'website' | 'giveVipAccess' | 'financial' | 'users' | 'documents' | 'paymentPolicy' | 'support' | 'brokerMaintenance'
  >(null);
  const toggleSection = (
    key: 'website' | 'giveVipAccess' | 'financial' | 'users' | 'documents' | 'paymentPolicy' | 'support' | 'brokerMaintenance'
  ) => {
    setExpandedSection((prev) => (prev === key ? null : key));
  };
  const [giveVipPageView, setGiveVipPageView] = useState<null | 'indicators' | 'advancedCharts'>(
    null
  );
  const [giveVipSearch, setGiveVipSearch] = useState('');
  const [giveVipBusyUserId, setGiveVipBusyUserId] = useState<string | null>(null);
  const [giveVipStatusMsg, setGiveVipStatusMsg] = useState<{ ok: boolean; text: string } | null>(
    null
  );
  const [chartsAccessModalView, setChartsAccessModalView] = useState<
    null | 'vipUsers' | 'addUsers'
  >(null);
  const [chartsAccessSearch, setChartsAccessSearch] = useState('');
  const [managingChartUser, setManagingChartUser] = useState<ManagedUserRecord | null>(null);
  const [managingChartMode, setManagingChartMode] = useState<'manage' | 'add'>('manage');
  const [selectedChartDurationKey, setSelectedChartDurationKey] = useState<string>('1h');
  const [chartsAccessBusy, setChartsAccessBusy] = useState(false);
  const [chartsAccessStatusMsg, setChartsAccessStatusMsg] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);
  const effectiveAdvChartsConfig = advancedChartsConfig ?? DEFAULT_ADVANCED_CHARTS_CONFIG;
  const [otcDataFeedOpen, setOtcDataFeedOpen] = useState(false);
  const handleOpenOtcDataFeed = () => {
    setOtcDataFeedOpen(true);
    if (onRefreshAdvancedChartsConfig) {
      void onRefreshAdvancedChartsConfig();
    }
  };
  const [advanceChartsAdminOpen, setAdvanceChartsAdminOpen] = useState(false);
  const [advDraft, setAdvDraft] = useState<AdvancedChartsConfig>(() => effectiveAdvChartsConfig);
  const [advBusy, setAdvBusy] = useState(false);
  const [advStatusMsg, setAdvStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => {
    setAdvDraft(advancedChartsConfig ?? DEFAULT_ADVANCED_CHARTS_CONFIG);
  }, [advancedChartsConfig]);

  // Charts Setting (+ Pair Manage) & Indicator Setting states
  const [chartsSettings, setChartsSettings] = useState<AdminChartsSettings>(() =>
    adminChartsSettingsProp ?? loadAdminChartsSettings()
  );
  const [chartsDraft, setChartsDraft] = useState<AdminChartsSettings>(() =>
    adminChartsSettingsProp ?? loadAdminChartsSettings()
  );
  const [chartsSettingOpen, setChartsSettingOpen] = useState(false);
  const [chartsSaving, setChartsSaving] = useState(false);
  const [chartsStatusMsg, setChartsStatusMsg] = useState<{ ok: boolean; text: string } | null>(
    null
  );
  const [pairManageOpen, setPairManageOpen] = useState(false);
  const [pairManageSearch, setPairManageSearch] = useState('');
  const [pairManageCategory, setPairManageCategory] = useState<
    'all' | 'currencies' | 'crypto' | 'commodities' | 'stocks'
  >('all');

  const [indicatorSettings, setIndicatorSettings] = useState<AdminIndicatorSettings>(() =>
    adminIndicatorSettingsProp ?? loadAdminIndicatorSettings()
  );
  const [indicatorDraft, setIndicatorDraft] = useState<AdminIndicatorSettings>(() =>
    adminIndicatorSettingsProp ?? loadAdminIndicatorSettings()
  );
  const [indicatorSettingOpen, setIndicatorSettingOpen] = useState(false);
  const [indicatorSaving, setIndicatorSaving] = useState(false);
  const [indicatorStatusMsg, setIndicatorStatusMsg] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  useEffect(() => {
    if (adminChartsSettingsProp) {
      setChartsSettings(adminChartsSettingsProp);
      setChartsDraft(adminChartsSettingsProp);
    }
  }, [adminChartsSettingsProp]);

  useEffect(() => {
    if (adminIndicatorSettingsProp) {
      setIndicatorSettings(adminIndicatorSettingsProp);
      setIndicatorDraft(adminIndicatorSettingsProp);
    }
  }, [adminIndicatorSettingsProp]);

  const handleOpenChartsSetting = () => {
    const latest = adminChartsSettingsProp ?? loadAdminChartsSettings();
    setChartsSettings(latest);
    setChartsDraft(latest);
    setChartsStatusMsg(null);
    setChartsSettingOpen(true);
    if (onRefreshAdminChartsSettings) {
      void onRefreshAdminChartsSettings();
    }
  };

  const handleOpenIndicatorSetting = () => {
    const latest = adminIndicatorSettingsProp ?? loadAdminIndicatorSettings();
    setIndicatorSettings(latest);
    setIndicatorDraft(latest);
    setIndicatorStatusMsg(null);
    setIndicatorSettingOpen(true);
    if (onRefreshAdminIndicatorSettings) {
      void onRefreshAdminIndicatorSettings();
    }
  };

  useEffect(() => {
    return subscribeAdminPlatformSettings((kind) => {
      if (kind === 'charts' || kind === 'both') {
        setChartsSettings(loadAdminChartsSettings());
      }
      if (kind === 'indicators' || kind === 'both') {
        setIndicatorSettings(loadAdminIndicatorSettings());
      }
    });
  }, []);
  const [paymentPolicy, setPaymentPolicy] = useState<CloudPaymentPolicy>(DEFAULT_PAYMENT_POLICY);
  const [paymentPolicyOpen, setPaymentPolicyOpen] = useState(false);
  const [paymentPolicyTab, setPaymentPolicyTab] = useState<PaymentPolicyTab>('binance');
  const [memberSupportOpen, setMemberSupportOpen] = useState(false);
  const [memberSupportStats, setMemberSupportStats] = useState({ total: 0, open: 0, unread: 0 });
  const [brokerMaintenanceOpen, setBrokerMaintenanceOpen] = useState(false);
  const [brokerMaintenanceConfig, setBrokerMaintenanceConfig] =
    useState<CloudBrokerMaintenanceConfig>(() => getBrokerMaintenanceConfig());
  const [brokerQuotaState, setBrokerQuotaState] = useState<FirestoreQuotaLockState>(() =>
    getFirestoreQuotaLockState()
  );
  const [brokerQuickBusy, setBrokerQuickBusy] = useState(false);
  const [brokerRefreshing, setBrokerRefreshing] = useState(false);
  const [brokerQuotaChecking, setBrokerQuotaChecking] = useState(false);
  const [brokerQuickMsg, setBrokerQuickMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const isBrokerMaintenanceActiveView =
    expandedSection === 'brokerMaintenance' || brokerMaintenanceOpen;

  useEffect(() => {
    const unsubQuota = subscribeFirestoreQuotaLock((next) => {
      setBrokerQuotaState(next);
    });
    return () => {
      unsubQuota();
    };
  }, []);

  useEffect(() => {
    // Strictly load & live-sync Broker Maintenance from Firestore ONLY when opened/expanded.
    if (!isBrokerMaintenanceActiveView) return;
    const unsubBroker = subscribeBrokerMaintenanceState((next) => {
      setBrokerMaintenanceConfig({ ...DEFAULT_BROKER_MAINTENANCE_CONFIG, ...next });
    });
    return () => {
      unsubBroker();
    };
  }, [isBrokerMaintenanceActiveView]);

  const handleRefreshBrokerConfig = async () => {
    setBrokerRefreshing(true);
    setBrokerQuickMsg(null);
    try {
      const latest = await refreshBrokerMaintenanceConfig();
      setBrokerMaintenanceConfig({ ...DEFAULT_BROKER_MAINTENANCE_CONFIG, ...latest });
      setBrokerQuickMsg({
        ok: true,
        text: 'Synced latest Broker Maintenance status from Firebase.',
      });
    } catch {
      setBrokerQuickMsg({
        ok: false,
        text: 'Could not refresh from Firebase right now. Showing last cached state.',
      });
    } finally {
      setBrokerRefreshing(false);
    }
  };

  const handleQuickToggleMaintenance = async () => {
    if (!isCloudAdminConnected) {
      setBrokerQuickMsg({
        ok: false,
        text: 'Sign in with a verified Admin Google account to toggle live.',
      });
      return;
    }
    const nextEnabled = !brokerMaintenanceConfig.maintenanceEnabled;
    setBrokerQuickBusy(true);
    setBrokerQuickMsg(null);
    try {
      await publishBrokerMaintenanceConfig({
        maintenanceEnabled: nextEnabled,
        headline: brokerMaintenanceConfig.headline,
        message: brokerMaintenanceConfig.message,
        subBadge: brokerMaintenanceConfig.subBadge,
        maintenanceReason: brokerMaintenanceConfig.maintenanceReason,
        estimatedReturnAtMs: nextEnabled ? brokerMaintenanceConfig.estimatedReturnAtMs : 0,
        autoDisableOnReturn: brokerMaintenanceConfig.autoDisableOnReturn,
        showSupportLink: brokerMaintenanceConfig.showSupportLink,
        supportUrl: brokerMaintenanceConfig.supportUrl,
        supportLabel: brokerMaintenanceConfig.supportLabel,
        allowRetryButton: brokerMaintenanceConfig.allowRetryButton,
        tradingPaused: brokerMaintenanceConfig.tradingPaused,
        readOnlyMode: brokerMaintenanceConfig.readOnlyMode,
        blockNewRegistrations: brokerMaintenanceConfig.blockNewRegistrations,
        bannerNoticeEnabled: brokerMaintenanceConfig.bannerNoticeEnabled,
        bannerNoticeText: brokerMaintenanceConfig.bannerNoticeText,
      });
      setBrokerQuickMsg({
        ok: true,
        text: nextEnabled
          ? 'Website is now OFF (Under Maintenance live for all visitors). Admin Dashboard remains open.'
          : 'Website is now ON (Live for all traders).',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setBrokerQuickMsg({
        ok: false,
        text:
          msg.toLowerCase().includes('quota') || msg.toLowerCase().includes('resource')
            ? 'Firebase quota reached. Admin Dashboard remains open; live update resumes when quota resets.'
            : 'Could not update maintenance mode right now. Ensure Firestore rules are deployed.',
      });
    } finally {
      setBrokerQuickBusy(false);
    }
  };

  const handleQuickCheckQuota = async () => {
    setBrokerQuotaChecking(true);
    setBrokerQuickMsg(null);
    try {
      const healthy = await probeFirestoreQuotaHealth();
      setBrokerQuickMsg({
        ok: healthy,
        text: healthy
          ? 'Firebase Firestore quota is healthy.'
          : 'Firebase daily quota exhausted — trading site is automatically Under Maintenance.',
      });
    } finally {
      setBrokerQuotaChecking(false);
    }
  };
  const [binanceServerStatus, setBinanceServerStatus] = useState({
    loaded: false,
    configured: false,
    payId: '',
    qrUrl: '',
    pollIntervalMs: 6000,
  });

  const isFinancialOrPolicyActive =
    expandedSection === 'financial' ||
    expandedSection === 'paymentPolicy' ||
    depositServiceOpen ||
    withdrawalServiceOpen ||
    withdrawalFeeOpen ||
    paymentPolicyOpen;
  const isSupportSectionActive =
    expandedSection === 'support' || memberSupportOpen;

  useEffect(() => {
    onFinancialActiveChange?.(isFinancialOrPolicyActive);
  }, [isFinancialOrPolicyActive, onFinancialActiveChange]);

  useEffect(() => {
    return () => {
      onFinancialActiveChange?.(false);
    };
  }, [onFinancialActiveChange]);

  const [paymentPolicyLoading, setPaymentPolicyLoading] = useState(false);

  const handleRefreshPaymentPolicy = async () => {
    setPaymentPolicyLoading(true);
    try {
      const nextPolicy = await fetchPaymentPolicyOnce();
      setPaymentPolicy(nextPolicy);
    } catch {
      // Keep safe defaults if rules are still pending deployment
    } finally {
      setPaymentPolicyLoading(false);
    }
  };

  useManualPullRefresh(
    usersPageOpen && Boolean(onRefreshUsers),
    'vip-users',
    'Refreshing users...',
    onRefreshUsers
  );
  useManualPullRefresh(
    giveVipPageView !== null && Boolean(onRefreshUsers),
    'vip-give-access',
    'Refreshing users...',
    onRefreshUsers
  );
  useManualPullRefresh(
    chartsAccessModalView !== null && Boolean(onRefreshUsers),
    'vip-charts-access',
    'Refreshing users...',
    onRefreshUsers
  );
  useManualPullRefresh(
    (otcDataFeedOpen || advanceChartsAdminOpen) && Boolean(onRefreshAdvancedChartsConfig),
    'vip-adv-charts',
    'Refreshing OTC Data Feed...',
    onRefreshAdvancedChartsConfig
  );
  useManualPullRefresh(
    chartsSettingOpen && Boolean(onRefreshAdminChartsSettings),
    'vip-charts-setting',
    'Refreshing Charts Setting...',
    onRefreshAdminChartsSettings
  );
  useManualPullRefresh(
    indicatorSettingOpen && Boolean(onRefreshAdminIndicatorSettings),
    'vip-indicator-setting',
    'Refreshing Indicators Setting...',
    onRefreshAdminIndicatorSettings
  );
  useManualPullRefresh(
    adminPermPageOpen && Boolean(onRefreshVipAdmins),
    'vip-admins',
    'Refreshing admins...',
    onRefreshVipAdmins
  );
  useManualPullRefresh(
    notifPageOpen && Boolean(onRefreshGlobalNotifications),
    'vip-notifs',
    'Refreshing notifications...',
    onRefreshGlobalNotifications
  );

  // Strict per-section lazy fetch: only fetch THAT specific section's live data when opened (zero auto reads on Dashboard mount)
  useEffect(() => {
    if (depositServiceOpen && onRefreshPendingDeposits) {
      void onRefreshPendingDeposits();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [depositServiceOpen]);

  useEffect(() => {
    if ((withdrawalServiceOpen || withdrawalFeeOpen) && onRefreshPendingWithdrawals) {
      void onRefreshPendingWithdrawals();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [withdrawalServiceOpen, withdrawalFeeOpen]);

  useEffect(() => {
    if ((usersPageOpen || giveVipPageView !== null) && onRefreshUsers) {
      void onRefreshUsers();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [usersPageOpen, giveVipPageView]);

  useEffect(() => {
    if (adminPermPageOpen && onRefreshVipAdmins) {
      void onRefreshVipAdmins();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adminPermPageOpen]);

  useEffect(() => {
    if (notifPageOpen && onRefreshGlobalNotifications) {
      void onRefreshGlobalNotifications();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notifPageOpen]);

  useEffect(() => {
    if (paymentPolicyOpen) {
      void handleRefreshPaymentPolicy();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paymentPolicyOpen]);

  useEffect(() => {
    if (!depositServiceOpen && !paymentPolicyOpen) return;
    let active = true;
    fetch('/api/binance/config', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setBinanceServerStatus({
          loaded: true,
          configured: Boolean(data.configured),
          payId: typeof data.payId === 'string' ? data.payId : '',
          qrUrl: typeof data.qrUrl === 'string' ? data.qrUrl : '',
          pollIntervalMs:
            typeof data.pollIntervalMs === 'number' && data.pollIntervalMs >= 4000
              ? data.pollIntervalMs
              : 6000,
        });
      })
      .catch(() => {
        if (active) {
          setBinanceServerStatus((prev) => ({ ...prev, loaded: true, configured: false }));
        }
      });
    return () => {
      active = false;
    };
  }, [depositServiceOpen, paymentPolicyOpen]);
  const [panelSearchOpen, setPanelSearchOpen] = useState(false);
  const [panelSearchQuery, setPanelSearchQuery] = useState('');
  const [recentPanelIds, setRecentPanelIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('qx_vip_recent_panels_v1');
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed)
        ? parsed.filter((x): x is string => typeof x === 'string').slice(0, 8)
        : [];
    } catch {
      return [];
    }
  });
  const panelSearchInputRef = useRef<HTMLInputElement>(null);
  const [expandedUserIds, setExpandedUserIds] = useState<Record<string, boolean>>({});
  const [highlightedUserId, setHighlightedUserId] = useState<string | null>(null);

  const docVerificationCounts = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let rejected = 0;
    for (const r of identityVerifications) {
      if (r.verificationStatus === 'approved') approved += 1;
      else if (r.verificationStatus === 'rejected') rejected += 1;
      else pending += 1;
    }
    return {
      pending,
      approved,
      rejected,
      vault: verifiedVaultRecords.length,
      logs: identityVerificationLogs.length,
    };
  }, [identityVerifications, identityVerificationLogs, verifiedVaultRecords]);

  const approvedIdentityRecords = useMemo(
    () => identityVerifications.filter((r) => r.verificationStatus === 'approved'),
    [identityVerifications]
  );

  // Global Notifications Broadcast composer states
  const [gnTitle, setGnTitle] = useState('');
  const [gnBody, setGnBody] = useState('');
  const [gnPromoCode, setGnPromoCode] = useState('');
  const [gnSubNote, setGnSubNote] = useState('');
  const [gnBanner, setGnBanner] = useState('');
  const [gnAction, setGnAction] = useState<GlobalNotificationAction>('none');
  const [gnSaving, setGnSaving] = useState(false);
  const [gnDeletingId, setGnDeletingId] = useState<string | null>(null);
  const [gnFeedback, setGnFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  // All Active Users email search & filter
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'online' | 'vip' | 'locked' | 'closed'>(
    'all'
  );
  const [controlModal, setControlModal] = useState<ActiveControlModal>(null);

  // Unified single-step hardware/browser Back button support inside the Admin Panel
  useBackHandler(expandedSection !== null, () => setExpandedSection(null), 15);
  useBackHandler(usersPageOpen, () => setUsersPageOpen(false), 20);
  useBackHandler(depositServiceOpen, () => setDepositServiceOpen(false), 20);
  useBackHandler(withdrawalServiceOpen, () => setWithdrawalServiceOpen(false), 20);
  useBackHandler(withdrawalFeeOpen, () => setWithdrawalFeeOpen(false), 20);
  useBackHandler(docVerificationTab !== null, () => setDocVerificationTab(null), 20);
  useBackHandler(serviceAccessVaultOpen, () => setServiceAccessVaultOpen(false), 20);
  useBackHandler(adminPermPageOpen, () => setAdminPermPageOpen(false), 20);
  useBackHandler(notifPageOpen, () => setNotifPageOpen(false), 20);
  useBackHandler(giveVipPageView !== null, () => setGiveVipPageView(null), 20);
  useBackHandler(otcDataFeedOpen, () => setOtcDataFeedOpen(false), 20);
  useBackHandler(advanceChartsAdminOpen, () => setAdvanceChartsAdminOpen(false), 20);
  useBackHandler(chartsSettingOpen, () => setChartsSettingOpen(false), 20);
  useBackHandler(pairManageOpen, () => setPairManageOpen(false), 20);
  useBackHandler(indicatorSettingOpen, () => setIndicatorSettingOpen(false), 20);
  useBackHandler(paymentPolicyOpen, () => setPaymentPolicyOpen(false), 20);
  useBackHandler(memberSupportOpen, () => setMemberSupportOpen(false), 20);
  useBackHandler(brokerMaintenanceOpen, () => setBrokerMaintenanceOpen(false), 20);
  useBackHandler(chartsAccessModalView !== null, () => setChartsAccessModalView(null), 30);
  useBackHandler(usersSubTab !== null, () => setUsersSubTab(null), 30);
  useBackHandler(panelSearchOpen, () => setPanelSearchOpen(false), 35);
  useBackHandler(managingChartUser !== null, () => setManagingChartUser(null), 40);
  useBackHandler(controlModal !== null, () => setControlModal(null), 40);

  useEffect(() => {
    if (!panelSearchOpen) return;
    const t = window.setTimeout(() => panelSearchInputRef.current?.focus(), 60);
    return () => window.clearTimeout(t);
  }, [panelSearchOpen]);

  useEffect(() => {
    if (
      !usersPageOpen &&
      !adminPermPageOpen &&
      !notifPageOpen &&
      !panelSearchOpen &&
      !giveVipPageView &&
      !chartsAccessModalView &&
      !managingChartUser &&
      !otcDataFeedOpen &&
      !advanceChartsAdminOpen &&
      !chartsSettingOpen &&
      !pairManageOpen &&
      !indicatorSettingOpen
    ) {
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !controlModal) {
        if (pairManageOpen) setPairManageOpen(false);
        else if (chartsSettingOpen) setChartsSettingOpen(false);
        else if (indicatorSettingOpen) setIndicatorSettingOpen(false);
        else if (managingChartUser) setManagingChartUser(null);
        else if (chartsAccessModalView) setChartsAccessModalView(null);
        else if (otcDataFeedOpen) setOtcDataFeedOpen(false);
        else if (advanceChartsAdminOpen) setAdvanceChartsAdminOpen(false);
        else if (giveVipPageView) setGiveVipPageView(null);
        else if (panelSearchOpen) setPanelSearchOpen(false);
        else if (notifPageOpen) setNotifPageOpen(false);
        else if (adminPermPageOpen) setAdminPermPageOpen(false);
        else if (usersPageOpen) {
          setUsersSubTab(null);
          setUsersPageOpen(false);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    usersPageOpen,
    usersSubTab,
    adminPermPageOpen,
    notifPageOpen,
    panelSearchOpen,
    giveVipPageView,
    chartsAccessModalView,
    managingChartUser,
    otcDataFeedOpen,
    advanceChartsAdminOpen,
    chartsSettingOpen,
    pairManageOpen,
    indicatorSettingOpen,
    controlModal,
  ]);

  // Control Modal 1: Reminder / Update Message states
  const [msgTitle, setMsgTitle] = useState('Important Platform Update');
  const [msgBody, setMsgBody] = useState('');
  const [msgIconSrc, setMsgIconSrc] = useState(PRESET_MESSAGE_ICONS[0].src);
  const [msgDurationValue, setMsgDurationValue] = useState('30');
  const [msgDurationUnit, setMsgDurationUnit] = useState<'sec' | 'min' | 'hr'>('sec');
  const msgImageInputRef = useRef<HTMLInputElement>(null);

  // Control Modal 2: Lock Account states
  const [lockTitle, setLockTitle] = useState('Account Locked by QUOTEX Official Site');
  const [lockReason, setLockReason] = useState(
    'Your account has been temporarily locked by Admin for security verification. Please contact official support to unlock your account.'
  );
  const [lockDurationValue, setLockDurationValue] = useState('10');
  const [lockDurationUnit, setLockDurationUnit] = useState<'sec' | 'min' | 'hr' | 'day' | 'forever'>(
    'min'
  );

  // Control Modal 3: VIP Indicators access toggle state
  const [vipIndDraft, setVipIndDraft] = useState(false);
  const [vipSaving, setVipSaving] = useState(false);
  const [vipFeedback, setVipFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  // Control Modal 4: Close Account states
  const [closeReasonDraft, setCloseReasonDraft] = useState(
    'Account closed due to administrative policy violation or security review.'
  );

  // Control Modal 5: Live Balance Edit states
  const [balanceMode, setBalanceMode] = useState<'set' | 'add' | 'sub'>('set');
  const [balanceDraft, setBalanceDraft] = useState('500');
  const [balanceSaving, setBalanceSaving] = useState(false);
  const [balanceFeedback, setBalanceFeedback] = useState<{ ok: boolean; msg: string } | null>(
    null
  );
  const [connectingCloud, setConnectingCloud] = useState(false);

  // Super Admin: Delegated Sub-Admin Gmail management
  const [adminEmailInput, setAdminEmailInput] = useState('');
  const [adminLabelInput, setAdminLabelInput] = useState('');
  const [adminSaving, setAdminSaving] = useState(false);
  const [adminRemovingEmail, setAdminRemovingEmail] = useState<string | null>(null);
  const [adminPermFeedback, setAdminPermFeedback] = useState<{ ok: boolean; msg: string } | null>(
    null
  );

  const handleAddAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onAddVipAdmin || adminSaving) return;
    setAdminSaving(true);
    setAdminPermFeedback(null);
    try {
      const res = await onAddVipAdmin(adminEmailInput, adminLabelInput);
      setAdminPermFeedback(res);
      if (res.ok) {
        setAdminEmailInput('');
        setAdminLabelInput('');
      }
    } finally {
      setAdminSaving(false);
    }
  };

  const handleRemoveAdminClick = async (email: string) => {
    if (!onRemoveVipAdmin || adminRemovingEmail) return;
    setAdminRemovingEmail(email);
    setAdminPermFeedback(null);
    try {
      const res = await onRemoveVipAdmin(email);
      setAdminPermFeedback(res);
    } finally {
      setAdminRemovingEmail(null);
    }
  };

  const handlePublishGlobalNotifSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onPublishGlobalNotification || gnSaving) return;
    const cleanTitle = gnTitle.trim();
    const cleanBody = gnBody.trim();
    if (!cleanTitle || !cleanBody) {
      setGnFeedback({
        ok: false,
        msg: isBn ? 'টাইটেল এবং মেসেজ লিখুন।' : 'Please enter both a title and a message.',
      });
      return;
    }
    setGnSaving(true);
    setGnFeedback(null);
    try {
      const res = await onPublishGlobalNotification({
        title: cleanTitle,
        body: cleanBody,
        promoCode: gnPromoCode.trim(),
        subNote: gnSubNote.trim(),
        banner: gnBanner,
        action: gnAction,
      });
      setGnFeedback({ ok: res.ok, msg: res.message });
      if (res.ok) {
        setGnTitle('');
        setGnBody('');
        setGnPromoCode('');
        setGnSubNote('');
        setGnBanner('');
        setGnAction('none');
      }
    } finally {
      setGnSaving(false);
    }
  };

  const handleDeleteGlobalNotif = async (notifId: string) => {
    if (!onDeleteGlobalNotification || gnDeletingId) return;
    setGnDeletingId(notifId);
    setGnFeedback(null);
    try {
      const res = await onDeleteGlobalNotification(notifId);
      setGnFeedback({ ok: res.ok, msg: res.message });
    } finally {
      setGnDeletingId(null);
    }
  };

  const selectedModalUser = useMemo(
    () =>
      controlModal ? managedUsers.find((u) => u.id === controlModal.userId) ?? null : null,
    [controlModal, managedUsers]
  );

  const openControlModal = (next: ActiveControlModal) => {
    if (!next) {
      setControlModal(null);
      return;
    }
    const target = managedUsers.find((u) => u.id === next.userId);
    if (!target) return;

    if (next.type === 'message') {
      setMsgTitle(target.reminderMessage?.title || 'Important Platform Update');
      setMsgBody(target.reminderMessage?.message || '');
      setMsgIconSrc(target.reminderMessage?.iconSrc || PRESET_MESSAGE_ICONS[0].src);
      setMsgDurationValue('30');
      setMsgDurationUnit('sec');
    } else if (next.type === 'lock') {
      setLockTitle(target.lockState?.title || 'Account Locked by QUOTEX Official Site');
      setLockReason(
        target.lockState?.reason ||
          'Your account has been temporarily locked by Admin for security verification. Please contact official support to unlock your account.'
      );
      setLockDurationValue('10');
      setLockDurationUnit('min');
    } else if (next.type === 'vip') {
      setVipIndDraft(Boolean(target.vipIndicatorsEnabled));
      setVipSaving(false);
      setVipFeedback(null);
    } else if (next.type === 'close') {
      setCloseReasonDraft(
        target.closedReason ||
          'Account closed due to administrative policy violation or security review.'
      );
    } else if (next.type === 'balance') {
      setBalanceMode('set');
      setBalanceDraft(String(target.liveBalance));
      setBalanceFeedback(null);
      setBalanceSaving(false);
    }
    setControlModal(next);
  };

  const handleMsgImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setMsgIconSrc(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSendMessageSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedModalUser) return;
    const cleanMsg = msgBody.trim();
    if (!cleanMsg) return;
    const rawNum = Math.max(1, parseInt(msgDurationValue, 10) || 10);
    const mult =
      msgDurationUnit === 'hr' ? 3_600_000 : msgDurationUnit === 'min' ? 60_000 : 1_000;
    const now = Date.now();
    const reminder: UserReminderMessage = {
      id: `msg-${now}-${Math.random().toString(36).slice(2, 6)}`,
      title: msgTitle.trim() || 'Admin Update',
      message: cleanMsg,
      iconSrc: msgIconSrc,
      sentAtMs: now,
      expiresAtMs: now + rawNum * mult,
    };
    onUpdateUser(selectedModalUser.id, (u) => ({
      ...u,
      reminderMessage: reminder,
    }));
    setControlModal(null);
  };

  const handleLockSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedModalUser) return;
    const now = Date.now();
    let unlockAtMs: number | null = null;
    if (lockDurationUnit !== 'forever') {
      const rawNum = Math.max(1, parseInt(lockDurationValue, 10) || 5);
      const mult =
        lockDurationUnit === 'day'
          ? 86_400_000
          : lockDurationUnit === 'hr'
          ? 3_600_000
          : lockDurationUnit === 'min'
          ? 60_000
          : 1_000;
      unlockAtMs = now + rawNum * mult;
    }
    const nextLock: UserLockState = {
      locked: true,
      title: lockTitle.trim() || 'Account Locked by QUOTEX Official Site',
      reason:
        lockReason.trim() ||
        'Your account has been locked by administration. Contact support on Telegram to resolve.',
      lockedAtMs: now,
      unlockAtMs,
    };
    onUpdateUser(selectedModalUser.id, (u) => ({
      ...u,
      lockState: nextLock,
    }));
    setControlModal(null);
  };

  const handleVipToggleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedModalUser || vipSaving) return;
    setVipSaving(true);
    setVipFeedback(null);
    try {
      if (onSetUserVipIndicators) {
        const res = await onSetUserVipIndicators(selectedModalUser, vipIndDraft);
        setVipFeedback({ ok: res.ok, msg: res.message });
      } else {
        onUpdateUser(selectedModalUser.id, (u) => ({
          ...u,
          vipIndicatorsEnabled: vipIndDraft,
          lastAdminVipUpdatedAtMs: Date.now(),
        }));
        setVipFeedback({
          ok: true,
          msg: isBn
            ? 'VIP Indicators স্ট্যাটাস আপডেট হয়েছে।'
            : 'VIP Indicators access updated.',
        });
      }
    } finally {
      setVipSaving(false);
    }
  };

  const handleCloseToggle = (closeAccount: boolean) => {
    if (!selectedModalUser) return;
    onUpdateUser(selectedModalUser.id, (u) => ({
      ...u,
      isClosed: closeAccount,
      closedReason: closeAccount
        ? closeReasonDraft.trim() ||
          'Account closed due to administrative policy violation or security review.'
        : '',
      closedAtMs: closeAccount ? Date.now() : null,
    }));
    setControlModal(null);
  };

  const computedPreviewBalance = useMemo(() => {
    if (!selectedModalUser) return 0;
    const parsed = Number(balanceDraft);
    const val = Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
    if (balanceMode === 'set') return Math.max(0, Math.min(100_000_000, Number(val.toFixed(2))));
    if (balanceMode === 'add') {
      return Math.max(
        0,
        Math.min(100_000_000, Number((selectedModalUser.liveBalance + val).toFixed(2)))
      );
    }
    return Math.max(0, Number((selectedModalUser.liveBalance - val).toFixed(2)));
  }, [selectedModalUser, balanceMode, balanceDraft]);

  const handleBalanceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedModalUser || balanceSaving) return;
    const parsed = Number(balanceDraft);
    if (!Number.isFinite(parsed) || parsed < 0) {
      setBalanceFeedback({
        ok: false,
        msg: isBn ? 'সঠিক ধনাত্মক সংখ্যা লিখুন।' : 'Please enter a valid non-negative amount.',
      });
      return;
    }

    const nextLiveBalance = computedPreviewBalance;
    setBalanceSaving(true);
    setBalanceFeedback(null);
    try {
      if (onSetUserLiveBalance) {
        const res = await onSetUserLiveBalance(selectedModalUser, nextLiveBalance);
        if (!res.ok) {
          setBalanceFeedback({ ok: false, msg: res.message });
          setBalanceSaving(false);
          return;
        }
        setBalanceFeedback({ ok: true, msg: res.message });
        window.setTimeout(() => {
          setControlModal(null);
          setBalanceSaving(false);
        }, 420);
      } else {
        onUpdateUser(selectedModalUser.id, (u) => ({
          ...u,
          liveBalance: nextLiveBalance,
          lastAdminBalanceSetAtMs: Date.now(),
        }));
        setControlModal(null);
        setBalanceSaving(false);
      }
    } catch {
      setBalanceFeedback({
        ok: false,
        msg: isBn ? 'ব্যালেন্স আপডেট করা যায়নি।' : 'Could not update balance. Please try again.',
      });
      setBalanceSaving(false);
    }
  };

  const handleCloudConnectClick = async () => {
    if (!onConnectCloudAdmin || connectingCloud) return;
    setConnectingCloud(true);
    try {
      await onConnectCloudAdmin();
    } finally {
      setConnectingCloud(false);
    }
  };

  const totalUsersCount = managedUsers.length;
  const onlineUsersCount = managedUsers.filter((u) => u.isOnline && !u.isClosed).length;
  const vipEnabledCount = managedUsers.filter((u) => u.vipIndicatorsEnabled).length;
  const lockedUsersCount = managedUsers.filter(
    (u) => u.lockState?.locked && (u.lockState.unlockAtMs === null || utcNowMs < u.lockState.unlockAtMs)
  ).length;
  const closedUsersCount = managedUsers.filter((u) => u.isClosed).length;

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = managedUsers.filter((u) => {
      const isUserLocked = Boolean(
        u.lockState?.locked && (u.lockState.unlockAtMs === null || utcNowMs < u.lockState.unlockAtMs)
      );
      if (statusFilter === 'online' && (!u.isOnline || u.isClosed)) return false;
      if (statusFilter === 'vip' && !u.vipIndicatorsEnabled) return false;
      if (statusFilter === 'locked' && !isUserLocked) return false;
      if (statusFilter === 'closed' && !u.isClosed) return false;

      if (!q) return true;
      return (
        u.email.toLowerCase().includes(q) ||
        u.nickname.toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q)
      );
    });

    if (!q) return list;
    return [...list].sort((a, b) => {
      const aExactEmail = a.email.toLowerCase() === q ? 0 : a.email.toLowerCase().startsWith(q) ? 1 : 2;
      const bExactEmail = b.email.toLowerCase() === q ? 0 : b.email.toLowerCase().startsWith(q) ? 1 : 2;
      return aExactEmail - bExactEmail;
    });
  }, [managedUsers, searchQuery, statusFilter, utcNowMs]);

  const openUsersFullscreen = (
    subTab: 'details' | 'balance' | 'vip' | 'lock' | 'close' = 'details'
  ) => {
    setExpandedUserIds({});
    setHighlightedUserId(null);
    setSearchQuery('');
    setStatusFilter('all');
    setUsersSubTab(subTab);
    setUsersPageOpen(true);
  };

  const toggleExpandUser = (userId: string) => {
    setExpandedUserIds((prev) => ({
      ...prev,
      [userId]: !prev[userId],
    }));
  };

  const handleEmailSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim().toLowerCase();
    if (!q) {
      setHighlightedUserId(null);
      return;
    }
    setStatusFilter('all');
    const exactMatch = managedUsers.find((u) => u.email.toLowerCase() === q);
    const partialMatch =
      exactMatch ??
      managedUsers.find(
        (u) =>
          u.email.toLowerCase().includes(q) ||
          u.nickname.toLowerCase().includes(q) ||
          u.uid.toLowerCase().includes(q)
      );
    if (partialMatch) {
      setHighlightedUserId(partialMatch.id);
      setExpandedUserIds((prev) => ({ ...prev, [partialMatch.id]: true }));
    }
  };

  const currencyCfg = getCurrencyConfig(accountCurrency);

  const recordRecentPanel = (id: string) => {
    setRecentPanelIds((prev) => {
      const next = [id, ...prev.filter((item) => item !== id)].slice(0, 8);
      try {
        localStorage.setItem('qx_vip_recent_panels_v1', JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const quickSearchItems: Array<{
    id: string;
    title: string;
    category: string;
    keywords: string;
    icon: React.ReactNode;
    iconBg: string;
    iconBorder: string;
    onOpen: () => void;
  }> = [
    {
      id: 'admin-email',
      title: 'Admin Email',
      category: 'Website Control',
      keywords: 'email gmail switch google cloud admin account',
      icon: <Mail className="w-[18px] h-[18px] text-[#2CE07F]" />,
      iconBg: 'bg-[#132920]',
      iconBorder: 'border-[#0FAF59]/45',
      onOpen: () => {
        if (onSwitchGoogleAccount && cloudAuthEmail) {
          void onSwitchGoogleAccount();
        } else if (onConnectCloudAdmin) {
          void handleCloudConnectClick();
        }
      },
    },
    {
      id: 'leaderboard-control',
      title: 'Leaderboard Control',
      category: 'Website Control',
      keywords: 'leaderboard rank vip members profit top trader',
      icon: <Trophy className="w-[18px] h-[18px] text-[#2CE07F]" />,
      iconBg: 'bg-[#132920]',
      iconBorder: 'border-[#0FAF59]/45',
      onOpen: () => onOpenVipMembers?.(),
    },
    {
      id: 'admin-permission',
      title: 'Admin Permission',
      category: 'Website Control',
      keywords: 'sub admin permission role access email add remove',
      icon: <ShieldCheck className="w-[18px] h-[18px] text-[#D8B8FF]" />,
      iconBg: 'bg-[#211836]',
      iconBorder: 'border-[#6E34BC]/70',
      onOpen: () => setAdminPermPageOpen(true),
    },
    {
      id: 'notification',
      title: 'Notification',
      category: 'Website Control',
      keywords: 'notification broadcast update message bell alert',
      icon: <Bell className="w-[18px] h-[18px] text-[#FFC470]" />,
      iconBg: 'bg-[#2B2214]',
      iconBorder: 'border-[#F5A623]/55',
      onOpen: () => setNotifPageOpen(true),
    },
    ...(isSuperAdmin
      ? [
          {
            id: 'deposit-service',
            title: 'Deposit Service',
            category: 'Financial Control',
            keywords: 'deposit payment pending binance auto verify money credit',
            icon: <ArrowDownToLine className="w-[18px] h-[18px] text-[#4DB8FF]" />,
            iconBg: 'bg-[#14253B]',
            iconBorder: 'border-[#0095FF]/55',
            onOpen: () => setDepositServiceOpen(true),
          },
          {
            id: 'withdrawal-service',
            title: 'Withdrawal Service',
            category: 'Financial Control',
            keywords: 'withdrawal payout pending approve reject money',
            icon: <ArrowUpFromLine className="w-[18px] h-[18px] text-[#2CE07F]" />,
            iconBg: 'bg-[#132920]',
            iconBorder: 'border-[#0FAF59]/55',
            onOpen: () => setWithdrawalServiceOpen(true),
          },
          {
            id: 'withdrawal-fee',
            title: 'Withdrawal Fee',
            category: 'Financial Control',
            keywords: 'fee 10% commission get fee paid user unpaid user advance pay',
            icon: <Percent className="w-[18px] h-[18px] text-[#FFC470]" />,
            iconBg: 'bg-[#2A2112]',
            iconBorder: 'border-[#F5A623]/55',
            onOpen: () => setWithdrawalFeeOpen(true),
          },
        ]
      : []),
    {
      id: 'all-active-user',
      title: 'All Active User',
      category: 'User Management',
      keywords: 'all active user members list search',
      icon: <Users className="w-[18px] h-[18px] text-[#D8B8FF]" />,
      iconBg: 'bg-[#211836]',
      iconBorder: 'border-[#6E34BC]/70',
      onOpen: () => setExpandedSection('users'),
    },
    {
      id: 'users-details',
      title: 'All User Details',
      category: 'All Active User',
      keywords: 'user details info uid profile country dob address',
      icon: <Users className="w-[18px] h-[18px] text-[#4DB8FF]" />,
      iconBg: 'bg-[#14253B]',
      iconBorder: 'border-[#0095FF]/50',
      onOpen: () => openUsersFullscreen('details'),
    },
    {
      id: 'users-balance',
      title: 'Manage Balance',
      category: 'All Active User',
      keywords: 'manage balance edit live balance credit money user',
      icon: <Wallet className="w-[18px] h-[18px] text-[#2CE07F]" />,
      iconBg: 'bg-[#132920]',
      iconBorder: 'border-[#0FAF59]/55',
      onOpen: () => openUsersFullscreen('balance'),
    },
    {
      id: 'users-vip',
      title: 'VIP Indicator Access',
      category: 'Give VIP Access',
      keywords: 'give vip access indicator enable disable user add remove',
      icon: <Sliders className="w-[18px] h-[18px] text-[#2CE07F]" />,
      iconBg: 'bg-[#132920]',
      iconBorder: 'border-[#0FAF59]/55',
      onOpen: () => {
        setGiveVipSearch('');
        setGiveVipStatusMsg(null);
        setGiveVipPageView('indicators');
      },
    },
    {
      id: 'give-vip-advanced-charts',
      title: 'Advanced Charts Access',
      category: 'Give VIP Access',
      keywords: 'give vip access advanced charts enable disable user add remove',
      icon: <CandlestickChart className="w-[18px] h-[18px] text-[#7AC7FF]" />,
      iconBg: 'bg-[#14253B]',
      iconBorder: 'border-[#0095FF]/55',
      onOpen: () => {
        setGiveVipSearch('');
        setGiveVipStatusMsg(null);
        setGiveVipPageView('advancedCharts');
      },
    },
    {
      id: 'users-lock',
      title: 'Lock User',
      category: 'All Active User',
      keywords: 'lock unlock freeze user account timer',
      icon: <Lock className="w-[18px] h-[18px] text-[#FFC470]" />,
      iconBg: 'bg-[#2B2214]',
      iconBorder: 'border-[#F5A623]/55',
      onOpen: () => openUsersFullscreen('lock'),
    },
    {
      id: 'users-close',
      title: 'Close User',
      category: 'All Active User',
      keywords: 'close ban reactivate disable account user',
      icon: <Ban className="w-[18px] h-[18px] text-[#FF8C82]" />,
      iconBg: 'bg-[#2E1A1B]',
      iconBorder: 'border-[#EC5543]/55',
      onOpen: () => openUsersFullscreen('close'),
    },
    {
      id: 'otc-data-feed',
      title: 'OTC Data Feed',
      category: 'OTC Data Feed',
      keywords: 'otc data feed advance chart control offset candles timeframe style toggle',
      icon: (
        <img
          src="/assets/aistudio/otc_feed_squircle_transparent.png"
          alt="OTC Data Feed"
          draggable={false}
          className="w-[24px] h-[24px] object-contain pointer-events-none"
        />
      ),
      iconBg: 'bg-transparent',
      iconBorder: 'border-transparent',
      onOpen: handleOpenOtcDataFeed,
    },
    ...(isSuperAdmin
      ? [
          {
            id: 'charts-access-charts-setting',
            title: 'Charts Setting',
            category: 'Website Control',
            keywords: 'charts setting pair manage pairs market otc enable disable trading volatility notice limits payout',
            icon: <Settings className="w-[18px] h-[18px] text-[#FCD34D]" />,
            iconBg: 'bg-[#2E2414]',
            iconBorder: 'border-[#F59E0B]/55',
            onOpen: handleOpenChartsSetting,
          },
          {
            id: 'charts-access-indicator-setting',
            title: 'Indicators Setting',
            category: 'Indicators Setting',
            keywords: 'indicator setting vip indicators spacing timing accuracy sound alerts maintenance doji banner',
            icon: <Activity className="w-[18px] h-[18px] text-[#49EA8F]" />,
            iconBg: 'bg-[#122B22]',
            iconBorder: 'border-[#0FAF59]/55',
            onOpen: handleOpenIndicatorSetting,
          },
        ]
      : []),
  ];

  const normalizedPanelQuery = panelSearchQuery.trim().toLowerCase();
  const isActivelySearchingPanels = normalizedPanelQuery.length > 0;
  const visibleSearchPanels = isActivelySearchingPanels
    ? quickSearchItems.filter((item) =>
        `${item.title} ${item.category} ${item.keywords}`
          .toLowerCase()
          .includes(normalizedPanelQuery)
      )
    : recentPanelIds.length > 0
    ? recentPanelIds
        .map((id) => quickSearchItems.find((item) => item.id === id))
        .filter((x): x is (typeof quickSearchItems)[number] => Boolean(x))
    : quickSearchItems.slice(0, 6);

  const openPanelFromSearch = (item: (typeof quickSearchItems)[number]) => {
    recordRecentPanel(item.id);
    setPanelSearchOpen(false);
    setPanelSearchQuery('');
    item.onOpen();
  };

  return (
    <div
      className={`qx-mobile-locked-view flex-1 min-h-0 w-full max-w-[100vw] overflow-y-auto overflow-x-hidden dark-scroll overscroll-none px-2.5 py-3 sm:px-6 sm:py-5 pb-[calc(2.5rem+env(safe-area-inset-bottom,0px))] select-none ${
        standaloneAdminMode ? 'bg-transparent' : 'bg-[#1C1F2D]'
      }`}
    >
      <div
        className={`mx-auto w-full min-w-0 flex flex-col gap-3 sm:gap-4 pb-8 ${
          standaloneAdminMode ? 'max-w-[1380px]' : 'max-w-[1320px]'
        }`}
      >
        {/* KPI STRIP — strictly on main Admin Dashboard page, scrolls away naturally */}
        {standaloneAdminMode && kpiStripSlot && <div className="min-w-0">{kpiStripSlot}</div>}

        {/* SEPARATE TOP HEADER SECTION */}
        <section
          className={`rounded-[12px] px-4 py-3.5 sm:px-6 sm:py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3.5 border ${
            standaloneAdminMode
              ? 'bg-[#101625]/90 backdrop-blur-md border-white/[0.08] shadow-[0_14px_38px_rgba(0,0,0,0.34)]'
              : 'bg-[#212636] border-[#2E354B] shadow-[0_10px_30px_rgba(0,0,0,0.28)]'
          }`}
        >
          <div className="flex flex-col gap-1.5 min-w-0">
            {!standaloneAdminMode && (
              <div className="flex flex-wrap items-center gap-2.5">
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
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[5px] bg-[#162721] border border-[#0FAF59]/60 text-[#2CE07F] text-[10.5px] font-extrabold uppercase tracking-[0.04em] shadow-[0_0_12px_rgba(15,175,89,0.16)]">
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                  <span>VERIFIED ADMIN</span>
                </span>
              </div>
            )}

            <div className="flex items-start gap-2.5 min-w-0">
              {expandedSection !== null && (
                <button
                  type="button"
                  onClick={() => setExpandedSection(null)}
                  aria-label="Back to all control modules"
                  className="mt-0.5 w-[36px] h-[36px] rounded-[9px] bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.12] text-white flex items-center justify-center cursor-pointer transition-colors shrink-0"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
              )}
              <div className="min-w-0">
                <h1
                  className={`font-extrabold text-white leading-snug ${
                    standaloneAdminMode ? 'text-[16.5px] sm:text-[19px]' : 'text-[18px] sm:text-[21px]'
                  }`}
                >
                  {standaloneAdminMode
                    ? 'Platform Control Modules'
                    : 'Broker Website Admin Control'}
                </h1>
                <p className="text-[12px] text-[#8E9BB5] mt-0.5 leading-relaxed">
                  {standaloneAdminMode
                    ? 'Instant live sync control across users, payments, verification, charts, and VIP access.'
                    : 'Open any admin workspace directly from the 6 control panels below.'}
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {!standaloneAdminMode && !isCloudAdminConnected && onConnectCloudAdmin && (
              <button
                type="button"
                disabled={connectingCloud}
                onClick={() => void handleCloudConnectClick()}
                className="h-[38px] px-3.5 rounded-[6px] bg-[#0095FF] hover:bg-[#1AA1FF] disabled:opacity-60 text-white text-[12px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0"
              >
                <Cloud className="w-3.5 h-3.5 shrink-0" />
                <span>{connectingCloud ? 'Connecting...' : 'Connect Google Admin'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setPanelSearchQuery('');
                setPanelSearchOpen(true);
              }}
              aria-label="Search admin sections and buttons"
              className={`h-[40px] px-4 rounded-[9px] text-[#DCE1EE] hover:text-white text-[13px] font-bold inline-flex items-center gap-2 cursor-pointer transition-all shrink-0 border ${
                standaloneAdminMode
                  ? 'bg-white/[0.05] hover:bg-white/[0.09] border-white/[0.11] hover:border-[#0095FF]/60'
                  : 'bg-[#181C29] hover:bg-[#1D2233] border-[#343C54] hover:border-[#0095FF]/65'
              }`}
            >
              <Search className="w-4 h-4 text-[#4DB8FF] shrink-0" />
              <span>Search Controls</span>
            </button>
          </div>
        </section>

        {/* COLLAPSIBLE SECTION LIST (Icon + Name Only by Default; Click to Expand Options) */}
        <div className="flex flex-col gap-3">
          {/* SECTION 1: WEBSITE CONTROL */}
          <section
            className={`${
              standaloneAdminMode
                ? 'bg-[#101625]/88 backdrop-blur-md rounded-[13px] shadow-[0_12px_34px_rgba(0,0,0,0.32)]'
                : 'bg-[#212636] rounded-[10px] shadow-[0_10px_30px_rgba(0,0,0,0.28)]'
            } border overflow-hidden transition-colors ${
              expandedSection === 'website'
                ? 'border-[#0095FF]/55'
                : 'border-[#2E354B] hover:border-[#0095FF]/45'
            }`}
          >
            <button
              type="button"
              onClick={() => toggleSection('website')}
              aria-expanded={expandedSection === 'website'}
              className="w-full px-4 py-3.5 sm:px-6 sm:py-4 flex items-center justify-between gap-3 cursor-pointer text-left hover:bg-[#252B3D]/60 transition-colors"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-[42px] h-[42px] sm:w-[46px] sm:h-[46px] rounded-[9px] bg-[#14253B] border border-[#0095FF]/55 flex items-center justify-center shrink-0">
                  <Globe className="w-5 h-5 text-[#4DB8FF]" />
                </div>
                <h2 className="text-[16px] sm:text-[17.5px] font-extrabold text-white leading-snug truncate">
                  Website Control
                </h2>
              </div>
              <ChevronDown
                className={`w-5 h-5 text-[#8E96B0] shrink-0 transition-transform duration-200 ${
                  expandedSection === 'website' ? 'rotate-180 text-[#4DB8FF]' : ''
                }`}
              />
            </button>

            <AnimatePresence initial={false}>
              {expandedSection === 'website' && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2, ease: 'easeOut' }}
                  className="overflow-hidden"
                >
                  <div className="px-4 pb-4 pt-3 sm:px-6 sm:pb-6 sm:pt-4 border-t border-[#2C3348] flex flex-col gap-4 sm:gap-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[12px] text-[#8E96B0] leading-relaxed">
                        Open any core website admin workspace directly from the 6 control boxes below.
                      </p>
                      <span className="px-2 py-[2px] rounded-[4px] bg-[#0095FF]/18 border border-[#0095FF]/45 text-[#4DB8FF] text-[10px] font-extrabold uppercase shrink-0">
                        6 Controls
                      </span>
                    </div>

                    {/* 6 Interactive Box Buttons Grid (Balanced 1 / 2 / 3 columns across mobile -> tablet -> Windows) */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-3.5">
                      {/* BOX 1: ADMIN EMAIL + Right-side Switch Gmail */}
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => {
                          if (onSwitchGoogleAccount && cloudAuthEmail) {
                            void onSwitchGoogleAccount();
                          } else if (onConnectCloudAdmin) {
                            void handleCloudConnectClick();
                          }
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            if (onSwitchGoogleAccount && cloudAuthEmail) {
                              void onSwitchGoogleAccount();
                            } else if (onConnectCloudAdmin) {
                              void handleCloudConnectClick();
                            }
                          }
                        }}
                        className="group min-h-[82px] px-4 py-3.5 rounded-[8px] bg-[#181C29] hover:bg-[#1D2233] border border-[#2C3348] hover:border-[#0FAF59]/60 flex items-center justify-between gap-3 cursor-pointer transition-all"
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <div className="w-[40px] h-[40px] rounded-[8px] bg-[#132920] border border-[#0FAF59]/45 flex items-center justify-center shrink-0">
                            <Mail className="w-[18px] h-[18px] text-[#2CE07F]" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-[10.5px] font-extrabold text-[#8E96B0] uppercase tracking-[0.04em]">
                              {isBn ? 'অ্যাডমিন ইমেইল' : 'ADMIN EMAIL'}
                            </div>
                            <div className="text-[13px] font-bold text-[#2CE07F] truncate mt-0.5">
                              {cloudAuthEmail || session.email}
                            </div>
                          </div>
                        </div>

                        {cloudAuthEmail && onSwitchGoogleAccount ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void onSwitchGoogleAccount();
                            }}
                            title={cloudAuthEmail}
                            className="h-[32px] px-2.5 rounded-[6px] bg-[#211836] hover:bg-[#2C2047] border border-[#6E34BC]/75 text-[#D8B8FF] text-[10.5px] font-extrabold inline-flex items-center gap-1 cursor-pointer transition-colors shrink-0 whitespace-nowrap"
                          >
                            <LogOut className="w-3 h-3 shrink-0" />
                            <span>{isBn ? 'সুইচ জিমেইল' : 'Switch Gmail'}</span>
                          </button>
                        ) : onConnectCloudAdmin ? (
                          <button
                            type="button"
                            disabled={connectingCloud}
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleCloudConnectClick();
                            }}
                            className="h-[32px] px-2.5 rounded-[6px] bg-[#0095FF] hover:bg-[#1AA1FF] disabled:opacity-60 text-white text-[10.5px] font-extrabold inline-flex items-center gap-1 cursor-pointer transition-colors shrink-0 whitespace-nowrap"
                          >
                            <Cloud className="w-3 h-3 shrink-0" />
                            <span>{isBn ? 'কানেক্ট' : 'Connect'}</span>
                          </button>
                        ) : null}
                      </div>

                      {/* BOX 2: LEADERBOARD CONTROL (formerly VIP MEMBERS) */}
                      <button
                        type="button"
                        onClick={() => onOpenVipMembers?.()}
                        disabled={!onOpenVipMembers}
                        className="group min-h-[82px] px-4 py-3.5 rounded-[8px] bg-[#181C29] hover:bg-[#1D2233] disabled:opacity-60 border border-[#2C3348] hover:border-[#0FAF59]/60 flex items-center justify-between gap-3 cursor-pointer transition-all text-left w-full"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-[40px] h-[40px] rounded-[8px] bg-[#132920] border border-[#0FAF59]/45 flex items-center justify-center shrink-0">
                            <Trophy className="w-[18px] h-[18px] text-[#2CE07F]" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-[12.5px] font-extrabold text-white uppercase tracking-[0.03em] truncate">
                              LEADERBOARD CONTROL
                            </div>
                            <div className="text-[11.5px] text-[#8E96B0] truncate mt-0.5">
                              My &amp; user leaderboard manager
                            </div>
                          </div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-[#6B7490] group-hover:text-[#2CE07F] transition-all shrink-0" />
                      </button>

                      {/* BOX 4: ADMIN PERMISSION (Opens Dedicated Sub-Admin Tab/Page) */}
                      <button
                        type="button"
                        onClick={() => setAdminPermPageOpen(true)}
                        className="group min-h-[82px] px-4 py-3.5 rounded-[8px] bg-[#181C29] hover:bg-[#1D2233] border border-[#2C3348] hover:border-[#8F4DFF]/75 flex items-center justify-between gap-3 cursor-pointer transition-all text-left w-full"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-[40px] h-[40px] rounded-[8px] bg-[#211836] border border-[#6E34BC]/70 flex items-center justify-center shrink-0">
                            <ShieldCheck className="w-[18px] h-[18px] text-[#D8B8FF]" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="text-[12.5px] font-extrabold text-white uppercase tracking-[0.03em] truncate">
                                {isBn ? 'অ্যাডমিন পারমিশন' : 'ADMIN PERMISSION'}
                              </span>
                            </div>
                            <div className="text-[11.5px] text-[#8E96B0] truncate mt-0.5 tabular-nums">
                              {isSuperAdmin
                                ? `${vipAdminsList.length} ${isBn ? 'সাব-অ্যাডমিন' : 'sub-admins'}`
                                : isBn
                                ? 'সাব-অ্যাডমিন স্ট্যাটাস দেখুন'
                                : 'View sub-admin access'}
                            </div>
                          </div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-[#6B7490] group-hover:text-[#D8B8FF] transition-all shrink-0" />
                      </button>

                      {/* BOX 5: NOTIFICATION (NEW — Broadcast Update to All Users) */}
                      <button
                        type="button"
                        onClick={() => setNotifPageOpen(true)}
                        className="group min-h-[82px] px-4 py-3.5 rounded-[8px] bg-[#181C29] hover:bg-[#1D2233] border border-[#2C3348] hover:border-[#F5A623]/75 flex items-center justify-between gap-3 cursor-pointer transition-all text-left w-full"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-[40px] h-[40px] rounded-[8px] bg-[#2B2214] border border-[#F5A623]/55 flex items-center justify-center shrink-0">
                            <Bell className="w-[18px] h-[18px] text-[#FFC470]" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-[12.5px] font-extrabold text-white uppercase tracking-[0.03em] truncate">
                              {isBn ? 'নোটিফিকেশন' : 'NOTIFICATION'}
                            </div>
                            <div className="text-[11.5px] text-[#8E96B0] truncate mt-0.5 tabular-nums">
                              {globalNotifications.length}{' '}
                              {isBn ? 'টি আপডেট পাঠানো হয়েছে' : 'published updates'}
                            </div>
                          </div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-[#6B7490] group-hover:text-[#FFC470] transition-all shrink-0" />
                      </button>
                    </div>

                    {/* Compact Session Metadata Strip */}
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-3 border-t border-[#2C3348] text-[11px] text-[#8E96B0]">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-bold uppercase text-[#6B7490]">
                          {isBn ? 'লাইসেন্স:' : 'License:'}
                        </span>
                        <span className="font-mono-num font-bold text-[#C89BFF] truncate">
                          {session.licenseKey}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold uppercase text-[#6B7490]">UID:</span>
                        <span className="font-mono-num font-bold text-white">{accountId}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold uppercase text-[#6B7490]">
                          {isBn ? 'কারেন্সি:' : 'Currency:'}
                        </span>
                        <span className="font-bold text-white">
                          {accountCurrency} ({currencyCfg.symbol})
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 ml-auto min-w-0">
                        <span className="truncate font-medium text-[#9BA3BC]">{accountEmail}</span>
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </section>

          {/* GIVE VIP ACCESS (Right below Website Control) */}
          {(() => {
            const indicatorGrantedCount = managedUsers.filter((u) =>
              Boolean(u.vipIndicatorsEnabled)
            ).length;
            const advChartsGrantedCount = managedUsers.filter((u) => {
              if (!u.advancedChartsGranted) return false;
              const exp = u.advancedChartsExpiresAtMs ?? 0;
              return exp === 0 || utcNowMs < exp;
            }).length;
            const isOpen = expandedSection === 'giveVipAccess';
            return (
              <section
                className={`${
              standaloneAdminMode
                ? 'bg-[#101625]/88 backdrop-blur-md rounded-[13px] shadow-[0_12px_34px_rgba(0,0,0,0.32)]'
                : 'bg-[#212636] rounded-[10px] shadow-[0_10px_30px_rgba(0,0,0,0.28)]'
            } border overflow-hidden transition-colors ${
                  isOpen
                    ? 'border-[#8F4DFF]/65'
                    : 'border-[#2E354B] hover:border-[#8F4DFF]/45'
                }`}
              >
                <button
                  type="button"
                  onClick={() => toggleSection('giveVipAccess')}
                  aria-expanded={isOpen}
                  className="w-full px-4 py-3.5 sm:px-6 sm:py-4 flex items-center justify-between gap-3 cursor-pointer text-left hover:bg-[#252B3D]/60 transition-colors"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-[42px] h-[42px] sm:w-[46px] sm:h-[46px] rounded-[9px] bg-[#211836] border border-[#8F4DFF]/60 flex items-center justify-center shrink-0">
                      <UserPlus className="w-5 h-5 text-[#D8B8FF]" />
                    </div>
                    <div className="flex items-center gap-2.5 min-w-0">
                      <h2 className="text-[16px] sm:text-[17.5px] font-extrabold text-white leading-snug truncate">
                        Give VIP Access
                      </h2>
                      <span className="px-2 py-[2px] rounded-[4px] bg-[#8F4DFF]/20 border border-[#A36BFF]/45 text-[#E5D0FF] text-[10.5px] font-extrabold font-mono-num shrink-0">
                        2 Controls
                      </span>
                    </div>
                  </div>
                  <ChevronDown
                    className={`w-5 h-5 text-[#8E96B0] shrink-0 transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-[#D8B8FF]' : ''
                    }`}
                  />
                </button>

                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2, ease: 'easeOut' }}
                      className="overflow-hidden"
                    >
                      <div className="px-4 pb-5 pt-4 sm:px-6 sm:pb-6 sm:pt-5 border-t border-[#2C3348] flex flex-col gap-4">
                        <p className="text-[12px] text-[#8E96B0] leading-relaxed">
                          Add or remove free access for any user live across devices — no license key or verification code required.
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <button
                            type="button"
                            onClick={() => {
                              setGiveVipSearch('');
                              setGiveVipStatusMsg(null);
                              setGiveVipPageView('indicators');
                            }}
                            className="group min-h-[82px] px-4 py-3.5 rounded-[8px] bg-[#181C29] hover:bg-[#1D2233] border border-[#2C3348] hover:border-[#0FAF59]/70 flex items-center justify-between gap-3 cursor-pointer transition-all text-left w-full"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-[40px] h-[40px] rounded-[8px] bg-[#132920] border border-[#0FAF59]/55 flex items-center justify-center shrink-0">
                                <Sliders className="w-[18px] h-[18px] text-[#2CE07F]" />
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="text-[12.5px] font-extrabold text-white uppercase tracking-[0.03em] truncate">
                                    VIP Indicator Access
                                  </span>
                                  <span className="px-1.5 py-[1px] rounded-[4px] bg-[#0FAF59]/18 border border-[#0FAF59]/45 text-[#49EA8F] text-[10px] font-extrabold font-mono-num shrink-0">
                                    {indicatorGrantedCount}
                                  </span>
                                </div>
                                <div className="text-[11.5px] text-[#8E96B0] truncate mt-0.5 tabular-nums">
                                  {indicatorGrantedCount} active &bull; Add / Remove users
                                </div>
                              </div>
                            </div>
                            <ArrowRight className="w-4 h-4 text-[#6B7490] group-hover:text-[#2CE07F] transition-all shrink-0" />
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setGiveVipSearch('');
                              setGiveVipStatusMsg(null);
                              setGiveVipPageView('advancedCharts');
                            }}
                            className="group min-h-[82px] px-4 py-3.5 rounded-[8px] bg-[#181C29] hover:bg-[#1D2233] border border-[#2C3348] hover:border-[#0095FF]/70 flex items-center justify-between gap-3 cursor-pointer transition-all text-left w-full"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-[40px] h-[40px] rounded-[8px] bg-[#14253B] border border-[#0095FF]/55 flex items-center justify-center shrink-0">
                                <CandlestickChart className="w-[18px] h-[18px] text-[#7AC7FF]" />
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="text-[12.5px] font-extrabold text-white uppercase tracking-[0.03em] truncate">
                                    Advanced Charts Access
                                  </span>
                                  <span className="px-1.5 py-[1px] rounded-[4px] bg-[#0095FF]/18 border border-[#0095FF]/45 text-[#7AC7FF] text-[10px] font-extrabold font-mono-num shrink-0">
                                    {advChartsGrantedCount}
                                  </span>
                                </div>
                                <div className="text-[11.5px] text-[#8E96B0] truncate mt-0.5 tabular-nums">
                                  {advChartsGrantedCount} active &bull; Add / Remove users
                                </div>
                              </div>
                            </div>
                            <ArrowRight className="w-4 h-4 text-[#6B7490] group-hover:text-[#7AC7FF] transition-all shrink-0" />
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </section>
            );
          })()}

          {/* SECTION 2 (SUPER ADMIN ONLY): FINANCIAL CONTROL */}
          {isSuperAdmin && (() => {
            const pendingDepositCount = depositRequests.filter(
              (r) => r.status === 'pending' && !isDepositPendingExpired(r.createdAtMs, r.status)
            ).length;
            const expiredDepositCount = depositRequests.filter(
              (r) => r.status === 'pending' && isDepositPendingExpired(r.createdAtMs, r.status)
            ).length;
            const pendingWithdrawCount = withdrawalRequests.filter(
              (r) => r.status === 'pending' && !isWithdrawalPendingExpired(r.createdAtMs, r.status)
            ).length;
            const succeededWithdrawCount = withdrawalRequests.filter((r) => r.status === 'succeeded').length;
            const failedWithdrawCount = withdrawalRequests.filter(
              (r) =>
                r.status === 'failed' ||
                (r.status === 'pending' && isWithdrawalPendingExpired(r.createdAtMs, r.status))
            ).length;
            const isOpen = expandedSection === 'financial';
            return (
              <section
                className={`${
              standaloneAdminMode
                ? 'bg-[#101625]/88 backdrop-blur-md rounded-[13px] shadow-[0_12px_34px_rgba(0,0,0,0.32)]'
                : 'bg-[#212636] rounded-[10px] shadow-[0_10px_30px_rgba(0,0,0,0.28)]'
            } border overflow-hidden transition-colors ${
                  isOpen
                    ? 'border-[#0FAF59]/60'
                    : 'border-[#2E354B] hover:border-[#0FAF59]/45'
                }`}
              >
                <button
                  type="button"
                  onClick={() => toggleSection('financial')}
                  aria-expanded={isOpen}
                  className="w-full px-4 py-3.5 sm:px-6 sm:py-4 flex items-center justify-between gap-3 cursor-pointer text-left hover:bg-[#252B3D]/60 transition-colors"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-[42px] h-[42px] sm:w-[46px] sm:h-[46px] rounded-[9px] bg-[#132920] border border-[#0FAF59]/60 flex items-center justify-center shrink-0">
                      <Landmark className="w-5 h-5 text-[#2CE07F]" />
                    </div>
                    <div className="flex items-center gap-2.5 min-w-0">
                      <h2 className="text-[16px] sm:text-[17.5px] font-extrabold text-white leading-snug truncate">
                        Financial Control
                      </h2>
                      {pendingDepositCount + pendingWithdrawCount > 0 && (
                        <span className="px-2 py-[2px] rounded-[4px] bg-[#F5A623]/20 border border-[#F5A623]/55 text-[#FFC470] text-[10px] font-extrabold tabular-nums shrink-0">
                          {pendingDepositCount + pendingWithdrawCount} PENDING
                        </span>
                      )}
                    </div>
                  </div>
                  <ChevronDown
                    className={`w-5 h-5 text-[#8E96B0] shrink-0 transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-[#2CE07F]' : ''
                    }`}
                  />
                </button>

                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2, ease: 'easeOut' }}
                      className="overflow-hidden"
                    >
                      <div className="px-4 pb-4 pt-3 sm:px-6 sm:pb-6 sm:pt-4 border-t border-[#2C3348] flex flex-col gap-4 sm:gap-5">
                        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3.5">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="px-2 py-[2px] rounded-[4px] bg-[#8F4DFF]/20 border border-[#A36BFF]/45 text-[#D8B8FF] text-[10px] font-extrabold uppercase">
                                Super Admin Only
                              </span>
                              {(pendingDepositCount + pendingWithdrawCount) > 0 && (
                                <span className="px-2 py-[2px] rounded-[4px] bg-[#F5A623]/20 border border-[#F5A623]/55 text-[#FFC470] text-[10px] font-extrabold">
                                  {pendingDepositCount + pendingWithdrawCount} PENDING
                                </span>
                              )}
                            </div>
                            <p className="text-[12px] text-[#8E96B0] mt-1 leading-relaxed">
                              Manage financial services directly from the control boxes below.
                            </p>
                          </div>

                          <div className="grid grid-cols-3 gap-2 text-center shrink-0">
                            <div className="px-3 py-1.5 rounded-[6px] bg-[#181C29] border border-[#2C3348]">
                              <div className="text-[9.5px] font-bold text-[#FFC470] uppercase">Pending</div>
                              <div className="text-[13.5px] font-extrabold font-mono-num text-[#F5A623]">
                                {pendingDepositCount + pendingWithdrawCount}
                              </div>
                            </div>
                            <div className="px-3 py-1.5 rounded-[6px] bg-[#181C29] border border-[#2C3348]">
                              <div className="text-[9.5px] font-bold text-[#2CE07F] uppercase">Success</div>
                              <div className="text-[13.5px] font-extrabold font-mono-num text-[#0FAF59]">
                                {depositRequests.filter((r) => r.status === 'succeeded').length + succeededWithdrawCount}
                              </div>
                            </div>
                            <div className="px-3 py-1.5 rounded-[6px] bg-[#181C29] border border-[#2C3348]">
                              <div className="text-[9.5px] font-bold text-[#FF8C82] uppercase">Failed</div>
                              <div className="text-[13.5px] font-extrabold font-mono-num text-[#EC5543]">
                                {depositRequests.filter((r) => r.status === 'failed').length + expiredDepositCount + failedWithdrawCount}
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* 3 Box Buttons Grid: Deposit Service, Withdrawal Service, Withdrawal Fee */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-3.5">
                          {/* BOX 1: DEPOSIT SERVICE (Opens 3-option Deposit Service workspace) */}
                          <button
                            type="button"
                            onClick={() => setDepositServiceOpen(true)}
                            className="group min-h-[82px] px-4 py-3.5 rounded-[8px] bg-[#181C29] hover:bg-[#1D2233] border border-[#2C3348] hover:border-[#0095FF]/70 flex items-center justify-between gap-3 cursor-pointer transition-all text-left w-full"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-[40px] h-[40px] rounded-[8px] bg-[#14253B] border border-[#0095FF]/55 flex items-center justify-center shrink-0">
                                <ArrowDownToLine className="w-[18px] h-[18px] text-[#4DB8FF]" />
                              </div>
                              <div className="min-w-0">
                                <div className="text-[12.5px] font-extrabold text-white uppercase tracking-[0.03em] truncate">
                                  DEPOSIT SERVICE
                                </div>
                                <div className="text-[11.5px] text-[#8E96B0] truncate mt-0.5 tabular-nums">
                                  {pendingDepositCount} pending &bull; 3 controls
                                </div>
                              </div>
                            </div>
                            <ArrowRight className="w-4 h-4 text-[#6B7490] group-hover:text-[#4DB8FF] transition-all shrink-0" />
                          </button>

                          {/* BOX 2: WITHDRAWAL SERVICE (Opens 3-option Withdrawal Service workspace) */}
                          <button
                            type="button"
                            onClick={() => setWithdrawalServiceOpen(true)}
                            className="group min-h-[82px] px-4 py-3.5 rounded-[8px] bg-[#181C29] hover:bg-[#1D2233] border border-[#2C3348] hover:border-[#0FAF59]/70 flex items-center justify-between gap-3 cursor-pointer transition-all text-left w-full"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-[40px] h-[40px] rounded-[8px] bg-[#132920] border border-[#0FAF59]/55 flex items-center justify-center shrink-0">
                                <ArrowUpFromLine className="w-[18px] h-[18px] text-[#2CE07F]" />
                              </div>
                              <div className="min-w-0">
                                <div className="text-[12.5px] font-extrabold text-white uppercase tracking-[0.03em] truncate">
                                  WITHDRAWAL SERVICE
                                </div>
                                <div className="text-[11.5px] text-[#8E96B0] truncate mt-0.5 tabular-nums">
                                  {pendingWithdrawCount} pending &bull; 3 controls
                                </div>
                              </div>
                            </div>
                            <ArrowRight className="w-4 h-4 text-[#6B7490] group-hover:text-[#2CE07F] transition-all shrink-0" />
                          </button>

                          {/* BOX 3: WITHDRAWAL FEE (Opens Withdrawal Fee 10% control workspace) */}
                          <button
                            type="button"
                            onClick={() => setWithdrawalFeeOpen(true)}
                            className="group min-h-[82px] px-4 py-3.5 rounded-[8px] bg-[#181C29] hover:bg-[#1D2233] border border-[#2C3348] hover:border-[#F5A623]/70 flex items-center justify-between gap-3 cursor-pointer transition-all text-left w-full"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-[40px] h-[40px] rounded-[8px] bg-[#2A2112] border border-[#F5A623]/55 flex items-center justify-center shrink-0">
                                <Percent className="w-[18px] h-[18px] text-[#FFC470]" />
                              </div>
                              <div className="min-w-0">
                                <div className="text-[12.5px] font-extrabold text-white uppercase tracking-[0.03em] truncate">
                                  WITHDRAWAL FEE
                                </div>
                                <div className="text-[11.5px] text-[#8E96B0] truncate mt-0.5 tabular-nums">
                                  10% fee &bull; $
                                  {withdrawalRequests
                                    .filter((r) => r.status === 'pending')
                                    .reduce((sum, r) => sum + calculateWithdrawalFee(r.amount).feeAmount, 0)
                                    .toLocaleString('en-US', {
                                      minimumFractionDigits: 2,
                                      maximumFractionDigits: 2,
                                    })}{' '}
                                  pending
                                </div>
                              </div>
                            </div>
                            <ArrowRight className="w-4 h-4 text-[#6B7490] group-hover:text-[#FFC470] transition-all shrink-0" />
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </section>
            );
          })()}

          {/* SECTION 3: ALL ACTIVE USER */}
          <section
            className={`${
              standaloneAdminMode
                ? 'bg-[#101625]/88 backdrop-blur-md rounded-[13px] shadow-[0_12px_34px_rgba(0,0,0,0.32)]'
                : 'bg-[#212636] rounded-[10px] shadow-[0_8px_28px_rgba(0,0,0,0.25)]'
            } border overflow-hidden transition-colors ${
              expandedSection === 'users'
                ? 'border-[#6E34BC]'
                : 'border-[#2E354B] hover:border-[#6E34BC]/65'
            }`}
          >
            <button
              type="button"
              onClick={() => toggleSection('users')}
              aria-expanded={expandedSection === 'users'}
              className="w-full px-4 py-3.5 sm:px-6 sm:py-4 flex items-center justify-between gap-3 cursor-pointer text-left hover:bg-[#252B3D]/60 transition-colors"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-[42px] h-[42px] sm:w-[46px] sm:h-[46px] rounded-[9px] bg-[#211836] border border-[#6E34BC] flex items-center justify-center shrink-0">
                  <Users className="w-5 h-5 text-[#D8B8FF]" />
                </div>
                <h2 className="text-[16px] sm:text-[17.5px] font-extrabold text-white leading-snug truncate">
                  {isBn ? 'অল অ্যাক্টিভ ইউজার' : 'All Active User'}
                </h2>
              </div>
              <ChevronDown
                className={`w-5 h-5 text-[#8E96B0] shrink-0 transition-transform duration-200 ${
                  expandedSection === 'users' ? 'rotate-180 text-[#D8B8FF]' : ''
                }`}
              />
            </button>

            <AnimatePresence initial={false}>
              {expandedSection === 'users' && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2, ease: 'easeOut' }}
                  className="overflow-hidden"
                >
                  <div className="px-4 pb-4 pt-3 sm:px-6 sm:pb-6 sm:pt-4 border-t border-[#2C3348] flex flex-col gap-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2 py-[2px] rounded-[4px] bg-[#0FAF59]/18 border border-[#0FAF59]/40 text-[#2CE07F] text-[10.5px] font-extrabold">
                          {onlineUsersCount} ONLINE
                        </span>
                        <span className="px-2 py-[2px] rounded-[4px] bg-[#282F44] text-[#AEB6CC] text-[10.5px] font-bold">
                          {totalUsersCount} TOTAL
                        </span>
                      </div>
                      <span className="text-[11.5px] text-[#8E96B0] font-semibold">
                        Locked: {lockedUsersCount} &bull; Closed: {closedUsersCount}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-3.5">
                      <button
                        type="button"
                        onClick={() => openUsersFullscreen('details')}
                        className="group min-h-[82px] px-4 py-3.5 rounded-[8px] bg-[#181C29] hover:bg-[#1D2233] border border-[#2C3348] hover:border-[#0095FF]/65 flex items-center justify-between gap-3 cursor-pointer transition-all text-left w-full"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-[40px] h-[40px] rounded-[8px] bg-[#14253B] border border-[#0095FF]/50 flex items-center justify-center shrink-0">
                            <Users className="w-[18px] h-[18px] text-[#4DB8FF]" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-[12.5px] font-extrabold text-white uppercase tracking-[0.03em] truncate">
                              All User Details
                            </div>
                            <div className="text-[11.5px] text-[#8E96B0] truncate mt-0.5 tabular-nums">
                              {totalUsersCount} total &bull; {onlineUsersCount} online
                            </div>
                          </div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-[#6B7490] group-hover:text-[#4DB8FF] transition-all shrink-0" />
                      </button>

                      <button
                        type="button"
                        onClick={() => openUsersFullscreen('balance')}
                        className="group min-h-[82px] px-4 py-3.5 rounded-[8px] bg-[#181C29] hover:bg-[#1D2233] border border-[#2C3348] hover:border-[#0FAF59]/75 flex items-center justify-between gap-3 cursor-pointer transition-all text-left w-full"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-[40px] h-[40px] rounded-[8px] bg-[#132920] border border-[#0FAF59]/55 flex items-center justify-center shrink-0">
                            <Wallet className="w-[18px] h-[18px] text-[#2CE07F]" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-[12.5px] font-extrabold text-white uppercase tracking-[0.03em] truncate">
                              Manage Balance
                            </div>
                            <div className="text-[11.5px] text-[#8E96B0] truncate mt-0.5">
                              Edit live balance for any user
                            </div>
                          </div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-[#6B7490] group-hover:text-[#2CE07F] transition-all shrink-0" />
                      </button>

                      <button
                        type="button"
                        onClick={() => openUsersFullscreen('lock')}
                        className="group min-h-[82px] px-4 py-3.5 rounded-[8px] bg-[#181C29] hover:bg-[#1D2233] border border-[#2C3348] hover:border-[#F5A623]/75 flex items-center justify-between gap-3 cursor-pointer transition-all text-left w-full"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-[40px] h-[40px] rounded-[8px] bg-[#2B2214] border border-[#F5A623]/55 flex items-center justify-center shrink-0">
                            <Lock className="w-[18px] h-[18px] text-[#FFC470]" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-[12.5px] font-extrabold text-white uppercase tracking-[0.03em] truncate">
                              Lock User
                            </div>
                            <div className="text-[11.5px] text-[#8E96B0] truncate mt-0.5 tabular-nums">
                              {lockedUsersCount} currently locked
                            </div>
                          </div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-[#6B7490] group-hover:text-[#FFC470] transition-all shrink-0" />
                      </button>

                      <button
                        type="button"
                        onClick={() => openUsersFullscreen('close')}
                        className="group min-h-[82px] px-4 py-3.5 rounded-[8px] bg-[#181C29] hover:bg-[#1D2233] border border-[#2C3348] hover:border-[#EC5543]/75 flex items-center justify-between gap-3 cursor-pointer transition-all text-left w-full"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-[40px] h-[40px] rounded-[8px] bg-[#2E1A1B] border border-[#EC5543]/55 flex items-center justify-center shrink-0">
                            <Ban className="w-[18px] h-[18px] text-[#FF8C82]" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-[12.5px] font-extrabold text-white uppercase tracking-[0.03em] truncate">
                              Close User
                            </div>
                            <div className="text-[11.5px] text-[#8E96B0] truncate mt-0.5 tabular-nums">
                              {closedUsersCount} closed accounts
                            </div>
                          </div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-[#6B7490] group-hover:text-[#FF8C82] transition-all shrink-0" />
                      </button>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </section>

          {/* SECTION 4: OTC DATA FEED (replaces Document Verification) */}
          <section
            className={`${
              standaloneAdminMode
                ? 'bg-[#101625]/88 backdrop-blur-md rounded-[13px] shadow-[0_12px_34px_rgba(0,0,0,0.32)]'
                : 'bg-[#212636] rounded-[10px] shadow-[0_10px_30px_rgba(0,0,0,0.28)]'
            } border border-[#2E354B] hover:border-[#8F4DFF]/65 overflow-hidden transition-colors`}
          >
            <button
              type="button"
              onClick={handleOpenOtcDataFeed}
              className="w-full px-4 py-3.5 sm:px-6 sm:py-4 flex items-center justify-between gap-3 cursor-pointer text-left hover:bg-[#252B3D]/60 transition-colors"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <img
                  src="/assets/aistudio/otc_feed_squircle_transparent.png"
                  alt="OTC Data Feed"
                  draggable={false}
                  className="w-[42px] h-[42px] sm:w-[46px] sm:h-[46px] object-contain shrink-0 pointer-events-none"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="text-[16px] sm:text-[17.5px] font-extrabold text-white leading-snug truncate">
                      OTC Data Feed
                    </h2>
                    <span
                      className={`px-1.5 py-[2px] rounded-[4px] border text-[10px] font-extrabold uppercase shrink-0 ${
                        effectiveAdvChartsConfig.enabled
                          ? 'bg-[#0FAF59]/18 border-[#0FAF59]/45 text-[#49EA8F]'
                          : 'bg-[#DE4A3F]/18 border-[#EC5543]/45 text-[#FF9B92]'
                      }`}
                    >
                      {effectiveAdvChartsConfig.enabled ? 'ON' : 'OFF'}
                    </span>
                  </div>
                  <p className="text-[11.5px] text-[#8E96B0] truncate mt-0.5">
                    Full control dashboard &bull; Live sync on open
                  </p>
                </div>
              </div>
              <ArrowRight className="w-5 h-5 text-[#8E96B0] shrink-0" />
            </button>
          </section>

          {/* SECTION 4B: INDICATORS SETTING (directly below OTC Data Feed) */}
          {isSuperAdmin && (
            <section
              className={`${
                standaloneAdminMode
                  ? 'bg-[#101625]/88 backdrop-blur-md rounded-[13px] shadow-[0_12px_34px_rgba(0,0,0,0.32)]'
                  : 'bg-[#212636] rounded-[10px] shadow-[0_10px_30px_rgba(0,0,0,0.28)]'
              } border border-[#2E354B] hover:border-[#0FAF59]/65 overflow-hidden transition-colors`}
            >
              <button
                type="button"
                onClick={handleOpenIndicatorSetting}
                className="w-full px-4 py-3.5 sm:px-6 sm:py-4 flex items-center justify-between gap-3 cursor-pointer text-left hover:bg-[#252B3D]/60 transition-colors"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-[42px] h-[42px] sm:w-[46px] sm:h-[46px] rounded-[10px] bg-[#122B22] border border-[#0FAF59]/55 flex items-center justify-center shrink-0">
                    <Activity className="w-[22px] h-[22px] text-[#49EA8F]" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h2 className="text-[16px] sm:text-[17.5px] font-extrabold text-white leading-snug truncate">
                        INDICATORS SETTING
                      </h2>
                      <span
                        className={`px-1.5 py-[2px] rounded-[4px] border text-[10px] font-extrabold uppercase shrink-0 ${
                          indicatorSettings.globalEnabled
                            ? 'bg-[#0FAF59]/18 border-[#0FAF59]/45 text-[#49EA8F]'
                            : 'bg-[#DE4A3F]/18 border-[#EC5543]/45 text-[#FF9B92]'
                        }`}
                      >
                        {indicatorSettings.globalEnabled ? 'ON' : 'OFF'}
                      </span>
                    </div>
                    <p className="text-[11.5px] text-[#8E96B0] truncate mt-0.5">
                      {indicatorSettings.globalEnabled
                        ? 'Live VIP indicators control & signal filters'
                        : 'Under maintenance on trading website'}
                      {' '}&bull; Live sync on open
                    </p>
                  </div>
                </div>
                <ArrowRight className="w-5 h-5 text-[#8E96B0] shrink-0" />
              </button>
            </section>
          )}

          {/* SECTION 5: PAYMENT POLICY (Placed directly above Support Center) */}
          <section
            className={`${
              standaloneAdminMode
                ? 'bg-[#101625]/88 backdrop-blur-md rounded-[13px] shadow-[0_12px_34px_rgba(0,0,0,0.32)]'
                : 'bg-[#212636] rounded-[10px] shadow-[0_10px_30px_rgba(0,0,0,0.28)]'
            } border overflow-hidden transition-colors ${
              expandedSection === 'paymentPolicy'
                ? 'border-[#0095FF]/55'
                : 'border-[#2E354B] hover:border-[#0095FF]/45'
            }`}
          >
            <button
              type="button"
              onClick={() => toggleSection('paymentPolicy')}
              aria-expanded={expandedSection === 'paymentPolicy'}
              className="w-full px-4 py-3.5 sm:px-6 sm:py-4 flex items-center justify-between gap-3 cursor-pointer text-left hover:bg-[#252B3D]/60 transition-colors"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-[42px] h-[42px] sm:w-[46px] sm:h-[46px] rounded-[9px] bg-[#14253B] border border-[#0095FF]/55 flex items-center justify-center shrink-0">
                  <CreditCard className="w-5 h-5 text-[#4DB8FF]" />
                </div>
                <h2 className="text-[16px] sm:text-[17.5px] font-extrabold text-white leading-snug truncate">
                  Payment Policy
                </h2>
              </div>
              <ChevronDown
                className={`w-5 h-5 text-[#8E96B0] shrink-0 transition-transform duration-200 ${
                  expandedSection === 'paymentPolicy' ? 'rotate-180 text-[#4DB8FF]' : ''
                }`}
              />
            </button>

            <AnimatePresence initial={false}>
              {expandedSection === 'paymentPolicy' && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2, ease: 'easeOut' }}
                  className="overflow-hidden"
                >
                  <div className="px-4 pb-4 pt-3 sm:px-6 sm:pb-6 sm:pt-4 border-t border-[#2C3348] flex flex-col gap-4 sm:gap-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[12px] text-[#8E96B0] leading-relaxed">
                        Full control over Binance Pay QR rules, payment limits, fees, verification server settings, and channel availability.
                      </p>
                      <span
                        className={`px-2 py-[2px] rounded-[4px] border text-[10px] font-extrabold uppercase shrink-0 ${
                          isSuperAdmin
                            ? 'bg-[#8F4DFF]/20 border-[#A36BFF]/45 text-[#D8B8FF]'
                            : 'bg-[#282F44] border-[#3A4360] text-[#AEB6CC]'
                        }`}
                      >
                        {isSuperAdmin ? 'Full Control' : 'Read Only'}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-3.5">
                      <button
                        type="button"
                        onClick={() => {
                          setPaymentPolicyTab('binance');
                          setPaymentPolicyOpen(true);
                        }}
                        className="group min-h-[82px] px-4 py-3.5 rounded-[8px] bg-[#181C29] hover:bg-[#1D2233] border border-[#2C3348] hover:border-[#0095FF]/70 flex items-center justify-between gap-3 cursor-pointer transition-all text-left w-full"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-[40px] h-[40px] rounded-[8px] bg-[#14253B] border border-[#0095FF]/55 flex items-center justify-center shrink-0">
                            <QrCode className="w-[18px] h-[18px] text-[#4DB8FF]" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-[12.5px] font-extrabold text-white uppercase tracking-[0.03em] truncate">
                              BINANCE PAY &amp; QR RULES
                            </div>
                            <div className="text-[11.5px] text-[#8E96B0] truncate mt-0.5 tabular-nums">
                              {paymentPolicy.qrRules.filter((r) => r.enabled).length} active QR rules &bull; Pay ID{' '}
                              {paymentPolicy.binancePayId || binanceServerStatus.payId || 'Default'}
                            </div>
                          </div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-[#6B7490] group-hover:text-[#4DB8FF] transition-all shrink-0" />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setPaymentPolicyTab('limits');
                          setPaymentPolicyOpen(true);
                        }}
                        className="group min-h-[82px] px-4 py-3.5 rounded-[8px] bg-[#181C29] hover:bg-[#1D2233] border border-[#2C3348] hover:border-[#0FAF59]/70 flex items-center justify-between gap-3 cursor-pointer transition-all text-left w-full"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-[40px] h-[40px] rounded-[8px] bg-[#132920] border border-[#0FAF59]/55 flex items-center justify-center shrink-0">
                            <SlidersHorizontal className="w-[18px] h-[18px] text-[#2CE07F]" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-[12.5px] font-extrabold text-white uppercase tracking-[0.03em] truncate">
                              LIMITS &amp; FEES
                            </div>
                            <div className="text-[11.5px] text-[#8E96B0] truncate mt-0.5 tabular-nums">
                              Dep ${paymentPolicy.minDepositAmount}–${paymentPolicy.maxDepositAmount} &bull; Fee{' '}
                              {paymentPolicy.withdrawalFeePercent}%
                            </div>
                          </div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-[#6B7490] group-hover:text-[#2CE07F] transition-all shrink-0" />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setPaymentPolicyTab('server');
                          setPaymentPolicyOpen(true);
                        }}
                        className="group min-h-[82px] px-4 py-3.5 rounded-[8px] bg-[#181C29] hover:bg-[#1D2233] border border-[#2C3348] hover:border-[#A36BFF]/70 flex items-center justify-between gap-3 cursor-pointer transition-all text-left w-full"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-[40px] h-[40px] rounded-[8px] bg-[#211836] border border-[#A36BFF]/55 flex items-center justify-center shrink-0">
                            <Server className="w-[18px] h-[18px] text-[#D8B8FF]" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-[12.5px] font-extrabold text-white uppercase tracking-[0.03em] truncate">
                              SERVER &amp; AUTO-VERIFY
                            </div>
                            <div className="text-[11.5px] text-[#8E96B0] truncate mt-0.5 tabular-nums">
                              {binanceServerStatus.configured ? 'API Connected' : 'API Not Set'} &bull; Auto-Verify{' '}
                              {paymentPolicy.autoVerifyEnabled ? 'ON' : 'OFF'}
                            </div>
                          </div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-[#6B7490] group-hover:text-[#D8B8FF] transition-all shrink-0" />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setPaymentPolicyTab('availability');
                          setPaymentPolicyOpen(true);
                        }}
                        className="group min-h-[82px] px-4 py-3.5 rounded-[8px] bg-[#181C29] hover:bg-[#1D2233] border border-[#2C3348] hover:border-[#F5A623]/70 flex items-center justify-between gap-3 cursor-pointer transition-all text-left w-full"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-[40px] h-[40px] rounded-[8px] bg-[#2A2112] border border-[#F5A623]/55 flex items-center justify-center shrink-0">
                            <ShieldAlert className="w-[18px] h-[18px] text-[#FFC470]" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-[12.5px] font-extrabold text-white uppercase tracking-[0.03em] truncate">
                              AVAILABILITY &amp; NOTICE
                            </div>
                            <div className="text-[11.5px] text-[#8E96B0] truncate mt-0.5">
                              {paymentPolicy.maintenanceMode
                                ? 'Maintenance Mode ON'
                                : `Deposits ${paymentPolicy.depositsEnabled ? 'ON' : 'OFF'} • Withdrawals ${
                                    paymentPolicy.withdrawalsEnabled ? 'ON' : 'OFF'
                                  }`}
                            </div>
                          </div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-[#6B7490] group-hover:text-[#FFC470] transition-all shrink-0" />
                      </button>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </section>

          {/* SECTION 8: CHARTS SETTING (direct single button replacing Charts Access) */}
          {isSuperAdmin && (
            <section
              className={`${
                standaloneAdminMode
                  ? 'bg-[#101625]/88 backdrop-blur-md rounded-[13px] shadow-[0_12px_34px_rgba(0,0,0,0.32)]'
                  : 'bg-[#212636] rounded-[10px] shadow-[0_10px_30px_rgba(0,0,0,0.28)]'
              } border border-[#2E354B] hover:border-[#F59E0B]/65 overflow-hidden transition-colors`}
            >
              <button
                type="button"
                onClick={handleOpenChartsSetting}
                className="w-full px-4 py-3.5 sm:px-6 sm:py-4 flex items-center justify-between gap-3 cursor-pointer text-left hover:bg-[#252B3D]/60 transition-colors"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-[42px] h-[42px] sm:w-[46px] sm:h-[46px] rounded-[10px] bg-[#2E2414] border border-[#F59E0B]/55 flex items-center justify-center shrink-0">
                    <Settings className="w-[22px] h-[22px] text-[#FCD34D]" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h2 className="text-[16px] sm:text-[17.5px] font-extrabold text-white leading-snug truncate">
                        CHARTS SETTING
                      </h2>
                      <span
                        className={`px-1.5 py-[2px] rounded-[4px] border text-[10px] font-extrabold uppercase shrink-0 ${
                          chartsSettings.tradingEnabled
                            ? 'bg-[#0FAF59]/18 border-[#0FAF59]/45 text-[#49EA8F]'
                            : 'bg-[#DE4A3F]/18 border-[#EC5543]/45 text-[#FF9B92]'
                        }`}
                      >
                        {chartsSettings.tradingEnabled ? 'ON' : 'OFF'}
                      </span>
                    </div>
                    <p className="text-[11.5px] text-[#8E96B0] truncate mt-0.5 tabular-nums">
                      {Math.max(0, ASSET_PAIRS.length - chartsSettings.disabledPairIds.length)}/
                      {ASSET_PAIRS.length} Pairs &bull; Limits, Payout &amp; Website Notice &bull; Live Sync
                    </p>
                  </div>
                </div>
                <ArrowRight className="w-5 h-5 text-[#8E96B0] shrink-0" />
              </button>
            </section>
          )}

          {/* BOTTOM SECTION: SUPPORT CENTER */}
          <section
            className={`${
              standaloneAdminMode
                ? 'bg-[#101625]/88 backdrop-blur-md rounded-[13px] shadow-[0_12px_34px_rgba(0,0,0,0.32)]'
                : 'bg-[#212636] rounded-[10px] shadow-[0_10px_30px_rgba(0,0,0,0.28)]'
            } border overflow-hidden transition-colors ${
              expandedSection === 'support'
                ? 'border-[#F5A623]/60'
                : 'border-[#2E354B] hover:border-[#F5A623]/45'
            }`}
          >
            <button
              type="button"
              onClick={() => toggleSection('support')}
              aria-expanded={expandedSection === 'support'}
              className="w-full px-4 py-3.5 sm:px-6 sm:py-4 flex items-center justify-between gap-3 cursor-pointer text-left hover:bg-[#252B3D]/60 transition-colors"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-[42px] h-[42px] sm:w-[46px] sm:h-[46px] rounded-[9px] bg-[#2A2112] border border-[#F5A623]/55 flex items-center justify-center shrink-0 relative">
                  <Headphones className="w-5 h-5 text-[#FFC470]" />
                  {memberSupportStats.unread > 0 && (
                    <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#F5A623] text-[#141720] text-[10px] font-extrabold flex items-center justify-center absolute -top-1.5 -right-1.5 shadow tabular-nums">
                      {memberSupportStats.unread}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2.5 min-w-0">
                  <h2 className="text-[16px] sm:text-[17.5px] font-extrabold text-white leading-snug truncate">
                    Support Center
                  </h2>
                  {memberSupportStats.unread > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-[#F5A623]/20 border border-[#F5A623]/55 text-[#FFC470] text-[10.5px] font-extrabold shrink-0 tabular-nums">
                      {memberSupportStats.unread} new
                    </span>
                  )}
                </div>
              </div>
              <ChevronDown
                className={`w-5 h-5 text-[#8E96B0] shrink-0 transition-transform duration-200 ${
                  expandedSection === 'support' ? 'rotate-180 text-[#FFC470]' : ''
                }`}
              />
            </button>

            <AnimatePresence initial={false}>
              {expandedSection === 'support' && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2, ease: 'easeOut' }}
                  className="overflow-hidden"
                >
                  <div className="px-4 pb-5 pt-4 sm:px-6 sm:pb-6 sm:pt-5 border-t border-[#2C3348]">
                    <div className="grid grid-cols-1 gap-3">
                      <button
                        type="button"
                        onClick={() => setMemberSupportOpen(true)}
                        className="group min-h-[82px] px-4 py-3.5 rounded-[8px] bg-[#181C29] hover:bg-[#1D2233] border border-[#2C3348] hover:border-[#2F8BFF]/70 flex items-center justify-between gap-3 cursor-pointer transition-all text-left w-full"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-[42px] h-[42px] rounded-[9px] bg-[#162844] border border-[#2F8BFF]/45 flex items-center justify-center shrink-0">
                            <MessageSquareText className="w-5 h-5 text-[#58A6FF]" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-[12.5px] font-extrabold text-white uppercase tracking-[0.03em] truncate flex items-center gap-2">
                              <span>MEMBER SUPPORT</span>
                              {memberSupportStats.unread > 0 && (
                                <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#2F8BFF] text-white text-[10px] font-extrabold flex items-center justify-center tabular-nums">
                                  {memberSupportStats.unread}
                                </span>
                              )}
                            </div>
                            <div className="text-[11.5px] text-[#8E96B0] truncate mt-0.5 tabular-nums">
                              Tickets &amp; Replies &bull; {memberSupportStats.open} Open &bull;{' '}
                              {memberSupportStats.total} Total
                            </div>
                          </div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-[#6B7490] group-hover:text-[#58A6FF] transition-all shrink-0" />
                      </button>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </section>

          {/* VERY BOTTOM SECTION: BROKER MAINTENANCE */}
          <section
            className={`${
              standaloneAdminMode
                ? 'bg-[#101625]/88 backdrop-blur-md rounded-[13px] shadow-[0_12px_34px_rgba(0,0,0,0.32)]'
                : 'bg-[#212636] rounded-[10px] shadow-[0_10px_30px_rgba(0,0,0,0.28)]'
            } border overflow-hidden transition-colors ${
              expandedSection === 'brokerMaintenance'
                ? brokerMaintenanceConfig.maintenanceEnabled
                  ? 'border-[#EC5543]/65'
                  : 'border-[#0FAF59]/60'
                : brokerMaintenanceConfig.maintenanceEnabled
                ? 'border-[#EC5543]/45 hover:border-[#EC5543]/70'
                : 'border-[#2E354B] hover:border-[#0FAF59]/45'
            }`}
          >
            <button
              type="button"
              onClick={() => toggleSection('brokerMaintenance')}
              aria-expanded={expandedSection === 'brokerMaintenance'}
              className="w-full px-4 py-3.5 sm:px-6 sm:py-4 flex items-center justify-between gap-3 cursor-pointer text-left hover:bg-[#252B3D]/60 transition-colors"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div
                  className={`w-[42px] h-[42px] sm:w-[46px] sm:h-[46px] rounded-[9px] border flex items-center justify-center shrink-0 ${
                    brokerMaintenanceConfig.maintenanceEnabled
                      ? 'bg-[#331B1C] border-[#EC5543]/60'
                      : 'bg-[#132920] border-[#0FAF59]/55'
                  }`}
                >
                  <Wrench
                    className={`w-5 h-5 ${
                      brokerMaintenanceConfig.maintenanceEnabled
                        ? 'text-[#FF8C82]'
                        : 'text-[#2CE07F]'
                    }`}
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <h2 className="text-[16px] sm:text-[17.5px] font-extrabold text-white leading-snug truncate">
                    Broker Maintenance
                  </h2>
                  <span
                    className={`px-2 py-[2px] rounded-[4px] border text-[10px] font-extrabold uppercase shrink-0 ${
                      brokerMaintenanceConfig.maintenanceEnabled
                        ? 'bg-[#EC5543]/20 border-[#EC5543]/55 text-[#FF9B92]'
                        : 'bg-[#0FAF59]/18 border-[#0FAF59]/45 text-[#49EA8F]'
                    }`}
                  >
                    {brokerMaintenanceConfig.maintenanceEnabled ? 'Maintenance ON' : 'Live ON'}
                  </span>
                  {brokerQuotaState.active && (
                    <span className="px-2 py-[2px] rounded-[4px] bg-[#F59E0B]/20 border border-[#F59E0B]/55 text-[#FFC470] text-[10px] font-extrabold uppercase shrink-0">
                      Quota Limit
                    </span>
                  )}
                </div>
              </div>
              <ChevronDown
                className={`w-5 h-5 text-[#8E96B0] shrink-0 transition-transform duration-200 ${
                  expandedSection === 'brokerMaintenance'
                    ? brokerMaintenanceConfig.maintenanceEnabled
                      ? 'rotate-180 text-[#FF8C82]'
                      : 'rotate-180 text-[#2CE07F]'
                    : ''
                }`}
              />
            </button>

            <AnimatePresence initial={false}>
              {expandedSection === 'brokerMaintenance' && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2, ease: 'easeOut' }}
                  className="overflow-hidden"
                >
                  <div className="px-4 pb-5 pt-4 sm:px-6 sm:pb-6 sm:pt-5 border-t border-[#2C3348] flex flex-col gap-3.5">
                    {brokerQuickMsg && (
                      <div
                        className={`px-3.5 py-2.5 rounded-[7px] border text-[12px] font-bold flex items-center justify-between gap-2 ${
                          brokerQuickMsg.ok
                            ? 'bg-[#0FAF59]/15 border-[#0FAF59]/45 text-[#6FF5AA]'
                            : 'bg-[#EC5543]/15 border-[#EC5543]/45 text-[#FF9B92]'
                        }`}
                      >
                        <span>{brokerQuickMsg.text}</span>
                        <button
                          type="button"
                          onClick={() => setBrokerQuickMsg(null)}
                          className="opacity-80 hover:opacity-100 cursor-pointer shrink-0"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
                      {/* 1-Click Website ON / OFF Card */}
                      <div className="lg:col-span-2 bg-[#181C29] border border-[#2C3348] rounded-[9px] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
                        <div className="min-w-0 space-y-1">
                          <div className="text-[13px] font-extrabold text-white flex items-center gap-2">
                            <Power
                              className={`w-4 h-4 shrink-0 ${
                                brokerMaintenanceConfig.maintenanceEnabled
                                  ? 'text-[#FF8C82]'
                                  : 'text-[#2CE07F]'
                              }`}
                            />
                            <span>
                              {brokerMaintenanceConfig.maintenanceEnabled
                                ? 'Website is Currently OFF (Under Maintenance)'
                                : 'Website is Currently ON (Live)'}
                            </span>
                          </div>
                          <p className="text-[11.5px] text-[#8E96B0] leading-relaxed">
                            Turning OFF immediately shows the live animated Under Maintenance screen to all traders. Admin Dashboard always stays open.
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={brokerRefreshing}
                            onClick={() => void handleRefreshBrokerConfig()}
                            className="h-[40px] px-3.5 rounded-[8px] bg-[#22283A] hover:bg-[#2C344A] border border-[#323A52] text-[#DCE1EE] text-[12px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 transition-colors"
                          >
                            <RefreshCw
                              className={`w-3.5 h-3.5 ${brokerRefreshing ? 'animate-spin' : ''}`}
                            />
                            <span>{brokerRefreshing ? 'Loading...' : 'Refresh'}</span>
                          </button>

                          <button
                            type="button"
                            disabled={brokerQuickBusy}
                            onClick={() => void handleQuickToggleMaintenance()}
                            className={`h-[40px] px-4 rounded-[8px] text-[12.5px] font-extrabold inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer disabled:opacity-60 transition-all ${
                              brokerMaintenanceConfig.maintenanceEnabled
                                ? 'bg-[#0FAF59] hover:bg-[#14C466] text-white'
                                : 'bg-[#EC5543] hover:bg-[#F36756] text-white'
                            }`}
                          >
                            {brokerQuickBusy ? (
                              <RefreshCw className="w-4 h-4 animate-spin" />
                            ) : (
                              <Power className="w-4 h-4" />
                            )}
                            <span>
                              {brokerQuickBusy
                                ? 'Updating...'
                                : brokerMaintenanceConfig.maintenanceEnabled
                                ? 'Turn Website ON'
                                : 'Turn Website OFF'}
                            </span>
                          </button>
                        </div>
                      </div>

                      {/* Firebase Quota Auto-Maintenance Card */}
                      <div className="bg-[#181C29] border border-[#2C3348] rounded-[9px] p-4 flex flex-col justify-between gap-2.5">
                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-extrabold uppercase tracking-[0.04em] text-[#9BA5C0] flex items-center gap-1.5">
                              <Database className="w-3.5 h-3.5 text-[#5FB8FF]" />
                              <span>Firebase Quota</span>
                            </span>
                            <span
                              className={`px-1.5 py-[1px] rounded-[4px] border text-[9.5px] font-extrabold uppercase ${
                                brokerQuotaState.active
                                  ? 'bg-[#EC5543]/20 border-[#EC5543]/50 text-[#FF9B92]'
                                  : 'bg-[#0FAF59]/18 border-[#0FAF59]/45 text-[#6FF5AA]'
                              }`}
                            >
                              {brokerQuotaState.active ? 'Exhausted' : 'Healthy'}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#8E96B0] leading-snug">
                            Auto maintenance applies strictly to the trading website; Admin Dashboard stays open.
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={brokerQuotaChecking}
                          onClick={() => void handleQuickCheckQuota()}
                          className="h-[32px] w-full rounded-[6px] bg-[#22283A] hover:bg-[#2C344A] border border-[#323A52] text-[#DCE1EE] text-[11.5px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                        >
                          <RefreshCw
                            className={`w-3 h-3 ${brokerQuotaChecking ? 'animate-spin' : ''}`}
                          />
                          <span>{brokerQuotaChecking ? 'Checking...' : 'Check Quota'}</span>
                        </button>
                      </div>
                    </div>

                    {/* Advanced Settings Launcher Button */}
                    <button
                      type="button"
                      onClick={() => setBrokerMaintenanceOpen(true)}
                      className="group min-h-[70px] px-4 py-3 rounded-[8px] bg-[#181C29] hover:bg-[#1D2233] border border-[#2C3348] hover:border-[#0095FF]/70 flex items-center justify-between gap-3 cursor-pointer transition-all text-left w-full"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-[40px] h-[40px] rounded-[8px] bg-[#14253B] border border-[#0095FF]/55 flex items-center justify-center shrink-0">
                          <SlidersHorizontal className="w-[18px] h-[18px] text-[#4DB8FF]" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-[12.5px] font-extrabold text-white uppercase tracking-[0.03em] truncate">
                            ADVANCED BROKER SETTINGS &amp; LIVE PREVIEW
                          </div>
                          <div className="text-[11.5px] text-[#8E96B0] truncate mt-0.5">
                            Custom message, ETA countdown, Pause Trades, Read-Only Mode, Block Signups &amp; Announcement Banner
                          </div>
                        </div>
                      </div>
                      <ArrowRight className="w-4 h-4 text-[#6B7490] group-hover:text-[#4DB8FF] transition-all shrink-0" />
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </section>
        </div>

      </div>

      {/* FULLSCREEN SEARCH OVERLAY: Quick Jump to Any VIP Access Section or Button */}
      <AnimatePresence>
        {panelSearchOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setPanelSearchOpen(false)}
            className="keep-light-text qx-mobile-locked-view fixed inset-0 z-[125] w-full max-w-[100vw] h-[100dvh] bg-[#121520]/84 backdrop-blur-[5px] flex items-start justify-center p-2.5 sm:p-8 pt-[calc(0.75rem+env(safe-area-inset-top,0px))] overflow-y-auto overflow-x-hidden overscroll-none"
          >
            <motion.div
              initial={{ opacity: 0, y: -12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.98 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[740px] mt-1 sm:mt-10 rounded-[10px] bg-[#1B2030] border border-[#2F374F] shadow-[0_28px_72px_rgba(0,0,0,0.68)] overflow-hidden text-white"
            >
              {/* Search Bar Header */}
              <div className="px-3 py-3 sm:px-5 sm:py-4 bg-[#161A26] border-b border-[#2C3348] flex items-center gap-2 sm:gap-3 min-w-0">
                <Search className="w-4 h-4 sm:w-5 sm:h-5 text-[#4DB8FF] shrink-0" />
                <input
                  ref={panelSearchInputRef}
                  type="text"
                  value={panelSearchQuery}
                  onChange={(e) => setPanelSearchQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && visibleSearchPanels.length > 0 && isActivelySearchingPanels) {
                      e.preventDefault();
                      openPanelFromSearch(visibleSearchPanels[0]);
                    }
                  }}
                  placeholder="Search section or button..."
                  className="flex-1 min-w-0 bg-transparent text-[16px] sm:text-[14.5px] font-semibold text-white placeholder-[#68718C] focus:outline-none"
                />
                {panelSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setPanelSearchQuery('')}
                    aria-label="Clear search"
                    className="w-7 h-7 rounded-[5px] bg-[#252B3E] hover:bg-[#313954] text-[#9BA3BC] hover:text-white flex items-center justify-center cursor-pointer transition-colors shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setPanelSearchOpen(false)}
                  aria-label="Close search"
                  className="h-[34px] px-2.5 sm:px-3 rounded-[6px] bg-[#252B3E] hover:bg-[#313954] border border-[#363F5B] text-[#DCE1EE] hover:text-white text-[12px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Close</span>
                </button>
              </div>

              {/* Search Results / Recent Items */}
              <div className="p-3 sm:p-5 max-h-[65dvh] overflow-y-auto overflow-x-hidden dark-scroll overscroll-none">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="text-[11px] font-extrabold uppercase tracking-[0.05em] text-[#8E96B0]">
                    {isActivelySearchingPanels
                      ? `Matching Results (${visibleSearchPanels.length})`
                      : recentPanelIds.length > 0
                      ? 'Recently Used Sections'
                      : 'Quick Access Sections'}
                  </span>
                  {!isActivelySearchingPanels && (
                    <span className="text-[11px] text-[#6E7792]">
                      Type above to highlight at 100%
                    </span>
                  )}
                </div>

                {visibleSearchPanels.length === 0 ? (
                  <div className="py-12 text-center text-[13px] font-semibold text-[#8E96B0]">
                    No section or button matched &ldquo;{panelSearchQuery.trim()}&rdquo;.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {visibleSearchPanels.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => openPanelFromSearch(item)}
                        className={`group px-3.5 py-3 rounded-[8px] bg-[#151824] hover:bg-[#1E2436] border border-[#2C3348] hover:border-[#0095FF]/65 flex items-center justify-between gap-3 text-left cursor-pointer transition-all ${
                          isActivelySearchingPanels
                            ? 'opacity-100'
                            : 'opacity-50 hover:opacity-100'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`w-[38px] h-[38px] rounded-[7px] ${item.iconBg} border ${item.iconBorder} flex items-center justify-center shrink-0`}
                          >
                            {item.icon}
                          </div>
                          <div className="min-w-0">
                            <div className="text-[13px] font-extrabold text-white truncate">
                              {item.title}
                            </div>
                            <div className="text-[11px] text-[#8E96B0] truncate mt-0.5">
                              {item.category}
                            </div>
                          </div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-[#6B7490] group-hover:text-[#4DB8FF] transition-all shrink-0" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* SUPER ADMIN ONLY: DEPOSIT SERVICE 3-OPTION FULLSCREEN WORKSPACE */}
      {isSuperAdmin && (
        <DepositServiceOverlay
          open={depositServiceOpen}
          isCloudAdminConnected={isCloudAdminConnected}
          cloudAuthEmail={cloudAuthEmail}
          managedUsers={managedUsers}
          depositRequests={depositRequests}
          rulesPending={depositRulesPending}
          historyLoading={depositHistoryLoading}
          onLoadHistory={onLoadDepositHistory}
          onRefreshAll={onRefreshDeposits}
          onRefreshPending={onRefreshPendingDeposits}
          onClose={() => setDepositServiceOpen(false)}
          onConnectCloudAdmin={onConnectCloudAdmin}
          onReviewDeposit={
            onReviewDeposit ??
            (async () => ({
              ok: false,
              message: 'Cloud connection not ready.',
            }))
          }
          onDeleteDeposit={
            onDeleteDeposit ??
            (async () => ({
              ok: false,
              message: 'Cloud connection not ready.',
            }))
          }
        />
      )}

      {/* SUPER ADMIN ONLY: WITHDRAWAL SERVICE 6-BOX FULLSCREEN WORKSPACE */}
      {isSuperAdmin && (
        <WithdrawalServiceOverlay
          open={withdrawalServiceOpen}
          isCloudAdminConnected={isCloudAdminConnected}
          cloudAuthEmail={cloudAuthEmail}
          managedUsers={managedUsers}
          withdrawalRequests={withdrawalRequests}
          rulesPending={withdrawalRulesPending}
          historyLoading={withdrawalHistoryLoading}
          onLoadHistory={onLoadWithdrawalHistory}
          onRefreshAll={onRefreshWithdrawals}
          onRefreshPending={onRefreshPendingWithdrawals}
          onClose={() => setWithdrawalServiceOpen(false)}
          onConnectCloudAdmin={onConnectCloudAdmin}
          onReviewWithdrawal={
            onReviewWithdrawal ??
            (async () => ({
              ok: false,
              message: 'Cloud connection not ready.',
            }))
          }
          onEditWithdrawal={
            onEditWithdrawal ??
            (async () => ({
              ok: false,
              message: 'Cloud connection not ready.',
            }))
          }
        />
      )}

      {/* SUPER ADMIN ONLY: WITHDRAWAL FEE 10% COMMISSION WORKSPACE */}
      {isSuperAdmin && (
        <WithdrawalFeeOverlay
          open={withdrawalFeeOpen}
          isCloudAdminConnected={isCloudAdminConnected}
          cloudAuthEmail={cloudAuthEmail}
          managedUsers={managedUsers}
          withdrawalRequests={withdrawalRequests}
          rulesPending={withdrawalRulesPending}
          loading={withdrawalHistoryLoading}
          onRefresh={onRefreshWithdrawals ?? onRefreshPendingWithdrawals}
          onClose={() => setWithdrawalFeeOpen(false)}
          onConnectCloudAdmin={onConnectCloudAdmin}
          onReviewWithdrawal={onReviewWithdrawal}
          onUpdateAdvanceFeeStatus={onUpdateAdvanceFeeStatus}
        />
      )}

      {/* OTC DATA FEED FULL CONTROL DASHBOARD (lazy Firestore read on open) */}
      {otcDataFeedOpen && (
        <AdvanceDataDashboard
          authEmail={cloudAuthEmail}
          isSuperAdmin={isSuperAdmin}
          superAdminEmail={superAdminEmail}
          config={effectiveAdvChartsConfig}
          allPairs={ASSET_PAIRS}
          currencySymbol={getCurrencyConfig(accountCurrency).symbol}
          utcNowMs={utcNowMs}
          loadingConfig={adminAdvChartsLoading}
          onRefreshConfig={
            onRefreshAdvancedChartsConfig ?? (async () => {})
          }
          onSaveConfig={
            onSaveAdvancedChartsConfig ??
            (async () => ({
              ok: false,
              syncedCloud: false,
              message: 'OTC Data Feed save handler is not ready.',
            }))
          }
          onBackToSignals={() => setOtcDataFeedOpen(false)}
          onBackToTrade={() => {
            setOtcDataFeedOpen(false);
            if (onOpenAdvancedChartsPreview) {
              onOpenAdvancedChartsPreview();
            } else {
              onBackToTrade();
            }
          }}
        />
      )}

      {/* ADMIN ONLY: MANUAL DOCUMENT VERIFICATION FULLSCREEN WORKSPACE (3 Review Tabs) */}
      {(isSuperAdmin || isCloudAdminConnected) && (
        <DocumentVerificationAdminOverlay
          open={docVerificationTab !== null}
          initialTab={docVerificationTab ?? 'pending'}
          records={identityVerifications}
          isCloudAdminConnected={isCloudAdminConnected}
          temporarilyUnavailable={docVerificationUnavailable}
          loading={adminDocsLoading}
          onRefresh={onRefreshDocuments}
          onClose={() => setDocVerificationTab(null)}
          onConnectCloudAdmin={onConnectCloudAdmin}
          onReview={
            onReviewIdentityVerification ??
            (async () => ({
              ok: false,
              message: 'Verification review handler is not ready.',
            }))
          }
        />
      )}

      {/* ADMIN ONLY: STANDALONE SERVICE ACCESS — PERMANENT VERIFIED DOCUMENT VAULT */}
      {(isSuperAdmin || isCloudAdminConnected) && (
        <ServiceAccessVaultOverlay
          open={serviceAccessVaultOpen}
          vaultRecords={verifiedVaultRecords}
          approvedIdentityRecords={approvedIdentityRecords}
          isSuperAdmin={isSuperAdmin}
          isCloudAdminConnected={isCloudAdminConnected}
          cloudAuthEmail={cloudAuthEmail}
          loading={adminVaultLoading}
          onRefresh={onRefreshVault}
          onClose={() => setServiceAccessVaultOpen(false)}
          onConnectCloudAdmin={onConnectCloudAdmin}
          onUpdateVaultNote={
            onUpdateVaultNote ??
            (async () => ({
              ok: false,
              message: 'Vault note handler is not ready.',
            }))
          }
          onArchiveExistingApproved={
            onArchiveExistingApproved ??
            (async () => ({
              ok: false,
              message: 'Vault sync handler is not ready.',
            }))
          }
        />
      )}

      {/* FULLSCREEN OVERLAY: GIVE VIP ACCESS (VIP Indicator Access & Advanced Charts Access) */}
      <AnimatePresence>
        {giveVipPageView !== null && (() => {
          const isIndicatorsPage = giveVipPageView === 'indicators';
          const q = giveVipSearch.trim().toLowerCase();
          const filteredUsers = q
            ? managedUsers.filter((u) =>
                `${u.nickname} ${u.email} ${u.uid} ${u.country}`.toLowerCase().includes(q)
              )
            : managedUsers;

          const hasAccess = (u: ManagedUserRecord) => {
            if (isIndicatorsPage) return Boolean(u.vipIndicatorsEnabled);
            if (!u.advancedChartsGranted) return false;
            const exp = u.advancedChartsExpiresAtMs ?? 0;
            return exp === 0 || utcNowMs < exp;
          };

          const activeCount = managedUsers.filter(hasAccess).length;

          const handleToggleAccess = async (user: ManagedUserRecord, nextEnabled: boolean) => {
            if (giveVipBusyUserId) return;
            setGiveVipBusyUserId(user.id);
            try {
              if (isIndicatorsPage) {
                if (onSetUserVipIndicators) {
                  const res = await onSetUserVipIndicators(user, nextEnabled);
                  setGiveVipStatusMsg({ ok: res.ok, text: `${user.nickname || user.email}: ${res.message}` });
                } else {
                  const nowTs = Date.now();
                  onUpdateUser(user.id, (prev) => ({
                    ...prev,
                    vipIndicatorsEnabled: nextEnabled,
                    lastAdminVipUpdatedAtMs: nowTs,
                    ...(nextEnabled
                      ? {
                          vipMemberGranted: true,
                          vipMembersEnabled: true,
                          lastAdminVipMemberUpdatedAtMs: nowTs,
                        }
                      : {}),
                  }));
                  setGiveVipStatusMsg({
                    ok: true,
                    text: nextEnabled
                      ? `${user.nickname || user.email} granted VIP Membership & Indicator Access.`
                      : `${user.nickname || user.email} removed from VIP Indicator Access.`,
                  });
                }
              } else {
                if (onSetUserAdvancedCharts) {
                  const res = await onSetUserAdvancedCharts(
                    user,
                    nextEnabled,
                    0,
                    nextEnabled ? 'Permanent' : ''
                  );
                  setGiveVipStatusMsg({ ok: res.ok, text: `${user.nickname || user.email}: ${res.message}` });
                } else {
                  const nowTs = Date.now();
                  onUpdateUser(user.id, (prev) => ({
                    ...prev,
                    advancedChartsGranted: nextEnabled,
                    advancedChartsExpiresAtMs: 0,
                    advancedChartsDurationLabel: nextEnabled ? 'Permanent' : '',
                    lastAdminAdvancedChartsUpdatedAtMs: nowTs,
                    ...(nextEnabled
                      ? {
                          vipMemberGranted: true,
                          vipMembersEnabled: true,
                          lastAdminVipMemberUpdatedAtMs: nowTs,
                        }
                      : {}),
                  }));
                  setGiveVipStatusMsg({
                    ok: true,
                    text: nextEnabled
                      ? `${user.nickname || user.email} granted VIP Membership & Advanced Charts Access.`
                      : `${user.nickname || user.email} removed from Advanced Charts Access.`,
                  });
                }
              }
            } finally {
              setGiveVipBusyUserId(null);
            }
          };

          return (
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className="keep-light-text fixed inset-0 z-[116] bg-[#151824] flex flex-col overflow-hidden"
            >
              <header className="shrink-0 bg-[#1B2030] border-b border-[#2D344A] px-4 sm:px-6 py-3.5">
                <div className="max-w-[1100px] mx-auto flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => {
                        setGiveVipStatusMsg(null);
                        setGiveVipPageView(null);
                      }}
                      className="w-9 h-9 rounded-[7px] bg-[#252B3E] hover:bg-[#313954] border border-[#353D56] text-white flex items-center justify-center cursor-pointer shrink-0 transition-colors"
                      aria-label="Back to VIP ACCESS"
                    >
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                    <div className="min-w-0">
                      <h2 className="text-[15.5px] sm:text-[17px] font-extrabold text-white truncate flex items-center gap-2">
                        <span>
                          {isIndicatorsPage ? 'VIP Indicator Access' : 'Advanced Charts Access'}
                        </span>
                        <span
                          className={`px-2 py-[1px] rounded-[4px] border text-[10.5px] font-extrabold font-mono-num shrink-0 ${
                            isIndicatorsPage
                              ? 'bg-[#0FAF59]/18 border-[#0FAF59]/45 text-[#49EA8F]'
                              : 'bg-[#0095FF]/18 border-[#0095FF]/45 text-[#7AC7FF]'
                          }`}
                        >
                          {activeCount} Active
                        </span>
                      </h2>
                      <p className="text-[11.5px] text-[#8E96B0] truncate">
                        {isIndicatorsPage
                          ? 'Add or remove free VIP Indicators access for any user (live sync, no license needed).'
                          : 'Add or remove free Advanced Charts access for any user (live sync, no license needed).'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {onRefreshUsers && (
                      <button
                        type="button"
                        onClick={() => void onRefreshUsers()}
                        disabled={adminUsersLoading}
                        aria-label="Refresh users"
                        className="h-[34px] px-2.5 rounded-[6px] bg-[#252B3E] hover:bg-[#313954] disabled:opacity-60 border border-[#3A4360] text-[11.5px] font-bold text-[#DCE2F0] inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${adminUsersLoading ? 'animate-spin' : ''}`} />
                        <span className="hidden sm:inline">{adminUsersLoading ? 'Loading...' : 'Refresh'}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setGiveVipStatusMsg(null);
                        setGiveVipPageView(isIndicatorsPage ? 'advancedCharts' : 'indicators');
                      }}
                      className="px-3 py-1.5 rounded-[6px] bg-[#252B3E] hover:bg-[#313954] border border-[#3A4360] text-[11.5px] font-bold text-[#DCE2F0] cursor-pointer transition-colors whitespace-nowrap"
                    >
                      {isIndicatorsPage ? 'Advanced Charts Access' : 'VIP Indicator Access'}
                    </button>
                  </div>
                </div>
              </header>

              <div className="flex-1 min-h-0 overflow-y-auto dark-scroll px-4 py-4 sm:px-6 sm:py-5">
                <div className="max-w-[1100px] mx-auto flex flex-col gap-3.5 pb-8">
                  <div className="flex items-center gap-2.5 bg-[#1B2030] border border-[#2D344A] rounded-[8px] px-3.5 py-2.5">
                    <Search className="w-4 h-4 text-[#7D86A2] shrink-0" />
                    <input
                      type="text"
                      value={giveVipSearch}
                      onChange={(e) => setGiveVipSearch(e.target.value)}
                      placeholder="Search by email, nickname, user ID, or country..."
                      className="flex-1 bg-transparent text-[13px] text-white placeholder-[#68718C] focus:outline-none"
                    />
                    {giveVipSearch && (
                      <button
                        type="button"
                        onClick={() => setGiveVipSearch('')}
                        className="text-[#7D86A2] hover:text-white cursor-pointer"
                        aria-label="Clear search"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  {giveVipStatusMsg && (
                    <div
                      className={`px-3.5 py-2.5 rounded-[7px] border text-[12px] font-semibold flex items-center justify-between gap-2 ${
                        giveVipStatusMsg.ok
                          ? 'bg-[#0FAF59]/14 border-[#0FAF59]/45 text-[#7CF0AF]'
                          : 'bg-[#EC5543]/14 border-[#EC5543]/45 text-[#FF9E94]'
                      }`}
                    >
                      <span>{giveVipStatusMsg.text}</span>
                      <button
                        type="button"
                        onClick={() => setGiveVipStatusMsg(null)}
                        className="opacity-75 hover:opacity-100 cursor-pointer"
                        aria-label="Dismiss"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  {filteredUsers.length === 0 ? (
                    <div className="bg-[#1B2030] border border-[#2D344A] rounded-[10px] py-12 px-6 text-center text-[#8E96B0] text-[13px]">
                      No users found matching your search.
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2">
                      {filteredUsers.map((u) => {
                        const granted = hasAccess(u);
                        const isBusy = giveVipBusyUserId === u.id;
                        const isAdminEmail =
                          u.email.toLowerCase() === superAdminEmail.toLowerCase() ||
                          vipAdminsList.some(
                            (adm) => adm.email.toLowerCase() === u.email.toLowerCase()
                          );

                        return (
                          <div
                            key={u.id}
                            className="bg-[#1B2030] hover:bg-[#20263A] border border-[#2C3348] rounded-[9px] px-3.5 py-3 sm:px-4 flex items-center justify-between gap-3 transition-colors"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div
                                className={`w-9 h-9 rounded-[8px] flex items-center justify-center shrink-0 border font-extrabold text-[12px] ${
                                  granted
                                    ? isIndicatorsPage
                                      ? 'bg-[#132920] border-[#0FAF59]/60 text-[#49EA8F]'
                                      : 'bg-[#14253B] border-[#0095FF]/60 text-[#7AC7FF]'
                                    : 'bg-[#252B3E] border-[#353D56] text-[#AEB6CC]'
                                }`}
                              >
                                {(u.nickname || u.email || 'U').charAt(0).toUpperCase()}
                              </div>
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-[13px] font-bold text-white truncate max-w-[180px] sm:max-w-[320px]">
                                    {u.nickname || u.email}
                                  </span>
                                  {isAdminEmail && (
                                    <span className="px-1.5 py-[1px] rounded-[4px] bg-[#0095FF]/18 border border-[#0095FF]/45 text-[#7AC7FF] text-[9.5px] font-extrabold uppercase shrink-0">
                                      Admin
                                    </span>
                                  )}
                                  <span
                                    className={`px-1.5 py-[1px] rounded-[4px] border text-[9.5px] font-extrabold uppercase shrink-0 ${
                                      granted
                                        ? isIndicatorsPage
                                          ? 'bg-[#0FAF59]/20 border-[#0FAF59]/55 text-[#49EA8F]'
                                          : 'bg-[#0095FF]/20 border-[#0095FF]/55 text-[#7AC7FF]'
                                        : 'bg-[#282F44] border-[#3B4460] text-[#9BA3BC]'
                                    }`}
                                  >
                                    {granted ? 'Access Active' : 'No Access'}
                                  </span>
                                </div>
                                <div className="text-[11.5px] text-[#8E96B0] truncate mt-0.5 tabular-nums">
                                  {u.email} &bull; ID: {u.uid}
                                </div>
                              </div>
                            </div>

                            {granted ? (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleToggleAccess(u, false)}
                                aria-label={`Remove access for ${u.nickname || u.email}`}
                                title="Remove access"
                                className="shrink-0 h-[36px] px-3 rounded-[7px] bg-[#361D22] hover:bg-[#4D262D] disabled:opacity-50 border border-[#EC5543]/55 text-[#FF9E94] hover:text-white text-[12px] font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
                              >
                                <UserMinus className="w-4 h-4 shrink-0" />
                                <span>{isBusy ? '...' : 'Remove'}</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleToggleAccess(u, true)}
                                aria-label={`Add access for ${u.nickname || u.email}`}
                                title="Add access"
                                className={`shrink-0 h-[36px] px-3 rounded-[7px] disabled:opacity-50 border text-white text-[12px] font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
                                  isIndicatorsPage
                                    ? 'bg-[#0FAF59]/20 hover:bg-[#0FAF59] border-[#0FAF59]/65 text-[#69FFAD] hover:text-white'
                                    : 'bg-[#0095FF]/20 hover:bg-[#0095FF] border-[#0095FF]/65 text-[#88CEFF] hover:text-white'
                                }`}
                              >
                                <UserPlus className="w-4 h-4 shrink-0" />
                                <span>{isBusy ? '...' : 'Add'}</span>
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          );
        })()}
      </AnimatePresence>

      {/* FULLSCREEN OVERLAY: CHARTS ACCESS — VIP CHARTS USER / ADD NEW USER */}
      <AnimatePresence>
        {chartsAccessModalView !== null && (() => {
          const isAddMode = chartsAccessModalView === 'addUsers';
          const isUserActiveChart = (u: ManagedUserRecord) => {
            if (!u.advancedChartsGranted) return false;
            const exp = u.advancedChartsExpiresAtMs ?? 0;
            return exp === 0 || utcNowMs < exp;
          };
          const formatTimeLeft = (u: ManagedUserRecord) => {
            const exp = u.advancedChartsExpiresAtMs ?? 0;
            if (exp <= 0) return u.advancedChartsDurationLabel || 'Permanent';
            const remMs = exp - utcNowMs;
            if (remMs <= 0) return 'Expired';
            const totalSec = Math.floor(remMs / 1000);
            const h = Math.floor(totalSec / 3600);
            const m = Math.floor((totalSec % 3600) / 60);
            const s = totalSec % 60;
            if (h > 0) return `${h}h ${m}m left`;
            if (m > 0) return `${m}m ${s}s left`;
            return `${s}s left`;
          };
          const q = chartsAccessSearch.trim().toLowerCase();
          const sourceList = managedUsers.filter((u) =>
            isAddMode ? !isUserActiveChart(u) : isUserActiveChart(u)
          );
          const filteredList = q
            ? sourceList.filter((u) =>
                `${u.nickname} ${u.email} ${u.uid} ${u.country}`.toLowerCase().includes(q)
              )
            : sourceList;

          return (
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className="keep-light-text fixed inset-0 z-[116] bg-[#151824] flex flex-col overflow-hidden"
            >
              <header className="shrink-0 bg-[#1B2030] border-b border-[#2D344A] px-4 sm:px-6 py-3.5">
                <div className="max-w-[1100px] mx-auto flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => {
                        setManagingChartUser(null);
                        setChartsAccessModalView(null);
                      }}
                      className="w-9 h-9 rounded-[7px] bg-[#252B3E] hover:bg-[#313954] border border-[#353D56] text-white flex items-center justify-center cursor-pointer shrink-0 transition-colors"
                      aria-label="Back to VIP ACCESS"
                    >
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                    <div className="min-w-0">
                      <h2 className="text-[15.5px] sm:text-[17px] font-extrabold text-white truncate flex items-center gap-2">
                        <span>{isAddMode ? 'Add New User' : 'VIP Charts User'}</span>
                        <span
                          className={`px-2 py-[1px] rounded-[4px] border text-[10.5px] font-extrabold font-mono-num ${
                            isAddMode
                              ? 'bg-[#0FAF59]/18 border-[#0FAF59]/45 text-[#49EA8F]'
                              : 'bg-[#0095FF]/18 border-[#0095FF]/45 text-[#7AC7FF]'
                          }`}
                        >
                          {filteredList.length}
                        </span>
                      </h2>
                      <p className="text-[11.5px] text-[#8E96B0] truncate">
                        {isAddMode
                          ? 'Select any normal user and click Add to grant timed Advanced Charts access.'
                          : 'Users currently holding active Advanced Charts access. Click Manage to update timer or remove.'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {onRefreshUsers && (
                      <button
                        type="button"
                        onClick={() => void onRefreshUsers()}
                        disabled={adminUsersLoading}
                        aria-label="Refresh users"
                        className="h-[34px] px-2.5 rounded-[6px] bg-[#252B3E] hover:bg-[#313954] disabled:opacity-60 border border-[#3A4360] text-[11.5px] font-bold text-[#DCE2F0] inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${adminUsersLoading ? 'animate-spin' : ''}`} />
                        <span className="hidden sm:inline">{adminUsersLoading ? 'Loading...' : 'Refresh'}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setChartsAccessModalView(isAddMode ? 'vipUsers' : 'addUsers');
                        setChartsAccessStatusMsg(null);
                      }}
                      className="shrink-0 px-3 py-1.5 rounded-[6px] bg-[#252B3E] hover:bg-[#313954] border border-[#3A4360] text-[11.5px] font-bold text-[#DCE2F0] cursor-pointer transition-colors"
                    >
                      {isAddMode ? 'VIP Charts User' : 'Add New User'}
                    </button>
                  </div>
                </div>
              </header>

              <div className="flex-1 min-h-0 overflow-y-auto dark-scroll px-4 py-4 sm:px-6 sm:py-5">
                <div className="max-w-[1100px] mx-auto flex flex-col gap-3.5 pb-8">
                  <div className="flex items-center gap-2.5 bg-[#1B2030] border border-[#2D344A] rounded-[8px] px-3.5 py-2.5">
                    <Search className="w-4 h-4 text-[#7D86A2] shrink-0" />
                    <input
                      type="text"
                      value={chartsAccessSearch}
                      onChange={(e) => setChartsAccessSearch(e.target.value)}
                      placeholder="Search by email, nickname, user ID, or country..."
                      className="flex-1 bg-transparent text-[13px] text-white placeholder-[#68718C] focus:outline-none"
                    />
                    {chartsAccessSearch && (
                      <button
                        type="button"
                        onClick={() => setChartsAccessSearch('')}
                        className="text-[#7D86A2] hover:text-white cursor-pointer"
                        aria-label="Clear search"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  {chartsAccessStatusMsg && (
                    <div
                      className={`px-3.5 py-2.5 rounded-[7px] border text-[12px] font-semibold flex items-center justify-between gap-2 ${
                        chartsAccessStatusMsg.ok
                          ? 'bg-[#0FAF59]/14 border-[#0FAF59]/45 text-[#7CF0AF]'
                          : 'bg-[#EC5543]/14 border-[#EC5543]/45 text-[#FF9E94]'
                      }`}
                    >
                      <span>{chartsAccessStatusMsg.text}</span>
                      <button
                        type="button"
                        onClick={() => setChartsAccessStatusMsg(null)}
                        className="opacity-75 hover:opacity-100 cursor-pointer"
                        aria-label="Dismiss"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  {filteredList.length === 0 ? (
                    <div className="bg-[#1B2030] border border-[#2D344A] rounded-[10px] py-12 px-6 text-center text-[#8E96B0] text-[13px]">
                      {isAddMode
                        ? 'No normal users found matching your search.'
                        : 'No users currently have active VIP Charts access.'}
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2">
                      {filteredList.map((u) => {
                        const active = isUserActiveChart(u);
                        return (
                          <div
                            key={u.id}
                            className="bg-[#1B2030] hover:bg-[#20263A] border border-[#2C3348] rounded-[9px] px-3.5 py-3 sm:px-4 flex items-center justify-between gap-3 transition-colors"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div
                                className={`w-9 h-9 rounded-[8px] flex items-center justify-center shrink-0 border font-extrabold text-[12px] ${
                                  active
                                    ? 'bg-[#14253B] border-[#0095FF]/60 text-[#7AC7FF]'
                                    : 'bg-[#252B3E] border-[#353D56] text-[#AEB6CC]'
                                }`}
                              >
                                {(u.nickname || u.email || 'U').charAt(0).toUpperCase()}
                              </div>
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-[13px] font-bold text-white truncate max-w-[200px] sm:max-w-[320px]">
                                    {u.nickname || u.email}
                                  </span>
                                  {active ? (
                                    <span className="px-1.5 py-[1px] rounded-[4px] bg-[#0095FF]/18 border border-[#0095FF]/45 text-[#7AC7FF] text-[9.5px] font-extrabold uppercase shrink-0 flex items-center gap-1 tabular-nums">
                                      <Clock className="w-2.5 h-2.5" />
                                      <span>{formatTimeLeft(u)}</span>
                                    </span>
                                  ) : (
                                    <span className="px-1.5 py-[1px] rounded-[4px] bg-[#282F44] border border-[#3B4460] text-[#9BA3BC] text-[9.5px] font-extrabold uppercase shrink-0">
                                      Normal
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11.5px] text-[#8E96B0] truncate mt-0.5 tabular-nums">
                                  {u.email} &bull; ID: {u.uid}
                                </div>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => {
                                setChartsAccessStatusMsg(null);
                                setSelectedChartDurationKey('1h');
                                setManagingChartMode(isAddMode ? 'add' : 'manage');
                                setManagingChartUser(u);
                              }}
                              className={`shrink-0 px-3.5 py-2 rounded-[6px] border text-[12px] font-bold text-white cursor-pointer transition-colors ${
                                isAddMode
                                  ? 'bg-[#0FAF59]/22 hover:bg-[#0FAF59] border-[#0FAF59]/55 hover:border-[#2CE07F]'
                                  : 'bg-[#282E42] hover:bg-[#026FD3] border-[#3E4868] hover:border-[#2491F2]'
                              }`}
                            >
                              {isAddMode ? 'Add' : 'Manage'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          );
        })()}
      </AnimatePresence>

      {/* MANAGE / ADD VIP CHARTS ACCESS DURATION MODAL */}
      <AnimatePresence>
        {managingChartUser && (() => {
          const CHART_DURATIONS = [
            { key: '15m', label: '15 min', ms: 15 * 60 * 1000 },
            { key: '30m', label: '30 min', ms: 30 * 60 * 1000 },
            { key: '1h', label: '1 hour', ms: 60 * 60 * 1000 },
            { key: '2h', label: '2 hours', ms: 2 * 60 * 60 * 1000 },
            { key: '3h', label: '3 hours', ms: 3 * 60 * 60 * 1000 },
            { key: '6h', label: '6 hours', ms: 6 * 60 * 60 * 1000 },
            { key: '9h', label: '9 hours', ms: 9 * 60 * 60 * 1000 },
          ] as const;

          const liveUser =
            managedUsers.find(
              (u) => u.id === managingChartUser.id || u.uid === managingChartUser.uid
            ) ?? managingChartUser;
          const exp = liveUser.advancedChartsExpiresAtMs ?? 0;
          const isActive = Boolean(liveUser.advancedChartsGranted) && (exp === 0 || utcNowMs < exp);

          const applyChartAccess = async (enabled: boolean, durationKey?: string) => {
            if (chartsAccessBusy) return;
            setChartsAccessBusy(true);
            try {
              const preset =
                CHART_DURATIONS.find((d) => d.key === (durationKey || selectedChartDurationKey)) ??
                CHART_DURATIONS[2];
              const expiresAtMs = enabled ? Date.now() + preset.ms : 0;
              const durationLabel = enabled ? preset.label : '';
              if (onSetUserAdvancedCharts) {
                const res = await onSetUserAdvancedCharts(
                  liveUser,
                  enabled,
                  expiresAtMs,
                  durationLabel
                );
                setChartsAccessStatusMsg({ ok: res.ok, text: res.message });
              } else {
                onUpdateUser(liveUser.id, (prev) => ({
                  ...prev,
                  advancedChartsGranted: enabled,
                  advancedChartsExpiresAtMs: expiresAtMs,
                  advancedChartsDurationLabel: durationLabel,
                  lastAdminAdvancedChartsUpdatedAtMs: Date.now(),
                }));
                setChartsAccessStatusMsg({
                  ok: true,
                  text: enabled
                    ? `${liveUser.nickname} granted VIP Charts access for ${durationLabel}.`
                    : `${liveUser.nickname} removed from VIP Charts access.`,
                });
              }
              setManagingChartUser(null);
            } finally {
              setChartsAccessBusy(false);
            }
          };

          const selectedPreset =
            CHART_DURATIONS.find((d) => d.key === selectedChartDurationKey) ?? CHART_DURATIONS[2];

          return (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.14 }}
              onClick={() => !chartsAccessBusy && setManagingChartUser(null)}
              className="keep-light-text fixed inset-0 z-[130] bg-black/75 backdrop-blur-[3px] flex items-center justify-center p-4"
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.96, y: 8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 8 }}
                transition={{ duration: 0.16, ease: 'easeOut' }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-[460px] rounded-[10px] bg-[#1E2334] border border-[#343D56] shadow-[0_24px_64px_rgba(0,0,0,0.7)] overflow-hidden"
              >
                <div className="px-5 py-4 bg-[#171B29] border-b border-[#2C344A] flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-[14.5px] font-extrabold text-white truncate">
                      {managingChartMode === 'add'
                        ? 'Add to VIP Charts User'
                        : 'Manage VIP Charts Access'}
                    </h3>
                    <p className="text-[11.5px] text-[#8E96B0] truncate mt-0.5">
                      {liveUser.email} &bull; ID: {liveUser.uid}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={chartsAccessBusy}
                    onClick={() => setManagingChartUser(null)}
                    className="w-8 h-8 rounded-[6px] bg-[#252B3E] hover:bg-[#323A54] text-[#9BA3BC] hover:text-white flex items-center justify-center cursor-pointer"
                    aria-label="Close"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="p-5 flex flex-col gap-4">
                  <div className="flex items-center justify-between px-3.5 py-2.5 rounded-[7px] bg-[#151824] border border-[#2C344A]">
                    <span className="text-[12px] text-[#9BA3BC] font-semibold">Current Status</span>
                    <span
                      className={`px-2 py-[2px] rounded-[4px] border text-[10.5px] font-extrabold uppercase ${
                        isActive
                          ? 'bg-[#0095FF]/18 border-[#0095FF]/45 text-[#7AC7FF]'
                          : 'bg-[#282F44] border-[#3B4460] text-[#9BA3BC]'
                      }`}
                    >
                      {isActive
                        ? `Active (${liveUser.advancedChartsDurationLabel || 'VIP'})`
                        : 'Normal User'}
                    </span>
                  </div>

                  <div>
                    <div className="text-[11.5px] font-bold text-[#B9C2DA] mb-2">
                      Select Access Duration (auto-expires when timer ends)
                    </div>
                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                      {CHART_DURATIONS.map((opt) => {
                        const selected = opt.key === selectedChartDurationKey;
                        return (
                          <button
                            key={opt.key}
                            type="button"
                            disabled={chartsAccessBusy}
                            onClick={() => setSelectedChartDurationKey(opt.key)}
                            className={`h-[36px] px-2 rounded-[6px] border text-[11.5px] font-bold cursor-pointer transition-colors ${
                              selected
                                ? 'bg-[#0095FF]/25 border-[#0095FF] text-white'
                                : 'bg-[#161A27] hover:bg-[#232A3E] border-[#2D354C] text-[#AEB6CC]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <p className="text-[11.5px] text-[#8E96B0] leading-relaxed">
                    This user will see the dark section in their balance dropdown with{' '}
                    <strong className="text-white">Advanced Charts</strong> directly below VIP Indicators. They can only open Advanced Charts; VIP Indicators &amp; VIP ACCESS stay locked.
                  </p>

                  <div
                    className={`grid gap-2.5 ${
                      isActive ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'
                    }`}
                  >
                    <button
                      type="button"
                      disabled={chartsAccessBusy}
                      onClick={() => applyChartAccess(true)}
                      className="h-[42px] px-4 rounded-[7px] bg-[#0077CC] hover:bg-[#0095FF] disabled:opacity-50 border border-[#44B3FF]/60 text-[12.5px] font-extrabold text-white flex items-center justify-center gap-2 cursor-pointer transition-colors"
                    >
                      <Clock className="w-4 h-4 shrink-0" />
                      <span>
                        {isActive
                          ? `Set ${selectedPreset.label}`
                          : `Add for ${selectedPreset.label}`}
                      </span>
                    </button>
                    {isActive && (
                      <button
                        type="button"
                        disabled={chartsAccessBusy}
                        onClick={() => applyChartAccess(false)}
                        className="h-[42px] px-4 rounded-[7px] bg-[#361D22] hover:bg-[#4D262D] disabled:opacity-50 border border-[#EC5543]/55 text-[12.5px] font-extrabold text-[#FFB0A7] flex items-center justify-center gap-2 cursor-pointer transition-colors"
                      >
                        <X className="w-4 h-4 shrink-0" />
                        <span>Remove Access</span>
                      </button>
                    )}
                  </div>
                </div>
              </motion.div>
            </motion.div>
          );
        })()}
      </AnimatePresence>

      {/* ====================================================================
          FULLSCREEN OVERLAY: ADVANCE CHARTS ADMIN SETTINGS & MANAGEMENT
          ==================================================================== */}
      <AnimatePresence>
        {isSuperAdmin && advanceChartsAdminOpen && (() => {
          const offsetChoices = [1, 2, 3, 4, 5];
          const tfChoices: TimeframeKey[] = ['5s', '10s', '15s', '30s', '1m', '2m', '5m', '15m'];
          const styleChoices: Array<{ id: ChartStyle; label: string }> = [
            { id: 'candles', label: 'Candles' },
            { id: 'hollow', label: 'Hollow' },
            { id: 'bars', label: 'Bars' },
            { id: 'area', label: 'Area' },
            { id: 'heiken', label: 'Heiken Ashi' },
          ];
          const toggleItems: Array<{
            key:
              | 'syncWithMainPair'
              | 'allowUserTimeframeChange'
              | 'allowUserPairChange'
              | 'allowUserStyleChange'
              | 'showCandleCountdown'
              | 'showSignalPreview'
              | 'showLiveComparison';
            title: string;
            desc: string;
          }> = [
            {
              key: 'syncWithMainPair',
              title: 'Follow Main Chart Pair',
              desc: 'Start on and follow the user’s currently selected trading pair.',
            },
            {
              key: 'allowUserPairChange',
              title: 'Allow User Pair Selection',
              desc: 'Let users switch between different OTC & FX pairs inside Advanced Charts.',
            },
            {
              key: 'allowUserTimeframeChange',
              title: 'Allow User Timeframe Change',
              desc: 'Let users switch between 5s, 10s, 15s, 30s, 1m, 2m, 5m, and 15m.',
            },
            {
              key: 'allowUserStyleChange',
              title: 'Allow Chart Style Change',
              desc: 'Let users switch between Candles, Hollow, Bars, Area, and Heiken Ashi.',
            },
            {
              key: 'showCandleCountdown',
              title: 'Show Candle Countdown Timer',
              desc: 'Display live remaining time for the active candle inside the panel.',
            },
            {
              key: 'showSignalPreview',
              title: 'Show Upcoming BUY / SELL Direction',
              desc: 'Display deterministic candle direction preview card on the right panel.',
            },
            {
              key: 'showLiveComparison',
              title: 'Show Live Price Comparison',
              desc: 'Display Main (0) vs Advance (+N) live price delta side by side.',
            },
          ];

          const handleSaveAdvSettings = async () => {
            if (advBusy) return;
            const cleaned: AdvancedChartsConfig = {
              ...advDraft,
              advanceCandles: Math.max(1, Math.min(5, Math.round(Number(advDraft.advanceCandles) || 2))),
              pageTitle: (advDraft.pageTitle || 'Advanced Charts').trim().slice(0, 64) || 'Advanced Charts',
              updatedAtMs: Date.now(),
            };
            if (!onSaveAdvancedChartsConfig) {
              setAdvStatusMsg({ ok: false, text: 'Save handler is not connected.' });
              return;
            }
            setAdvBusy(true);
            setAdvStatusMsg(null);
            try {
              const res = await onSaveAdvancedChartsConfig(cleaned);
              setAdvStatusMsg({ ok: res.ok, text: res.message });
            } catch (err) {
              console.error('Save Advanced Charts settings failed:', err);
              setAdvStatusMsg({
                ok: false,
                text: 'Failed to save Advanced Charts settings. Please try again.',
              });
            } finally {
              setAdvBusy(false);
            }
          };

          return (
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className="keep-light-text fixed inset-0 z-[115] bg-[#151824] flex flex-col overflow-hidden"
            >
              <header className="shrink-0 bg-[#1B2030] border-b border-[#2D344A] px-4 sm:px-6 py-3.5">
                <div className="max-w-[1060px] mx-auto flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => setAdvanceChartsAdminOpen(false)}
                      aria-label="Back to Admin Dashboard"
                      className="w-[36px] h-[36px] rounded-[8px] bg-[#262C3F] hover:bg-[#333B54] border border-[#3A435C] text-white flex items-center justify-center cursor-pointer transition-colors shrink-0"
                    >
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                    <div className="w-[38px] h-[38px] rounded-[8px] bg-[#211836] border border-[#8F4DFF]/70 flex items-center justify-center shrink-0">
                      <CandlestickChart className="w-4 h-4 text-[#D8B8FF]" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-[15px] sm:text-[17px] font-extrabold text-white truncate">
                        Advance Charts Management
                      </h2>
                      <p className="text-[11px] sm:text-[11.5px] text-[#8E96B0] truncate">
                        Control advance candle offset, default chart settings, and user permissions.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {onRefreshAdvancedChartsConfig && (
                      <button
                        type="button"
                        onClick={() => void onRefreshAdvancedChartsConfig()}
                        disabled={adminAdvChartsLoading}
                        aria-label="Refresh advanced charts config"
                        className="h-[36px] px-3 rounded-[7px] bg-[#262C3F] hover:bg-[#333B54] disabled:opacity-60 text-[#D2D8E8] hover:text-white inline-flex items-center gap-1.5 text-[12px] font-semibold cursor-pointer transition-colors"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${adminAdvChartsLoading ? 'animate-spin' : ''}`} />
                        <span className="hidden sm:inline">{adminAdvChartsLoading ? 'Loading...' : 'Refresh'}</span>
                      </button>
                    )}
                    {onOpenAdvancedChartsPreview && (
                      <button
                        type="button"
                        onClick={() => {
                          setAdvanceChartsAdminOpen(false);
                          onOpenAdvancedChartsPreview();
                        }}
                        className="h-[36px] px-3 sm:px-3.5 rounded-[7px] bg-[#211836] hover:bg-[#2C2048] border border-[#8F4DFF]/60 text-[12px] font-bold text-[#E1C8FF] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5 shrink-0" />
                        <span className="hidden sm:inline">Open Preview</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setAdvanceChartsAdminOpen(false)}
                      aria-label="Close Advance Charts Management"
                      className="w-[36px] h-[36px] rounded-[7px] bg-[#262C3F] hover:bg-[#333B54] text-[#D2D8E8] hover:text-white flex items-center justify-center cursor-pointer transition-colors shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </header>

              <div className="flex-1 min-h-0 overflow-y-auto dark-scroll overscroll-contain px-4 sm:px-6 py-5 sm:py-6">
                <div className="max-w-[1060px] mx-auto flex flex-col gap-5 pb-10">
                  {advStatusMsg && (
                    <div
                      className={`px-4 py-3 rounded-[8px] border text-[12.5px] font-semibold flex items-center gap-2 ${
                        advStatusMsg.ok
                          ? 'bg-[#0FAF59]/14 border-[#0FAF59]/45 text-[#49EA8F]'
                          : 'bg-[#DE4A3F]/14 border-[#EC5543]/45 text-[#FF9B92]'
                      }`}
                    >
                      {advStatusMsg.ok ? (
                        <Check className="w-4 h-4 shrink-0" />
                      ) : (
                        <AlertCircle className="w-4 h-4 shrink-0" />
                      )}
                      <span>{advStatusMsg.text}</span>
                    </div>
                  )}

                  {/* Master Status & Custom Title */}
                  <div className="bg-[#212636] border border-[#2E354B] rounded-[10px] p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-[1.1fr_1fr] gap-4">
                    <div className="flex items-center justify-between gap-4 bg-[#181C29] border border-[#2C3348] rounded-[8px] px-4 py-3.5">
                      <div className="min-w-0">
                        <div className="text-[13px] font-extrabold text-white flex items-center gap-2">
                          <Power
                            className={`w-4 h-4 shrink-0 ${
                              advDraft.enabled ? 'text-[#2CE07F]' : 'text-[#FF8C82]'
                            }`}
                          />
                          <span>Advanced Charts Status</span>
                        </div>
                        <p className="text-[11.5px] text-[#8E96B0] mt-1">
                          {advDraft.enabled
                            ? 'Active for all authorized VIP Charts users and Admins.'
                            : 'Paused for regular VIP Charts users (Admins can still preview).'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setAdvDraft((prev) => ({ ...prev, enabled: !prev.enabled }))
                        }
                        aria-pressed={advDraft.enabled}
                        className={`relative w-[56px] h-[30px] rounded-full border transition-colors cursor-pointer shrink-0 ${
                          advDraft.enabled
                            ? 'bg-[#0FAF59] border-[#2CE07F]/70'
                            : 'bg-[#2B3145] border-[#3F4863]'
                        }`}
                      >
                        <span
                          className={`absolute top-[3px] w-[22px] h-[22px] rounded-full bg-white shadow transition-all ${
                            advDraft.enabled ? 'left-[29px]' : 'left-[3px]'
                          }`}
                        />
                      </button>
                    </div>

                    <div className="flex flex-col gap-1.5 justify-center">
                      <label className="text-[11px] font-extrabold uppercase tracking-[0.04em] text-[#9BA3BC]">
                        Custom Page Title
                      </label>
                      <input
                        type="text"
                        maxLength={64}
                        value={advDraft.pageTitle}
                        onChange={(e) =>
                          setAdvDraft((prev) => ({ ...prev, pageTitle: e.target.value }))
                        }
                        placeholder="Advanced Charts"
                        className="h-[42px] px-3.5 rounded-[7px] bg-[#141824] border border-[#2E354B] focus:border-[#8F4DFF] outline-none text-[13px] font-semibold text-white placeholder-[#68718C]"
                      />
                    </div>
                  </div>

                  {/* Advance Offset + Default Timeframe + Default Style */}
                  <div className="bg-[#212636] border border-[#2E354B] rounded-[10px] p-4 sm:p-5 flex flex-col gap-5">
                    <div className="flex flex-col gap-2.5">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="text-[12.5px] font-extrabold uppercase tracking-[0.04em] text-white">
                          Advance Candle Offset
                        </div>
                        <span className="px-2 py-0.5 rounded-[4px] bg-[#8F4DFF]/18 border border-[#8F4DFF]/45 text-[#D8B8FF] text-[11px] font-extrabold font-mono-num">
                          +{advDraft.advanceCandles}{' '}
                          {advDraft.advanceCandles === 1 ? 'Candle' : 'Candles'} Ahead
                        </span>
                      </div>
                      <p className="text-[11.5px] text-[#8E96B0]">
                        Matches the exact deterministic market feed ahead of the Main Trading Chart.
                      </p>
                      <div className="grid grid-cols-5 gap-2">
                        {offsetChoices.map((n) => {
                          const active = advDraft.advanceCandles === n;
                          return (
                            <button
                              key={n}
                              type="button"
                              onClick={() =>
                                setAdvDraft((prev) => ({ ...prev, advanceCandles: n }))
                              }
                              className={`h-[44px] rounded-[7px] border text-[13px] font-extrabold font-mono-num cursor-pointer transition-all ${
                                active
                                  ? 'bg-[#8F4DFF] border-[#C19CFF] text-white shadow-[0_0_16px_rgba(143,77,255,0.35)]'
                                  : 'bg-[#181C29] hover:bg-[#1E2436] border-[#2C3348] text-[#B8C0D6]'
                              }`}
                            >
                              +{n}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="h-[1px] bg-[#2E354B]" />

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                      <div className="flex flex-col gap-2.5">
                        <div className="text-[12px] font-extrabold uppercase tracking-[0.04em] text-white">
                          Default Timeframe
                        </div>
                        <div className="grid grid-cols-4 gap-2">
                          {tfChoices.map((tf) => {
                            const active = advDraft.defaultTimeframe === tf;
                            return (
                              <button
                                key={tf}
                                type="button"
                                onClick={() =>
                                  setAdvDraft((prev) => ({ ...prev, defaultTimeframe: tf }))
                                }
                                className={`h-[38px] rounded-[6px] border text-[12px] font-extrabold font-mono-num cursor-pointer transition-all ${
                                  active
                                    ? 'bg-[#0077CC] border-[#44B3FF] text-white'
                                    : 'bg-[#181C29] hover:bg-[#1E2436] border-[#2C3348] text-[#B8C0D6]'
                                }`}
                              >
                                {tf}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="flex flex-col gap-2.5">
                        <div className="text-[12px] font-extrabold uppercase tracking-[0.04em] text-white">
                          Default Chart Style
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                          {styleChoices.map((st) => {
                            const active = advDraft.defaultChartStyle === st.id;
                            return (
                              <button
                                key={st.id}
                                type="button"
                                onClick={() =>
                                  setAdvDraft((prev) => ({ ...prev, defaultChartStyle: st.id }))
                                }
                                className={`h-[38px] px-2.5 rounded-[6px] border text-[12px] font-bold cursor-pointer transition-all ${
                                  active
                                    ? 'bg-[#0077CC] border-[#44B3FF] text-white'
                                    : 'bg-[#181C29] hover:bg-[#1E2436] border-[#2C3348] text-[#B8C0D6]'
                                }`}
                              >
                                {st.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Feature & Permission Toggles */}
                  <div className="bg-[#212636] border border-[#2E354B] rounded-[10px] p-4 sm:p-5 flex flex-col gap-3">
                    <div className="flex items-center gap-2 text-[12.5px] font-extrabold uppercase tracking-[0.04em] text-white">
                      <SlidersHorizontal className="w-4 h-4 text-[#7AC7FF]" />
                      <span>Feature &amp; Permission Controls</span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      {toggleItems.map((item) => {
                        const checked = Boolean(advDraft[item.key]);
                        return (
                          <button
                            key={item.key}
                            type="button"
                            onClick={() =>
                              setAdvDraft((prev) => ({ ...prev, [item.key]: !prev[item.key] }))
                            }
                            aria-pressed={checked}
                            className="px-3.5 py-3 rounded-[8px] bg-[#181C29] hover:bg-[#1D2334] border border-[#2C3348] flex items-center justify-between gap-3 text-left cursor-pointer transition-colors"
                          >
                            <div className="min-w-0">
                              <div className="text-[12.5px] font-bold text-white truncate">
                                {item.title}
                              </div>
                              <div className="text-[11px] text-[#8E96B0] mt-0.5 leading-snug">
                                {item.desc}
                              </div>
                            </div>
                            <span
                              className={`relative w-[44px] h-[24px] rounded-full border shrink-0 transition-colors ${
                                checked
                                  ? 'bg-[#0FAF59] border-[#2CE07F]/70'
                                  : 'bg-[#2B3145] border-[#3F4863]'
                              }`}
                            >
                              <span
                                className={`absolute top-[2px] w-[18px] h-[18px] rounded-full bg-white shadow transition-all ${
                                  checked ? 'left-[22px]' : 'left-[2px]'
                                }`}
                              />
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Action Footer */}
                  <div className="bg-[#212636] border border-[#2E354B] rounded-[10px] p-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-[11.5px] text-[#9BA3BC]">
                      {isCloudAdminConnected ? (
                        <Cloud className="w-4 h-4 text-[#2CE07F] shrink-0" />
                      ) : (
                        <CloudOff className="w-4 h-4 text-[#F59E0B] shrink-0" />
                      )}
                      <span>
                        {isCloudAdminConnected
                          ? 'Saves locally and syncs to Firestore for all devices.'
                          : 'Saves locally on this device (connect Admin Google sign-in for cloud sync).'}
                      </span>
                    </div>

                    <div className="flex items-center gap-2.5 ml-auto">
                      <button
                        type="button"
                        onClick={() => {
                          setAdvDraft(DEFAULT_ADVANCED_CHARTS_CONFIG);
                          setAdvStatusMsg(null);
                        }}
                        className="h-[40px] px-4 rounded-[7px] bg-[#262C3F] hover:bg-[#333B54] border border-[#3A435C] text-[12px] font-bold text-[#D2D8E8] cursor-pointer transition-colors"
                      >
                        Reset Default
                      </button>
                      <button
                        type="button"
                        disabled={advBusy}
                        onClick={handleSaveAdvSettings}
                        className="h-[40px] px-5 rounded-[7px] bg-[#0FAF59] hover:bg-[#13C264] disabled:opacity-60 border border-[#49EA8F]/50 text-[12.5px] font-extrabold text-white inline-flex items-center gap-2 cursor-pointer transition-colors"
                      >
                        {advBusy ? (
                          <RefreshCw className="w-4 h-4 animate-spin shrink-0" />
                        ) : (
                          <Check className="w-4 h-4 shrink-0" />
                        )}
                        <span>{advBusy ? 'Saving...' : 'Save Settings'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          );
        })()}
      </AnimatePresence>

      {/* ====================================================================
          FULLSCREEN OVERLAY: CHARTS SETTING (WEBSITE & LIVE TRADING CONTROL)
          ==================================================================== */}
      <AnimatePresence>
        {isSuperAdmin && chartsSettingOpen && (() => {
          const tfChoices: TimeframeKey[] = ['5s', '10s', '15s', '30s', '1m', '2m', '5m', '15m'];
          const styleChoices: Array<{ id: ChartStyle; label: string }> = [
            { id: 'candles', label: 'Candles' },
            { id: 'hollow', label: 'Hollow' },
            { id: 'bars', label: 'Bars' },
            { id: 'area', label: 'Area' },
            { id: 'heiken', label: 'Heiken Ashi' },
          ];
          const volChoices: Array<{ id: ChartVolatilityPreset; label: string; desc: string }> = [
            { id: 'low', label: 'Low', desc: 'Calm movement' },
            { id: 'normal', label: 'Normal', desc: 'Standard OTC' },
            { id: 'high', label: 'High', desc: 'Faster swings' },
          ];
          const disabledCount = chartsDraft.disabledPairIds.length;
          const enabledCount = Math.max(0, ASSET_PAIRS.length - disabledCount);

          const handleSaveChartsSettings = async () => {
            if (chartsSaving) return;
            setChartsSaving(true);
            setChartsStatusMsg(null);
            const payload: AdminChartsSettings = {
              ...chartsDraft,
              updatedAtMs: Date.now(),
            };
            try {
              if (onSaveAdminChartsSettings) {
                const res = await onSaveAdminChartsSettings(payload);
                const latest = loadAdminChartsSettings();
                setChartsSettings(latest);
                setChartsDraft(latest);
                setChartsStatusMsg({
                  ok: res.ok,
                  text: res.ok
                    ? res.message || 'Charts Setting saved & synced live across all devices.'
                    : res.message || 'Could not sync Charts Setting to cloud.',
                });
              } else {
                const saved = saveAdminChartsSettings(payload);
                setChartsSettings(saved);
                setChartsDraft(saved);
                setChartsStatusMsg({
                  ok: true,
                  text: 'Charts Setting saved locally on this device.',
                });
              }
            } catch (err) {
              setChartsStatusMsg({
                ok: false,
                text: err instanceof Error ? err.message : 'Failed to save Charts Setting.',
              });
            } finally {
              setChartsSaving(false);
            }
          };

          const handleRefreshCharts = async () => {
            if (!onRefreshAdminChartsSettings || adminChartsLoading) return;
            setChartsStatusMsg(null);
            await onRefreshAdminChartsSettings();
            setChartsStatusMsg({
              ok: true,
              text: 'Synced latest Charts Setting from cloud.',
            });
          };

          return (
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className="keep-light-text fixed inset-0 z-[115] bg-[#151824] flex flex-col overflow-hidden"
            >
              <header className="shrink-0 bg-[#1B2030] border-b border-[#2D344A] px-4 sm:px-6 py-3.5">
                <div className="max-w-[1060px] mx-auto flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => setChartsSettingOpen(false)}
                      aria-label="Back to Admin Dashboard"
                      className="w-[36px] h-[36px] rounded-[8px] bg-[#262C3F] hover:bg-[#333B54] border border-[#3A435C] text-white flex items-center justify-center cursor-pointer transition-colors shrink-0"
                    >
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                    <div className="w-[38px] h-[38px] rounded-[8px] bg-[#2E2414] border border-[#F59E0B]/70 flex items-center justify-center shrink-0">
                      <Settings className="w-4 h-4 text-[#FCD34D]" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-[15px] sm:text-[17px] font-extrabold text-white truncate">
                        Charts Setting
                      </h2>
                      <p className="text-[11px] sm:text-[11.5px] text-[#8E96B0] truncate">
                        Live website control for charts, markets, trade limits, UI permissions, and notice banner.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {onRefreshAdminChartsSettings && (
                      <button
                        type="button"
                        onClick={handleRefreshCharts}
                        disabled={adminChartsLoading}
                        title="Refresh latest from cloud"
                        className="h-[36px] px-3 rounded-[7px] bg-[#262C3F] hover:bg-[#333B54] disabled:opacity-60 border border-[#3A435C] text-[11.5px] font-bold text-[#D2D8E8] hover:text-white inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <RefreshCw
                          className={`w-3.5 h-3.5 ${adminChartsLoading ? 'animate-spin' : ''}`}
                        />
                        <span className="hidden sm:inline">Refresh</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setChartsSettingOpen(false)}
                      aria-label="Close Charts Setting"
                      className="w-[36px] h-[36px] rounded-[7px] bg-[#262C3F] hover:bg-[#333B54] text-[#D2D8E8] hover:text-white flex items-center justify-center cursor-pointer transition-colors shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </header>

              <div className="flex-1 min-h-0 overflow-y-auto dark-scroll overscroll-contain px-4 sm:px-6 py-5 sm:py-6">
                <div className="max-w-[1060px] mx-auto flex flex-col gap-5 pb-10">
                  {chartsStatusMsg && (
                    <div
                      className={`px-4 py-3 rounded-[8px] border text-[12.5px] font-semibold flex items-center gap-2 ${
                        chartsStatusMsg.ok
                          ? 'bg-[#0FAF59]/14 border-[#0FAF59]/45 text-[#49EA8F]'
                          : 'bg-[#DE4A3F]/14 border-[#EC5543]/45 text-[#FF9B92]'
                      }`}
                    >
                      {chartsStatusMsg.ok ? (
                        <Check className="w-4 h-4 shrink-0" />
                      ) : (
                        <AlertCircle className="w-4 h-4 shrink-0" />
                      )}
                      <span>{chartsStatusMsg.text}</span>
                    </div>
                  )}

                  {/* Trading Status & Pair Manage Launcher */}
                  <div className="bg-[#212636] border border-[#2E354B] rounded-[10px] p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <div className="flex items-center justify-between gap-4 bg-[#181C29] border border-[#2C3348] rounded-[8px] px-4 py-3.5">
                      <div className="min-w-0">
                        <div className="text-[13px] font-extrabold text-white flex items-center gap-2">
                          <Power
                            className={`w-4 h-4 shrink-0 ${
                              chartsDraft.tradingEnabled ? 'text-[#2CE07F]' : 'text-[#FF8C82]'
                            }`}
                          />
                          <span>Global Trading Status</span>
                        </div>
                        <p className="text-[11.5px] text-[#8E96B0] mt-1">
                          {chartsDraft.tradingEnabled
                            ? 'Live trade placement is open for enabled markets.'
                            : 'New trade placement is paused across every device.'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setChartsDraft((prev) => ({
                            ...prev,
                            tradingEnabled: !prev.tradingEnabled,
                          }))
                        }
                        aria-pressed={chartsDraft.tradingEnabled}
                        className={`relative w-[56px] h-[30px] rounded-full border transition-colors cursor-pointer shrink-0 ${
                          chartsDraft.tradingEnabled
                            ? 'bg-[#0FAF59] border-[#2CE07F]/70'
                            : 'bg-[#2B3145] border-[#3F4863]'
                        }`}
                      >
                        <span
                          className={`absolute top-[3px] w-[22px] h-[22px] rounded-full bg-white shadow transition-all ${
                            chartsDraft.tradingEnabled ? 'left-[29px]' : 'left-[3px]'
                          }`}
                        />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setPairManageSearch('');
                        setPairManageCategory('all');
                        setPairManageOpen(true);
                      }}
                      className="group bg-[#181C29] hover:bg-[#1E2436] border border-[#F59E0B]/45 hover:border-[#F59E0B]/85 rounded-[8px] px-4 py-3.5 flex items-center justify-between gap-3 text-left cursor-pointer transition-all"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-[42px] h-[42px] rounded-[8px] bg-[#2E2414] border border-[#F59E0B]/55 flex items-center justify-center shrink-0">
                          <Sliders className="w-5 h-5 text-[#FCD34D]" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-[13.5px] font-extrabold text-white flex items-center gap-2">
                            <span>Pair Manage</span>
                            <span className="px-1.5 py-[1px] rounded-[4px] bg-[#0FAF59]/18 border border-[#0FAF59]/45 text-[#49EA8F] text-[10px] font-extrabold tabular-nums">
                              {enabledCount} ON
                            </span>
                            {disabledCount > 0 && (
                              <span className="px-1.5 py-[1px] rounded-[4px] bg-[#DE4A3F]/18 border border-[#EC5543]/45 text-[#FF9B92] text-[10px] font-extrabold tabular-nums">
                                {disabledCount} OFF
                              </span>
                            )}
                          </div>
                          <p className="text-[11.5px] text-[#8E96B0] mt-0.5 truncate">
                            Turn any OTC market pair ON or OFF live across all devices.
                          </p>
                        </div>
                      </div>
                      <ArrowRight className="w-4 h-4 text-[#FCD34D] shrink-0 group-hover:translate-x-0.5 transition-transform" />
                    </button>
                  </div>

                  {/* Trade Limits & Minimum Payout Filter */}
                  <div className="bg-[#212636] border border-[#2E354B] rounded-[10px] p-4 sm:p-5 flex flex-col gap-4">
                    <div className="text-[12px] font-extrabold uppercase tracking-[0.04em] text-white flex items-center gap-2">
                      <SlidersHorizontal className="w-4 h-4 text-[#FCD34D]" />
                      <span>Trade Amount Limits &amp; Minimum Payout</span>
                    </div>
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                      <label className="flex flex-col gap-1.5">
                        <span className="text-[11px] font-bold text-[#9BA3BC]">Default Amount ($)</span>
                        <input
                          type="number"
                          min={1}
                          max={100000}
                          value={chartsDraft.defaultTradeAmount}
                          onChange={(e) =>
                            setChartsDraft((prev) => ({
                              ...prev,
                              defaultTradeAmount: Math.max(1, Number(e.target.value) || 1),
                            }))
                          }
                          className="h-[38px] px-3 rounded-[7px] bg-[#141824] border border-[#2E354B] focus:border-[#F59E0B] outline-none text-[13px] font-bold text-white tabular-nums"
                        />
                      </label>
                      <label className="flex flex-col gap-1.5">
                        <span className="text-[11px] font-bold text-[#9BA3BC]">Min Trade ($)</span>
                        <input
                          type="number"
                          min={1}
                          max={100000}
                          value={chartsDraft.minTradeAmount}
                          onChange={(e) =>
                            setChartsDraft((prev) => ({
                              ...prev,
                              minTradeAmount: Math.max(1, Number(e.target.value) || 1),
                            }))
                          }
                          className="h-[38px] px-3 rounded-[7px] bg-[#141824] border border-[#2E354B] focus:border-[#F59E0B] outline-none text-[13px] font-bold text-white tabular-nums"
                        />
                      </label>
                      <label className="flex flex-col gap-1.5">
                        <span className="text-[11px] font-bold text-[#9BA3BC]">Max Trade ($)</span>
                        <input
                          type="number"
                          min={1}
                          max={1000000}
                          value={chartsDraft.maxTradeAmount}
                          onChange={(e) =>
                            setChartsDraft((prev) => ({
                              ...prev,
                              maxTradeAmount: Math.max(1, Number(e.target.value) || 1),
                            }))
                          }
                          className="h-[38px] px-3 rounded-[7px] bg-[#141824] border border-[#2E354B] focus:border-[#F59E0B] outline-none text-[13px] font-bold text-white tabular-nums"
                        />
                      </label>
                      <label className="flex flex-col gap-1.5">
                        <span className="text-[11px] font-bold text-[#9BA3BC] flex items-center gap-1">
                          <Percent className="w-3 h-3 text-[#49EA8F]" />
                          Min Payout (%)
                        </span>
                        <input
                          type="number"
                          min={0}
                          max={98}
                          value={chartsDraft.minAllowedPayoutPct}
                          onChange={(e) =>
                            setChartsDraft((prev) => ({
                              ...prev,
                              minAllowedPayoutPct: Math.max(
                                0,
                                Math.min(98, Math.round(Number(e.target.value) || 0))
                              ),
                            }))
                          }
                          className="h-[38px] px-3 rounded-[7px] bg-[#141824] border border-[#2E354B] focus:border-[#0FAF59] outline-none text-[13px] font-bold text-white tabular-nums"
                        />
                      </label>
                    </div>
                    <p className="text-[11px] text-[#7F88A6]">
                      Pairs paying less than Min Payout (%) are automatically hidden from traders when set above 0.
                    </p>
                  </div>

                  {/* Chart UI Permissions */}
                  <div className="bg-[#212636] border border-[#2E354B] rounded-[10px] p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {(
                      [
                        {
                          key: 'allowUserTimeframeChange',
                          title: 'Allow User Timeframe Change',
                          desc: 'Let traders switch candle timeframes freely.',
                        },
                        {
                          key: 'allowUserStyleChange',
                          title: 'Allow User Chart Style Change',
                          desc: 'Let traders switch between Candles, Bars, Area & Heiken Ashi.',
                        },
                        {
                          key: 'showPayoutBadge',
                          title: 'Show Payout Badge',
                          desc: 'Display live payout % beside pair selector.',
                        },
                        {
                          key: 'showCandleTimer',
                          title: 'Show Candle Timer',
                          desc: 'Display countdown timer inside the live chart.',
                        },
                      ] as const
                    ).map((item) => {
                      const checked = chartsDraft[item.key];
                      return (
                        <button
                          key={item.key}
                          type="button"
                          onClick={() =>
                            setChartsDraft((prev) => ({
                              ...prev,
                              [item.key]: !prev[item.key],
                            }))
                          }
                          aria-pressed={checked}
                          className="px-3.5 py-3 rounded-[8px] bg-[#181C29] hover:bg-[#1D2334] border border-[#2C3348] flex items-center justify-between gap-3 text-left cursor-pointer transition-colors"
                        >
                          <div className="min-w-0">
                            <div className="text-[12.5px] font-bold text-white truncate">
                              {item.title}
                            </div>
                            <div className="text-[11px] text-[#8E96B0] mt-0.5 leading-snug">
                              {item.desc}
                            </div>
                          </div>
                          <span
                            className={`relative w-[44px] h-[24px] rounded-full border shrink-0 transition-colors ${
                              checked
                                ? 'bg-[#0FAF59] border-[#2CE07F]/70'
                                : 'bg-[#2B3145] border-[#3F4863]'
                            }`}
                          >
                            <span
                              className={`absolute top-[2px] w-[18px] h-[18px] rounded-full bg-white shadow transition-all ${
                                checked ? 'left-[22px]' : 'left-[2px]'
                              }`}
                            />
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Website Notice Banner & Paused Message */}
                  <div className="bg-[#212636] border border-[#2E354B] rounded-[10px] p-4 sm:p-5 flex flex-col gap-4">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-[12.5px] font-extrabold text-white flex items-center gap-2">
                          <Bell className="w-4 h-4 text-[#4DB8FF] shrink-0" />
                          <span>Website Top Notice Banner</span>
                        </div>
                        <p className="text-[11px] text-[#8E96B0] mt-0.5">
                          Show a live announcement bar at the top of the trading website for all users.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setChartsDraft((prev) => ({
                            ...prev,
                            websiteNoticeEnabled: !prev.websiteNoticeEnabled,
                          }))
                        }
                        aria-pressed={chartsDraft.websiteNoticeEnabled}
                        className={`relative w-[48px] h-[26px] rounded-full border transition-colors cursor-pointer shrink-0 ${
                          chartsDraft.websiteNoticeEnabled
                            ? 'bg-[#0077CC] border-[#44B3FF]/70'
                            : 'bg-[#2B3145] border-[#3F4863]'
                        }`}
                      >
                        <span
                          className={`absolute top-[2px] w-[20px] h-[20px] rounded-full bg-white shadow transition-all ${
                            chartsDraft.websiteNoticeEnabled ? 'left-[24px]' : 'left-[2px]'
                          }`}
                        />
                      </button>
                    </div>
                    <input
                      type="text"
                      maxLength={200}
                      value={chartsDraft.websiteNoticeText}
                      onChange={(e) =>
                        setChartsDraft((prev) => ({ ...prev, websiteNoticeText: e.target.value }))
                      }
                      placeholder="Write a live announcement for all traders..."
                      className="w-full h-[38px] px-3 rounded-[7px] bg-[#141824] border border-[#2E354B] focus:border-[#44B3FF] outline-none text-[12.5px] text-white placeholder-[#6D7692]"
                    />

                    <label className="flex flex-col gap-1.5">
                      <span className="text-[11.5px] font-bold text-[#9BA3BC]">
                        Custom Message When Trading Is Paused
                      </span>
                      <input
                        type="text"
                        maxLength={200}
                        value={chartsDraft.pausedTradeMessage}
                        onChange={(e) =>
                          setChartsDraft((prev) => ({
                            ...prev,
                            pausedTradeMessage: e.target.value,
                          }))
                        }
                        placeholder="Trading is temporarily paused by Admin."
                        className="w-full h-[38px] px-3 rounded-[7px] bg-[#141824] border border-[#2E354B] focus:border-[#F59E0B] outline-none text-[12.5px] text-white placeholder-[#6D7692]"
                      />
                    </label>
                  </div>

                  {/* Default Timeframe, Chart Style & Market Volatility */}
                  <div className="bg-[#212636] border border-[#2E354B] rounded-[10px] p-4 sm:p-5 flex flex-col gap-5">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                      <div className="flex flex-col gap-2.5">
                        <div className="text-[12px] font-extrabold uppercase tracking-[0.04em] text-white">
                          Default Chart Timeframe
                        </div>
                        <div className="grid grid-cols-4 gap-2">
                          {tfChoices.map((tf) => {
                            const active = chartsDraft.defaultTimeframe === tf;
                            return (
                              <button
                                key={tf}
                                type="button"
                                onClick={() =>
                                  setChartsDraft((prev) => ({ ...prev, defaultTimeframe: tf }))
                                }
                                className={`h-[38px] rounded-[6px] border text-[12px] font-extrabold font-mono-num cursor-pointer transition-all ${
                                  active
                                    ? 'bg-[#0077CC] border-[#44B3FF] text-white'
                                    : 'bg-[#181C29] hover:bg-[#1E2436] border-[#2C3348] text-[#B8C0D6]'
                                }`}
                              >
                                {tf}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="flex flex-col gap-2.5">
                        <div className="text-[12px] font-extrabold uppercase tracking-[0.04em] text-white">
                          Default Chart Style
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                          {styleChoices.map((st) => {
                            const active = chartsDraft.defaultChartStyle === st.id;
                            return (
                              <button
                                key={st.id}
                                type="button"
                                onClick={() =>
                                  setChartsDraft((prev) => ({ ...prev, defaultChartStyle: st.id }))
                                }
                                className={`h-[38px] px-2.5 rounded-[6px] border text-[12px] font-bold cursor-pointer transition-all ${
                                  active
                                    ? 'bg-[#0077CC] border-[#44B3FF] text-white'
                                    : 'bg-[#181C29] hover:bg-[#1E2436] border-[#2C3348] text-[#B8C0D6]'
                                }`}
                              >
                                {st.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    <div className="h-[1px] bg-[#2E354B]" />

                    <div className="flex flex-col gap-2.5">
                      <div className="text-[12px] font-extrabold uppercase tracking-[0.04em] text-white">
                        Market Volatility Preset
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        {volChoices.map((v) => {
                          const active = chartsDraft.volatilityPreset === v.id;
                          return (
                            <button
                              key={v.id}
                              type="button"
                              onClick={() =>
                                setChartsDraft((prev) => ({ ...prev, volatilityPreset: v.id }))
                              }
                              className={`px-4 py-3 rounded-[8px] border text-left cursor-pointer transition-all ${
                                active
                                  ? 'bg-[#2E2414] border-[#F59E0B] text-white'
                                  : 'bg-[#181C29] hover:bg-[#1E2436] border-[#2C3348] text-[#B8C0D6]'
                              }`}
                            >
                              <div className="text-[13px] font-extrabold">{v.label}</div>
                              <div className="text-[11px] text-[#8E96B0] mt-0.5">{v.desc}</div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Action Footer */}
                  <div className="bg-[#212636] border border-[#2E354B] rounded-[10px] p-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="text-[11.5px] text-[#9BA3BC]">
                      Saving syncs live across every user device via Firestore.
                    </div>
                    <div className="flex items-center gap-2.5 ml-auto">
                      <button
                        type="button"
                        onClick={() => {
                          const reset = {
                            ...DEFAULT_ADMIN_CHARTS_SETTINGS,
                            disabledPairIds: [],
                          };
                          setChartsDraft(reset);
                          setChartsStatusMsg(null);
                        }}
                        className="h-[40px] px-4 rounded-[7px] bg-[#262C3F] hover:bg-[#333B54] border border-[#3A435C] text-[12px] font-bold text-[#D2D8E8] cursor-pointer transition-colors"
                      >
                        Reset Default
                      </button>
                      <button
                        type="button"
                        disabled={chartsSaving}
                        onClick={handleSaveChartsSettings}
                        className="h-[40px] px-5 rounded-[7px] bg-[#0FAF59] hover:bg-[#13C264] disabled:opacity-60 border border-[#49EA8F]/50 text-[12.5px] font-extrabold text-white inline-flex items-center gap-2 cursor-pointer transition-colors"
                      >
                        {chartsSaving ? (
                          <RefreshCw className="w-4 h-4 shrink-0 animate-spin" />
                        ) : (
                          <Check className="w-4 h-4 shrink-0" />
                        )}
                        <span>{chartsSaving ? 'Saving...' : 'Save & Apply Live'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          );
        })()}
      </AnimatePresence>

      {/* ====================================================================
          NESTED FULLSCREEN OVERLAY: PAIR MANAGE (ALL OTC MARKETS ON / OFF)
          ==================================================================== */}
      <AnimatePresence>
        {isSuperAdmin && pairManageOpen && (() => {
          const disabledSet = new Set(chartsDraft.disabledPairIds);
          const q = pairManageSearch.trim().toLowerCase();
          const filteredPairs = ASSET_PAIRS.filter((pair) => {
            if (pairManageCategory !== 'all' && pair.category !== pairManageCategory) return false;
            if (!q) return true;
            return `${pair.symbol} ${pair.shortLabel} ${pair.id} ${pair.category}`
              .toLowerCase()
              .includes(q);
          });
          const enabledCount = Math.max(0, ASSET_PAIRS.length - disabledSet.size);
          const disabledCount = disabledSet.size;

          const applyDisabledList = (nextDisabledIds: string[]) => {
            const payload: AdminChartsSettings = {
              ...chartsDraft,
              disabledPairIds: nextDisabledIds,
              updatedAtMs: Date.now(),
            };
            const next = saveAdminChartsSettings(payload);
            setChartsSettings(next);
            setChartsDraft(next);
            if (onSaveAdminChartsSettings) {
              void onSaveAdminChartsSettings(next);
            }
          };

          const togglePair = (pairId: string) => {
            const nextSet = new Set(chartsDraft.disabledPairIds);
            if (nextSet.has(pairId)) nextSet.delete(pairId);
            else nextSet.add(pairId);
            applyDisabledList(Array.from(nextSet));
          };

          const categories: Array<{
            id: 'all' | 'currencies' | 'crypto' | 'commodities' | 'stocks';
            label: string;
          }> = [
            { id: 'all', label: 'All' },
            { id: 'currencies', label: 'Currencies' },
            { id: 'crypto', label: 'Crypto' },
            { id: 'commodities', label: 'Commodities' },
            { id: 'stocks', label: 'Stocks' },
          ];

          return (
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
              className="keep-light-text fixed inset-0 z-[117] bg-[#151824] flex flex-col overflow-hidden"
            >
              <header className="shrink-0 bg-[#1B2030] border-b border-[#2D344A] px-4 sm:px-6 py-3.5">
                <div className="max-w-[1060px] mx-auto flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => setPairManageOpen(false)}
                      aria-label="Back to Charts Setting"
                      className="w-[36px] h-[36px] rounded-[7px] bg-[#262C3F] hover:bg-[#333B54] text-[#D2D8E8] hover:text-white flex items-center justify-center cursor-pointer transition-colors shrink-0"
                    >
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                    <div className="min-w-0">
                      <h2 className="text-[15px] sm:text-[17px] font-extrabold text-white truncate">
                        Pair Manage
                      </h2>
                      <p className="text-[11px] sm:text-[11.5px] text-[#8E96B0] truncate tabular-nums">
                        {enabledCount} Active &bull; {disabledCount} Disabled &bull; {ASSET_PAIRS.length} Total Markets
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => applyDisabledList([])}
                      className="h-[34px] px-3 rounded-[6px] bg-[#122B22] hover:bg-[#17392D] border border-[#0FAF59]/55 text-[#49EA8F] text-[11.5px] font-bold cursor-pointer transition-colors"
                    >
                      Enable All
                    </button>
                    <button
                      type="button"
                      onClick={() => applyDisabledList(ASSET_PAIRS.map((p) => p.id))}
                      className="h-[34px] px-3 rounded-[6px] bg-[#2D1A1C] hover:bg-[#3B2124] border border-[#EC5543]/55 text-[#FF9B92] text-[11.5px] font-bold cursor-pointer transition-colors"
                    >
                      Disable All
                    </button>
                  </div>
                </div>
              </header>

              <div className="shrink-0 bg-[#1B2030]/75 border-b border-[#2D344A] px-4 sm:px-6 py-3">
                <div className="max-w-[1060px] mx-auto flex flex-col sm:flex-row gap-2.5">
                  <div className="relative flex-1 min-w-0">
                    <Search className="w-4 h-4 text-[#7C85A2] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={pairManageSearch}
                      onChange={(e) => setPairManageSearch(e.target.value)}
                      placeholder="Search market pair (e.g. EUR/JPY, BTC, Gold)..."
                      className="w-full h-[38px] pl-9 pr-3 rounded-[7px] bg-[#141824] border border-[#2E354B] focus:border-[#F59E0B] outline-none text-[12.5px] text-white placeholder-[#6D7692]"
                    />
                  </div>
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
                    {categories.map((cat) => {
                      const active = pairManageCategory === cat.id;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setPairManageCategory(cat.id)}
                          className={`h-[38px] px-3 rounded-[7px] border text-[11.5px] font-bold whitespace-nowrap cursor-pointer transition-colors ${
                            active
                              ? 'bg-[#F59E0B]/20 border-[#F59E0B]/70 text-[#FCD34D]'
                              : 'bg-[#141824] hover:bg-[#1E2436] border-[#2E354B] text-[#9BA3BC]'
                          }`}
                        >
                          {cat.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto dark-scroll overscroll-contain px-4 sm:px-6 py-4">
                <div className="max-w-[1060px] mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pb-10">
                  {filteredPairs.map((pair) => {
                    const isEnabled = !disabledSet.has(pair.id);
                    return (
                      <div
                        key={pair.id}
                        className={`rounded-[8px] border px-3.5 py-2.5 flex items-center justify-between gap-2.5 transition-colors ${
                          isEnabled
                            ? 'bg-[#181C29] border-[#2C3348]'
                            : 'bg-[#1B171D] border-[#EC5543]/35 opacity-80'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img
                            src={pair.icon}
                            alt={pair.symbol}
                            className="w-[26px] h-[26px] rounded-full object-contain shrink-0 bg-[#121622] border border-[#2C3348]"
                          />
                          <div className="min-w-0">
                            <div className="text-[12.5px] font-extrabold text-white truncate">
                              {pair.symbol}
                            </div>
                            <div className="text-[10.5px] text-[#8E96B0] uppercase tracking-[0.03em] truncate tabular-nums">
                              {pair.category} &bull; {pair.payout}%
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => togglePair(pair.id)}
                          aria-pressed={isEnabled}
                          aria-label={`${isEnabled ? 'Disable' : 'Enable'} ${pair.symbol}`}
                          className={`shrink-0 h-[30px] px-2.5 rounded-[6px] border inline-flex items-center gap-1.5 text-[11px] font-extrabold cursor-pointer transition-colors ${
                            isEnabled
                              ? 'bg-[#0FAF59]/18 hover:bg-[#0FAF59]/28 border-[#0FAF59]/60 text-[#49EA8F]'
                              : 'bg-[#DE4A3F]/18 hover:bg-[#DE4A3F]/28 border-[#EC5543]/55 text-[#FF9B92]'
                          }`}
                        >
                          {isEnabled ? (
                            <>
                              <Check className="w-3.5 h-3.5 stroke-[2.6]" />
                              <span>ON</span>
                            </>
                          ) : (
                            <>
                              <X className="w-3.5 h-3.5 stroke-[2.6]" />
                              <span>OFF</span>
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
                  {filteredPairs.length === 0 && (
                    <div className="col-span-full py-12 text-center text-[13px] font-semibold text-[#8E96B0]">
                      No market pairs matched your search.
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          );
        })()}
      </AnimatePresence>

      {/* ====================================================================
          FULLSCREEN OVERLAY: INDICATORS SETTING (LIVE VIP INDICATORS CONTROL)
          ==================================================================== */}
      <AnimatePresence>
        {isSuperAdmin && indicatorSettingOpen && (() => {
          const spacingChoices: Array<{ id: VipSignalSpacingMode; label: string; desc: string }> = [
            { id: 'random_1_3', label: '1–3 Candles', desc: 'Balanced default spacing' },
            { id: 'fast_1_2', label: 'Fast (1–2)', desc: 'Higher signal frequency' },
            { id: 'every_candle', label: 'Every Candle', desc: 'Signal on every candle' },
          ];
          const timingChoices: Array<{ id: VipSignalTimingMode; label: string; desc: string }> = [
            { id: 'exact_20', label: '20s Before', desc: 'Default trigger window' },
            { id: 'exact_30', label: '30s Before', desc: 'Early entry alert' },
            { id: 'before_1m', label: '1m Before', desc: 'Next candle ahead' },
          ];
          const strengthChoices: Array<{ id: VipSignalStrengthMode; label: string; desc: string }> = [
            { id: 'all_candles', label: 'All Candles', desc: 'Standard + Doji signals' },
            { id: 'medium_only', label: 'Medium Only', desc: 'Excludes Doji candles' },
            { id: 'strong_with_doji', label: 'Strong & Doji', desc: 'High conviction filter' },
          ];

          const persistIndicatorSettings = async (
            nextPayload: AdminIndicatorSettings,
            successText: string
          ) => {
            if (indicatorSaving) return;
            setIndicatorSaving(true);
            setIndicatorStatusMsg(null);
            try {
              if (onSaveAdminIndicatorSettings) {
                const res = await onSaveAdminIndicatorSettings(nextPayload);
                const latest = loadAdminIndicatorSettings();
                setIndicatorSettings(latest);
                setIndicatorDraft(latest);
                setIndicatorStatusMsg({
                  ok: res.ok,
                  text: res.ok
                    ? successText
                    : res.message || 'Could not sync Indicators Setting to cloud.',
                });
              } else {
                const saved = saveAdminIndicatorSettings(nextPayload);
                setIndicatorSettings(saved);
                setIndicatorDraft(saved);
                setIndicatorStatusMsg({
                  ok: true,
                  text: 'Indicators Setting saved locally on this device.',
                });
              }
            } catch (err) {
              setIndicatorStatusMsg({
                ok: false,
                text: err instanceof Error ? err.message : 'Failed to save Indicators Setting.',
              });
            } finally {
              setIndicatorSaving(false);
            }
          };

          const handleSaveIndicatorSettings = async () => {
            await persistIndicatorSettings(
              { ...indicatorDraft, updatedAtMs: Date.now() },
              'Indicators Setting saved & synced live across all devices.'
            );
          };

          const handleInstantToggleIndicatorGlobal = async () => {
            const nextEnabled = !indicatorDraft.globalEnabled;
            const nextPayload: AdminIndicatorSettings = {
              ...indicatorDraft,
              globalEnabled: nextEnabled,
              updatedAtMs: Date.now(),
            };
            setIndicatorDraft(nextPayload);
            await persistIndicatorSettings(
              nextPayload,
              nextEnabled
                ? 'VIP Indicators turned ON live across all devices.'
                : 'VIP Indicators turned OFF — Under maintenance screen is now live on all devices.'
            );
          };

          const handleRefreshIndicators = async () => {
            if (!onRefreshAdminIndicatorSettings || adminIndicatorLoading) return;
            setIndicatorStatusMsg(null);
            await onRefreshAdminIndicatorSettings();
            setIndicatorStatusMsg({
              ok: true,
              text: 'Synced latest Indicators Setting from cloud.',
            });
          };

          return (
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className="keep-light-text fixed inset-0 z-[115] bg-[#151824] flex flex-col overflow-hidden"
            >
              <header className="shrink-0 bg-[#1B2030] border-b border-[#2D344A] px-4 sm:px-6 py-3.5">
                <div className="max-w-[1060px] mx-auto flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => setIndicatorSettingOpen(false)}
                      aria-label="Back to Admin Dashboard"
                      className="w-[36px] h-[36px] rounded-[8px] bg-[#262C3F] hover:bg-[#333B54] border border-[#3A435C] text-white flex items-center justify-center cursor-pointer transition-colors shrink-0"
                    >
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                    <div className="w-[38px] h-[38px] rounded-[8px] bg-[#122B22] border border-[#0FAF59]/70 flex items-center justify-center shrink-0">
                      <Activity className="w-4 h-4 text-[#49EA8F]" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-[15px] sm:text-[17px] font-extrabold text-white truncate">
                        Indicators Setting
                      </h2>
                      <p className="text-[11px] sm:text-[11.5px] text-[#8E96B0] truncate">
                        Live control for VIP Indicators status, maintenance screen, signal engine, and access rules.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {onRefreshAdminIndicatorSettings && (
                      <button
                        type="button"
                        onClick={handleRefreshIndicators}
                        disabled={adminIndicatorLoading}
                        title="Refresh latest from cloud"
                        className="h-[36px] px-3 rounded-[7px] bg-[#262C3F] hover:bg-[#333B54] disabled:opacity-60 border border-[#3A435C] text-[11.5px] font-bold text-[#D2D8E8] hover:text-white inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <RefreshCw
                          className={`w-3.5 h-3.5 ${adminIndicatorLoading ? 'animate-spin' : ''}`}
                        />
                        <span className="hidden sm:inline">Refresh</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setIndicatorSettingOpen(false)}
                      aria-label="Close Indicators Setting"
                      className="w-[36px] h-[36px] rounded-[7px] bg-[#262C3F] hover:bg-[#333B54] text-[#D2D8E8] hover:text-white flex items-center justify-center cursor-pointer transition-colors shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </header>

              <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden dark-scroll overscroll-none px-3 sm:px-6 py-4 sm:py-6">
                <div className="max-w-[1060px] w-full mx-auto flex flex-col gap-4 sm:gap-5 pb-[calc(3rem+env(safe-area-inset-bottom,0px))] min-w-0">
                  {indicatorStatusMsg && (
                    <div
                      className={`px-4 py-3 rounded-[8px] border text-[12.5px] font-semibold flex items-center gap-2 ${
                        indicatorStatusMsg.ok
                          ? 'bg-[#0FAF59]/14 border-[#0FAF59]/45 text-[#49EA8F]'
                          : 'bg-[#DE4A3F]/14 border-[#EC5543]/45 text-[#FF9B92]'
                      }`}
                    >
                      {indicatorStatusMsg.ok ? (
                        <Check className="w-4 h-4 shrink-0" />
                      ) : (
                        <AlertCircle className="w-4 h-4 shrink-0" />
                      )}
                      <span>{indicatorStatusMsg.text}</span>
                    </div>
                  )}

                  {/* Instant Global ON / OFF Switch */}
                  <div
                    className={`rounded-[10px] border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors ${
                      indicatorDraft.globalEnabled
                        ? 'bg-[#122620] border-[#0FAF59]/55'
                        : 'bg-[#2A191D] border-[#EC5543]/55'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-[14px] font-extrabold text-white flex items-center gap-2">
                        <Power
                          className={`w-4 h-4 shrink-0 ${
                            indicatorDraft.globalEnabled ? 'text-[#2CE07F]' : 'text-[#FF8C82]'
                          }`}
                        />
                        <span>Global VIP Indicators Status</span>
                        <span
                          className={`px-1.5 py-[2px] rounded-[4px] border text-[10px] font-extrabold uppercase tracking-[0.04em] ${
                            indicatorDraft.globalEnabled
                              ? 'bg-[#0FAF59]/22 border-[#0FAF59]/60 text-[#49EA8F]'
                              : 'bg-[#DE4A3F]/22 border-[#EC5543]/60 text-[#FF9B92]'
                          }`}
                        >
                          {indicatorDraft.globalEnabled ? 'ON LIVE' : 'OFF • MAINTENANCE'}
                        </span>
                      </div>
                      <p className="text-[11.5px] text-[#C6CFE6] mt-1 leading-relaxed">
                        {indicatorDraft.globalEnabled
                          ? 'VIP Indicators are live on charts and inside 3-dot → Indicators → VIP Indicators.'
                          : 'Turned OFF: Everyone opening 3-dot → Indicators → VIP Indicators sees the animated Under maintenance screen live across all devices.'}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={indicatorSaving}
                      onClick={handleInstantToggleIndicatorGlobal}
                      aria-pressed={indicatorDraft.globalEnabled}
                      className={`h-[40px] px-4 rounded-[8px] border text-[12.5px] font-extrabold inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer disabled:opacity-60 transition-colors ${
                        indicatorDraft.globalEnabled
                          ? 'bg-[#DE4A3F] hover:bg-[#EE594D] border-[#FF9B92]/50 text-white'
                          : 'bg-[#0FAF59] hover:bg-[#13C264] border-[#49EA8F]/50 text-white'
                      }`}
                    >
                      <Power className="w-4 h-4 shrink-0" />
                      <span>{indicatorDraft.globalEnabled ? 'Turn OFF Now' : 'Turn ON Now'}</span>
                    </button>
                  </div>

                  {/* Signal Defaults */}
                  <div className="bg-[#212636] border border-[#2E354B] rounded-[10px] p-4 sm:p-5 flex flex-col gap-5">
                    <div className="flex flex-col gap-2.5">
                      <div className="text-[12px] font-extrabold uppercase tracking-[0.04em] text-white">
                        Default Signal Spacing
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        {spacingChoices.map((opt) => {
                          const active = indicatorDraft.defaultSpacingMode === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() =>
                                setIndicatorDraft((prev) => ({
                                  ...prev,
                                  defaultSpacingMode: opt.id,
                                }))
                              }
                              className={`px-4 py-3 rounded-[8px] border text-left cursor-pointer transition-all ${
                                active
                                  ? 'bg-[#122B22] border-[#0FAF59] text-white'
                                  : 'bg-[#181C29] hover:bg-[#1E2436] border-[#2C3348] text-[#B8C0D6]'
                              }`}
                            >
                              <div className="text-[13px] font-extrabold">{opt.label}</div>
                              <div className="text-[11px] text-[#8E96B0] mt-0.5">{opt.desc}</div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex flex-col gap-2.5">
                      <div className="text-[12px] font-extrabold uppercase tracking-[0.04em] text-white">
                        Default Trigger Timing
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        {timingChoices.map((opt) => {
                          const active = indicatorDraft.defaultTimingMode === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() =>
                                setIndicatorDraft((prev) => ({
                                  ...prev,
                                  defaultTimingMode: opt.id,
                                }))
                              }
                              className={`px-4 py-3 rounded-[8px] border text-left cursor-pointer transition-all ${
                                active
                                  ? 'bg-[#14253B] border-[#0095FF] text-white'
                                  : 'bg-[#181C29] hover:bg-[#1E2436] border-[#2C3348] text-[#B8C0D6]'
                              }`}
                            >
                              <div className="text-[13px] font-extrabold">{opt.label}</div>
                              <div className="text-[11px] text-[#8E96B0] mt-0.5">{opt.desc}</div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex flex-col gap-2.5">
                      <div className="text-[12px] font-extrabold uppercase tracking-[0.04em] text-white">
                        Default Accuracy / Strength Filter
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        {strengthChoices.map((opt) => {
                          const active = indicatorDraft.defaultStrengthMode === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() =>
                                setIndicatorDraft((prev) => ({
                                  ...prev,
                                  defaultStrengthMode: opt.id,
                                }))
                              }
                              className={`px-4 py-3 rounded-[8px] border text-left cursor-pointer transition-all ${
                                active
                                  ? 'bg-[#211836] border-[#8F4DFF] text-white'
                                  : 'bg-[#181C29] hover:bg-[#1E2436] border-[#2C3348] text-[#B8C0D6]'
                              }`}
                            >
                              <div className="text-[13px] font-extrabold">{opt.label}</div>
                              <div className="text-[11px] text-[#8E96B0] mt-0.5">{opt.desc}</div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Advanced Live Control Toggles */}
                  <div className="bg-[#212636] border border-[#2E354B] rounded-[10px] p-4 sm:p-5 flex flex-col gap-3">
                    <div className="text-[12px] font-extrabold uppercase tracking-[0.04em] text-white flex items-center gap-2">
                      <Sliders className="w-4 h-4 text-[#49EA8F]" />
                      <span>Advanced Live Indicator Controls</span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {(
                        [
                          {
                            key: 'soundAlertDefault',
                            title: 'Sound Alert Default',
                            desc: 'Play signal sound alert by default.',
                          },
                          {
                            key: 'showDirectionTextDefault',
                            title: 'Show Direction Text',
                            desc: 'Display BUY / SELL labels on chart arrows.',
                          },
                          {
                            key: 'allowUserControls',
                            title: 'Allow User Controls',
                            desc: 'When OFF, users cannot edit spacing, timing, or strength.',
                          },
                          {
                            key: 'forceSyncDefaults',
                            title: 'Force Sync Defaults Live',
                            desc: 'Push admin default settings live to every connected device.',
                          },
                          {
                            key: 'hideDojiSignals',
                            title: 'Hide Doji Signals',
                            desc: 'Filter out flat/doji candle signals live on charts.',
                          },
                          {
                            key: 'showLiveSignalBanner',
                            title: 'Show Live Signal Banner',
                            desc: 'Display Current Chart Signal Status card inside VIP Indicators.',
                          },
                          {
                            key: 'openAccessMode',
                            title: 'Open Access Mode',
                            desc: 'Allow all logged-in users to open VIP Indicators without a license key.',
                          },
                        ] as const
                      ).map((item) => {
                        const checked = indicatorDraft[item.key];
                        return (
                          <button
                            key={item.key}
                            type="button"
                            onClick={() =>
                              setIndicatorDraft((prev) => ({
                                ...prev,
                                [item.key]: !prev[item.key],
                              }))
                            }
                            aria-pressed={checked}
                            className="px-3.5 py-3 rounded-[8px] bg-[#181C29] hover:bg-[#1D2334] border border-[#2C3348] flex items-center justify-between gap-3 text-left cursor-pointer transition-colors"
                          >
                            <div className="min-w-0">
                              <div className="text-[12.5px] font-bold text-white truncate">
                                {item.title}
                              </div>
                              <div className="text-[11px] text-[#8E96B0] mt-0.5 leading-snug">
                                {item.desc}
                              </div>
                            </div>
                            <span
                              className={`relative w-[44px] h-[24px] rounded-full border shrink-0 transition-colors ${
                                checked
                                  ? 'bg-[#0FAF59] border-[#2CE07F]/70'
                                  : 'bg-[#2B3145] border-[#3F4863]'
                              }`}
                            >
                              <span
                                className={`absolute top-[2px] w-[18px] h-[18px] rounded-full bg-white shadow transition-all ${
                                  checked ? 'left-[22px]' : 'left-[2px]'
                                }`}
                              />
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Maintenance Screen Custom Text */}
                  <div className="bg-[#212636] border border-[#2E354B] rounded-[10px] p-4 sm:p-5 flex flex-col gap-3">
                    <div className="text-[12px] font-extrabold uppercase tracking-[0.04em] text-white flex items-center gap-2">
                      <Wrench className="w-4 h-4 text-[#FF9B92]" />
                      <span>Custom Under Maintenance Message</span>
                    </div>
                    <label className="flex flex-col gap-1.5">
                      <span className="text-[11px] font-bold text-[#9BA3BC]">Headline</span>
                      <input
                        type="text"
                        maxLength={80}
                        value={indicatorDraft.maintenanceHeadline}
                        onChange={(e) =>
                          setIndicatorDraft((prev) => ({
                            ...prev,
                            maintenanceHeadline: e.target.value,
                          }))
                        }
                        placeholder="Under maintenance"
                        className="w-full h-[38px] px-3 rounded-[7px] bg-[#141824] border border-[#2E354B] focus:border-[#EC5543] outline-none text-[12.5px] text-white placeholder-[#6D7692]"
                      />
                    </label>
                    <label className="flex flex-col gap-1.5">
                      <span className="text-[11px] font-bold text-[#9BA3BC]">Message</span>
                      <textarea
                        rows={2}
                        maxLength={300}
                        value={indicatorDraft.maintenanceMessage}
                        onChange={(e) =>
                          setIndicatorDraft((prev) => ({
                            ...prev,
                            maintenanceMessage: e.target.value,
                          }))
                        }
                        placeholder="VIP Indicators are temporarily under maintenance."
                        className="w-full px-3 py-2 rounded-[7px] bg-[#141824] border border-[#2E354B] focus:border-[#EC5543] outline-none text-[12.5px] text-white placeholder-[#6D7692] resize-none"
                      />
                    </label>
                  </div>

                  {/* Action Footer */}
                  <div className="bg-[#212636] border border-[#2E354B] rounded-[10px] p-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="text-[11.5px] text-[#9BA3BC]">
                      Saving syncs live to every user device immediately via Firestore.
                    </div>
                    <div className="flex items-center gap-2.5 ml-auto">
                      <button
                        type="button"
                        onClick={() => {
                          setIndicatorDraft({ ...DEFAULT_ADMIN_INDICATOR_SETTINGS });
                          setIndicatorStatusMsg(null);
                        }}
                        className="h-[40px] px-4 rounded-[7px] bg-[#262C3F] hover:bg-[#333B54] border border-[#3A435C] text-[12px] font-bold text-[#D2D8E8] cursor-pointer transition-colors"
                      >
                        Reset Default
                      </button>
                      <button
                        type="button"
                        disabled={indicatorSaving}
                        onClick={handleSaveIndicatorSettings}
                        className="h-[40px] px-5 rounded-[7px] bg-[#0FAF59] hover:bg-[#13C264] disabled:opacity-60 border border-[#49EA8F]/50 text-[12.5px] font-extrabold text-white inline-flex items-center gap-2 cursor-pointer transition-colors"
                      >
                        {indicatorSaving ? (
                          <RefreshCw className="w-4 h-4 shrink-0 animate-spin" />
                        ) : (
                          <Check className="w-4 h-4 shrink-0" />
                        )}
                        <span>{indicatorSaving ? 'Saving...' : 'Save & Apply Live'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          );
        })()}
      </AnimatePresence>

      {/* ====================================================================
          FULLSCREEN TAB 4: ADMIN PERMISSION (SUB-ADMIN GMAIL MANAGER)
          ==================================================================== */}
      <AnimatePresence>
        {adminPermPageOpen && (
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="keep-light-text fixed inset-0 z-[114] bg-[#151824] flex flex-col overflow-hidden"
          >
            <header className="shrink-0 bg-[#1B2030] border-b border-[#2D344A] px-4 sm:px-6 py-3.5">
              <div className="max-w-[1100px] mx-auto flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => setAdminPermPageOpen(false)}
                    aria-label="Back to Admin Dashboard"
                    className="w-[36px] h-[36px] rounded-[8px] bg-[#262C3F] hover:bg-[#333B54] border border-[#3A435C] text-white flex items-center justify-center cursor-pointer transition-colors shrink-0"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <div className="w-[38px] h-[38px] rounded-[8px] bg-[#211836] border border-[#8F4DFF] flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-4 h-4 text-[#D8B8FF]" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-[15px] sm:text-[17px] font-extrabold text-white truncate">
                      {isBn ? 'অ্যাডমিন পারমিশন (Sub-Admin Gmail)' : 'Admin Permissions (Sub-Admin Access)'}
                    </h2>
                    <p className="text-[11px] sm:text-[11.5px] text-[#8E96B0] truncate">
                      {isBn
                        ? 'অনুমোদিত সাব-অ্যাডমিন লিস্ট ও নতুন অ্যাডমিন যুক্ত করুন।'
                        : 'Manage delegated Sub-Admin Gmail accounts authorized for VIP ACCESS.'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {onRefreshVipAdmins && (
                    <button
                      type="button"
                      onClick={() => void onRefreshVipAdmins()}
                      disabled={adminAdminsLoading}
                      aria-label="Refresh admins list"
                      className="h-[36px] px-3 rounded-[7px] bg-[#262C3F] hover:bg-[#333B54] disabled:opacity-60 text-[#D2D8E8] hover:text-white flex items-center gap-1.5 text-[12px] font-semibold cursor-pointer transition-colors"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${adminAdminsLoading ? 'animate-spin' : ''}`} />
                      <span className="hidden sm:inline">{adminAdminsLoading ? 'Loading...' : 'Refresh'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setAdminPermPageOpen(false)}
                    aria-label="Close Admin Permissions"
                    className="w-[36px] h-[36px] rounded-[7px] bg-[#262C3F] hover:bg-[#333B54] text-[#D2D8E8] hover:text-white flex items-center justify-center cursor-pointer transition-colors shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </header>

            <div className="flex-1 min-h-0 overflow-y-auto dark-scroll overscroll-contain px-4 sm:px-6 py-5 sm:py-6">
              <div className="max-w-[1100px] mx-auto flex flex-col gap-5 pb-8">
                {isSuperAdmin ? (
                  <div className="bg-[#212636] border border-[#6E34BC]/60 rounded-[10px] p-4 sm:p-6 flex flex-col gap-4 shadow-[0_8px_28px_rgba(0,0,0,0.25)]">
                    <div className="flex flex-wrap items-center justify-between gap-2.5">
                      <span className="px-2.5 py-1 rounded-[4px] bg-[#8F4DFF]/20 border border-[#A36BFF]/45 text-[#D8B8FF] text-[10.5px] font-extrabold uppercase">
                        {isBn ? 'শুধুমাত্র মেইন মালিক' : 'Super Admin Only'}
                      </span>
                      <div className="px-3 py-1.5 rounded-[5px] bg-[#141824] border border-[#0FAF59]/45 text-[#2CE07F] text-[11px] font-bold max-w-full truncate">
                        {isBn ? 'সুপার অ্যাডমিন: ' : 'Super Admin: '}
                        <span className="font-mono-num">{cloudAuthEmail || superAdminEmail}</span>
                      </div>
                    </div>

                    <p className="text-[12.5px] text-[#9BA3BC] leading-relaxed">
                      {isBn
                        ? 'এখানে যেসব Gmail অ্যাড করবেন, শুধুমাত্র তারাই ওই Gmail দিয়ে Google লগইন করে VIP ACCESS ও ইউজার কন্ট্রোল ব্যবহার করতে পারবে।'
                        : 'Only the Gmail addresses added here can sign in with Google and access VIP ACCESS user controls from any device.'}
                    </p>

                    <form
                      onSubmit={handleAddAdminSubmit}
                      className="grid grid-cols-1 md:grid-cols-[1.4fr_1fr_auto] gap-2.5"
                    >
                      <input
                        type="email"
                        required
                        value={adminEmailInput}
                        onChange={(e) => {
                          setAdminEmailInput(e.target.value);
                          setAdminPermFeedback(null);
                        }}
                        placeholder={
                          isBn
                            ? 'নতুন অ্যাডমিনের Gmail লিখুন (যেমন: helper@gmail.com)'
                            : 'Enter Gmail address (e.g. helper@gmail.com)'
                        }
                        className="h-[42px] px-3.5 rounded-[6px] bg-[#141824] border border-[#2E354B] focus:border-[#8F4DFF] outline-none text-[13px] text-white placeholder-[#68718C]"
                      />
                      <input
                        type="text"
                        maxLength={60}
                        value={adminLabelInput}
                        onChange={(e) => setAdminLabelInput(e.target.value)}
                        placeholder={isBn ? 'নাম / পরিচয় (ঐচ্ছিক)' : 'Name / Label (optional)'}
                        className="h-[42px] px-3.5 rounded-[6px] bg-[#141824] border border-[#2E354B] focus:border-[#8F4DFF] outline-none text-[13px] text-white placeholder-[#68718C]"
                      />
                      <button
                        type="submit"
                        disabled={adminSaving}
                        className="h-[42px] px-5 rounded-[6px] bg-[#0FAF59] hover:bg-[#13C264] disabled:opacity-60 text-white text-[12.5px] font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <UserPlus className="w-4 h-4 shrink-0" />
                        <span>
                          {adminSaving
                            ? isBn
                              ? 'যোগ হচ্ছে...'
                              : 'Adding...'
                            : isBn
                            ? 'অ্যাডমিন যোগ করুন'
                            : 'Add Admin'}
                        </span>
                      </button>
                    </form>

                    {adminPermFeedback && (
                      <div
                        className={`px-3 py-2.5 rounded-[6px] border text-[12px] font-semibold ${
                          adminPermFeedback.ok
                            ? 'bg-[#0FAF59]/12 border-[#0FAF59]/40 text-[#2CE07F]'
                            : 'bg-[#DE4A3F]/15 border-[#EC5543]/45 text-[#FF8C82]'
                        }`}
                      >
                        {adminPermFeedback.msg}
                      </div>
                    )}

                    <div className="flex flex-col gap-2 pt-2">
                      <div className="text-[11px] font-bold text-[#8E96B0] uppercase tracking-[0.04em]">
                        {isBn
                          ? `অনুমোদিত সাব-অ্যাডমিন লিস্ট (${vipAdminsList.length})`
                          : `Authorized Sub-Admins (${vipAdminsList.length})`}
                      </div>

                      {vipAdminsList.length === 0 ? (
                        <div className="px-4 py-4 rounded-[6px] bg-[#141824] border border-[#2B3246] text-[12.5px] text-[#7D859F]">
                          {isBn
                            ? 'এখনো কোনো সাব-অ্যাডমিন যোগ করা হয়নি। শুধুমাত্র মেইন মালিকের Gmail অ্যাডমিন প্যানেল ব্যবহার করতে পারবে।'
                            : 'No sub-admins added yet. Only the Main Owner Gmail can access the Admin Panel.'}
                        </div>
                      ) : (
                        <div className="flex flex-col gap-2">
                          {vipAdminsList.map((adm) => (
                            <div
                              key={adm.email}
                              className="px-3.5 py-3 rounded-[7px] bg-[#141824] border border-[#2B3246] flex flex-wrap items-center justify-between gap-2.5"
                            >
                              <div className="min-w-0 flex items-center gap-2.5">
                                <span className="w-8 h-8 rounded-[6px] bg-[#211836] border border-[#6E34BC]/70 flex items-center justify-center shrink-0">
                                  <Mail className="w-3.5 h-3.5 text-[#D8B8FF]" />
                                </span>
                                <div className="min-w-0">
                                  <div className="text-[13px] font-bold text-white truncate">
                                    {adm.email}
                                  </div>
                                  <div className="text-[11px] text-[#8E96B0] truncate">
                                    {adm.label ||
                                      (isBn ? 'অনুমোদিত সাব-অ্যাডমিন' : 'Authorized Sub-Admin')}
                                  </div>
                                </div>
                              </div>
                              <button
                                type="button"
                                disabled={adminRemovingEmail === adm.email}
                                onClick={() => void handleRemoveAdminClick(adm.email)}
                                className="h-[34px] px-3.5 rounded-[5px] bg-[#2E181B] hover:bg-[#3C1E22] disabled:opacity-60 border border-[#EC5543]/55 text-[#FF8C82] text-[11.5px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>
                                  {adminRemovingEmail === adm.email
                                    ? '...'
                                    : isBn
                                    ? 'রিমুভ'
                                    : 'Remove'}
                                </span>
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="p-5 rounded-[10px] bg-[#211836]/75 border border-[#6E34BC]/60 flex flex-col gap-2 text-[#D8B8FF]">
                    <div className="flex items-center gap-2 font-extrabold text-[15px]">
                      <ShieldCheck className="w-5 h-5 shrink-0" />
                      <span>
                        {isBn
                          ? `আপনি অনুমোদিত সাব-অ্যাডমিন (${cloudAuthEmail || session.email}) হিসেবে যুক্ত আছেন।`
                          : `Signed in as authorized Sub-Admin (${cloudAuthEmail || session.email}).`}
                      </span>
                    </div>
                    <p className="text-[12.5px] text-[#B8C0D8] leading-relaxed">
                      {isBn
                        ? 'নতুন অ্যাডমিন যোগ বা রিমুভ করার পারমিশন শুধুমাত্র মেইন মালিকের (Super Admin) জন্য সংরক্ষিত।'
                        : 'Only the Main Owner (Super Admin) can add or remove Sub-Admin Gmail accounts.'}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ====================================================================
          FULLSCREEN TAB 5: GLOBAL NOTIFICATION BROADCAST TO ALL USERS
          ==================================================================== */}
      <AnimatePresence>
        {notifPageOpen && (
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="keep-light-text fixed inset-0 z-[114] bg-[#151824] flex flex-col overflow-hidden"
          >
            <header className="shrink-0 bg-[#1B2030] border-b border-[#2D344A] px-4 sm:px-6 py-3.5">
              <div className="max-w-[1100px] mx-auto flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => setNotifPageOpen(false)}
                    aria-label="Back to Admin Dashboard"
                    className="w-[36px] h-[36px] rounded-[8px] bg-[#262C3F] hover:bg-[#333B54] border border-[#3A435C] text-white flex items-center justify-center cursor-pointer transition-colors shrink-0"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <div className="w-[38px] h-[38px] rounded-[8px] bg-[#2B2214] border border-[#F5A623]/65 flex items-center justify-center shrink-0">
                    <Bell className="w-4 h-4 text-[#FFC470]" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-[15px] sm:text-[17px] font-extrabold text-white truncate">
                      {isBn ? 'গ্লোবাল নোটিফিকেশন আপডেট' : 'Global Notifications Broadcast'}
                    </h2>
                    <p className="text-[11px] sm:text-[11.5px] text-[#8E96B0] truncate">
                      {isBn
                        ? 'এখান থেকে পাঠানো আপডেট সব ইউজারের মেইন পেজের Notification আইকনে দেখা যাবে।'
                        : 'Publish updates that appear instantly inside every user’s main Notification bell.'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {onRefreshGlobalNotifications && (
                    <button
                      type="button"
                      onClick={() => void onRefreshGlobalNotifications()}
                      disabled={adminNotifsLoading}
                      aria-label="Refresh global notifications"
                      className="h-[36px] px-3 rounded-[7px] bg-[#262C3F] hover:bg-[#333B54] disabled:opacity-60 text-[#D2D8E8] hover:text-white flex items-center gap-1.5 text-[12px] font-semibold cursor-pointer transition-colors"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${adminNotifsLoading ? 'animate-spin' : ''}`} />
                      <span className="hidden sm:inline">{adminNotifsLoading ? 'Loading...' : 'Refresh'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setNotifPageOpen(false)}
                    aria-label="Close Notifications Manager"
                    className="w-[36px] h-[36px] rounded-[7px] bg-[#262C3F] hover:bg-[#333B54] text-[#D2D8E8] hover:text-white flex items-center justify-center cursor-pointer transition-colors shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </header>

            <div className="flex-1 min-h-0 overflow-y-auto dark-scroll overscroll-contain px-4 sm:px-6 py-5 sm:py-6">
              <div className="max-w-[1100px] mx-auto flex flex-col gap-5 pb-8">
                {notifRulesPending && (
                  <div className="px-4 py-3 rounded-[8px] bg-[#2B2214] border border-[#F5A623]/55 text-[#FFD394] text-[12px] leading-relaxed">
                    {isBn
                      ? 'Firebase Firestore Rules এখনো লাইভে আপডেট হয়নি। Firebase Console → Firestore Rules-এ নতুন globalNotifications রুল ডিপ্লয় করলে সব ডিভাইসে লাইভ সিঙ্ক চালু হবে।'
                      : 'Firestore rules for globalNotifications are not deployed live yet. Deploy the updated firestore.rules in Firebase Console so broadcasts sync across all devices.'}
                  </div>
                )}

                <form
                  onSubmit={(e) => void handlePublishGlobalNotifSubmit(e)}
                  className="bg-[#212636] border border-[#2E354B] rounded-[10px] p-4 sm:p-6 flex flex-col gap-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#2C3348]">
                    <div>
                      <h3 className="text-[15px] font-extrabold text-white">
                        {isBn ? 'নতুন নোটিফিকেশন পাঠান' : 'Send New Global Notification'}
                      </h3>
                      <p className="text-[11.5px] text-[#8E96B0] mt-0.5">
                        {isBn
                          ? 'পাবলিশ করলেই সব ইউজারের নোটিফিকেশন বেল কাউন্ট বাড়বে ও লিস্টে নতুন আপডেট যোগ হবে।'
                          : 'Once published, all users receive it at the top of their Notifications panel.'}
                      </p>
                    </div>
                    <span className="px-2.5 py-1 rounded-[5px] bg-[#181C29] border border-[#2E354B] text-[11px] font-bold text-[#FFC470] tabular-nums">
                      {globalNotifications.length} {isBn ? 'টি লাইভ' : 'live'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="flex flex-col gap-1.5">
                      <label className="text-[11px] font-bold text-[#9BA3BC] uppercase">
                        {isBn ? 'টাইটেল *' : 'Title *'}
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={140}
                        value={gnTitle}
                        onChange={(e) => {
                          setGnTitle(e.target.value);
                          setGnFeedback(null);
                        }}
                        placeholder={
                          isBn
                            ? 'যেমন: Weekend Bonus Live Now!'
                            : 'e.g. Weekend 100% Bonus Is Live!'
                        }
                        className="h-[40px] px-3 rounded-[6px] bg-[#141824] border border-[#323A52] focus:border-[#0095FF] text-[13px] text-white placeholder-[#5D6682] outline-none"
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label className="text-[11px] font-bold text-[#9BA3BC] uppercase">
                        {isBn ? 'প্রোমো কোড (ঐচ্ছিক)' : 'Promo Code (optional)'}
                      </label>
                      <input
                        type="text"
                        maxLength={32}
                        value={gnPromoCode}
                        onChange={(e) => setGnPromoCode(e.target.value)}
                        placeholder={isBn ? 'যেমন: BONUS100' : 'e.g. BONUS100'}
                        className="h-[40px] px-3 rounded-[6px] bg-[#141824] border border-[#323A52] focus:border-[#0095FF] text-[13px] font-mono-num text-white placeholder-[#5D6682] outline-none"
                      />
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-[11px] font-bold text-[#9BA3BC] uppercase">
                      {isBn ? 'মেসেজ / বিস্তারিত *' : 'Message Body *'}
                    </label>
                    <textarea
                      required
                      rows={3}
                      maxLength={1000}
                      value={gnBody}
                      onChange={(e) => {
                        setGnBody(e.target.value);
                        setGnFeedback(null);
                      }}
                      placeholder={
                        isBn
                          ? 'সব ইউজারের জন্য আপডেট মেসেজ লিখুন...'
                          : 'Write the announcement message for all users...'
                      }
                      className="px-3 py-2.5 rounded-[6px] bg-[#141824] border border-[#323A52] focus:border-[#0095FF] text-[13px] text-white placeholder-[#5D6682] outline-none resize-y min-h-[84px]"
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div className="flex flex-col gap-1.5">
                      <label className="text-[11px] font-bold text-[#9BA3BC] uppercase">
                        {isBn ? 'সাব-নোট (ঐচ্ছিক)' : 'Sub Note (optional)'}
                      </label>
                      <input
                        type="text"
                        maxLength={240}
                        value={gnSubNote}
                        onChange={(e) => setGnSubNote(e.target.value)}
                        placeholder={isBn ? 'যেমন: সীমিত সময়ের জন্য!' : 'e.g. Limited time offer!'}
                        className="h-[40px] px-3 rounded-[6px] bg-[#141824] border border-[#323A52] focus:border-[#0095FF] text-[12.5px] text-white placeholder-[#5D6682] outline-none"
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label className="text-[11px] font-bold text-[#9BA3BC] uppercase">
                        {isBn ? 'ব্যানার ছবি' : 'Banner Image'}
                      </label>
                      <select
                        value={gnBanner}
                        onChange={(e) => setGnBanner(e.target.value)}
                        className="h-[40px] px-3 rounded-[6px] bg-[#141824] border border-[#323A52] focus:border-[#0095FF] text-[12.5px] text-white outline-none"
                      >
                        <option value="">{isBn ? 'কোনো ব্যানার নেই' : 'No Banner'}</option>
                        <option value="/assets/icons/notif_weekend_bonus.png">
                          {isBn ? 'উইকএন্ড বোনাস ব্যানার' : 'Weekend Bonus Banner'}
                        </option>
                        <option value="/assets/icons/notif_join_race.png">
                          {isBn ? 'টুর্নামেন্ট রেস ব্যানার' : 'Tournament Race Banner'}
                        </option>
                      </select>
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label className="text-[11px] font-bold text-[#9BA3BC] uppercase">
                        {isBn ? 'ক্লিক অ্যাকশন' : 'Click Action'}
                      </label>
                      <select
                        value={gnAction}
                        onChange={(e) => setGnAction(e.target.value as GlobalNotificationAction)}
                        className="h-[40px] px-3 rounded-[6px] bg-[#141824] border border-[#323A52] focus:border-[#0095FF] text-[12.5px] text-white outline-none"
                      >
                        <option value="none">{isBn ? 'সাধারণ আপডেট' : 'Info Only'}</option>
                        <option value="deposit">{isBn ? 'ডিপোজিট পেজ খুলবে' : 'Open Deposit'}</option>
                        <option value="trader2026">{isBn ? 'ট্রেডার ২০২৬ পেজ' : 'Trader 2026'}</option>
                        <option value="tournaments">{isBn ? 'টুর্নামেন্ট পেজ' : 'Tournaments'}</option>
                      </select>
                    </div>
                  </div>

                  {gnFeedback && (
                    <div
                      className={`px-3 py-2.5 rounded-[6px] border text-[12px] font-semibold ${
                        gnFeedback.ok
                          ? 'bg-[#0FAF59]/12 border-[#0FAF59]/40 text-[#2CE07F]'
                          : 'bg-[#DE4A3F]/15 border-[#EC5543]/45 text-[#FF8C82]'
                      }`}
                    >
                      {gnFeedback.msg}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
                    <button
                      type="submit"
                      disabled={gnSaving || !onPublishGlobalNotification}
                      className="h-[42px] px-6 rounded-[6px] bg-[#0FAF59] hover:bg-[#13C264] disabled:opacity-60 text-white text-[13px] font-extrabold inline-flex items-center gap-2 cursor-pointer transition-colors"
                    >
                      <Send className="w-4 h-4 shrink-0" />
                      <span>
                        {gnSaving
                          ? isBn
                            ? 'পাঠানো হচ্ছে...'
                            : 'Publishing...'
                          : isBn
                          ? 'সব ইউজারের কাছে পাঠান'
                          : 'Publish to All Users'}
                      </span>
                    </button>
                  </div>
                </form>

                {/* Published Global Notifications List */}
                <div className="bg-[#212636] border border-[#2E354B] rounded-[10px] p-4 sm:p-6 flex flex-col gap-3">
                  <div className="text-[12px] font-extrabold text-[#9BA3BC] uppercase tracking-[0.04em]">
                    {isBn
                      ? `পাঠানো গ্লোবাল নোটিফিকেশন (${globalNotifications.length})`
                      : `Published Global Notifications (${globalNotifications.length})`}
                  </div>

                  {globalNotifications.length === 0 ? (
                    <div className="px-4 py-6 rounded-[8px] bg-[#141824] border border-[#2B3246] text-center text-[12.5px] text-[#7D859F]">
                      {isBn
                        ? 'এখনো কোনো গ্লোবাল নোটিফিকেশন পাঠানো হয়নি।'
                        : 'No global notifications published yet.'}
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2.5">
                      {globalNotifications.map((item) => (
                        <div
                          key={item.id}
                          className="p-3.5 sm:p-4 rounded-[8px] bg-[#141824] border border-[#2B3246] flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="px-1.5 py-[2px] rounded bg-[#0095FF]/18 border border-[#0095FF]/40 text-[#4DB8FF] text-[9.5px] font-extrabold uppercase">
                                Live
                              </span>
                              <span className="text-[13.5px] font-bold text-white break-words">
                                {item.title}
                              </span>
                            </div>
                            <p className="text-[12px] text-[#C4CCE0] mt-1.5 leading-relaxed break-words whitespace-pre-wrap">
                              {item.body}{' '}
                              {item.promoCode && (
                                <span className="font-mono-num font-bold text-white">
                                  {item.promoCode}
                                </span>
                              )}
                            </p>
                            {item.subNote && (
                              <p className="text-[11.5px] text-[#9BA3BC] mt-1 break-words">
                                {item.subNote}
                              </p>
                            )}
                            <div className="flex flex-wrap items-center gap-3 mt-2 text-[10.5px] text-[#7D859F] tabular-nums">
                              <span>{item.timestampStr}</span>
                              <span className="truncate">{item.createdByEmail}</span>
                              {item.action !== 'none' && (
                                <span className="text-[#4DB8FF] uppercase font-bold">
                                  Action: {item.action}
                                </span>
                              )}
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={gnDeletingId === item.id || !onDeleteGlobalNotification}
                            onClick={() => void handleDeleteGlobalNotif(item.id)}
                            className="h-[34px] px-3 rounded-[5px] bg-[#2E181B] hover:bg-[#3C1E22] disabled:opacity-60 border border-[#EC5543]/55 text-[#FF8C82] text-[11px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>
                              {gnDeletingId === item.id ? '...' : isBn ? 'ডিলিট' : 'Delete'}
                            </span>
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ====================================================================
          FULLSCREEN ALL ACTIVE USERS PAGE (SERIAL SHORT ROWS + EXPAND + X CLOSE)
          ==================================================================== */}
      <AnimatePresence>
        {usersPageOpen && (() => {
          const USERS_SUB_TABS: Array<{
            id: 'details' | 'balance' | 'vip' | 'lock' | 'close';
            title: string;
            subtitle: string;
            iconBg: string;
            iconBorder: string;
            hoverBorder: string;
            arrowHover: string;
            icon: React.ReactNode;
            badgeText: string;
          }> = [
            {
              id: 'details',
              title: 'All User Details',
              subtitle: `${totalUsersCount} total • ${onlineUsersCount} online`,
              iconBg: 'bg-[#14253B]',
              iconBorder: 'border-[#0095FF]/50',
              hoverBorder: 'hover:border-[#0095FF]/65',
              arrowHover: 'group-hover:text-[#4DB8FF]',
              icon: <Users className="w-[18px] h-[18px] text-[#4DB8FF]" />,
              badgeText: `${totalUsersCount} Users`,
            },
            {
              id: 'balance',
              title: 'Manage Balance',
              subtitle: 'Edit live balance for any user',
              iconBg: 'bg-[#132920]',
              iconBorder: 'border-[#0FAF59]/55',
              hoverBorder: 'hover:border-[#0FAF59]/75',
              arrowHover: 'group-hover:text-[#2CE07F]',
              icon: <Wallet className="w-[18px] h-[18px] text-[#2CE07F]" />,
              badgeText: 'Live Balance',
            },
            {
              id: 'vip',
              title: 'VIP Access',
              subtitle: `${vipEnabledCount} with VIP indicators ON`,
              iconBg: 'bg-[#211836]',
              iconBorder: 'border-[#6E34BC]/70',
              hoverBorder: 'hover:border-[#8F4DFF]/75',
              arrowHover: 'group-hover:text-[#D8B8FF]',
              icon: <Sliders className="w-[18px] h-[18px] text-[#D8B8FF]" />,
              badgeText: `${vipEnabledCount} VIP`,
            },
            {
              id: 'lock',
              title: 'Lock User',
              subtitle: `${lockedUsersCount} currently locked`,
              iconBg: 'bg-[#2B2214]',
              iconBorder: 'border-[#F5A623]/55',
              hoverBorder: 'hover:border-[#F5A623]/75',
              arrowHover: 'group-hover:text-[#FFC470]',
              icon: <Lock className="w-[18px] h-[18px] text-[#FFC470]" />,
              badgeText: `${lockedUsersCount} Locked`,
            },
            {
              id: 'close',
              title: 'Close User',
              subtitle: `${closedUsersCount} closed accounts`,
              iconBg: 'bg-[#2E1A1B]',
              iconBorder: 'border-[#EC5543]/55',
              hoverBorder: 'hover:border-[#EC5543]/75',
              arrowHover: 'group-hover:text-[#FF8C82]',
              icon: <Ban className="w-[18px] h-[18px] text-[#FF8C82]" />,
              badgeText: `${closedUsersCount} Closed`,
            },
          ];

          const activeTabMeta = usersSubTab
            ? USERS_SUB_TABS.find((t) => t.id === usersSubTab) || null
            : null;

          return (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
              className="keep-light-text fixed inset-0 z-[112] bg-[#151824] flex flex-col overflow-hidden"
            >
              {/* Sticky Fullscreen Top Bar */}
              <header className="shrink-0 bg-[#1B2030] border-b border-[#2D344A] px-4 sm:px-6 py-3.5">
                <div className="max-w-[1380px] mx-auto flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {usersSubTab !== null && (
                        <button
                          type="button"
                          onClick={() => {
                            setUsersSubTab(null);
                            setUsersPageOpen(false);
                            setSearchQuery('');
                            setHighlightedUserId(null);
                            setStatusFilter('all');
                          }}
                          aria-label="Back to VIP Access"
                          title="Back to VIP ACCESS"
                          className="w-[38px] h-[38px] rounded-[8px] bg-[#252B3E] hover:bg-[#313954] border border-[#363F5B] text-[#E6EBF5] hover:text-white flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                        >
                          <ArrowLeft className="w-4 h-4" />
                        </button>
                      )}
                      <div className="w-[38px] h-[38px] rounded-[8px] bg-[#211836] border border-[#6E34BC] flex items-center justify-center shrink-0">
                        {activeTabMeta ? activeTabMeta.icon : <Users className="w-5 h-5 text-[#D8B8FF]" />}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-[16px] sm:text-[18px] font-extrabold text-white truncate">
                            {activeTabMeta ? activeTabMeta.title : 'All Active User'}
                          </h2>
                          <span className="px-2 py-[2px] rounded-[4px] bg-[#0095FF]/18 border border-[#0095FF]/40 text-[#4BB5FF] text-[11px] font-mono-num font-bold">
                            {totalUsersCount} Total • {onlineUsersCount} Online
                          </span>
                          {onConnectCloudAdmin && (
                            <button
                              type="button"
                              onClick={() => void handleCloudConnectClick()}
                              disabled={connectingCloud}
                              className={`px-2 py-[2px] rounded-[4px] border text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                                isCloudAdminConnected
                                  ? 'bg-[#0FAF59]/15 border-[#0FAF59]/45 text-[#2CE07F]'
                                  : 'bg-[#F5A623]/15 hover:bg-[#F5A623]/25 border-[#F5A623]/45 text-[#FFC470]'
                              }`}
                              title={
                                isCloudAdminConnected
                                  ? `Cloud Admin Connected (${cloudAuthEmail || 'Verified'})`
                                  : 'Connect Google Admin for cross-device live balance sync'
                              }
                            >
                              {isCloudAdminConnected ? (
                                <Cloud className="w-3 h-3 shrink-0" />
                              ) : (
                                <CloudOff className="w-3 h-3 shrink-0" />
                              )}
                              <span>
                                {connectingCloud
                                  ? 'Connecting...'
                                  : isCloudAdminConnected
                                  ? 'Cloud Sync ON'
                                  : 'Connect Cloud Sync'}
                              </span>
                            </button>
                          )}
                        </div>
                        <p className="text-[11.5px] text-[#8E96B0] truncate">
                          {usersSubTab === null
                            ? 'Select any control section below to view all users and manage accounts.'
                            : usersSubTab === 'details'
                            ? 'Full member list — click Manage on any row to expand or hide full account details.'
                            : `Full member list — click Manage on any user row to open ${activeTabMeta?.title} control.`}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {onRefreshUsers && (
                        <button
                          type="button"
                          onClick={() => void onRefreshUsers()}
                          disabled={adminUsersLoading}
                          aria-label="Refresh users list"
                          className="h-[40px] px-3 rounded-[8px] bg-[#252B3E] hover:bg-[#313954] disabled:opacity-60 border border-[#363F5B] text-[#DCE1EE] hover:text-white flex items-center gap-1.5 text-[12px] font-bold cursor-pointer transition-colors"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${adminUsersLoading ? 'animate-spin' : ''}`} />
                          <span className="hidden sm:inline">{adminUsersLoading ? 'Loading...' : adminUsersLoaded ? 'Refresh' : 'Load Users'}</span>
                        </button>
                      )}
                      {/* Corner X Cancel Button */}
                      <button
                        type="button"
                        onClick={() => {
                          setUsersSubTab(null);
                          setUsersPageOpen(false);
                        }}
                        aria-label="Close and return to VIP Access"
                        title="Back to VIP ACCESS"
                        className="w-[40px] h-[40px] rounded-[8px] bg-[#252B3E] hover:bg-[#EC5543]/20 border border-[#363F5B] hover:border-[#EC5543]/60 text-[#D6DBE8] hover:text-[#FF7A70] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                      >
                        <X className="w-5 h-5 stroke-[2.5]" />
                      </button>
                    </div>
                  </div>

                  {/* Email Search + Filters (shown inside any selected box section) */}
                  {usersSubTab !== null && (
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
                      <form
                        onSubmit={handleEmailSearchSubmit}
                        className="flex items-center gap-2 w-full md:max-w-[500px]"
                      >
                        <div className="relative flex-1">
                          <Mail className="w-4 h-4 text-[#7D859F] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => {
                              setSearchQuery(e.target.value);
                              if (!e.target.value.trim()) setHighlightedUserId(null);
                            }}
                            placeholder="Search by Email address (e.g. arif.trader99@gmail.com)..."
                            className="w-full h-[38px] pl-9 pr-8 rounded-[6px] bg-[#131722] border border-[#323A52] focus:border-[#0095FF] text-[12.5px] font-semibold text-white placeholder-[#5B6480] focus:outline-none"
                          />
                          {searchQuery && (
                            <button
                              type="button"
                              onClick={() => {
                                setSearchQuery('');
                                setHighlightedUserId(null);
                              }}
                              aria-label="Clear search"
                              className="absolute right-2 top-1/2 -translate-y-1/2 text-[#7D859F] hover:text-white p-1 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                        <button
                          type="submit"
                          className="h-[38px] px-4 rounded-[6px] bg-[#0095FF] hover:bg-[#1AA1FF] text-white text-[12px] font-extrabold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
                        >
                          <Search className="w-3.5 h-3.5" />
                          <span>Search</span>
                        </button>
                      </form>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {(
                          [
                            ['all', `All (${totalUsersCount})`],
                            ['online', `Online (${onlineUsersCount})`],
                            ['vip', `VIP (${vipEnabledCount})`],
                            ['locked', `Locked (${lockedUsersCount})`],
                            ['closed', `Closed (${closedUsersCount})`],
                          ] as const
                        ).map(([fid, label]) => (
                          <button
                            key={fid}
                            type="button"
                            onClick={() => setStatusFilter(fid)}
                            className={`h-[32px] px-2.5 rounded-[5px] text-[11px] font-bold cursor-pointer transition-colors ${
                              statusFilter === fid
                                ? 'bg-[#0095FF] text-white'
                                : 'bg-[#151824] border border-[#2C3348] text-[#9BA3BC] hover:text-white'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </header>

              {/* Main Content Area */}
              <div className="flex-1 overflow-y-auto dark-scroll p-4 sm:p-6">
                <div className="max-w-[1380px] mx-auto">
                  {usersSubTab === null ? (
                    <div className="flex flex-col gap-5">
                      {/* Quick Overview Strip */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <div className="rounded-[8px] bg-[#1B2030] border border-[#2C3348] px-4 py-3">
                          <div className="text-[11px] font-bold uppercase text-[#8E96B0]">
                            Total Users
                          </div>
                          <div className="text-[20px] font-extrabold font-mono-num text-white mt-0.5">
                            {totalUsersCount}
                          </div>
                        </div>
                        <div className="rounded-[8px] bg-[#1B2030] border border-[#2C3348] px-4 py-3">
                          <div className="text-[11px] font-bold uppercase text-[#8E96B0]">
                            Online Now
                          </div>
                          <div className="text-[20px] font-extrabold font-mono-num text-[#2CE07F] mt-0.5">
                            {onlineUsersCount}
                          </div>
                        </div>
                        <div className="rounded-[8px] bg-[#1B2030] border border-[#2C3348] px-4 py-3">
                          <div className="text-[11px] font-bold uppercase text-[#8E96B0]">
                            VIP Enabled
                          </div>
                          <div className="text-[20px] font-extrabold font-mono-num text-[#D8B8FF] mt-0.5">
                            {vipEnabledCount}
                          </div>
                        </div>
                        <div className="rounded-[8px] bg-[#1B2030] border border-[#2C3348] px-4 py-3">
                          <div className="text-[11px] font-bold uppercase text-[#8E96B0]">
                            Locked / Closed
                          </div>
                          <div className="text-[20px] font-extrabold font-mono-num text-[#FFC470] mt-0.5">
                            {lockedUsersCount} / {closedUsersCount}
                          </div>
                        </div>
                      </div>

                      {/* 4 Interactive Box Buttons */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-3.5">
                        {USERS_SUB_TABS.filter((b) => b.id !== 'vip').map((box) => (
                          <button
                            key={box.id}
                            type="button"
                            onClick={() => {
                              setSearchQuery('');
                              setHighlightedUserId(null);
                              setStatusFilter('all');
                              setExpandedUserIds({});
                              setUsersSubTab(box.id);
                            }}
                            className={`group min-h-[86px] px-4 py-3.5 rounded-[8px] bg-[#181C29] hover:bg-[#1D2233] border border-[#2C3348] ${box.hoverBorder} flex items-center justify-between gap-3 cursor-pointer transition-all text-left w-full`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div
                                className={`w-[42px] h-[42px] rounded-[8px] ${box.iconBg} border ${box.iconBorder} flex items-center justify-center shrink-0`}
                              >
                                {box.icon}
                              </div>
                              <div className="min-w-0">
                                <div className="text-[12.5px] font-extrabold text-white uppercase tracking-[0.03em] truncate">
                                  {box.title}
                                </div>
                                <div className="text-[11.5px] text-[#8E96B0] truncate mt-0.5 tabular-nums">
                                  {box.subtitle}
                                </div>
                              </div>
                            </div>
                            <ArrowRight
                              className={`w-4 h-4 text-[#6B7490] ${box.arrowHover} transition-all shrink-0`}
                            />
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    /* Full User List Inside Selected Control Section */
                    <div className="flex flex-col gap-2.5">
                      {filteredUsers.length === 0 ? (
                        <div className="bg-[#1E2333] border border-[#2E354B] rounded-[8px] p-10 text-center flex flex-col items-center gap-2">
                          <Mail className="w-7 h-7 text-[#6E7792]" />
                          <div className="text-[13.5px] font-bold text-[#9BA3BC]">
                            No member found matching that email.
                          </div>
                        </div>
                      ) : (
                        filteredUsers.map((user, idx) => {
                          const serialLabel = String(idx + 1).padStart(2, '0');
                          const isExpanded =
                            usersSubTab === 'details' &&
                            Boolean(
                              expandedUserIds[user.id] ||
                                (searchQuery.trim() && filteredUsers.length === 1) ||
                                highlightedUserId === user.id
                            );
                          const activeReminder =
                            user.reminderMessage && utcNowMs < user.reminderMessage.expiresAtMs
                              ? user.reminderMessage
                              : null;
                          const isLocked = Boolean(
                            user.lockState?.locked &&
                              (user.lockState.unlockAtMs === null ||
                                utcNowMs < user.lockState.unlockAtMs)
                          );
                          const lockRemMs =
                            isLocked && user.lockState?.unlockAtMs != null
                              ? Math.max(0, user.lockState.unlockAtMs - utcNowMs)
                              : null;
                          const uCurSymbol =
                            getCurrencyConfig(user.currency as CurrencyCode).symbol || '$';

                          const handleManageClick = () => {
                            if (usersSubTab === 'details') {
                              toggleExpandUser(user.id);
                            } else {
                              openControlModal({ type: usersSubTab, userId: user.id });
                            }
                          };

                          const manageBtnTone =
                            usersSubTab === 'close'
                              ? user.isClosed
                                ? 'bg-[#122B20] hover:bg-[#173A2B] border-[#0FAF59]/60 text-[#2CE07F]'
                                : 'bg-[#2E181B] hover:bg-[#3C1E22] border-[#EC5543]/55 text-[#FF8C82]'
                              : usersSubTab === 'lock'
                              ? isLocked
                                ? 'bg-[#332315] hover:bg-[#422D1A] border-[#FF8A00]/60 text-[#FFC470]'
                                : 'bg-[#252B3E] hover:bg-[#313954] border-[#3F4865] text-white'
                              : usersSubTab === 'vip'
                              ? 'bg-[#211836] hover:bg-[#2B1F48] border-[#6E34BC]/70 text-[#D8B8FF]'
                              : usersSubTab === 'balance'
                              ? 'bg-[#122B20] hover:bg-[#173A2B] border-[#0FAF59]/60 text-[#2CE07F]'
                              : isExpanded
                              ? 'bg-[#0095FF]/18 border-[#0095FF]/55 text-[#4BB5FF]'
                              : 'bg-[#252B3E] hover:bg-[#313954] border-[#3F4865] text-white';

                          return (
                            <div
                              key={user.id}
                              className={`bg-[#1E2333] border rounded-[8px] overflow-hidden transition-colors ${
                                highlightedUserId === user.id
                                  ? 'border-[#0095FF] ring-1 ring-[#0095FF]/40'
                                  : user.isClosed
                                  ? 'border-[#EC5543]/45'
                                  : isLocked
                                  ? 'border-[#FF8A00]/45'
                                  : user.isCurrentSession
                                  ? 'border-[#0095FF]/50'
                                  : 'border-[#2E354B]'
                              }`}
                            >
                              <div className="px-3.5 sm:px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                {/* Identity */}
                                <div
                                  role={usersSubTab === 'details' ? 'button' : undefined}
                                  tabIndex={usersSubTab === 'details' ? 0 : undefined}
                                  onClick={() => {
                                    if (usersSubTab === 'details') toggleExpandUser(user.id);
                                  }}
                                  onKeyDown={(e) => {
                                    if (
                                      usersSubTab === 'details' &&
                                      (e.key === 'Enter' || e.key === ' ')
                                    ) {
                                      e.preventDefault();
                                      toggleExpandUser(user.id);
                                    }
                                  }}
                                  className={`flex-1 min-w-0 flex items-center gap-3 ${
                                    usersSubTab === 'details' ? 'cursor-pointer group' : ''
                                  }`}
                                >
                                  <div className="w-[34px] h-[34px] rounded-[6px] bg-[#141824] border border-[#2C3348] flex items-center justify-center font-mono-num text-[12px] font-extrabold text-[#9BA3BC] shrink-0">
                                    #{serialLabel}
                                  </div>

                                  <div className="relative shrink-0">
                                    <img
                                      src={user.avatarUrl || '/assets/icons/acc_avatar.png'}
                                      alt={user.nickname}
                                      className={`w-[38px] h-[38px] rounded-full object-cover border border-[#3B435D] bg-[#161925] ${
                                        user.avatarUrl ? '' : 'p-1.5 object-contain'
                                      }`}
                                    />
                                    <span
                                      className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2 border-[#1E2333] ${
                                        user.isClosed
                                          ? 'bg-[#EC5543]'
                                          : user.isOnline
                                          ? 'bg-[#0FAF59]'
                                          : 'bg-[#687089]'
                                      }`}
                                    />
                                  </div>

                                  <div className="flex-1 min-w-0">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <span className="text-[14px] font-extrabold text-white group-hover:text-[#4BB5FF] transition-colors truncate">
                                        {user.nickname}
                                      </span>
                                      {user.isCurrentSession && (
                                        <span className="px-1.5 py-[1px] rounded-[3px] bg-[#0095FF]/20 border border-[#0095FF]/40 text-[#4BB5FF] text-[9.5px] font-extrabold uppercase">
                                          CURRENT
                                        </span>
                                      )}
                                      {user.isCloudSynced && (
                                        <span className="px-1.5 py-[1px] rounded-[3px] bg-[#0FAF59]/18 border border-[#0FAF59]/45 text-[#2CE07F] text-[9.5px] font-extrabold uppercase inline-flex items-center gap-0.5">
                                          <Cloud className="w-2.5 h-2.5" />
                                          <span>CLOUD</span>
                                        </span>
                                      )}
                                      {user.vipIndicatorsEnabled && (
                                        <span className="px-1.5 py-[1px] rounded-[3px] bg-[#211836] border border-[#6E34BC]/70 text-[#D8B8FF] text-[9.5px] font-extrabold">
                                          VIP ON
                                        </span>
                                      )}
                                      {isLocked && (
                                        <span className="px-1.5 py-[1px] rounded-[3px] bg-[#FF8A00]/18 border border-[#FF8A00]/45 text-[#FFC470] text-[9.5px] font-extrabold">
                                          LOCKED
                                        </span>
                                      )}
                                      {user.isClosed && (
                                        <span className="px-1.5 py-[1px] rounded-[3px] bg-[#EC5543]/20 border border-[#EC5543]/50 text-[#FF7A70] text-[9.5px] font-extrabold">
                                          CLOSED
                                        </span>
                                      )}
                                      {activeReminder && (
                                        <span className="px-1.5 py-[1px] rounded-[3px] bg-[#0095FF]/15 border border-[#0095FF]/40 text-[#4BB5FF] text-[9.5px] font-mono-num font-bold">
                                          MSG {formatCountdownMs(activeReminder.expiresAtMs - utcNowMs)}
                                        </span>
                                      )}
                                    </div>
                                    <div className="text-[12px] font-semibold text-[#9BA3BC] truncate mt-0.5">
                                      {user.email}{' '}
                                      <span className="text-[#6F7894]">
                                        • {user.isClosed ? 'Closed' : user.lastSeenLabel}
                                      </span>
                                    </div>
                                  </div>
                                </div>

                                {/* Right Side: Contextual Quick Stat + Single Manage Button */}
                                <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 sm:pl-3 sm:border-l sm:border-[#2C3348]">
                                  {usersSubTab === 'balance' || usersSubTab === 'details' ? (
                                    <div className="text-left sm:text-right">
                                      <div className="text-[10px] font-bold text-[#7D859F] uppercase">
                                        Live Balance
                                      </div>
                                      <div className="text-[13px] font-extrabold font-mono-num text-[#2CE07F]">
                                        {uCurSymbol}
                                        {user.liveBalance.toLocaleString('en-US', {
                                          minimumFractionDigits: 2,
                                          maximumFractionDigits: 2,
                                        })}
                                      </div>
                                    </div>
                                  ) : usersSubTab === 'vip' ? (
                                    <div className="text-left sm:text-right">
                                      <div className="text-[10px] font-bold text-[#7D859F] uppercase">
                                        VIP Status
                                      </div>
                                      <div
                                        className={`text-[12.5px] font-extrabold ${
                                          user.vipIndicatorsEnabled
                                            ? 'text-[#2CE07F]'
                                            : 'text-[#8E96B0]'
                                        }`}
                                      >
                                        {user.vipIndicatorsEnabled ? 'Enabled' : 'Disabled'}
                                      </div>
                                    </div>
                                  ) : usersSubTab === 'lock' ? (
                                    <div className="text-left sm:text-right">
                                      <div className="text-[10px] font-bold text-[#7D859F] uppercase">
                                        Lock Status
                                      </div>
                                      <div
                                        className={`text-[12.5px] font-extrabold ${
                                          isLocked ? 'text-[#FFC470]' : 'text-[#2CE07F]'
                                        }`}
                                      >
                                        {isLocked ? 'Locked' : 'Unlocked'}
                                      </div>
                                    </div>
                                  ) : (
                                    <div className="text-left sm:text-right">
                                      <div className="text-[10px] font-bold text-[#7D859F] uppercase">
                                        Account Status
                                      </div>
                                      <div
                                        className={`text-[12.5px] font-extrabold ${
                                          user.isClosed ? 'text-[#FF7A70]' : 'text-[#2CE07F]'
                                        }`}
                                      >
                                        {user.isClosed ? 'Closed' : 'Active'}
                                      </div>
                                    </div>
                                  )}

                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleManageClick();
                                    }}
                                    className={`h-[34px] px-4 rounded-[6px] border text-[12px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0 ${manageBtnTone}`}
                                  >
                                    <span>Manage</span>
                                    {usersSubTab === 'details' &&
                                      (isExpanded ? (
                                        <ChevronUp className="w-3.5 h-3.5" />
                                      ) : (
                                        <ChevronDown className="w-3.5 h-3.5" />
                                      ))}
                                  </button>
                                </div>
                              </div>

                              {/* Expanded Full Details (only in All User Details tab) */}
                              {isExpanded && (
                                <div className="px-4 pb-4 pt-3 border-t border-[#2A3044] bg-[#161925] flex flex-col gap-3">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="px-2 py-1 rounded-[4px] bg-[#1E2333] border border-[#2E354B] text-[#AEB6CC] text-[10.5px] font-mono-num font-bold">
                                      UID: {user.uid}
                                    </span>
                                    <span
                                      className={`px-2 py-1 rounded-[4px] text-[10.5px] font-extrabold border ${
                                        user.vipIndicatorsEnabled
                                          ? 'bg-[#0FAF59]/15 border-[#0FAF59]/40 text-[#2CE07F]'
                                          : 'bg-[#1E2333] border-[#2E354B] text-[#7D859F]'
                                      }`}
                                    >
                                      VIP Indicators: {user.vipIndicatorsEnabled ? 'ON' : 'OFF'}
                                    </span>
                                    {isLocked && (
                                      <span className="px-2 py-1 rounded-[4px] bg-[#FF8A00]/18 border border-[#FF8A00]/45 text-[#FFC470] text-[10.5px] font-bold font-mono-num">
                                        Lock Timer:{' '}
                                        {lockRemMs !== null
                                          ? formatCountdownMs(lockRemMs)
                                          : 'Until Unlocked'}
                                      </span>
                                    )}
                                  </div>

                                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-[12px]">
                                    <div className="px-3 py-2 rounded-[6px] bg-[#1E2333] border border-[#2A3044]">
                                      <div className="text-[10px] font-bold text-[#7D859F] uppercase">
                                        Live Balance
                                      </div>
                                      <div className="text-[13.5px] font-extrabold font-mono-num text-[#2CE07F] mt-0.5">
                                        {uCurSymbol}
                                        {user.liveBalance.toLocaleString('en-US', {
                                          minimumFractionDigits: 2,
                                          maximumFractionDigits: 2,
                                        })}
                                      </div>
                                    </div>

                                    <div className="px-3 py-2 rounded-[6px] bg-[#1E2333] border border-[#2A3044]">
                                      <div className="text-[10px] font-bold text-[#7D859F] uppercase">
                                        Demo Balance
                                      </div>
                                      <div className="text-[13.5px] font-extrabold font-mono-num text-[#F5A623] mt-0.5">
                                        {uCurSymbol}
                                        {user.demoBalance.toLocaleString('en-US', {
                                          minimumFractionDigits: 2,
                                          maximumFractionDigits: 2,
                                        })}
                                      </div>
                                    </div>

                                    <div className="px-3 py-2 rounded-[6px] bg-[#1E2333] border border-[#2A3044]">
                                      <div className="text-[10px] font-bold text-[#7D859F] uppercase">
                                        Full Name
                                      </div>
                                      <div className="font-bold text-white truncate mt-0.5">
                                        {`${user.firstName} ${user.lastName}`.trim() || 'Not set'}
                                      </div>
                                    </div>

                                    <div className="px-3 py-2 rounded-[6px] bg-[#1E2333] border border-[#2A3044]">
                                      <div className="text-[10px] font-bold text-[#7D859F] uppercase">
                                        Country
                                      </div>
                                      <div className="font-bold text-white truncate mt-0.5">
                                        {user.country || 'Not set'}
                                      </div>
                                    </div>

                                    <div className="px-3 py-2 rounded-[6px] bg-[#1E2333] border border-[#2A3044]">
                                      <div className="text-[10px] font-bold text-[#7D859F] uppercase">
                                        Birth Date
                                      </div>
                                      <div className="font-mono-num font-bold text-[#CFD5E6] truncate mt-0.5">
                                        {user.dob || 'Not set'}
                                      </div>
                                    </div>

                                    <div className="px-3 py-2 rounded-[6px] bg-[#1E2333] border border-[#2A3044]">
                                      <div className="text-[10px] font-bold text-[#7D859F] uppercase">
                                        Address / License
                                      </div>
                                      <div className="font-semibold text-[#CFD5E6] truncate mt-0.5">
                                        {user.address || user.licenseKey || 'Standard'}
                                      </div>
                                    </div>
                                  </div>

                                  {user.isClosed && (
                                    <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-[6px] bg-[#DE4A3F]/12 border border-[#EC5543]/35 text-[11.5px] text-[#FF8C82]">
                                      <span>
                                        <strong>Closed Reason:</strong> {user.closedReason}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => onPreviewClosedUser(user)}
                                        className="px-2.5 py-1 rounded-[4px] bg-[#EC5543] hover:bg-[#F56554] text-white text-[10.5px] font-extrabold cursor-pointer"
                                      >
                                        Preview Login Block
                                      </button>
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          );
        })()}
      </AnimatePresence>

      {/* ====================================================================
          4 PER-USER CONTROL MODALS (SMOOTH ANIMATED)
          ==================================================================== */}
      <AnimatePresence>
        {controlModal && selectedModalUser && (
          <div
            className="fixed inset-0 z-[120] bg-black/70 backdrop-blur-[2px] flex items-center justify-center p-4"
            onClick={() => setControlModal(null)}
          >
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 6 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[460px] rounded-[8px] bg-[#1F2433] border border-[#323A52] shadow-[0_24px_64px_rgba(0,0,0,0.85)] overflow-hidden text-white"
            >
              {/* Modal Header */}
              <div className="px-5 py-4 bg-[#181C29] border-b border-[#2C3348] flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[14px] font-extrabold text-white truncate">
                    {controlModal.type === 'message'
                      ? isBn
                        ? 'রিমাইন্ডার / আপডেট মেসেজ পাঠান'
                        : 'Send Reminder / Update Message'
                      : controlModal.type === 'lock'
                      ? isBn
                        ? 'ইউজার অ্যাকাউন্ট লক কন্ট্রোল'
                        : 'Account Lock Control'
                      : controlModal.type === 'vip'
                      ? isBn
                        ? 'ভিআইপি ইন্ডিকেটর এক্সেস কন্ট্রোল'
                        : 'VIP Indicators Access'
                      : controlModal.type === 'balance'
                      ? isBn
                        ? 'লাইভ ব্যালেন্স কন্ট্রোল'
                        : 'Edit Live Balance'
                      : isBn
                      ? 'অ্যাকাউন্ট ক্লোজ / রিঅ্যাক্টিভ'
                      : 'Close / Reactivate Account'}
                  </div>
                  <div className="text-[11px] font-semibold text-[#8E96B0] truncate mt-0.5">
                    {selectedModalUser.nickname} • {selectedModalUser.email} (UID:{' '}
                    {selectedModalUser.uid})
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setControlModal(null)}
                  className="text-[#8E96B0] hover:text-white p-1 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* MODAL 1: SEND REMINDER / UPDATE MESSAGE */}
              {controlModal.type === 'message' && (
                <form onSubmit={handleSendMessageSubmit} className="p-5 flex flex-col gap-3.5">
                  <div>
                    <label className="block text-[11px] font-bold text-[#9BA3BC] mb-1">
                      Message Title
                    </label>
                    <input
                      type="text"
                      value={msgTitle}
                      onChange={(e) => setMsgTitle(e.target.value)}
                      placeholder="Important Update..."
                      className="w-full h-[38px] px-3 rounded-[5px] bg-[#141824] border border-[#323A52] focus:border-[#0095FF] text-[13px] font-semibold text-white focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-[#9BA3BC] mb-1">
                      Message Text
                    </label>
                    <textarea
                      rows={3}
                      value={msgBody}
                      onChange={(e) => setMsgBody(e.target.value)}
                      placeholder="Write the reminder or update message to display in the center of this user's screen..."
                      className="w-full p-3 rounded-[5px] bg-[#141824] border border-[#323A52] focus:border-[#0095FF] text-[12.5px] font-medium text-white focus:outline-none resize-none"
                      required
                    />
                  </div>

                  {/* Icon / Custom Image Picker */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-[11px] font-bold text-[#9BA3BC]">
                        Icon / Image
                      </label>
                      <button
                        type="button"
                        onClick={() => msgImageInputRef.current?.click()}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0095FF] hover:text-[#3DB1FF] cursor-pointer"
                      >
                        <ImagePlus className="w-3.5 h-3.5" />
                        <span>Upload Image</span>
                      </button>
                      <input
                        ref={msgImageInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleMsgImageUpload}
                        className="hidden"
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {PRESET_MESSAGE_ICONS.map((ic) => (
                        <button
                          key={ic.id}
                          type="button"
                          onClick={() => setMsgIconSrc(ic.src)}
                          title={ic.label}
                          className={`w-[38px] h-[38px] rounded-[6px] bg-[#141824] border flex items-center justify-center cursor-pointer transition-all ${
                            msgIconSrc === ic.src
                              ? 'border-[#0095FF] ring-1 ring-[#0095FF]'
                              : 'border-[#2E354B] hover:border-[#495374]'
                          }`}
                        >
                          <img src={ic.src} alt={ic.label} className="w-5 h-5 object-contain" />
                        </button>
                      ))}
                      {!PRESET_MESSAGE_ICONS.some((p) => p.src === msgIconSrc) && (
                        <div className="w-[38px] h-[38px] rounded-[6px] bg-[#141824] border border-[#0095FF] flex items-center justify-center overflow-hidden">
                          <img src={msgIconSrc} alt="Custom" className="w-full h-full object-cover" />
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Exact Display Duration */}
                  <div>
                    <label className="block text-[11px] font-bold text-[#9BA3BC] mb-1.5">
                      Display Duration (Auto-hides after exact time)
                    </label>
                    <div className="flex flex-wrap gap-1.5 mb-2">
                      {(
                        [
                          ['10', 'sec', '10s'],
                          ['30', 'sec', '30s'],
                          ['1', 'min', '1m'],
                          ['5', 'min', '5m'],
                          ['1', 'hr', '1h'],
                        ] as const
                      ).map(([val, unit, label]) => (
                        <button
                          key={label}
                          type="button"
                          onClick={() => {
                            setMsgDurationValue(val);
                            setMsgDurationUnit(unit);
                          }}
                          className={`px-2.5 py-1 rounded-[4px] text-[11px] font-bold cursor-pointer ${
                            msgDurationValue === val && msgDurationUnit === unit
                              ? 'bg-[#0095FF] text-white'
                              : 'bg-[#141824] border border-[#2E354B] text-[#9BA3BC] hover:text-white'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="number"
                        min={1}
                        max={9999}
                        value={msgDurationValue}
                        onChange={(e) => setMsgDurationValue(e.target.value)}
                        className="w-[100px] h-[36px] px-3 rounded-[5px] bg-[#141824] border border-[#323A52] text-[13px] font-mono-num font-bold text-white focus:outline-none"
                      />
                      <select
                        value={msgDurationUnit}
                        onChange={(e) =>
                          setMsgDurationUnit(e.target.value as 'sec' | 'min' | 'hr')
                        }
                        className="flex-1 h-[36px] px-3 rounded-[5px] bg-[#141824] border border-[#323A52] text-[12.5px] font-bold text-white focus:outline-none cursor-pointer"
                      >
                        <option value="sec" className="bg-[#1B1F2C]">Seconds</option>
                        <option value="min" className="bg-[#1B1F2C]">Minutes</option>
                        <option value="hr" className="bg-[#1B1F2C]">Hours</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    {selectedModalUser.reminderMessage && (
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateUser(selectedModalUser.id, (u) => ({
                            ...u,
                            reminderMessage: null,
                          }));
                          setControlModal(null);
                        }}
                        className="h-[38px] px-3.5 rounded-[6px] bg-[#2E181B] hover:bg-[#3C1E22] border border-[#EC5543]/50 text-[#FF8C82] text-[12px] font-bold cursor-pointer"
                      >
                        Clear Active
                      </button>
                    )}
                    <button
                      type="submit"
                      className="flex-1 h-[38px] px-4 rounded-[6px] bg-[#0095FF] hover:bg-[#1AA1FF] text-white text-[13px] font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Send to User Screen</span>
                    </button>
                  </div>
                </form>
              )}

              {/* MODAL 2: LOCK ACCOUNT */}
              {controlModal.type === 'lock' && (
                <form onSubmit={handleLockSubmit} className="p-5 flex flex-col gap-3.5">
                  <div>
                    <label className="block text-[11px] font-bold text-[#9BA3BC] mb-1">
                      Lock Banner Title
                    </label>
                    <input
                      type="text"
                      value={lockTitle}
                      onChange={(e) => setLockTitle(e.target.value)}
                      className="w-full h-[38px] px-3 rounded-[5px] bg-[#141824] border border-[#323A52] focus:border-[#0095FF] text-[13px] font-semibold text-white focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-[#9BA3BC] mb-1">
                      Lock Explanation Shown to User
                    </label>
                    <textarea
                      rows={3}
                      value={lockReason}
                      onChange={(e) => setLockReason(e.target.value)}
                      className="w-full p-3 rounded-[5px] bg-[#141824] border border-[#323A52] focus:border-[#0095FF] text-[12.5px] font-medium text-white focus:outline-none resize-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-[#9BA3BC] mb-1.5">
                      Lock Duration
                    </label>
                    <div className="flex flex-wrap gap-1.5 mb-2">
                      {(
                        [
                          ['30', 'sec', '30s'],
                          ['5', 'min', '5m'],
                          ['30', 'min', '30m'],
                          ['1', 'hr', '1h'],
                          ['1', 'day', '24h'],
                          ['0', 'forever', 'Until Unlocked'],
                        ] as const
                      ).map(([val, unit, label]) => (
                        <button
                          key={label}
                          type="button"
                          onClick={() => {
                            setLockDurationValue(val);
                            setLockDurationUnit(unit);
                          }}
                          className={`px-2.5 py-1 rounded-[4px] text-[11px] font-bold cursor-pointer ${
                            lockDurationUnit === unit &&
                            (unit === 'forever' || lockDurationValue === val)
                              ? 'bg-[#FF8A00] text-white'
                              : 'bg-[#141824] border border-[#2E354B] text-[#9BA3BC] hover:text-white'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>

                    {lockDurationUnit !== 'forever' && (
                      <div className="flex gap-2">
                        <input
                          type="number"
                          min={1}
                          max={9999}
                          value={lockDurationValue}
                          onChange={(e) => setLockDurationValue(e.target.value)}
                          className="w-[100px] h-[36px] px-3 rounded-[5px] bg-[#141824] border border-[#323A52] text-[13px] font-mono-num font-bold text-white focus:outline-none"
                        />
                        <select
                          value={lockDurationUnit}
                          onChange={(e) =>
                            setLockDurationUnit(
                              e.target.value as 'sec' | 'min' | 'hr' | 'day' | 'forever'
                            )
                          }
                          className="flex-1 h-[36px] px-3 rounded-[5px] bg-[#141824] border border-[#323A52] text-[12.5px] font-bold text-white focus:outline-none cursor-pointer"
                        >
                          <option value="sec" className="bg-[#1B1F2C]">Seconds</option>
                          <option value="min" className="bg-[#1B1F2C]">Minutes</option>
                          <option value="hr" className="bg-[#1B1F2C]">Hours</option>
                          <option value="day" className="bg-[#1B1F2C]">Days</option>
                          <option value="forever" className="bg-[#1B1F2C]">Until Admin Unlock</option>
                        </select>
                      </div>
                    )}
                  </div>

                  <div className="px-3 py-2 rounded-[5px] bg-[#141824] border border-[#2B3349] text-[11px] text-[#9BA3BC]">
                    Contact Support Redirect included on lock screen:{' '}
                    <span className="text-[#4BB5FF] font-semibold">{VIP_TELEGRAM_SUPPORT_URL}</span>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    {selectedModalUser.lockState?.locked && (
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateUser(selectedModalUser.id, (u) => ({
                            ...u,
                            lockState: null,
                          }));
                          setControlModal(null);
                        }}
                        className="h-[38px] px-4 rounded-[6px] bg-[#0FAF59] hover:bg-[#13C264] text-white text-[12.5px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Unlock className="w-3.5 h-3.5" />
                        <span>Unlock Now</span>
                      </button>
                    )}
                    <button
                      type="submit"
                      className="flex-1 h-[38px] px-4 rounded-[6px] bg-[#FF8A00] hover:bg-[#FF9D29] text-white text-[13px] font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span>Lock Account</span>
                    </button>
                  </div>
                </form>
              )}

              {/* MODAL 3: VIP INDICATORS ACCESS TOGGLE (PER-USER ONLY, NO LICENSE REQUIRED WHEN ON) */}
              {controlModal.type === 'vip' && (
                <form onSubmit={handleVipToggleSave} className="p-5 flex flex-col gap-4">
                  <p className="text-[12px] text-[#9BA3BC] leading-relaxed">
                    {isBn ? (
                      <>
                        শুধুমাত্র <strong className="text-white">{selectedModalUser.nickname}</strong>-এর
                        জন্য VIP Indicators এক্সেস চালু বা বন্ধ করুন। ON করলে কোনো লাইসেন্স ছাড়াই
                        ইউজার সাথে সাথে VIP Indicators ব্যবহার করতে পারবে।
                      </>
                    ) : (
                      <>
                        Turn VIP Indicators access ON or OFF exclusively for{' '}
                        <strong className="text-white">{selectedModalUser.nickname}</strong>. When
                        turned ON, the user gets instant access without needing a license key.
                      </>
                    )}
                  </p>

                  {/* Cloud Sync Status */}
                  <div
                    className={`px-3 py-2.5 rounded-[6px] border flex items-center justify-between gap-2 text-[11px] ${
                      isCloudAdminConnected
                        ? 'bg-[#0FAF59]/10 border-[#0FAF59]/35 text-[#2CE07F]'
                        : 'bg-[#F5A623]/10 border-[#F5A623]/35 text-[#FFC470]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {isCloudAdminConnected ? (
                        <Cloud className="w-3.5 h-3.5 shrink-0" />
                      ) : (
                        <CloudOff className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span className="font-semibold leading-snug">
                        {isCloudAdminConnected
                          ? isBn
                            ? 'ক্লাউড সিঙ্ক চালু — অন্য ডিভাইস/IP-তেও সাথে সাথে ON/OFF হবে।'
                            : 'Cloud Sync active — updates immediately across devices & IPs.'
                          : isBn
                          ? 'অন্য ডিভাইস/IP-তে পাঠাতে Google Admin কানেক্ট করুন (লোকাল সেশনে সাথে সাথে কাজ করবে)।'
                          : 'Connect Google Admin to sync across devices & IPs (updates local session instantly).'}
                      </span>
                    </div>
                    {!isCloudAdminConnected && onConnectCloudAdmin && (
                      <button
                        type="button"
                        onClick={() => void handleCloudConnectClick()}
                        disabled={connectingCloud}
                        className="shrink-0 px-2.5 py-1 rounded-[4px] bg-[#F5A623] hover:bg-[#FFB53D] text-[#151824] font-extrabold text-[10.5px] cursor-pointer"
                      >
                        {connectingCloud ? '...' : isBn ? 'কানেক্ট' : 'Connect'}
                      </button>
                    )}
                  </div>

                  {/* Single Switch: VIP Indicators */}
                  <button
                    type="button"
                    onClick={() => {
                      setVipIndDraft((v) => !v);
                      setVipFeedback(null);
                    }}
                    className="w-full p-3.5 rounded-[7px] bg-[#141824] border border-[#2E354B] hover:border-[#495374] flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="flex items-center gap-3 text-left">
                      <img
                        src="/assets/icons/icon_tool_indicators.png"
                        alt="VIP Indicators"
                        className="w-5 h-5 object-contain"
                      />
                      <div>
                        <div className="text-[13px] font-bold text-white">VIP Indicators</div>
                        <div className="text-[11px] text-[#8E96B0]">
                          {isBn
                            ? 'ক্যান্ডেলস্টিক সিগন্যাল ইন্ডিকেটর ও প্যানেল এক্সেস'
                            : 'Allow candlestick signal indicator & panel access'}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`px-3 py-1 rounded-[5px] text-[11px] font-extrabold ${
                        vipIndDraft
                          ? 'bg-[#0FAF59] text-white'
                          : 'bg-[#2B3040] text-[#8E96B0]'
                      }`}
                    >
                      {vipIndDraft ? 'ON' : 'OFF'}
                    </span>
                  </button>

                  {vipFeedback && (
                    <div
                      className={`px-3 py-2 rounded-[6px] border text-[11.5px] font-semibold ${
                        vipFeedback.ok
                          ? 'bg-[#0FAF59]/12 border-[#0FAF59]/40 text-[#2CE07F]'
                          : 'bg-[#DE4A3F]/15 border-[#EC5543]/45 text-[#FF8C82]'
                      }`}
                    >
                      {vipFeedback.msg}
                    </div>
                  )}

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setVipIndDraft((v) => !v);
                        setVipFeedback(null);
                      }}
                      className="h-[38px] px-3.5 rounded-[6px] bg-[#2B3040] hover:bg-[#353C54] text-[#D6DBE8] text-[12px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Power className="w-3.5 h-3.5" />
                      <span>
                        {vipIndDraft
                          ? isBn
                            ? 'বন্ধ করুন (OFF)'
                            : 'Turn OFF'
                          : isBn
                          ? 'চালু করুন (ON)'
                          : 'Turn ON'}
                      </span>
                    </button>
                    <button
                      type="submit"
                      disabled={vipSaving}
                      className="flex-1 h-[38px] px-4 rounded-[6px] bg-[#0FAF59] hover:bg-[#13C264] disabled:opacity-60 text-white text-[13px] font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Check className="w-4 h-4" />
                      <span>
                        {vipSaving
                          ? isBn
                            ? 'সেভ হচ্ছে...'
                            : 'Saving...'
                          : isBn
                          ? 'VIP Indicators সেভ করুন'
                          : 'Save VIP Indicators'}
                      </span>
                    </button>
                  </div>
                </form>
              )}

              {/* MODAL 4: CLOSE / REACTIVATE ACCOUNT */}
              {controlModal.type === 'close' && (
                <div className="p-5 flex flex-col gap-4">
                  <div
                    className={`flex items-start gap-2.5 p-3.5 rounded-[7px] border ${
                      selectedModalUser.isClosed
                        ? 'bg-[#0FAF59]/12 border-[#0FAF59]/40 text-[#2CE07F]'
                        : 'bg-[#DE4A3F]/15 border-[#EC5543]/45 text-[#FF8C82]'
                    }`}
                  >
                    <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                    <div className="text-[12px] font-semibold leading-snug">
                      {selectedModalUser.isClosed
                        ? 'This account is currently CLOSED. Reactivate it to restore login and trading access.'
                        : 'Closing this account blocks the user from entering or logging into the platform until an admin reactivates it.'}
                    </div>
                  </div>

                  {!selectedModalUser.isClosed && (
                    <div>
                      <label className="block text-[11px] font-bold text-[#9BA3BC] mb-1">
                        Closure Reason (Shown in Red on Login Screen)
                      </label>
                      <textarea
                        rows={3}
                        value={closeReasonDraft}
                        onChange={(e) => setCloseReasonDraft(e.target.value)}
                        className="w-full p-3 rounded-[5px] bg-[#141824] border border-[#323A52] focus:border-[#EC5543] text-[12.5px] font-medium text-white focus:outline-none resize-none"
                      />
                    </div>
                  )}

                  <div className="px-3 py-2 rounded-[5px] bg-[#141824] border border-[#2B3349] text-[11px] text-[#9BA3BC]">
                    Login Page Support Contact:{' '}
                    <span className="text-[#4BB5FF] font-semibold">
                      {VIP_OFFICIAL_SUPPORT_EMAIL}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setControlModal(null)}
                      className="h-[38px] px-4 rounded-[6px] bg-[#2B3040] hover:bg-[#353C54] text-[#D6DBE8] text-[12.5px] font-bold cursor-pointer"
                    >
                      Cancel
                    </button>
                    {selectedModalUser.isClosed ? (
                      <button
                        type="button"
                        onClick={() => handleCloseToggle(false)}
                        className="flex-1 h-[38px] px-4 rounded-[6px] bg-[#0FAF59] hover:bg-[#13C264] text-white text-[13px] font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <UserCheck className="w-4 h-4" />
                        <span>Reactivate Account</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleCloseToggle(true)}
                        className="flex-1 h-[38px] px-4 rounded-[6px] bg-[#EC5543] hover:bg-[#F76251] text-white text-[13px] font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <Ban className="w-4 h-4" />
                        <span>Close Account</span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* MODAL 5: EDIT LIVE BALANCE */}
              {controlModal.type === 'balance' && (() => {
                const modalCurSymbol =
                  getCurrencyConfig(selectedModalUser.currency as CurrencyCode).symbol || '$';
                const fmtMoney = (n: number) =>
                  `${modalCurSymbol}${n.toLocaleString('en-US', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}`;
                return (
                  <form onSubmit={handleBalanceSubmit} className="p-5 flex flex-col gap-4">
                    {/* Current & New Preview Row */}
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="p-3 rounded-[6px] bg-[#141824] border border-[#2C3348]">
                        <div className="text-[10px] font-bold text-[#7D859F] uppercase">
                          {isBn ? 'বর্তমান লাইভ ব্যালেন্স' : 'Current Live Balance'}
                        </div>
                        <div className="text-[16px] font-extrabold font-mono-num text-white mt-0.5">
                          {fmtMoney(selectedModalUser.liveBalance)}
                        </div>
                      </div>
                      <div className="p-3 rounded-[6px] bg-[#0FAF59]/10 border border-[#0FAF59]/40">
                        <div className="text-[10px] font-bold text-[#2CE07F] uppercase">
                          {isBn ? 'নতুন লাইভ ব্যালেন্স' : 'New Live Balance'}
                        </div>
                        <div className="text-[16px] font-extrabold font-mono-num text-[#2CE07F] mt-0.5">
                          {fmtMoney(computedPreviewBalance)}
                        </div>
                      </div>
                    </div>

                    {/* Cloud Sync Status */}
                    <div
                      className={`px-3 py-2.5 rounded-[6px] border flex items-center justify-between gap-2 text-[11px] ${
                        isCloudAdminConnected
                          ? 'bg-[#0FAF59]/10 border-[#0FAF59]/35 text-[#2CE07F]'
                          : 'bg-[#F5A623]/10 border-[#F5A623]/35 text-[#FFC470]'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {isCloudAdminConnected ? (
                          <Cloud className="w-3.5 h-3.5 shrink-0" />
                        ) : (
                          <CloudOff className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span className="font-semibold leading-snug">
                          {isCloudAdminConnected
                            ? isBn
                              ? 'ক্লাউড সিঙ্ক চালু — অন্য ডিভাইস বা IP-তেও ইনস্ট্যান্ট আপডেট হবে।'
                              : 'Cloud Sync active — updates immediately across devices & IPs.'
                            : isBn
                            ? 'অন্য ডিভাইস/IP-তে পাঠাতে Google Admin কানেক্ট করুন (লোকাল সেশনে সাথে সাথে কাজ করবে)।'
                            : 'Connect Google Admin to sync across devices & IPs (updates local session instantly).'}
                        </span>
                      </div>
                      {!isCloudAdminConnected && onConnectCloudAdmin && (
                        <button
                          type="button"
                          onClick={() => void handleCloudConnectClick()}
                          disabled={connectingCloud}
                          className="shrink-0 px-2.5 py-1 rounded-[4px] bg-[#F5A623] hover:bg-[#FFB53D] text-[#151824] font-extrabold text-[10.5px] cursor-pointer"
                        >
                          {connectingCloud
                            ? '...'
                            : isBn
                            ? 'কানেক্ট'
                            : 'Connect'}
                        </button>
                      )}
                    </div>

                    {/* Mode Switch: Set / Add / Subtract */}
                    <div className="grid grid-cols-3 gap-1.5 bg-[#141824] p-1 rounded-[6px] border border-[#2C3348]">
                      {(
                        [
                          ['set', isBn ? 'সেট করুন' : 'Set Exact'],
                          ['add', isBn ? 'যোগ (+)' : 'Add (+)'],
                          ['sub', isBn ? 'বিয়োগ (-)' : 'Subtract (-)'],
                        ] as const
                      ).map(([modeKey, label]) => (
                        <button
                          key={modeKey}
                          type="button"
                          onClick={() => {
                            setBalanceMode(modeKey);
                            setBalanceFeedback(null);
                            if (modeKey === 'set') {
                              setBalanceDraft(String(selectedModalUser.liveBalance));
                            } else {
                              setBalanceDraft('500');
                            }
                          }}
                          className={`h-[32px] rounded-[4px] text-[11.5px] font-bold cursor-pointer transition-colors ${
                            balanceMode === modeKey
                              ? 'bg-[#0FAF59] text-white'
                              : 'text-[#9BA3BC] hover:text-white'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>

                    {/* Numeric Input */}
                    <div>
                      <label className="block text-[11px] font-bold text-[#9BA3BC] mb-1">
                        {balanceMode === 'set'
                          ? isBn
                            ? `লাইভ ব্যালেন্স অ্যামাউন্ট (${selectedModalUser.currency})`
                            : `New Live Balance Amount (${selectedModalUser.currency})`
                          : balanceMode === 'add'
                          ? isBn
                            ? `কত যোগ করবেন (${selectedModalUser.currency})`
                            : `Amount to Add (${selectedModalUser.currency})`
                          : isBn
                          ? `কত বিয়োগ করবেন (${selectedModalUser.currency})`
                          : `Amount to Subtract (${selectedModalUser.currency})`}
                      </label>
                      <div className="relative">
                        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[14px] font-extrabold text-[#2CE07F]">
                          {modalCurSymbol}
                        </span>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          max="100000000"
                          value={balanceDraft}
                          onChange={(e) => {
                            setBalanceDraft(e.target.value);
                            setBalanceFeedback(null);
                          }}
                          placeholder="500.00"
                          className="w-full h-[42px] pl-8 pr-3.5 rounded-[5px] bg-[#141824] border border-[#323A52] focus:border-[#0FAF59] text-[15px] font-extrabold font-mono-num text-white focus:outline-none"
                          required
                          autoFocus
                        />
                      </div>

                      {/* Quick Presets */}
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {[0, 100, 500, 1000, 5000, 10000].map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => {
                              setBalanceDraft(String(preset));
                              setBalanceFeedback(null);
                            }}
                            className={`px-2.5 py-1 rounded-[4px] border text-[11px] font-mono-num font-bold cursor-pointer transition-colors ${
                              Number(balanceDraft) === preset
                                ? 'bg-[#0FAF59]/20 border-[#0FAF59] text-[#2CE07F]'
                                : 'bg-[#141824] border-[#2E354B] text-[#AEB6CC] hover:text-white'
                            }`}
                          >
                            {modalCurSymbol}
                            {preset.toLocaleString('en-US')}
                          </button>
                        ))}
                      </div>
                    </div>

                    {balanceFeedback && (
                      <div
                        className={`px-3 py-2 rounded-[5px] border text-[11.5px] font-bold flex items-center gap-2 ${
                          balanceFeedback.ok
                            ? 'bg-[#0FAF59]/15 border-[#0FAF59]/45 text-[#2CE07F]'
                            : 'bg-[#DE4A3F]/15 border-[#EC5543]/45 text-[#FF8C82]'
                        }`}
                      >
                        {balanceFeedback.ok ? (
                          <Check className="w-3.5 h-3.5 shrink-0" />
                        ) : (
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span>{balanceFeedback.msg}</span>
                      </div>
                    )}

                    <div className="text-[11px] text-[#8E96B0] leading-snug">
                      {isBn
                        ? 'সেভ করলেই এই ব্যালেন্স ইউজারের লাইভ অ্যাকাউন্টে যোগ হবে। ওই ব্যালেন্স দিয়ে করা প্রতিটি ট্রেড লিডারবোর্ড, ট্রেড হিস্ট্রি এবং অ্যানালিটিক পেজে রিয়েল ট্রেডের মতো দেখাবে।'
                        : 'Once saved, this balance immediately appears in the user’s Live account. Trades placed with it show in Leaderboard, Trade History, and Analytics like real trades.'}
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setControlModal(null)}
                        className="h-[38px] px-4 rounded-[6px] bg-[#2B3040] hover:bg-[#353C54] text-[#D6DBE8] text-[12.5px] font-bold cursor-pointer"
                      >
                        {isBn ? 'বাতিল' : 'Cancel'}
                      </button>
                      <button
                        type="submit"
                        disabled={balanceSaving}
                        className="flex-1 h-[38px] px-4 rounded-[6px] bg-[#0FAF59] hover:bg-[#13C264] disabled:opacity-60 text-white text-[13px] font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <Wallet className="w-4 h-4" />
                        <span>
                          {balanceSaving
                            ? isBn
                              ? 'সেভ হচ্ছে...'
                              : 'Saving...'
                            : isBn
                            ? 'ব্যালেন্স সেভ করুন'
                            : 'Save Balance'}
                        </span>
                      </button>
                    </div>
                  </form>
                );
              })()}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Payment Policy Fullscreen Admin Workspace */}
      <PaymentPolicyOverlay
        open={paymentPolicyOpen}
        initialTab={paymentPolicyTab}
        policy={paymentPolicy}
        serverStatus={binanceServerStatus}
        isSuperAdmin={isSuperAdmin}
        loading={paymentPolicyLoading}
        onRefresh={handleRefreshPaymentPolicy}
        onClose={() => setPaymentPolicyOpen(false)}
      />

      {/* Live Member Support / Request Center Fullscreen Admin Workspace */}
      <MemberSupportOverlay
        open={memberSupportOpen}
        onClose={() => setMemberSupportOpen(false)}
      />

      {/* Broker Maintenance Fullscreen Admin Control Center */}
      <BrokerMaintenanceOverlay
        open={brokerMaintenanceOpen}
        config={brokerMaintenanceConfig}
        quotaState={brokerQuotaState}
        isCloudAdminConnected={isCloudAdminConnected}
        onClose={() => setBrokerMaintenanceOpen(false)}
      />
    </div>
  );
};
