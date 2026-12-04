import React, { useState } from 'react';
import { sanitizeImageOrLinkUrl } from '../utils/securityAndStorage';

interface BrandLogoProps {
  logoUrl?: string;
  storeName: string;
  size?: 'sm' | 'md' | 'lg';
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ logoUrl, storeName, size = 'md' }) => {
  const safeLogo = sanitizeImageOrLinkUrl(logoUrl);
  const [imgError, setImgError] = useState(false);

  const heightClass = size === 'sm' ? 'h-8' : size === 'lg' ? 'h-14' : 'h-10';

  if (safeLogo && !imgError) {
    return (
      <div className="flex items-center gap-3 shrink-0">
        <img
          src={safeLogo}
          alt={storeName}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className={`${heightClass} w-auto object-contain`}
        />
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2.5 shrink-0 select-none">
      <svg
        viewBox="0 0 48 48"
        className={size === 'sm' ? 'w-7 h-7' : size === 'lg' ? 'w-11 h-11' : 'w-9 h-9'}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="jmGoldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FDE68A" />
            <stop offset="50%" stopColor="#D4AF37" />
            <stop offset="100%" stopColor="#92400E" />
          </linearGradient>
        </defs>
        <circle cx="24" cy="24" r="21" fill="#0D0E12" stroke="url(#jmGoldGrad)" strokeWidth="2.5" />
        <circle cx="24" cy="24" r="16" fill="none" stroke="#94A3B8" strokeWidth="1" strokeDasharray="3 3" />
        <path d="M13 13 L35 35 M35 13 L13 35" stroke="url(#jmGoldGrad)" strokeWidth="2.4" strokeLinecap="round" />
        <circle cx="24" cy="24" r="7" fill="#14151A" stroke="#D4AF37" strokeWidth="1.5" />
        <text
          x="24"
          y="27"
          textAnchor="middle"
          fill="#FDE68A"
          fontSize="8.5"
          fontWeight="700"
          fontFamily="Oswald, sans-serif"
        >
          JM
        </text>
      </svg>
      <span
        className={`font-display font-bold tracking-wider text-white whitespace-nowrap ${
          size === 'sm' ? 'text-base' : size === 'lg' ? 'text-2xl' : 'text-lg'
        }`}
      >
        {storeName || 'JM DRUMS ABC'}
      </span>
    </div>
  );
};

interface DrumVisualProps {
  imageUrl?: string;
  brand: string;
  model: string;
  finishHex?: string;
  aspectClass?: string;
}

export const DrumVisualCard: React.FC<DrumVisualProps> = ({
  imageUrl,
  brand,
  model,
  finishHex = '#D4AF37',
  aspectClass = 'aspect-[4/3]',
}) => {
  const safeSrc = sanitizeImageOrLinkUrl(imageUrl);
  const [failed, setFailed] = useState(false);

  if (safeSrc && !failed) {
    return (
      <div className={`relative w-full ${aspectClass} overflow-hidden bg-[#111216]`}>
        <img
          src={safeSrc}
          alt={`${brand} ${model}`}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#08080A]/75 via-transparent to-transparent" />
      </div>
    );
  }

  // Bespoke technical drum-shell schematic fallback (never shows a broken image)
  return (
    <div
      className={`relative w-full ${aspectClass} overflow-hidden bg-[#101115] flex flex-col items-center justify-center p-6 border-b border-white/10`}
      style={{
        backgroundImage: `radial-gradient(circle at 50% 35%, ${finishHex}26, transparent 70%)`,
      }}
    >
      <svg viewBox="0 0 240 150" className="w-4/5 max-w-[220px] h-auto" aria-hidden="true">
        {/* Cymbals */}
        <ellipse cx="52" cy="40" rx="34" ry="8" fill="none" stroke="#D4AF37" strokeWidth="2" />
        <line x1="52" y1="40" x2="52" y2="128" stroke="#71717A" strokeWidth="2" />
        <ellipse cx="188" cy="36" rx="38" ry="9" fill="none" stroke="#D4AF37" strokeWidth="2" />
        <line x1="188" y1="36" x2="188" y2="128" stroke="#71717A" strokeWidth="2" />
        {/* Bass drum */}
        <circle cx="120" cy="96" r="36" fill="#0B0C10" stroke="#D4D7DE" strokeWidth="3" />
        <circle cx="120" cy="96" r="30" fill={finishHex} fillOpacity="0.22" stroke="#D4AF37" strokeWidth="1.5" />
        {/* Toms & Floor */}
        <rect x="86" y="48" width="28" height="22" rx="3" fill={finishHex} fillOpacity="0.35" stroke="#D4D7DE" strokeWidth="1.8" />
        <rect x="124" y="48" width="32" height="24" rx="3" fill={finishHex} fillOpacity="0.35" stroke="#D4D7DE" strokeWidth="1.8" />
        <rect x="160" y="74" width="34" height="44" rx="4" fill={finishHex} fillOpacity="0.35" stroke="#D4D7DE" strokeWidth="1.8" />
        {/* Snare */}
        <rect x="52" y="76" width="32" height="16" rx="2" fill="#27272A" stroke="#E2E8F0" strokeWidth="2" />
      </svg>
      <div className="mt-2 text-center">
        <p className="text-[11px] uppercase tracking-[0.2em] text-[#D4AF37] font-medium">{brand}</p>
        <p className="text-sm font-display font-semibold text-zinc-200 truncate max-w-[230px]">{model}</p>
      </div>
    </div>
  );
};
