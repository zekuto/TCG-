import React from 'react';

interface PictogramProps {
  id: string;
  className?: string;
  color?: string;
  accent?: string;
}

/**
 * Crisp ISO/Oink-Games inspired geometric pictogram sprites on a uniform 80x80 grid.
 * Uses clean solid forms, generous negative space, and rounded caps so every card
 * reads effortlessly at small board sizes and large inspector sizes alike.
 */
export const CardPictogram: React.FC<PictogramProps> = ({
  id,
  className = 'w-12 h-12',
  color = '#1A2124',
  accent = '#F6F3EC',
}) => {
  const renderShape = () => {
    switch (id) {
      // ===== MANA PICTOGRAMS =====
      case 'mana_stone':
        return (
          <g fill={color}>
            <polygon points="40,12 63,34 54,66 26,66 17,34" />
            <polygon points="40,22 52,35 46,56 34,56 28,35" fill={accent} opacity="0.28" />
            <circle cx="40" cy="40" r="6" fill={accent} />
          </g>
        );
      case 'mana_crystal':
        return (
          <g fill={color}>
            <polygon points="40,8 59,36 40,72 21,36" />
            <polygon points="40,16 51,36 40,60" fill={accent} opacity="0.32" />
            <line x1="40" y1="8" x2="40" y2="72" stroke={accent} strokeWidth="2.5" />
          </g>
        );
      case 'mana_leaf':
        return (
          <g fill={color}>
            <path d="M40 12C56 24 62 42 54 58C48 64 32 64 26 58C18 42 24 24 40 12Z" />
            <path d="M40 22V68" stroke={accent} strokeWidth="4" strokeLinecap="round" />
            <path d="M40 38L50 30M40 48L30 40" stroke={accent} strokeWidth="3.5" strokeLinecap="round" />
          </g>
        );
      case 'mana_sun':
        return (
          <g fill={color}>
            <circle cx="40" cy="40" r="15" />
            <g stroke={color} strokeWidth="5" strokeLinecap="round">
              <line x1="40" y1="10" x2="40" y2="18" />
              <line x1="40" y1="62" x2="40" y2="70" />
              <line x1="10" y1="40" x2="18" y2="40" />
              <line x1="62" y1="40" x2="70" y2="40" />
              <line x1="19" y1="19" x2="25" y2="25" />
              <line x1="55" y1="55" x2="61" y2="61" />
              <line x1="61" y1="19" x2="55" y2="25" />
              <line x1="25" y1="55" x2="19" y2="61" />
            </g>
            <circle cx="40" cy="40" r="6" fill={accent} />
          </g>
        );

      // ===== MONSTER PICTOGRAMS =====
      case 'mon_slime':
        return (
          <g fill={color}>
            <path d="M16 54C16 36 27 22 40 22C53 22 64 36 64 54C64 62 56 66 40 66C24 66 16 62 16 54Z" />
            <circle cx="31" cy="46" r="4.5" fill={accent} />
            <circle cx="49" cy="46" r="4.5" fill={accent} />
            <path d="M35 54Q40 58 45 54" stroke={accent} strokeWidth="3" fill="none" strokeLinecap="round" />
          </g>
        );
      case 'mon_fox':
        return (
          <g fill={color}>
            <polygon points="18,16 34,28 22,42" />
            <polygon points="62,16 46,28 58,42" />
            <polygon points="18,40 40,26 62,40 40,68" />
            <circle cx="32" cy="43" r="3.5" fill={accent} />
            <circle cx="48" cy="43" r="3.5" fill={accent} />
            <circle cx="40" cy="58" r="3.5" fill={accent} />
          </g>
        );
      case 'mon_owl':
        return (
          <g fill={color}>
            <path d="M22 22L28 14L35 20H45L52 14L58 22V48C58 60 50 66 40 66C30 66 22 60 22 48V22Z" />
            <circle cx="32" cy="34" r="6.5" fill={accent} />
            <circle cx="48" cy="34" r="6.5" fill={accent} />
            <circle cx="32" cy="34" r="2.8" fill={color} />
            <circle cx="48" cy="34" r="2.8" fill={color} />
            <polygon points="36,42 44,42 40,49" fill={accent} />
            <path d="M16 40C16 48 18 54 22 57" stroke={color} strokeWidth="5" fill="none" strokeLinecap="round" />
            <path d="M64 40C64 48 62 54 58 57" stroke={color} strokeWidth="5" fill="none" strokeLinecap="round" />
          </g>
        );
      case 'mon_turtle':
        return (
          <g fill={color}>
            <path d="M16 48C16 30 27 20 40 20C53 20 64 30 64 48H16Z" />
            <circle cx="67" cy="46" r="6.5" />
            <rect x="20" y="51" width="10" height="10" rx="4" />
            <rect x="50" y="51" width="10" height="10" rx="4" />
            <polygon points="40,26 51,34 48,44 32,44 29,34" fill={accent} opacity="0.45" />
          </g>
        );
      case 'mon_wolf':
        return (
          <g fill={color}>
            <polygon points="20,16 34,26 20,40" />
            <polygon points="60,16 46,26 60,40" />
            <path d="M18 36H62L55 58L40 68L25 58L18 36Z" />
            <polygon points="28,42 36,44 30,48" fill={accent} />
            <polygon points="52,42 44,44 50,48" fill={accent} />
            <path d="M33 56L40 61L47 56" stroke={accent} strokeWidth="3.5" fill="none" strokeLinejoin="round" />
          </g>
        );
      case 'mon_deer':
        return (
          <g fill={color}>
            <path d="M30 34L22 14M25 22L16 18M50 34L58 14M55 22L64 18" stroke={color} strokeWidth="4.5" strokeLinecap="round" fill="none" />
            <path d="M26 36C26 28 54 28 54 36L49 62C47 66 33 66 31 62L26 36Z" />
            <circle cx="34" cy="45" r="3" fill={accent} />
            <circle cx="46" cy="45" r="3" fill={accent} />
            <circle cx="40" cy="57" r="3.2" fill={accent} />
          </g>
        );
      case 'mon_hawk':
        return (
          <g fill={color}>
            <path d="M8 28L34 38L40 24L46 38L72 28L56 50L40 64L24 50L8 28Z" />
            <circle cx="40" cy="36" r="4" fill={accent} />
            <polygon points="36,44 44,44 40,53" fill={accent} />
          </g>
        );
      case 'mon_golem':
        return (
          <g fill={color}>
            <rect x="22" y="16" width="36" height="22" rx="4" />
            <rect x="14" y="42" width="52" height="24" rx="5" />
            <rect x="30" y="24" width="6" height="6" rx="1" fill={accent} />
            <rect x="44" y="24" width="6" height="6" rx="1" fill={accent} />
            <line x1="28" y1="54" x2="52" y2="54" stroke={accent} strokeWidth="3.5" strokeLinecap="round" />
          </g>
        );
      case 'mon_boar':
        return (
          <g fill={color}>
            <ellipse cx="40" cy="42" rx="22" ry="20" />
            <path d="M22 44Q12 36 16 24" stroke={color} strokeWidth="5" fill="none" strokeLinecap="round" />
            <path d="M58 44Q68 36 64 24" stroke={color} strokeWidth="5" fill="none" strokeLinecap="round" />
            <circle cx="32" cy="36" r="3.5" fill={accent} />
            <circle cx="48" cy="36" r="3.5" fill={accent} />
            <ellipse cx="40" cy="50" rx="8" ry="5.5" fill={accent} />
            <circle cx="37" cy="50" r="1.8" fill={color} />
            <circle cx="43" cy="50" r="1.8" fill={color} />
          </g>
        );
      case 'mon_bear':
        return (
          <g fill={color}>
            <circle cx="22" cy="22" r="9" />
            <circle cx="58" cy="22" r="9" />
            <circle cx="40" cy="42" r="23" />
            <circle cx="31" cy="36" r="3.5" fill={accent} />
            <circle cx="49" cy="36" r="3.5" fill={accent} />
            <ellipse cx="40" cy="50" rx="9" ry="7" fill={accent} />
            <circle cx="40" cy="47.5" r="3.2" fill={color} />
          </g>
        );
      case 'mon_dragon':
        return (
          <g fill={color}>
            <path d="M12 22L28 32L24 14L40 24L56 14L52 32L68 22L60 48L40 68L20 48L12 22Z" />
            <circle cx="33" cy="38" r="3.8" fill={accent} />
            <circle cx="47" cy="38" r="3.8" fill={accent} />
            <path d="M32 52L40 46L48 52L40 58Z" fill={accent} />
          </g>
        );

      // ===== MAGIC PICTOGRAMS =====
      case 'mag_arrow':
        return (
          <g fill={color}>
            <path d="M18 62L52 28" stroke={color} strokeWidth="8" strokeLinecap="round" />
            <polygon points="66,14 40,18 62,40" />
            <path d="M16 46L26 56M24 64L34 54" stroke={color} strokeWidth="4" strokeLinecap="round" />
          </g>
        );
      case 'mag_boost':
        return (
          <g fill={color}>
            <polygon points="40,12 64,42 50,42 50,66 30,66 30,42 16,42" />
            <rect x="36" y="42" width="8" height="16" rx="2" fill={accent} />
          </g>
        );
      case 'mag_heal':
        return (
          <g fill={color}>
            <rect x="31" y="14" width="18" height="52" rx="4" />
            <rect x="14" y="31" width="52" height="18" rx="4" />
            <circle cx="40" cy="40" r="6" fill={accent} />
          </g>
        );
      case 'mag_draw':
        return (
          <g fill={color}>
            <rect x="18" y="20" width="28" height="40" rx="4" transform="rotate(-12 32 40)" opacity="0.45" />
            <rect x="30" y="16" width="32" height="44" rx="4" />
            <rect x="36" y="24" width="20" height="4" rx="2" fill={accent} />
            <rect x="36" y="33" width="14" height="4" rx="2" fill={accent} />
            <rect x="36" y="42" width="18" height="4" rx="2" fill={accent} />
          </g>
        );
      case 'mag_wave':
        return (
          <g fill="none" stroke={color} strokeWidth="6" strokeLinecap="round">
            <path d="M14 48C22 24 38 24 46 40C54 56 64 46 66 30" />
            <path d="M14 28C22 14 38 14 48 26" opacity="0.55" />
            <path d="M32 58C42 66 56 62 64 50" opacity="0.55" />
          </g>
        );
      case 'mag_bolt':
        return (
          <g fill={color}>
            <polygon points="46,10 18,44 38,44 32,70 62,34 42,34" />
          </g>
        );
      case 'mag_sprout':
        return (
          <g fill={color}>
            <path d="M40 66V34" stroke={color} strokeWidth="6" strokeLinecap="round" />
            <path d="M40 42C22 42 16 28 20 18C32 18 40 28 40 42Z" />
            <path d="M40 36C58 36 64 22 60 12C48 12 40 22 40 36Z" />
            <rect x="26" y="62" width="28" height="6" rx="3" />
          </g>
        );

      default:
        return (
          <g fill={color}>
            <circle cx="40" cy="40" r="22" />
            <circle cx="40" cy="40" r="9" fill={accent} />
          </g>
        );
    }
  };

  return (
    <svg
      viewBox="0 0 80 80"
      className={className}
      aria-hidden="true"
      shapeRendering="geometricPrecision"
    >
      {renderShape()}
    </svg>
  );
};

/** Small geometric card-type glyph icons */
export const TypeIcon: React.FC<{ type: 'monster' | 'mana' | 'magic'; className?: string }> = ({
  type,
  className = 'w-3.5 h-3.5',
}) => {
  if (type === 'monster') {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
        <path d="M5 19L19 5M14 5h5v5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" fill="none" />
        <path d="M7 13l4 4" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" fill="none" />
      </svg>
    );
  }
  if (type === 'mana') {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
        <polygon points="12,3 20,12 12,21 4,12" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <polygon points="12,2 14.8,9.2 22,12 14.8,14.8 12,22 9.2,14.8 2,12 9.2,9.2" />
    </svg>
  );
};

/** Bespoke SVG title lockup for PICTO DUEL */
export const TitleLockup: React.FC = () => (
  <svg
    viewBox="0 0 420 112"
    className="w-full max-w-[400px] h-auto"
    role="img"
    aria-label="ピクトデュエル PICTO DUEL"
  >
    {/* Minimal 3-type geometric emblem mark */}
    <g transform="translate(0, 14)">
      <rect x="4" y="14" width="24" height="32" rx="4" fill="#C2412D" transform="rotate(-14 16 30)" />
      <rect x="20" y="10" width="24" height="32" rx="4" fill="#1D6F72" />
      <rect x="36" y="14" width="24" height="32" rx="4" fill="#B7791F" transform="rotate(14 48 30)" />
      <polygon points="32,19 39,26 32,33 25,26" fill="#F6F3EC" />
    </g>
    <text
      x="82"
      y="56"
      fill="#F6F3EC"
      fontSize="44"
      fontWeight="900"
      letterSpacing="-0.02em"
      fontFamily="'Zen Kaku Gothic New', sans-serif"
    >
      ピクトデュエル
    </text>
    <text
      x="85"
      y="86"
      fill="#A5B7B1"
      fontSize="16"
      fontWeight="700"
      letterSpacing="0.28em"
      fontFamily="'Outfit', sans-serif"
    >
      PICTO DUEL
    </text>
  </svg>
);
