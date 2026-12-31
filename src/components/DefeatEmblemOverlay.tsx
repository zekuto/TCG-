import React, { useEffect, useMemo, useRef } from 'react';

interface DefeatEmblemOverlayProps {
  onComplete: () => void;
  durationMs?: number;
}

interface ChainPoint {
  x: number;
  y: number;
  angle: number;
}

function sampleQuadraticCurve(
  p0: [number, number],
  p1: [number, number],
  p2: [number, number],
  count: number,
): ChainPoint[] {
  const pts: ChainPoint[] = [];
  for (let i = 0; i < count; i += 1) {
    const t = count <= 1 ? 0.5 : i / (count - 1);
    const inv = 1 - t;
    const x = inv * inv * p0[0] + 2 * inv * t * p1[0] + t * t * p2[0];
    const y = inv * inv * p0[1] + 2 * inv * t * p1[1] + t * t * p2[1];
    const dx = 2 * inv * (p1[0] - p0[0]) + 2 * t * (p2[0] - p1[0]);
    const dy = 2 * inv * (p1[1] - p0[1]) + 2 * t * (p2[1] - p1[1]);
    const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
    pts.push({ x, y, angle });
  }
  return pts;
}

function sampleLine(
  p0: [number, number],
  p1: [number, number],
  count: number,
): ChainPoint[] {
  const pts: ChainPoint[] = [];
  const angle = (Math.atan2(p1[1] - p0[1], p1[0] - p0[0]) * 180) / Math.PI;
  for (let i = 0; i < count; i += 1) {
    const t = count <= 1 ? 0.5 : i / (count - 1);
    pts.push({
      x: p0[0] + (p1[0] - p0[0]) * t,
      y: p0[1] + (p1[1] - p0[1]) * t,
      angle,
    });
  }
  return pts;
}

const ChainLinks: React.FC<{
  points: ChainPoint[];
  stroke: string;
  linkW: number;
  linkH: number;
  strokeWidth: number;
  fadeEnds?: boolean;
  filter?: string;
}> = ({ points, stroke, linkW, linkH, strokeWidth, fadeEnds = false, filter }) => (
  <g filter={filter}>
    {points.map((pt, idx) => {
      const n = Math.max(1, points.length - 1);
      const t = idx / n;
      const edgeFade = fadeEnds ? Math.max(0.08, Math.sin(t * Math.PI)) : 1;
      const isFlat = idx % 2 === 0;
      return (
        <g
          key={idx}
          transform={`translate(${pt.x.toFixed(1)}, ${pt.y.toFixed(1)}) rotate(${pt.angle.toFixed(1)})`}
          opacity={edgeFade}
        >
          {isFlat ? (
            <rect
              x={-linkW / 2}
              y={-linkH / 2}
              width={linkW}
              height={linkH}
              rx={linkH / 2}
              fill="none"
              stroke={stroke}
              strokeWidth={strokeWidth}
            />
          ) : (
            <rect
              x={-linkW * 0.44}
              y={-strokeWidth * 0.65}
              width={linkW * 0.88}
              height={strokeWidth * 1.3}
              rx={strokeWidth * 0.65}
              fill={stroke}
            />
          )}
        </g>
      );
    })}
  </g>
);

export const DefeatEmblemOverlay: React.FC<DefeatEmblemOverlayProps> = ({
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

  const bgChains = useMemo(
    () => [
      sampleQuadraticCurve([110, 118], [460, 225], [840, 290], 26),
      sampleQuadraticCurve([95, 198], [450, 162], [825, 315], 24),
      sampleQuadraticCurve([88, 250], [435, 325], [818, 392], 25),
      sampleQuadraticCurve([180, 232], [470, 290], [728, 292], 18),
    ],
    [],
  );

  const fgTopChain = useMemo(() => sampleLine([240, 148], [678, 240], 17), []);
  const fgBottomChain = useMemo(() => sampleLine([206, 296], [648, 386], 17), []);

  return (
    <div
      role="status"
      aria-label="DEFEAT"
      className="pointer-events-auto fixed inset-0 z-[130] flex items-center justify-center overflow-hidden select-none"
    >
      {/* Backdrop: dark vignette fades in, then deepens into solid black for brief blackout */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-black anim-defeat-backdrop"
      />

      {/* Centered Emblem Recreation (transparent SVG matching reference DEFEAT image) */}
      <div className="relative z-10 w-[94vw] max-w-[920px] aspect-[16/7.2] flex items-center justify-center anim-defeat-emblem">
        <svg
          viewBox="0 0 920 440"
          className="w-full h-full overflow-visible"
          aria-hidden="true"
        >
          <defs>
            {/* Glowing crimson aura for foreground chains and text */}
            <filter id="defeatRedGlow" x="-25%" y="-25%" width="150%" height="150%">
              <feGaussianBlur stdDeviation="5.5" result="blur" />
              <feFlood floodColor="#E01F18" floodOpacity="0.92" result="color" />
              <feComposite in="color" in2="blur" operator="in" result="glow" />
              <feMerge>
                <feMergeNode in="glow" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>

            {/* Heavy weathered brush gradient for octagonal badge */}
            <linearGradient id="badgeCrimson" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#6E1E1E" />
              <stop offset="48%" stopColor="#943030" />
              <stop offset="100%" stopColor="#4A1111" />
            </linearGradient>

            {/* Subtle metallic-grunge vertical gradient for DEFEAT lettering */}
            <linearGradient id="defeatTextGrad" x1="0%" y1="0%" x2="10%" y2="100%">
              <stop offset="0%" stopColor="#E6261A" />
              <stop offset="45%" stopColor="#B81611" />
              <stop offset="100%" stopColor="#7C0B09" />
            </linearGradient>

            {/* Subtle surface distress texture */}
            <filter id="badgeGrunge" x="-10%" y="-10%" width="120%" height="120%">
              <feTurbulence type="fractalNoise" baseFrequency="0.065" numOctaves="3" seed="7" result="noise" />
              <feColorMatrix
                type="matrix"
                values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.55 0"
                in="noise"
                result="redNoise"
              />
              <feComposite in="redNoise" in2="SourceGraphic" operator="in" result="tex" />
              <feBlend mode="multiply" in="SourceGraphic" in2="tex" />
            </filter>

            {/* Define DEFEAT text outline for clipping fractures inside letters */}
            <clipPath id="defeatLettersClip">
              <text
                x="0"
                y="42"
                textAnchor="middle"
                fontFamily="Outfit, 'Zen Kaku Gothic New', Impact, sans-serif"
                fontWeight="900"
                fontSize="118"
                letterSpacing="5"
                transform="translate(456, 240) rotate(11) scale(0.84 1.12)"
              >
                DEFEAT
              </text>
            </clipPath>
          </defs>

          {/* Back Layer: Soft sweeping elliptical chains */}
          <g opacity="0.62">
            <ChainLinks
              points={bgChains[0]}
              stroke="#B26565"
              linkW={22}
              linkH={9}
              strokeWidth={2.4}
              fadeEnds
            />
            <ChainLinks
              points={bgChains[1]}
              stroke="#A35454"
              linkW={28}
              linkH={11}
              strokeWidth={2.8}
              fadeEnds
            />
            <ChainLinks
              points={bgChains[2]}
              stroke="#A85959"
              linkW={24}
              linkH={10}
              strokeWidth={2.5}
              fadeEnds
            />
            <ChainLinks
              points={bgChains[3]}
              stroke="#9D5151"
              linkW={18}
              linkH={8}
              strokeWidth={2.1}
              fadeEnds
            />
          </g>

          {/* Central Tilted Octagonal Locomotive Emblem */}
          <g transform="translate(460, 224) rotate(11)" filter="url(#badgeGrunge)">
            {/* Thick white/ivory silhouette halo so octagon pops cleanly off dark bg */}
            <polygon
              points="-58,-126 58,-126 126,-58 126,58 58,126 -58,126 -126,58 -126,-58"
              fill="#1E0808"
              stroke="#E6D5C8"
              strokeWidth="4"
              opacity="0.32"
            />
            {/* Outer distressed crimson octagon */}
            <polygon
              points="-54,-118 54,-118 118,-54 118,54 54,118 -54,118 -118,54 -118,-54"
              fill="none"
              stroke="url(#badgeCrimson)"
              strokeWidth="12"
            />
            {/* Inner crisp octagon ring */}
            <polygon
              points="-45,-104 45,-104 104,-45 104,45 45,104 -45,104 -104,45 -104,-45"
              fill="#220909"
              fillOpacity="0.65"
              stroke="#D8B4AC"
              strokeWidth="2.5"
              opacity="0.88"
            />

            {/* Locomotive circular boiler face with spokes */}
            <circle cx="0" cy="-6" r="66" fill="#2A0B0B" stroke="#E0C3BC" strokeWidth="4" />
            <circle cx="0" cy="-6" r="46" fill="none" stroke="#B65B5B" strokeWidth="7" />
            <g stroke="#E6CFC9" strokeWidth="2.5" opacity="0.65">
              <line x1="0" y1="-52" x2="0" y2="40" />
              <line x1="-46" y1="-6" x2="46" y2="-6" />
              <line x1="-32" y1="-38" x2="32" y2="26" />
              <line x1="-32" y1="26" x2="32" y2="-38" />
            </g>

            {/* Bottom flared railroad cowcatcher grille */}
            <g transform="translate(0, 88)">
              <polygon
                points="-66,-14 66,-14 96,42 0,80 -96,42"
                fill="#5A1919"
                stroke="#E4C8C2"
                strokeWidth="3.5"
              />
              <g stroke="#F0DDD8" strokeWidth="4" strokeLinecap="round" opacity="0.9">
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
              <rect x="-20" y="-12" width="40" height="40" rx="3" fill="#4E1515" stroke="#F0DDD8" strokeWidth="3.5" />
              <polygon points="-28,-22 28,-22 22,-10 -22,-10" fill="#6F2222" stroke="#F0DDD8" strokeWidth="3.5" />
              {/* Swirling flame/steam plume above chimney */}
              <path
                d="M -18 -24 C -36 -40, -32 -70, -8 -78 C -16 -94, 4 -116, 22 -114 C 12 -98, 28 -86, 30 -64 C 42 -50, 34 -32, 16 -24 Z"
                fill="#611919"
                stroke="#F2E2DC"
                strokeWidth="3.5"
              />
              <path
                d="M -6 -30 C -22 -44, -18 -64, -2 -70 C 4 -56, -8 -44, 6 -34 Z"
                fill="#F0DCD5"
                opacity="0.88"
              />
              <path
                d="M 10 -32 C 24 -48, 20 -72, 8 -86 C 18 -96, 10 -106, 2 -102 C 16 -92, 6 -70, 12 -52 Z"
                fill="#EED9D2"
                opacity="0.82"
              />
            </g>
          </g>

          {/* Heavy Glowing Foreground Crimson Chains (above & below DEFEAT) */}
          <g className="anim-defeat-chain-top">
            <ChainLinks
              points={fgTopChain}
              stroke="#5A0B0B"
              linkW={27}
              linkH={11}
              strokeWidth={4.2}
              filter="url(#defeatRedGlow)"
            />
            <ChainLinks
              points={fgTopChain}
              stroke="#B51B16"
              linkW={25}
              linkH={9.5}
              strokeWidth={2.0}
              fadeEnds
            />
          </g>
          <g className="anim-defeat-chain-bottom">
            <ChainLinks
              points={fgBottomChain}
              stroke="#5A0B0B"
              linkW={27}
              linkH={11}
              strokeWidth={4.2}
              filter="url(#defeatRedGlow)"
            />
            <ChainLinks
              points={fgBottomChain}
              stroke="#B51B16"
              linkW={25}
              linkH={9.5}
              strokeWidth={2.0}
              fadeEnds
            />
          </g>

          {/* Foreground Tilted Shattered Crimson DEFEAT Typography */}
          <g filter="url(#defeatRedGlow)">
            <g transform="translate(456, 240) rotate(11) scale(0.84 1.12)">
              <text
                x="0"
                y="42"
                textAnchor="middle"
                fontFamily="Outfit, 'Zen Kaku Gothic New', Impact, sans-serif"
                fontWeight="900"
                fontSize="118"
                letterSpacing="5"
                fill="url(#defeatTextGrad)"
                stroke="#FF523C"
                strokeWidth="3.2"
                paintOrder="stroke fill"
              >
                DEFEAT
              </text>
            </g>
          </g>

          {/* Sharp jagged fracture cracks cutting across the DEFEAT letters */}
          <g clipPath="url(#defeatLettersClip)">
            <g transform="translate(456, 240) rotate(11)">
              <polygon points="-240,18 -148,-4 -162,8 -240,26" fill="#0B0303" opacity="0.94" />
              <polygon points="-130,-16 -64,6 -86,-22 -140,-8" fill="#0E0404" opacity="0.92" />
              <polygon points="-44,-24 44,-14 26,-36 -28,-12" fill="#0A0202" opacity="0.9" />
              <polygon points="10,-2 98,-12 86,8 18,12" fill="#0D0303" opacity="0.95" />
              <polygon points="94,-38 148,46 132,52 84,-24" fill="#0A0202" opacity="0.92" />
              <polygon points="154,2 228,-10 218,12 162,18" fill="#0D0303" opacity="0.9" />
              <path
                d="M -215 12 L -170 -2 L -132 14 L -70 -18 L -18 6 L 52 -16 L 118 22 L 195 -4"
                fill="none"
                stroke="#140404"
                strokeWidth="4.5"
                opacity="0.9"
              />
            </g>
          </g>
        </svg>
      </div>
    </div>
  );
};
