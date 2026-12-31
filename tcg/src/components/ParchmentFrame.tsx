import React from 'react';
import { X } from 'lucide-react';

export const PARCHMENT_CLIP =
  'polygon(16px 0%, calc(100% - 16px) 0%, 100% 16px, 100% calc(100% - 16px), calc(100% - 16px) 100%, 16px 100%, 0% calc(100% - 16px), 0% 16px)';

export const PAPER_BG_STYLE: React.CSSProperties = {
  backgroundColor: '#C2B49A',
  backgroundImage:
    'repeating-linear-gradient(180deg, rgba(48, 36, 24, 0.055) 0px, rgba(48, 36, 24, 0.055) 1px, transparent 1px, transparent 3px), radial-gradient(ellipse at 50% 45%, rgba(240, 230, 206, 0.45) 0%, rgba(164, 150, 124, 0.35) 75%, rgba(92, 78, 56, 0.38) 100%)',
};

export const PARCHMENT_BTN_STYLE: React.CSSProperties = {
  background: 'linear-gradient(180deg, #F6ECD6 0%, #E2D3B5 62%, #C9B796 100%)',
  boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.72), 0 2px 0 rgba(48,38,26,0.55)',
};

export const PARCHMENT_BTN_DARK_STYLE: React.CSSProperties = {
  background: 'linear-gradient(180deg, #2D231A 0%, #15100C 100%)',
  boxShadow: 'inset 0 1px 0 rgba(255,214,130,0.22), 0 2px 0 rgba(16,10,6,0.7)',
};

export const PARCHMENT_BTN_CRIMSON_STYLE: React.CSSProperties = {
  background: 'linear-gradient(180deg, #9A2920 0%, #6E1A14 100%)',
  boxShadow: 'inset 0 1px 0 rgba(255,200,170,0.28), 0 2px 0 rgba(24,8,6,0.75)',
};

export const PARCHMENT_INSET_CLASS =
  'rounded-[3px] border border-[#3D3124]/55 bg-[#EAE0C9]/72';

const WatermarkEmblem: React.FC<{ sizeClass?: string }> = ({
  sizeClass = 'w-48 h-48 sm:w-56 sm:h-56',
}) => (
  <svg
    viewBox="0 0 240 240"
    className={`pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 opacity-[0.13] ${sizeClass}`}
    aria-hidden="true"
  >
    <circle cx="120" cy="120" r="102" fill="none" stroke="#3D3124" strokeWidth="5" />
    <circle
      cx="120"
      cy="120"
      r="78"
      fill="none"
      stroke="#3D3124"
      strokeWidth="2.5"
      strokeDasharray="8 6"
    />
    <polygon
      points="120,24 140,86 206,86 152,126 172,188 120,150 68,188 88,126 34,86 100,86"
      fill="none"
      stroke="#3D3124"
      strokeWidth="3.5"
    />
    <rect x="96" y="76" width="48" height="72" rx="6" fill="none" stroke="#3D3124" strokeWidth="4" />
    <circle cx="120" cy="108" r="11" fill="none" stroke="#3D3124" strokeWidth="4" />
    <line x1="88" y1="158" x2="152" y2="158" stroke="#3D3124" strokeWidth="4" />
    <line x1="120" y1="54" x2="120" y2="76" stroke="#3D3124" strokeWidth="4" />
  </svg>
);

interface ParchmentModalFrameProps {
  children: React.ReactNode;
  maxWidthClass?: string;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  headerRight?: React.ReactNode;
  onClose?: () => void;
  closeLabel?: string;
  contentClassName?: string;
  watermarkSizeClass?: string;
  onClick?: (e: React.MouseEvent) => void;
}

/**
 * Shared Limbus-style octagonal bronze bezel & brushed aged-parchment panel
 * matching the Settings and in-battle Pause Menu design system.
 */
export const ParchmentModalFrame: React.FC<ParchmentModalFrameProps> = ({
  children,
  maxWidthClass = 'max-w-[420px]',
  title,
  subtitle,
  headerRight,
  onClose,
  closeLabel = '閉じる',
  contentClassName = 'p-5',
  watermarkSizeClass,
  onClick,
}) => (
  <div
    onClick={onClick ?? ((e) => e.stopPropagation())}
    className={`relative w-full ${maxWidthClass} p-[14px] sm:p-[16px] shadow-[0_26px_64px_rgba(0,0,0,0.92)] cursor-default my-auto`}
    style={{
      clipPath: PARCHMENT_CLIP,
      background: 'linear-gradient(155deg, #54321D 0%, #3A2013 48%, #26140C 100%)',
    }}
  >
    {/* Crisp outer bronze edge highlight */}
    <div
      className="pointer-events-none absolute inset-[2px]"
      style={{
        clipPath: PARCHMENT_CLIP,
        border: '2px solid #9E7240',
      }}
    />
    {/* Subtle red halftone dots in all 4 bezel corners */}
    <div className="pointer-events-none absolute left-0 top-0 w-[22%] h-[32%] frame-halftone-red opacity-55" />
    <div className="pointer-events-none absolute right-0 top-0 w-[22%] h-[32%] frame-halftone-red opacity-55" />
    <div className="pointer-events-none absolute left-0 bottom-0 w-[22%] h-[34%] frame-halftone-red opacity-65" />
    <div className="pointer-events-none absolute right-0 bottom-0 w-[22%] h-[34%] frame-halftone-red opacity-65" />

    {/* Inner dark recessed border & brushed parchment surface */}
    <div
      className="relative z-10 w-full rounded-[4px] border-[2.5px] border-[#1F1711] overflow-hidden shadow-[inset_0_0_24px_rgba(32,22,12,0.42)] text-[#1D1611]"
      style={PAPER_BG_STYLE}
    >
      <WatermarkEmblem sizeClass={watermarkSizeClass} />

      <div className={`relative z-10 ${contentClassName}`}>
        {(title || onClose || headerRight) && (
          <div className="flex items-start justify-between gap-3 pb-3 mb-4 border-b border-[#3D3124]/50">
            <div className="min-w-0 flex-1">
              {title && (
                <div className="text-[17px] sm:text-[18px] font-black text-[#1A1410] leading-snug">
                  {title}
                </div>
              )}
              {subtitle && (
                <div className="text-[12px] text-[#3C3126] font-medium mt-1 leading-relaxed">
                  {subtitle}
                </div>
              )}
            </div>
            {(headerRight || onClose) && (
              <div className="flex items-center gap-2 shrink-0">
                {headerRight}
                {onClose && (
                  <button
                    type="button"
                    onClick={onClose}
                    style={PARCHMENT_BTN_STYLE}
                    className="w-8 h-8 rounded-[2px] border-[2px] border-[#261E16] flex items-center justify-center text-[#1A1410] hover:brightness-105 active:translate-y-[1px] cursor-pointer transition-all"
                    aria-label={closeLabel}
                  >
                    <X className="w-4 h-4" strokeWidth={2.75} />
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {children}
      </div>
    </div>
  </div>
);
