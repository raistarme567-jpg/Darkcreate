import React from 'react';

interface DarkCreateLogoProps {
  size?: number;
  className?: string;
  accentColor?: string;
}

/**
 * Geometric 3D Dark Cube / Box Brand Mark for Dark Create.
 * Crafted cleanly in inline SVG with subtle Golden (#F5C542 / #D4AF37) accents.
 */
export const DarkCreateLogo: React.FC<DarkCreateLogoProps> = ({
  size = 32,
  className = '',
  accentColor = '#F5C542',
}) => {
  const secondaryGold = '#D4AF37';
  const uid = React.useId().replace(/:/g, '');

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Dark Create Logo"
      role="img"
    >
      <defs>
        <linearGradient id={`dc-bg-${uid}`} x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#141822" />
          <stop offset="100%" stopColor="#090B10" />
        </linearGradient>
        <linearGradient id={`dc-top-${uid}`} x1="12" y1="8" x2="28" y2="18" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={accentColor} stopOpacity="0.28" />
          <stop offset="100%" stopColor={secondaryGold} stopOpacity="0.08" />
        </linearGradient>
        <linearGradient id={`dc-gold-${uid}`} x1="8" y1="8" x2="32" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={accentColor} />
          <stop offset="100%" stopColor={secondaryGold} />
        </linearGradient>
      </defs>

      {/* Outer Dark Obsidian Box Frame */}
      <rect
        x="2"
        y="2"
        width="36"
        height="36"
        rx="9"
        fill={`url(#dc-bg-${uid})`}
        stroke={`url(#dc-gold-${uid})`}
        strokeOpacity="0.48"
        strokeWidth="1.5"
      />

      {/* Isometric 3D Box Faces */}
      {/* Top Face */}
      <path
        d="M20 8.5L30.5 14.2L20 19.9L9.5 14.2L20 8.5Z"
        fill={`url(#dc-top-${uid})`}
        stroke={`url(#dc-gold-${uid})`}
        strokeWidth="1.45"
        strokeLinejoin="round"
      />
      {/* Left Face */}
      <path
        d="M9.5 14.2L20 19.9V31.5L9.5 25.8V14.2Z"
        fill="#0E121B"
        stroke={secondaryGold}
        strokeOpacity="0.72"
        strokeWidth="1.35"
        strokeLinejoin="round"
      />
      {/* Right Face */}
      <path
        d="M30.5 14.2L20 19.9V31.5L30.5 25.8V14.2Z"
        fill="#161C29"
        stroke={accentColor}
        strokeOpacity="0.88"
        strokeWidth="1.35"
        strokeLinejoin="round"
      />

      {/* Subtle Core Vertex Accent */}
      <circle cx="20" cy="19.9" r="1.65" fill={accentColor} />
    </svg>
  );
};
