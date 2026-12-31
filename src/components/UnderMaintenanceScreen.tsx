import React from 'react';
import { motion } from 'motion/react';
import { ArrowLeft, Clock, ExternalLink, RefreshCw, X } from 'lucide-react';

export interface UnderMaintenanceScreenProps {
  headline?: string;
  message?: string;
  subBadge?: string;
  estimatedReturnAtMs?: number;
  remainingMs?: number;
  showSupportLink?: boolean;
  supportUrl?: string;
  supportLabel?: string;
  allowRetryButton?: boolean;
  onRetry?: () => void;
  retrying?: boolean;
  isPreview?: boolean;
  onClosePreview?: () => void;
  contained?: boolean;
  onBack?: () => void;
  backLabel?: string;
}

function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hours > 0) {
    return `${pad(hours)}:${pad(mins)}:${pad(secs)}`;
  }
  return `${pad(mins)}:${pad(secs)}`;
}

/**
 * Full-screen animated Under Maintenance view displayed when either:
 * 1) Firebase Firestore's daily free-tier quota is exhausted, or
 * 2) Admin turns ON Broker Maintenance mode from the Admin Dashboard.
 * Preserves the iconic animated blue power plugs and live yellow electrical wave.
 */
export const UnderMaintenanceScreen: React.FC<UnderMaintenanceScreenProps> = ({
  headline = 'Under maintenance',
  message = 'We will be back as soon as possible.\nPlease check again in a little while.',
  subBadge = '',
  estimatedReturnAtMs = 0,
  remainingMs = 0,
  showSupportLink = false,
  supportUrl = '',
  supportLabel = 'Contact Support',
  allowRetryButton = false,
  onRetry,
  retrying = false,
  isPreview = false,
  onClosePreview,
  contained = false,
  onBack,
  backLabel = 'Back',
}) => {
  const safeBadge = subBadge.trim();
  const safeHeadline = headline.trim() || 'Under maintenance';
  const messageLines = (message || 'We will be back as soon as possible.\nPlease check again in a little while.')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  const showCountdown = estimatedReturnAtMs > 0 && remainingMs > 0;
  const safeSupportUrl =
    showSupportLink && supportUrl && supportUrl.startsWith('https://') ? supportUrl : '';

  return (
    <div
      role="alert"
      aria-live="assertive"
      className={`${
        contained
          ? 'relative flex-1 w-full h-full min-h-[100%]'
          : 'fixed inset-0 z-[99999] h-[100dvh] w-screen'
      } flex flex-col items-center justify-center overflow-hidden bg-[#141E2E] px-4 text-white select-none`}
    >
      {/* Optional Back button when rendered inside a specific page (e.g. Advance Charts) */}
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          className={`${
            contained ? 'absolute' : 'fixed'
          } top-3.5 left-3.5 sm:top-4 sm:left-4 z-[30] h-[38px] px-3.5 rounded-[8px] bg-[#1D2A42]/95 hover:bg-[#0077CC] border border-[#2F476E] hover:border-[#38BDF8] text-[#E4EBF5] hover:text-white text-[12.5px] font-bold inline-flex items-center gap-2 cursor-pointer shadow-lg transition-colors`}
        >
          <ArrowLeft className="w-4 h-4 shrink-0" />
          <span>{backLabel}</span>
        </button>
      )}

      {/* Safe Close button strictly when previewed inside Admin Dashboard */}
      {isPreview && onClosePreview && (
        <button
          type="button"
          onClick={onClosePreview}
          className="fixed top-4 right-4 z-[100001] h-[40px] px-4 rounded-[8px] bg-[#212B42]/95 hover:bg-[#EC5543] border border-[#3B4C70] hover:border-[#EC5543] text-white text-[12.5px] font-bold inline-flex items-center gap-2 cursor-pointer shadow-xl transition-colors"
        >
          <X className="w-4 h-4" />
          <span>Close Preview</span>
        </button>
      )}

      {/* Subtle animated ambient glow behind the plugs */}
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-[62%] h-[320px] w-[560px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#0E74C9]/20 blur-[90px]"
        animate={{
          opacity: [0.35, 0.72, 0.35],
          scale: [0.94, 1.06, 0.94],
        }}
        transition={{
          duration: 3.6,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
      />

      {/* Centered heading, optional badge, subtitle, countdown & actions */}
      <motion.div
        className="relative z-10 mb-[clamp(28px,7vh,76px)] flex flex-col items-center text-center max-w-[780px]"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: 'easeOut' }}
      >
        {safeBadge && (
          <span className="mb-4 inline-flex items-center gap-2 rounded-full bg-[#0E74C9]/20 border border-[#2C9AFF]/45 px-3.5 py-1 text-[11.5px] font-bold uppercase tracking-[0.08em] text-[#8CD0FF]">
            <span className="h-2 w-2 rounded-full bg-[#FFE153] animate-pulse" />
            <span>{safeBadge}</span>
          </span>
        )}

        <h1 className="font-bold tracking-[-0.02em] text-white text-[clamp(34px,6.2vw,68px)] leading-[1.08]">
          {safeHeadline}
        </h1>

        <p className="mt-[clamp(14px,2.2vh,22px)] text-[clamp(14.5px,2vw,22px)] font-normal leading-[1.45] text-[#E4EBF5]">
          {messageLines.map((line, idx) => (
            <React.Fragment key={`${idx}-${line.slice(0, 12)}`}>
              {idx > 0 && <br />}
              {line}
            </React.Fragment>
          ))}
        </p>

        {showCountdown && (
          <div className="mt-5 inline-flex items-center gap-2.5 rounded-[10px] bg-[#0F243D]/90 border border-[#1E6FB8]/55 px-4 py-2 text-[#DCE9F9] shadow-[0_8px_24px_rgba(0,0,0,0.28)]">
            <Clock className="w-4 h-4 text-[#FFE153] shrink-0" />
            <span className="text-[12.5px] font-medium text-[#A9C2DE]">Estimated return in</span>
            <span className="font-mono-num text-[15px] font-extrabold tracking-[0.04em] text-[#FFE153]">
              {formatCountdown(remainingMs)}
            </span>
          </div>
        )}

        {(safeSupportUrl || (allowRetryButton && onRetry)) && (
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            {allowRetryButton && onRetry && (
              <button
                type="button"
                onClick={onRetry}
                disabled={retrying}
                className="h-[40px] px-5 rounded-[8px] bg-[#0F74C7] hover:bg-[#1986E0] disabled:opacity-60 text-white text-[13px] font-bold inline-flex items-center gap-2 cursor-pointer transition-colors shadow-[0_8px_22px_rgba(15,116,199,0.32)]"
              >
                <RefreshCw className={`w-4 h-4 ${retrying ? 'animate-spin' : ''}`} />
                <span>{retrying ? 'Checking...' : 'Check Status'}</span>
              </button>
            )}
            {safeSupportUrl && (
              <a
                href={safeSupportUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="h-[40px] px-5 rounded-[8px] bg-[#1C2D47] hover:bg-[#253B5B] border border-[#2F4E78] text-[#E4EBF5] text-[13px] font-bold inline-flex items-center gap-2 transition-colors"
              >
                <span>{supportLabel || 'Contact Support'}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        )}
      </motion.div>

      {/* Full-width animated blue power plugs connected by live yellow wave */}
      <div className="relative z-10 w-full max-w-[1280px] -mx-4 flex items-center justify-center">
        <svg
          viewBox="0 0 1000 280"
          className="h-auto w-[104vw] max-w-none overflow-visible"
          aria-hidden="true"
        >
          <defs>
            {/* Yellow electrical glow */}
            <filter id="qxWaveGlow" x="-40%" y="-80%" width="180%" height="260%">
              <feGaussianBlur stdDeviation="3.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>

            {/* Soft blue plug halo */}
            <filter id="qxPlugGlow" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="2.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>

            <linearGradient id="qxPlugFillLeft" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#0E385E" />
              <stop offset="50%" stopColor="#0A2B4A" />
              <stop offset="100%" stopColor="#08233D" />
            </linearGradient>

            <linearGradient id="qxPlugFillRight" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#103C64" />
              <stop offset="55%" stopColor="#0B2E4E" />
              <stop offset="100%" stopColor="#08223A" />
            </linearGradient>

            <linearGradient id="qxYellowWave" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#D7B21B" />
              <stop offset="50%" stopColor="#FFE153" />
              <stop offset="100%" stopColor="#D7B21B" />
            </linearGradient>
          </defs>

          {/* Animated Left Male Plug */}
          <motion.g
            filter="url(#qxPlugGlow)"
            animate={{ x: [0, 14, 2, -6, 0] }}
            transition={{
              duration: 4.2,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
          >
            {/* Left incoming cable */}
            <rect
              x="-80"
              y="108"
              width="148"
              height="64"
              fill="#0A2A48"
              stroke="#0F74C7"
              strokeWidth="4.5"
            />
            {/* Plug main rounded body */}
            <path
              d="M 54 90 Q 54 58 88 58 L 234 58 L 234 222 L 88 222 Q 54 222 54 190 Z"
              fill="url(#qxPlugFillLeft)"
              stroke="#0F74C7"
              strokeWidth="4.5"
              strokeLinejoin="round"
            />
            {/* Subtle glossy highlight bar on left body */}
            <path
              d="M 88 70 L 222 70 L 222 92 L 82 92 Q 72 92 72 80 Q 72 70 88 70 Z"
              fill="#1E609A"
              opacity="0.22"
            />
            {/* Vertical flange collar */}
            <rect
              x="234"
              y="32"
              width="52"
              height="216"
              rx="18"
              fill="url(#qxPlugFillLeft)"
              stroke="#0F74C7"
              strokeWidth="4.5"
            />
            {/* Top metallic prong */}
            <path
              d="M 286 78 L 352 78 Q 372 78 372 97 Q 372 116 352 116 L 286 116 Z"
              fill="#2B3E52"
              stroke="#4D647D"
              strokeWidth="3"
              strokeLinejoin="round"
            />
            <line
              x1="292"
              y1="90"
              x2="352"
              y2="90"
              stroke="#6E87A1"
              strokeWidth="3"
              strokeLinecap="round"
              opacity="0.45"
            />
            {/* Bottom metallic prong */}
            <path
              d="M 286 164 L 352 164 Q 372 164 372 183 Q 372 202 352 202 L 286 202 Z"
              fill="#2B3E52"
              stroke="#4D647D"
              strokeWidth="3"
              strokeLinejoin="round"
            />
            <line
              x1="292"
              y1="176"
              x2="352"
              y2="176"
              stroke="#6E87A1"
              strokeWidth="3"
              strokeLinecap="round"
              opacity="0.45"
            />
          </motion.g>

          {/* Animated Right Female Socket Plug */}
          <motion.g
            filter="url(#qxPlugGlow)"
            animate={{ x: [0, -14, -2, 6, 0] }}
            transition={{
              duration: 4.2,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
          >
            {/* Right outgoing cable */}
            <rect
              x="934"
              y="108"
              width="146"
              height="64"
              fill="#0A2A48"
              stroke="#0F74C7"
              strokeWidth="4.5"
            />
            {/* Vertical socket rim */}
            <rect
              x="714"
              y="32"
              width="52"
              height="216"
              rx="18"
              fill="url(#qxPlugFillRight)"
              stroke="#0F74C7"
              strokeWidth="4.5"
            />
            {/* Main socket body */}
            <path
              d="M 766 58 L 912 58 Q 946 58 946 90 L 946 190 Q 946 222 912 222 L 766 222 Z"
              fill="url(#qxPlugFillRight)"
              stroke="#0F74C7"
              strokeWidth="4.5"
              strokeLinejoin="round"
            />
            {/* Diagonal subtle glass sheen matching reference */}
            <path
              d="M 806 62 L 912 62 Q 942 62 942 90 L 942 152 L 856 218 L 770 218 Z"
              fill="#1E609A"
              opacity="0.14"
            />
            {/* Subtle socket inner glow pulse */}
            <motion.rect
              x="718"
              y="72"
              width="10"
              height="136"
              rx="5"
              fill="#1C8DF0"
              animate={{ opacity: [0.18, 0.55, 0.18] }}
              transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
            />
          </motion.g>

          {/* Animated glowing yellow wave cord between plugs */}
          <g filter="url(#qxWaveGlow)">
            {/* Secondary soft echo wave */}
            <motion.path
              fill="none"
              stroke="#FFE45E"
              strokeWidth="2.4"
              strokeLinecap="round"
              opacity="0.32"
              animate={{
                d: [
                  'M 382 146 C 446 106, 514 188, 608 144 C 646 126, 682 132, 706 142',
                  'M 382 140 C 446 184, 514 102, 608 148 C 646 164, 682 150, 706 140',
                  'M 382 146 C 446 106, 514 188, 608 144 C 646 126, 682 132, 706 142',
                ],
              }}
              transition={{
                duration: 2.8,
                repeat: Infinity,
                ease: 'easeInOut',
              }}
            />

            {/* Primary crisp yellow wave */}
            <motion.path
              fill="none"
              stroke="url(#qxYellowWave)"
              strokeWidth="4.2"
              strokeLinecap="round"
              animate={{
                d: [
                  'M 378 144 C 452 110, 522 184, 616 142 C 654 126, 684 134, 710 142',
                  'M 378 142 C 452 178, 522 104, 616 148 C 654 162, 684 148, 710 140',
                  'M 378 144 C 452 110, 522 184, 616 142 C 654 126, 684 134, 710 142',
                ],
              }}
              transition={{
                duration: 2.4,
                repeat: Infinity,
                ease: 'easeInOut',
              }}
            />

            {/* Traveling energy spark dot left-to-right */}
            <motion.circle
              r="4.5"
              fill="#FFF2A6"
              animate={{
                cx: [380, 455, 540, 625, 706],
                cy: [143, 128, 156, 138, 141],
                opacity: [0, 1, 0.95, 1, 0],
              }}
              transition={{
                duration: 2.1,
                repeat: Infinity,
                ease: 'easeInOut',
              }}
            />

            {/* Floating micro sparks */}
            <motion.circle
              r="2.4"
              fill="#FFE153"
              animate={{
                cx: [468, 480, 468],
                cy: [118, 96, 118],
                opacity: [0, 0.9, 0],
                scale: [0.6, 1.2, 0.6],
              }}
              transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut', delay: 0.3 }}
            />
            <motion.circle
              r="2"
              fill="#FFE153"
              animate={{
                cx: [604, 618, 604],
                cy: [164, 184, 164],
                opacity: [0, 0.85, 0],
                scale: [0.6, 1.25, 0.6],
              }}
              transition={{ duration: 3.1, repeat: Infinity, ease: 'easeInOut', delay: 0.9 }}
            />
            <motion.circle
              r="1.8"
              fill="#FFF3B0"
              animate={{
                cx: [538, 528, 538],
                cy: [122, 102, 122],
                opacity: [0, 0.8, 0],
                scale: [0.5, 1.15, 0.5],
              }}
              transition={{ duration: 2.9, repeat: Infinity, ease: 'easeInOut', delay: 1.4 }}
            />
          </g>
        </svg>
      </div>
    </div>
  );
};
