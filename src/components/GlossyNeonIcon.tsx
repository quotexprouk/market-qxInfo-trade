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
      case 'setBalance':
        return (
          <g>
            <rect x="6.5" y="11" width="25" height="17.5" rx="4.5" fill={`url(#${gradId})`} />
            <path d="M10.5 11.2L24.8 6.8C26.5 6.3 28.2 7.3 28.6 9L29.2 11.2H10.5Z" fill={p.stopC} opacity="0.85" />
            <rect x="21.5" y="16.5" width="11" height="6.8" rx="3" fill={p.stopC} />
            <circle cx="25.2" cy="19.9" r="1.6" fill={p.core} />
          </g>
        );
      case 'depositService':
        return (
          <g>
            <g>
              <path
                d="M15.8 6.8H22.2V16.8H27.2L19 26.2L10.8 16.8H15.8V6.8Z"
                fill={`url(#${gradAltId})`}
              />
            </g>
            <rect x="7.5" y="27.2" width="23" height="4.2" rx="2.1" fill={`url(#${gradId})`} opacity="0.92" />
          </g>
        );
      case 'withdrawalService':
        return (
          <g>
            <g>
              <path
                d="M19 6.8L27.2 16.2H22.2V25.5H15.8V16.2H10.8L19 6.8Z"
                fill={`url(#${gradAltId})`}
              />
            </g>
            <rect x="7.5" y="27.2" width="23" height="4.2" rx="2.1" fill={`url(#${gradId})`} opacity="0.92" />
          </g>
        );
      case 'leaderboardReset':
        return (
          <g>
            <path
              d="M27.6 19.2C27.6 24.05 23.66 28 18.8 28C13.94 28 10 24.05 10 19.2C10 14.35 13.94 10.4 18.8 10.4C21.8 10.4 24.45 11.9 26.05 14.2"
              stroke={`url(#${gradAltId})`}
              strokeWidth="4.2"
              strokeLinecap="round"
              fill="none"
            />
            <path d="M27.8 7.5L28.5 16.2L20.1 14.8L27.8 7.5Z" fill={p.stopC} />
          </g>
        );
      case 'chatOwner':
        return (
          <g>
            <path
              d="M8.5 10.5C8.5 8.57 10.07 7 12 7H26.5C28.43 7 30 8.57 30 10.5V21.5C30 23.43 28.43 25 26.5 25H16.8L10.4 30.8C9.6 31.5 8.5 30.95 8.5 29.85V10.5Z"
              fill={`url(#${gradAltId})`}
            />
            <circle cx="14.5" cy="16" r="1.9" fill={p.core} />
            <circle cx="19.3" cy="16" r="1.9" fill={p.core} />
            <circle cx="24.1" cy="16" r="1.9" fill={p.core} />
          </g>
        );
      case 'vipAccess':
        return (
          <g>
            <path
              d="M7.5 13.5L13.5 19L19 9.5L24.5 19L30.5 13.5L28 26.8C27.8 27.9 26.85 28.7 25.7 28.7H12.3C11.15 28.7 10.2 27.9 10 26.8L7.5 13.5Z"
              fill={`url(#${gradAltId})`}
            />
            <circle cx="19" cy="22.8" r="2" fill="#FFFFFF" opacity="0.85" />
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
