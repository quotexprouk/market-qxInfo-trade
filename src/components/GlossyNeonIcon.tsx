import React, { useId } from 'react';

export type GlossyNeonIconVariant =
  | 'advanceCharts'
  | 'vipIndicators'
  | 'demoSignal'
  | 'demoSignalActive'
  | 'demoSignalLocked'
  | 'settingsGear'
  | 'setBalance'
  | 'depositService'
  | 'withdrawalService'
  | 'leaderboardReset'
  | 'chatOwner'
  | 'vipAccess';

interface PaletteSpec {
  core: string;
  edge: string;
  rim: string;
  glow: string;
  stopA: string;
  stopB: string;
  stopC: string;
  specColor: string;
  shadow: string;
}

const PALETTES: Record<GlossyNeonIconVariant, PaletteSpec> = {
  advanceCharts: {
    core: '#061B52',
    edge: '#020718',
    rim: '#1E88FF',
    glow: 'rgba(0, 194, 255, 0.55)',
    stopA: '#0066FF',
    stopB: '#00B8FF',
    stopC: '#6DF4FF',
    specColor: 'rgba(180, 238, 255, 0.9)',
    shadow: '0 6px 18px rgba(0, 118, 255, 0.35)',
  },
  vipIndicators: {
    core: '#042A20',
    edge: '#020A08',
    rim: '#10D981',
    glow: 'rgba(24, 255, 172, 0.52)',
    stopA: '#00A859',
    stopB: '#12E68C',
    stopC: '#8BFFCE',
    specColor: 'rgba(195, 255, 230, 0.88)',
    shadow: '0 6px 18px rgba(15, 200, 118, 0.34)',
  },
  demoSignal: {
    core: '#051D58',
    edge: '#01081C',
    rim: '#22A8FF',
    glow: 'rgba(0, 224, 255, 0.62)',
    stopA: '#0055FF',
    stopB: '#00BFFF',
    stopC: '#7CFFFF',
    specColor: 'rgba(220, 250, 255, 0.95)',
    shadow: '0 6px 18px rgba(0, 168, 255, 0.42)',
  },
  demoSignalActive: {
    core: '#052B24',
    edge: '#010A08',
    rim: '#20F096',
    glow: 'rgba(32, 240, 150, 0.58)',
    stopA: '#00B067',
    stopB: '#26F59F',
    stopC: '#A5FFDA',
    specColor: 'rgba(210, 255, 236, 0.92)',
    shadow: '0 6px 18px rgba(15, 195, 115, 0.38)',
  },
  demoSignalLocked: {
    core: '#192235',
    edge: '#090D16',
    rim: '#51607D',
    glow: 'rgba(120, 140, 180, 0.25)',
    stopA: '#556585',
    stopB: '#8596B8',
    stopC: '#C2CEE6',
    specColor: 'rgba(220, 230, 250, 0.5)',
    shadow: '0 4px 12px rgba(0, 0, 0, 0.35)',
  },
  settingsGear: {
    core: '#061D4F',
    edge: '#020717',
    rim: '#1A8CFF',
    glow: 'rgba(42, 178, 255, 0.52)',
    stopA: '#0059EE',
    stopB: '#12B2FF',
    stopC: '#80EAFF',
    specColor: 'rgba(205, 242, 255, 0.9)',
    shadow: '0 6px 16px rgba(2, 111, 211, 0.36)',
  },
  setBalance: {
    core: '#331D04',
    edge: '#0D0701',
    rim: '#FFA928',
    glow: 'rgba(255, 196, 60, 0.5)',
    stopA: '#E87300',
    stopB: '#FFB31F',
    stopC: '#FFE788',
    specColor: 'rgba(255, 243, 195, 0.9)',
    shadow: '0 6px 16px rgba(245, 158, 11, 0.32)',
  },
  depositService: {
    core: '#041C4F',
    edge: '#020718',
    rim: '#1C9EFF',
    glow: 'rgba(0, 200, 255, 0.54)',
    stopA: '#0062FF',
    stopB: '#00BBFF',
    stopC: '#7DF5FF',
    specColor: 'rgba(205, 246, 255, 0.9)',
    shadow: '0 6px 16px rgba(0, 149, 255, 0.36)',
  },
  withdrawalService: {
    core: '#042A1E',
    edge: '#010A07',
    rim: '#18DC85',
    glow: 'rgba(44, 240, 150, 0.52)',
    stopA: '#009E55',
    stopB: '#19E88D',
    stopC: '#90FFD0',
    specColor: 'rgba(210, 255, 235, 0.9)',
    shadow: '0 6px 16px rgba(15, 175, 89, 0.34)',
  },
  leaderboardReset: {
    core: '#360912',
    edge: '#0E0205',
    rim: '#FF5468',
    glow: 'rgba(255, 92, 112, 0.52)',
    stopA: '#D92646',
    stopB: '#FF5C58',
    stopC: '#FFB09E',
    specColor: 'rgba(255, 215, 215, 0.88)',
    shadow: '0 6px 16px rgba(236, 85, 67, 0.35)',
  },
  chatOwner: {
    core: '#081C54',
    edge: '#020618',
    rim: '#3B95FF',
    glow: 'rgba(66, 178, 255, 0.55)',
    stopA: '#1D5FFF',
    stopB: '#2BB3FF',
    stopC: '#8BF0FF',
    specColor: 'rgba(210, 242, 255, 0.92)',
    shadow: '0 6px 16px rgba(59, 130, 246, 0.38)',
  },
  vipAccess: {
    core: '#240B4B',
    edge: '#080214',
    rim: '#A755FF',
    glow: 'rgba(182, 98, 255, 0.56)',
    stopA: '#7B2BFF',
    stopB: '#B85CFF',
    stopC: '#F0B8FF',
    specColor: 'rgba(242, 218, 255, 0.92)',
    shadow: '0 6px 18px rgba(143, 77, 255, 0.4)',
  },
};

interface GlossyNeonIconProps {
  variant: GlossyNeonIconVariant;
  size?: number;
  className?: string;
}

const WHITE_SQUIRCLE_VARIANTS = new Set<GlossyNeonIconVariant>([
  'setBalance',
  'leaderboardReset',
  'depositService',
  'withdrawalService',
  'chatOwner',
  'vipAccess',
]);

export const GlossyNeonIcon: React.FC<GlossyNeonIconProps> = ({
  variant,
  size = 42,
  className = '',
}) => {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const gradId = `qx-gn-g-${uid}`;
  const gradAltId = `qx-gn-a-${uid}`;
  const rimId = `qx-gn-r-${uid}`;
  const specId = `qx-gn-s-${uid}`;

  if (WHITE_SQUIRCLE_VARIANTS.has(variant)) {
    const renderWhiteSquircleGlyph = () => {
      switch (variant) {
        case 'setBalance':
          return (
            <g>
              {/* Back card peek matching original wallet icon */}
              <path
                d="M27 33L61 21.5C65 20.1 69.2 22.3 70.3 26.3L72 33H27Z"
                fill={`url(#${gradId})`}
                opacity="0.82"
              />
              {/* Main rounded wallet body */}
              <rect x="18" y="31" width="60" height="47" rx="11.5" fill={`url(#${gradId})`} />
              {/* Wallet side clasp + dot */}
              <rect x="57" y="45" width="26" height="19" rx="7.5" fill="#FFFFFF" />
              <rect x="60.5" y="48.5" width="21" height="12" rx="5.5" fill={`url(#${gradId})`} />
              <circle cx="67.5" cy="54.5" r="3.1" fill="#FFFFFF" />
            </g>
          );
        case 'leaderboardReset':
          return (
            <g>
              {/* Bold rounded circular reset arrow */}
              <path
                d="M73.5 52C73.5 65.25 62.75 76 49.5 76C36.25 76 25.5 65.25 25.5 52C25.5 38.75 36.25 28 49.5 28C59 28 67.2 33.4 71.1 41.3"
                stroke={`url(#${gradId})`}
                strokeWidth="10.2"
                strokeLinecap="round"
                fill="none"
              />
              <path
                d="M73.5 22.5V43H53"
                stroke={`url(#${gradId})`}
                strokeWidth="10.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
            </g>
          );
        case 'depositService':
          return (
            <g>
              {/* Bold rounded down arrow + tray bar */}
              <path
                d="M50 20V59M30 41L50 61L70 41"
                stroke={`url(#${gradId})`}
                strokeWidth="10.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
              <path
                d="M24 76.5H76"
                stroke={`url(#${gradId})`}
                strokeWidth="10.2"
                strokeLinecap="round"
                fill="none"
              />
            </g>
          );
        case 'withdrawalService':
          return (
            <g>
              {/* Bold rounded up arrow + tray bar */}
              <path
                d="M50 60V21M30 39L50 19L70 39"
                stroke={`url(#${gradId})`}
                strokeWidth="10.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
              <path
                d="M24 76.5H76"
                stroke={`url(#${gradId})`}
                strokeWidth="10.2"
                strokeLinecap="round"
                fill="none"
              />
            </g>
          );
        case 'chatOwner':
          return (
            <g>
              {/* Rounded chat bubble with tail + 3 dots */}
              <path
                d="M21 30C21 24.48 25.48 20 31 20H69C74.52 20 79 24.48 79 30V58C79 63.52 74.52 68 69 68H43.5L27 81C24.6 82.85 21 81.15 21 78.1V30Z"
                fill={`url(#${gradId})`}
              />
              <circle cx="37" cy="44" r="4.9" fill="#FFFFFF" />
              <circle cx="50" cy="44" r="4.9" fill="#FFFFFF" />
              <circle cx="63" cy="44" r="4.9" fill="#FFFFFF" />
            </g>
          );
        case 'vipAccess':
          return (
            <g>
              {/* Bold rounded 3-peak crown + center jewel */}
              <path
                d="M20 36L36 49.5L50 24L64 49.5L80 36L74 69C73.4 72.3 70.5 74.8 67.1 74.8H32.9C29.5 74.8 26.6 72.3 26 69L20 36Z"
                fill={`url(#${gradId})`}
                stroke={`url(#${gradId})`}
                strokeWidth="4.5"
                strokeLinejoin="round"
              />
              <circle cx="50" cy="59" r="5.5" fill="#FFFFFF" />
            </g>
          );
        default:
          return null;
      }
    };

    return (
      <svg
        viewBox="0 0 100 100"
        fill="none"
        aria-hidden="true"
        style={{ width: size, height: size }}
        className={`shrink-0 pointer-events-none select-none drop-shadow-[0_2px_8px_rgba(125,0,255,0.22)] ${className}`}
      >
        <defs>
          <linearGradient
            id={gradId}
            x1="12"
            y1="66"
            x2="88"
            y2="26"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#F500FF" />
            <stop offset="50%" stopColor="#7A00FF" />
            <stop offset="100%" stopColor="#00A6FF" />
          </linearGradient>
        </defs>
        {/* Pure white rounded squircle matching uploaded OTC icon & VIP Indicators */}
        <rect
          x="0.75"
          y="0.75"
          width="98.5"
          height="98.5"
          rx="27.25"
          fill="#FFFFFF"
          stroke="rgba(122, 0, 255, 0.1)"
          strokeWidth="1.5"
        />
        {renderWhiteSquircleGlyph()}
      </svg>
    );
  }

  const p = PALETTES[variant];
  const radius = Math.max(7, Math.round(size * 0.27));

  const renderGlyph = () => {
    switch (variant) {
      case 'advanceCharts':
        return (
          <g>
            {/* Past subtle bar */}
            <rect x="8.5" y="18" width="4" height="10" rx="1.3" fill={`url(#${gradId})`} opacity="0.55" />
            <rect x="9.8" y="14.5" width="1.4" height="16" rx="0.7" fill={p.stopB} opacity="0.5" />
            {/* Glowing ahead candle 1 */}
            <g>
              <rect x="17.8" y="10" width="1.6" height="20" rx="0.8" fill={p.stopC} opacity="0.9" />
              <rect x="15.8" y="13.5" width="5.6" height="13.5" rx="1.7" fill={`url(#${gradId})`} />
            </g>
            {/* Glowing ahead candle 2 (oversized bleeding hero candle) */}
            <g>
              <rect x="26.5" y="5" width="1.8" height="24" rx="0.9" fill="#FFFFFF" opacity="0.85" />
              <rect x="24" y="8" width="7" height="18.5" rx="2" fill={`url(#${gradAltId})`} />
            </g>
          </g>
        );
      case 'vipIndicators':
        return (
          <g>
            {/* Oversized radiant BUY arrow */}
            <g>
              <path
                d="M14.5 7.5L22.5 18.5H17.6V28.5H11.4V18.5H6.5L14.5 7.5Z"
                fill={`url(#${gradAltId})`}
              />
            </g>
            {/* Sleek counter SELL arrow */}
            <g>
              <path
                d="M27 29.5L21 20.8H24.6V12.5H29.4V20.8H33L27 29.5Z"
                fill={`url(#${gradId})`}
                opacity="0.85"
              />
            </g>
          </g>
        );
      case 'demoSignal':
      case 'demoSignalActive':
        return (
          <g>
            {/* Iconic oversized glossy lightning bolt inspired by uploaded reference */}
            <path
              d="M24.2 3.5L10.8 20.8H19.4L15.6 33.5L29.6 15.6H20.8L24.2 3.5Z"
              fill={`url(#${gradAltId})`}
            />
          </g>
        );
      case 'demoSignalLocked':
        return (
          <g opacity="0.92">
            <path
              d="M13 17V13.2C13 9.77 15.77 7 19.2 7C22.63 7 25.4 9.77 25.4 13.2V17"
              stroke={`url(#${gradAltId})`}
              strokeWidth="3.2"
              strokeLinecap="round"
              fill="none"
            />
            <rect x="9.5" y="16.2" width="19.4" height="14.6" rx="4" fill={`url(#${gradId})`} />
            <circle cx="19.2" cy="22.8" r="2.2" fill="#0B1120" opacity="0.7" />
            <rect x="18.2" y="23.5" width="2" height="3.8" rx="1" fill="#0B1120" opacity="0.7" />
          </g>
        );
      case 'settingsGear':
        return (
          <g>
            <path
              d="M19 6.5L21.6 6.5L22.3 10.1C23.2 10.4 24 10.9 24.8 11.5L28.2 10.2L29.5 12.5L26.8 15C27 15.9 27 16.9 26.8 17.8L29.5 20.3L28.2 22.6L24.8 21.3C24 21.9 23.2 22.4 22.3 22.7L21.6 26.3H19L18.3 22.7C17.4 22.4 16.6 21.9 15.8 21.3L12.4 22.6L11.1 20.3L13.8 17.8C13.6 16.9 13.6 15.9 13.8 15L11.1 12.5L12.4 10.2L15.8 11.5C16.6 10.9 17.4 10.4 18.3 10.1L19 6.5Z"
              transform="translate(-1.3, 2.5)"
              fill={`url(#${gradAltId})`}
            />
            <circle cx="19" cy="19" r="4.3" fill={p.core} />
            <circle cx="19" cy="19" r="2.2" fill={p.stopC} opacity="0.85" />
          </g>
        );
      default:
        return null;
    }
  };

  return (
    <span
      className={`relative inline-flex items-center justify-center shrink-0 overflow-hidden select-none ${className}`}
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        background: `radial-gradient(circle at 28% 22%, ${p.core} 0%, ${p.edge} 78%)`,
        boxShadow: `${p.shadow}, inset 0 1px 0 rgba(255,255,255,0.45), inset 0 -1.5px 4px ${p.glow}`,
        border: `1.25px solid ${p.rim}`,
      }}
      aria-hidden="true"
    >
      {/* Static neon ambient bloom inside the glass tile */}
      <span
        className="pointer-events-none absolute -inset-1"
        style={{
          opacity: 0.78,
          background: `radial-gradient(circle at 72% 72%, ${p.glow} 0%, transparent 62%)`,
        }}
      />

      {/* Crisp glossy SVG glyph + curved top-left glass specular highlight */}
      <svg
        viewBox="0 0 38 38"
        fill="none"
        className="relative z-10 w-full h-full block"
      >
        <defs>
          <linearGradient id={gradId} x1="6" y1="6" x2="32" y2="34" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={p.stopA} />
            <stop offset="55%" stopColor={p.stopB} />
            <stop offset="100%" stopColor={p.stopC} />
          </linearGradient>
          <linearGradient id={gradAltId} x1="10" y1="4" x2="28" y2="34" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={p.stopA} />
            <stop offset="48%" stopColor={p.stopB} />
            <stop offset="100%" stopColor={p.stopC} />
          </linearGradient>
          <linearGradient id={rimId} x1="0" y1="0" x2="38" y2="38" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={p.specColor} />
            <stop offset="35%" stopColor="rgba(255,255,255,0)" />
            <stop offset="70%" stopColor="rgba(255,255,255,0)" />
            <stop offset="100%" stopColor={p.stopC} stopOpacity="0.6" />
          </linearGradient>
          <linearGradient id={specId} x1="2" y1="2" x2="18" y2="14" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.88" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Inner Fresnel border stroke */}
        <rect
          x="1.2"
          y="1.2"
          width="35.6"
          height="35.6"
          rx="9.5"
          stroke={`url(#${rimId})`}
          strokeWidth="1.2"
        />

        {/* Top-left curved glass highlight (matches uploaded reference sheen) */}
        <path
          d="M4.5 14C4.5 8.2 8.2 4.5 14 4.5H20"
          stroke={`url(#${specId})`}
          strokeWidth="2.1"
          strokeLinecap="round"
          opacity="0.85"
        />

        {renderGlyph()}
      </svg>
    </span>
  );
};
