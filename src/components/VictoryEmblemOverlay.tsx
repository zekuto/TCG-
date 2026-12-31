import React, { useEffect, useRef } from 'react';

interface VictoryEmblemOverlayProps {
  onComplete: () => void;
  durationMs?: number;
}

interface BranchDef {
  id: string;
  main: string;
  twigs: string[];
  strokeWidth: number;
}

const UPPER_LEFT_BRANCH: BranchDef = {
  id: 'ul',
  main: 'M 14 234 Q 108 228 198 198 Q 290 168 386 156',
  twigs: [
    'M 102 222 Q 94 196 84 176',
    'M 122 218 Q 142 226 164 228',
    'M 152 212 Q 162 184 170 156',
    'M 168 206 Q 190 174 202 146',
    'M 192 198 Q 208 176 226 158',
    'M 218 192 Q 252 198 286 196',
    'M 258 180 Q 282 158 310 144',
    'M 294 172 Q 308 144 316 118',
    'M 326 166 Q 348 142 368 122',
    'M 352 162 Q 374 178 398 188',
    'M 378 158 Q 396 144 414 132',
    'M 176 192 Q 162 174 148 164',
    'M 268 176 Q 260 156 254 140',
  ],
  strokeWidth: 7.5,
};

const UPPER_RIGHT_BRANCH: BranchDef = {
  id: 'ur',
  main: 'M 884 114 Q 778 134 674 142 Q 572 150 478 164',
  twigs: [
    'M 806 128 Q 778 148 746 164',
    'M 762 134 Q 748 106 732 82',
    'M 728 138 Q 716 114 700 94',
    'M 702 140 Q 676 118 652 104',
    'M 672 142 Q 664 108 652 80',
    'M 644 145 Q 618 128 592 120',
    'M 632 148 Q 618 168 604 188',
    'M 594 150 Q 574 128 548 112',
    'M 556 154 Q 536 124 518 96',
    'M 534 158 Q 512 174 490 184',
    'M 508 160 Q 492 132 482 104',
    'M 498 162 Q 486 146 472 136',
    'M 744 134 Q 768 114 794 98',
  ],
  strokeWidth: 7,
};

const LOWER_LEFT_BRANCH: BranchDef = {
  id: 'll',
  main: 'M 42 378 Q 168 352 292 318 Q 418 282 544 266 Q 594 260 632 262',
  twigs: [
    'M 118 364 Q 134 334 144 304',
    'M 148 356 Q 166 318 178 286',
    'M 164 352 Q 194 374 224 390',
    'M 198 342 Q 214 306 226 276',
    'M 218 338 Q 236 364 252 388',
    'M 244 330 Q 268 296 292 272',
    'M 284 320 Q 320 326 352 324',
    'M 326 308 Q 350 284 374 266',
    'M 378 294 Q 408 302 438 300',
    'M 426 284 Q 456 266 486 254',
    'M 468 276 Q 498 292 526 304',
    'M 518 270 Q 542 246 566 226',
    'M 562 264 Q 588 282 612 294',
    'M 136 354 Q 112 332 94 316',
    'M 232 324 Q 218 302 206 284',
  ],
  strokeWidth: 7.5,
};

const LOWER_RIGHT_BRANCH: BranchDef = {
  id: 'lr',
  main: 'M 898 248 Q 814 276 728 290 Q 642 304 562 320',
  twigs: [
    'M 832 268 Q 852 284 876 294',
    'M 804 276 Q 828 246 854 224',
    'M 776 282 Q 762 250 742 222',
    'M 754 286 Q 740 264 720 248',
    'M 730 290 Q 702 268 672 254',
    'M 712 294 Q 698 318 686 340',
    'M 678 298 Q 662 268 644 242',
    'M 650 302 Q 624 288 598 282',
    'M 632 306 Q 624 334 616 358',
    'M 594 314 Q 574 294 548 278',
    'M 774 284 Q 796 306 814 326',
  ],
  strokeWidth: 7,
};

const GildedBranch: React.FC<{ branch: BranchDef }> = ({ branch }) => (
  <g strokeLinecap="round" strokeLinejoin="round" fill="none">
    {/* Outer luminous golden edge highlight so dark bronze branches pop cleanly */}
    <path
      d={branch.main}
      stroke="#FFE68A"
      strokeWidth={branch.strokeWidth + 2.8}
      opacity="0.88"
    />
    {branch.twigs.map((d, i) => (
      <path
        key={`rim-${branch.id}-${i}`}
        d={d}
        stroke="#FFE68A"
        strokeWidth={Math.max(2.6, branch.strokeWidth * 0.42 + 1.8)}
        opacity="0.84"
      />
    ))}
    {/* Inner dark umber-to-gold gilded bark core */}
    <path
      d={branch.main}
      stroke="url(#victoryBranchGrad)"
      strokeWidth={branch.strokeWidth}
      filter="url(#victoryBranchTex)"
    />
    {branch.twigs.map((d, i) => (
      <path
        key={`core-${branch.id}-${i}`}
        d={d}
        stroke="url(#victoryBranchGrad)"
        strokeWidth={Math.max(1.8, branch.strokeWidth * 0.42)}
        filter="url(#victoryBranchTex)"
      />
    ))}
    {/* Delicate bright gold vein accent along main bough */}
    <path
      d={branch.main}
      stroke="#FFD45A"
      strokeWidth={1.2}
      opacity="0.45"
    />
  </g>
);

export const VictoryEmblemOverlay: React.FC<VictoryEmblemOverlayProps> = ({
  onComplete,
  durationMs = 2650,
}) => {
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    const t = window.setTimeout(() => {
      onCompleteRef.current();
    }, durationMs);
    return () => window.clearTimeout(t);
  }, [durationMs]);

  return (
    <div
      role="status"
      aria-label="VICTORY"
      className="pointer-events-auto fixed inset-0 z-[130] flex items-center justify-center overflow-hidden select-none"
    >
      {/* Backdrop: dark vignette fades in, holds, then deepens into solid black for brief blackout */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-black anim-defeat-backdrop"
      />

      {/* Centered Emblem Recreation (transparent SVG matching reference golden VICTORY image) */}
      <div className="relative z-10 w-[95vw] max-w-[940px] aspect-[16/7.6] flex items-center justify-center anim-defeat-emblem">
        <svg
          viewBox="0 0 920 440"
          className="w-full h-full overflow-visible"
          aria-hidden="true"
        >
          <defs>
            {/* Soft radial golden halo behind the whole emblem */}
            <radialGradient id="victoryBloom" cx="50%" cy="50%" r="45%">
              <stop offset="0%" stopColor="#FFD85C" stopOpacity="0.34" />
              <stop offset="52%" stopColor="#D99614" stopOpacity="0.14" />
              <stop offset="100%" stopColor="#D99614" stopOpacity="0" />
            </radialGradient>

            {/* Warm golden outer glow for VICTORY lettering */}
            <filter id="victoryGoldGlow" x="-25%" y="-25%" width="150%" height="150%">
              <feGaussianBlur stdDeviation="6.5" result="blur" />
              <feFlood floodColor="#F5A61C" floodOpacity="0.92" result="color" />
              <feComposite in="color" in2="blur" operator="in" result="glow" />
              <feMerge>
                <feMergeNode in="glow" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>

            {/* Pale luminous gold gradient for octagonal locomotive emblem */}
            <linearGradient id="victoryBadgeGold" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FFF5CC" />
              <stop offset="48%" stopColor="#F6D162" />
              <stop offset="100%" stopColor="#E1B243" />
            </linearGradient>

            {/* Rich amber-gold gradient for VICTORY lettering */}
            <linearGradient id="victoryTextGrad" x1="0%" y1="0%" x2="12%" y2="100%">
              <stop offset="0%" stopColor="#FFDE59" />
              <stop offset="42%" stopColor="#F2AF1D" />
              <stop offset="78%" stopColor="#D48C09" />
              <stop offset="100%" stopColor="#F5C331" />
            </linearGradient>

            {/* Dark bronze-to-burnished-gold gradient for branches */}
            <linearGradient id="victoryBranchGrad" x1="0%" y1="0%" x2="100%" y2="20%">
              <stop offset="0%" stopColor="#5C3B0B" />
              <stop offset="30%" stopColor="#B88220" />
              <stop offset="56%" stopColor="#352004" />
              <stop offset="78%" stopColor="#D9A336" />
              <stop offset="100%" stopColor="#4F3208" />
            </linearGradient>

            {/* Subtle mottled distressed texture for badge */}
            <filter id="victoryBadgeGrunge" x="-10%" y="-10%" width="120%" height="120%">
              <feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="3" seed="11" result="noise" />
              <feColorMatrix
                type="matrix"
                values="1 0 0 0 0.1  0 0.85 0 0 0.06  0 0.45 0 0 0  0 0 0 0.36 0"
                in="noise"
                result="goldNoise"
              />
              <feComposite in="goldNoise" in2="SourceGraphic" operator="in" result="tex" />
              <feBlend mode="multiply" in="SourceGraphic" in2="tex" />
            </filter>

            {/* Subtle organic bark texture for branches */}
            <filter id="victoryBranchTex" x="-10%" y="-10%" width="120%" height="120%">
              <feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="2" seed="3" result="noise" />
              <feColorMatrix
                type="matrix"
                values="0.9 0 0 0 0  0 0.65 0 0 0  0 0.2 0 0 0  0 0 0 0.42 0"
                in="noise"
                result="barkNoise"
              />
              <feComposite in="barkNoise" in2="SourceGraphic" operator="in" result="tex" />
              <feBlend mode="multiply" in="SourceGraphic" in2="tex" />
            </filter>

            {/* Text clip path for distressed gold flecks inside VICTORY letters */}
            <clipPath id="victoryLettersClip">
              <text
                x="0"
                y="42"
                textAnchor="middle"
                fontFamily="Outfit, 'Zen Kaku Gothic New', Impact, sans-serif"
                fontWeight="900"
                fontSize="118"
                letterSpacing="4"
                transform="translate(464, 232) rotate(-10) scale(0.86 1.12)"
              >
                VICTORY
              </text>
            </clipPath>
          </defs>

          {/* Soft golden ambient glow behind emblem */}
          <ellipse cx="460" cy="226" rx="340" ry="185" fill="url(#victoryBloom)" />

          {/* Central Tilted Octagonal Locomotive Emblem (counter-clockwise -11deg) */}
          <g transform="translate(460, 224) rotate(-11)" filter="url(#victoryBadgeGrunge)">
            {/* Subtle warm golden translucent backing inside octagon */}
            <polygon
              points="-58,-126 58,-126 126,-58 126,58 58,126 -58,126 -126,58 -126,-58"
              fill="#FCE28B"
              fillOpacity="0.18"
              stroke="#FFF6D2"
              strokeWidth="2.5"
              opacity="0.72"
            />
            {/* Outer golden octagon frame */}
            <polygon
              points="-54,-118 54,-118 118,-54 118,54 54,118 -54,118 -118,54 -118,-54"
              fill="none"
              stroke="url(#victoryBadgeGold)"
              strokeWidth="12"
            />
            {/* Inner crisp octagon ring */}
            <polygon
              points="-45,-104 45,-104 104,-45 104,45 45,104 -45,104 -104,45 -104,-45"
              fill="#FBE192"
              fillOpacity="0.22"
              stroke="#FFF6D0"
              strokeWidth="2.5"
              opacity="0.92"
            />

            {/* Locomotive circular boiler face with spokes & highlight */}
            <circle cx="0" cy="-6" r="66" fill="#3A2806" fillOpacity="0.32" stroke="#FFF4C8" strokeWidth="4.2" />
            <circle cx="0" cy="-6" r="48" fill="none" stroke="url(#victoryBadgeGold)" strokeWidth="7.5" />
            <circle cx="0" cy="-6" r="32" fill="none" stroke="#FFF6D6" strokeWidth="2" opacity="0.65" />
            <g stroke="#FFF4CA" strokeWidth="2.5" opacity="0.72">
              <line x1="0" y1="-54" x2="0" y2="42" />
              <line x1="-48" y1="-6" x2="48" y2="-6" />
              <line x1="-34" y1="-40" x2="34" y2="28" />
              <line x1="-34" y1="28" x2="34" y2="-40" />
            </g>
            {/* Upper boiler headlamp dot */}
            <circle cx="0" cy="-76" r="7" fill="#FFF7D8" stroke="#E4B647" strokeWidth="2.5" />

            {/* Bottom flared railroad cowcatcher grille */}
            <g transform="translate(0, 88)">
              <polygon
                points="-68,-14 68,-14 98,42 0,80 -98,42"
                fill="url(#victoryBadgeGold)"
                fillOpacity="0.88"
                stroke="#FFF7D8"
                strokeWidth="3.5"
              />
              <g stroke="#FFF9E3" strokeWidth="4.2" strokeLinecap="round" opacity="0.95">
                <line x1="-50" y1="-8" x2="-74" y2="40" />
                <line x1="-30" y1="-8" x2="-46" y2="54" />
                <line x1="-10" y1="-8" x2="-16" y2="66" />
                <line x1="10" y1="-8" x2="16" y2="66" />
                <line x1="30" y1="-8" x2="46" y2="54" />
                <line x1="50" y1="-8" x2="74" y2="40" />
              </g>
            </g>

            {/* Top smokestack chimney */}
            <g transform="translate(0, -104)">
              <rect
                x="-20"
                y="-12"
                width="40"
                height="40"
                rx="3"
                fill="url(#victoryBadgeGold)"
                stroke="#FFF8DC"
                strokeWidth="3.5"
              />
              <polygon
                points="-28,-22 28,-22 22,-10 -22,-10"
                fill="#FCE394"
                stroke="#FFF8DC"
                strokeWidth="3.5"
              />
              {/* Swirling golden flame / steam plume above chimney */}
              <path
                d="M -18 -24 C -36 -40, -32 -70, -8 -78 C -16 -94, 4 -116, 22 -114 C 12 -98, 28 -86, 30 -64 C 42 -50, 34 -32, 16 -24 Z"
                fill="url(#victoryBadgeGold)"
                stroke="#FFF9DF"
                strokeWidth="3.5"
              />
              <path
                d="M -6 -30 C -22 -44, -18 -64, -2 -70 C 4 -56, -8 -44, 6 -34 Z"
                fill="#FFF8DF"
                opacity="0.92"
              />
              <path
                d="M 10 -32 C 24 -48, 20 -72, 8 -86 C 18 -96, 10 -106, 2 -102 C 16 -92, 6 -70, 12 -52 Z"
                fill="#FFF4CE"
                opacity="0.88"
              />
            </g>
          </g>

          {/* Upper Gilded Branches */}
          <g className="anim-defeat-chain-top">
            <GildedBranch branch={UPPER_LEFT_BRANCH} />
          </g>
          <g className="anim-defeat-chain-bottom">
            <GildedBranch branch={UPPER_RIGHT_BRANCH} />
          </g>

          {/* Foreground Tilted Glowing Golden VICTORY Typography (counter-clockwise -10deg) */}
          <g filter="url(#victoryGoldGlow)">
            <g transform="translate(464, 232) rotate(-10) scale(0.86 1.12)">
              <text
                x="0"
                y="42"
                textAnchor="middle"
                fontFamily="Outfit, 'Zen Kaku Gothic New', Impact, sans-serif"
                fontWeight="900"
                fontSize="118"
                letterSpacing="4"
                fill="url(#victoryTextGrad)"
                stroke="#FFF1AE"
                strokeWidth="3.2"
                paintOrder="stroke fill"
              >
                VICTORY
              </text>
            </g>
          </g>

          {/* Subtle mottled gold flecks & weathered streaks inside VICTORY letters */}
          <g clipPath="url(#victoryLettersClip)" opacity="0.55">
            <g transform="translate(464, 232) rotate(-10)">
              <polygon points="-235,-36 -185,-12 -208,18 -240,6" fill="#A66504" />
              <polygon points="-160,12 -118,-26 -104,4 -144,32" fill="#FFF0A8" opacity="0.6" />
              <polygon points="-64,-34 -18,-6 -36,28 -78,10" fill="#8C5202" opacity="0.7" />
              <polygon points="4,-22 52,-38 40,-8 12,18" fill="#FFF2B8" opacity="0.55" />
              <polygon points="74,8 122,-24 136,12 92,38" fill="#8A5002" opacity="0.75" />
              <polygon points="154,-32 212,-8 188,24 142,4" fill="#FFF1B2" opacity="0.5" />
              <circle cx="-192" cy="14" r="5" fill="#7A4400" opacity="0.6" />
              <circle cx="-94" cy="-16" r="4" fill="#FFF5C8" opacity="0.7" />
              <circle cx="28" cy="22" r="5.5" fill="#7A4400" opacity="0.55" />
              <circle cx="118" cy="-8" r="4" fill="#FFF5C8" opacity="0.68" />
              <circle cx="198" cy="16" r="6" fill="#7A4400" opacity="0.5" />
            </g>
          </g>

          {/* Lower Sweeping Gilded Branches overlapping lower edge of VICTORY */}
          <g className="anim-defeat-chain-top">
            <GildedBranch branch={LOWER_LEFT_BRANCH} />
          </g>
          <g className="anim-defeat-chain-bottom">
            <GildedBranch branch={LOWER_RIGHT_BRANCH} />
          </g>
        </svg>
      </div>
    </div>
  );
};
