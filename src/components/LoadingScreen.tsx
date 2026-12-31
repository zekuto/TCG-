import React, { useEffect, useState } from 'react';

const LOADING_TIPS = [
  '基本12人のキャラクターは「編成」画面から自由にカスタマイズできます。',
  '各キャラクターの名前・役割・アイコン・カラー・スキルを変更して保存できます。',
  'ステータス（HP / ATK / DEF / SPD）は合計ポイント上限の中で調整できます。',
  '編成プリセットは複数作成・複製でき、用途に応じて出撃メンバーを切り替えられます。',
  '1つの編成につき最大5人まで出撃メンバーとして登録できます。',
  'ホーム画面の両サイドには、現在の12人のキャラクターがそのまま表示されます。',
  'カスタマイズした内容はブラウザに自動保存され、次回起動時にも維持されます。',
  '各キャラクターの「初期値に戻す」ボタンで、個別にデフォルトへリセットできます。',
];

const SEGMENT_COUNT = 16;

interface LoadingScreenProps {
  durationMs?: number;
  fadeOutToBlack?: boolean;
  onComplete: () => void;
}

export const LoadingScreen: React.FC<LoadingScreenProps> = ({
  durationMs = 1800,
  fadeOutToBlack = false,
  onComplete,
}) => {
  const [filledSegments, setFilledSegments] = useState<number>(1);
  const [fadingOut, setFadingOut] = useState<boolean>(false);
  const [tipIndex, setTipIndex] = useState<number>(() =>
    Math.floor(Math.random() * LOADING_TIPS.length),
  );

  useEffect(() => {
    const startTime = performance.now();
    const tickId = window.setInterval(() => {
      const elapsed = performance.now() - startTime;
      const ratio = Math.min(1, elapsed / durationMs);
      // Non-linear smooth easing curve so progress feels natural and deliberate
      const eased = 1 - Math.pow(1 - ratio, 1.55);
      const nextCount = Math.max(1, Math.min(SEGMENT_COUNT, Math.ceil(eased * SEGMENT_COUNT)));
      setFilledSegments(nextCount);
    }, 45);

    let fadeStartId: number | undefined;
    let doneId: number | undefined;

    if (fadeOutToBlack) {
      fadeStartId = window.setTimeout(() => {
        setFilledSegments(SEGMENT_COUNT);
        setFadingOut(true);
      }, durationMs + 100);
      doneId = window.setTimeout(() => {
        onComplete();
      }, durationMs + 500);
    } else {
      doneId = window.setTimeout(() => {
        setFilledSegments(SEGMENT_COUNT);
        onComplete();
      }, durationMs + 140);
    }

    return () => {
      window.clearInterval(tickId);
      if (fadeStartId !== undefined) window.clearTimeout(fadeStartId);
      if (doneId !== undefined) window.clearTimeout(doneId);
    };
  }, [durationMs, fadeOutToBlack, onComplete]);

  const handleCycleTip = () => {
    setTipIndex((curr) => (curr + 1) % LOADING_TIPS.length);
  };

  return (
    <div className="relative h-dvh w-full overflow-hidden select-none bg-[#07060F]">
      {/* Deep Cosmic Vortex Gradient Backdrop */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 48%, rgba(255, 224, 130, 0.36) 0%, rgba(44, 108, 224, 0.28) 20%, rgba(164, 52, 74, 0.26) 42%, rgba(20, 14, 42, 0.94) 68%, rgba(6, 5, 14, 1) 100%)',
        }}
      />

      {/* Swirling Geometric Spiral Arcs (original SVG vortex composition) */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden">
        <svg
          className="anim-vortex-spin w-[135vmax] h-[135vmax] shrink-0 opacity-75"
          viewBox="0 0 800 800"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="swirlTeal" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.72" />
              <stop offset="55%" stopColor="#1D6F72" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#07060F" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="swirlCrimson" x1="100%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#E05A2B" stopOpacity="0.65" />
              <stop offset="50%" stopColor="#C2412D" stopOpacity="0.25" />
              <stop offset="100%" stopColor="#07060F" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="swirlGold" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#F0C64D" stopOpacity="0.58" />
              <stop offset="60%" stopColor="#B7791F" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#07060F" stopOpacity="0" />
            </linearGradient>
          </defs>

          <path
            d="M400,400 C300,320 260,180 390,95 C520,10 680,120 695,280"
            fill="none"
            stroke="url(#swirlCrimson)"
            strokeWidth="44"
            strokeLinecap="round"
          />
          <path
            d="M400,400 C490,470 530,615 405,700 C275,785 115,675 100,515"
            fill="none"
            stroke="url(#swirlTeal)"
            strokeWidth="46"
            strokeLinecap="round"
          />
          <path
            d="M400,400 C320,490 190,510 115,380 C45,255 155,105 310,115"
            fill="none"
            stroke="url(#swirlTeal)"
            strokeWidth="26"
            strokeLinecap="round"
          />
          <path
            d="M400,400 C480,305 615,290 685,420 C755,545 645,695 495,685"
            fill="none"
            stroke="url(#swirlGold)"
            strokeWidth="24"
            strokeLinecap="round"
          />
        </svg>
      </div>

      {/* Subtle Counter-Rotating Outer Dust Ring & Starlight */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden">
        <svg
          className="anim-vortex-spin-reverse w-[110vmax] h-[110vmax] shrink-0 opacity-60"
          viewBox="0 0 800 800"
          aria-hidden="true"
        >
          <circle
            cx="400"
            cy="400"
            r="210"
            fill="none"
            stroke="#FFE680"
            strokeOpacity="0.16"
            strokeWidth="1.5"
            strokeDasharray="6 18"
          />
          <circle
            cx="400"
            cy="400"
            r="300"
            fill="none"
            stroke="#60A5FA"
            strokeOpacity="0.14"
            strokeWidth="1.5"
            strokeDasharray="3 24"
          />
          {/* Small geometric spark stars */}
          <g fill="#F8FAFC">
            <circle cx="170" cy="230" r="2.2" opacity="0.85" />
            <circle cx="620" cy="190" r="2.8" opacity="0.9" />
            <circle cx="660" cy="540" r="2" opacity="0.7" />
            <circle cx="195" cy="590" r="3" opacity="0.8" />
            <circle cx="330" cy="140" r="2.2" opacity="0.75" />
            <circle cx="510" cy="660" r="2.4" opacity="0.8" />
            <circle cx="280" cy="690" r="1.8" opacity="0.65" />
            <circle cx="710" cy="360" r="2.2" opacity="0.7" />
          </g>
        </svg>
      </div>

      {/* Centered Luminous 4-Point Star Core */}
      <div className="pointer-events-none absolute left-1/2 top-[48%] landscape-sm:top-[44%] -translate-x-1/2 -translate-y-1/2 flex items-center justify-center">
        <div
          className="anim-star-pulse w-[180px] h-[180px] sm:w-[230px] sm:h-[230px] landscape-sm:w-[156px] landscape-sm:h-[156px] flex items-center justify-center"
          aria-hidden="true"
        >
          <svg viewBox="0 0 200 200" className="w-full h-full">
            <defs>
              <radialGradient id="coreGlow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="1" />
                <stop offset="28%" stopColor="#FFE98A" stopOpacity="0.92" />
                <stop offset="60%" stopColor="#F29F24" stopOpacity="0.34" />
                <stop offset="100%" stopColor="#3B82F6" stopOpacity="0" />
              </radialGradient>
            </defs>
            <circle cx="100" cy="100" r="88" fill="url(#coreGlow)" />
            <path
              d="M100 10 L110 88 L190 100 L110 112 L100 190 L90 112 L10 100 L90 88 Z"
              fill="#FFFFFF"
            />
          </svg>
        </div>
      </div>

      {/* Minimalist Bottom-Center Pictogram Silhouette gazing at the core */}
      <div
        className="pointer-events-none absolute bottom-0 left-1/2 -translate-x-1/2 opacity-90"
        aria-hidden="true"
      >
        <svg viewBox="0 0 180 170" className="w-[140px] h-[132px] sm:w-[172px] sm:h-[162px] landscape-sm:w-[116px] landscape-sm:h-[110px]">
          {/* Outer glowing rim */}
          <path
            d="M42 170 L54 114 C57 100 72 92 90 92 C108 92 123 100 126 114 L138 170 Z"
            fill="#1D1119"
            stroke="#C2412D"
            strokeWidth="3"
          />
          <rect
            x="66"
            y="40"
            width="48"
            height="62"
            rx="8"
            fill="#14101A"
            stroke="#EAB731"
            strokeWidth="2.5"
          />
          <polygon points="90,54 104,71 90,88 76,71" fill="#F0C64D" fillOpacity="0.82" />
          {/* Subtle crown/flame accent */}
          <path
            d="M78 40 L84 22 L90 34 L97 18 L102 40"
            fill="none"
            stroke="#F0C64D"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>

      {/* Subtle Edge Vignette */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 50%, rgba(7,6,15,0) 48%, rgba(4,4,10,0.72) 100%)',
        }}
      />

      {/* ===== Right-Aligned TIPS Block (matches reference screenshot placement) ===== */}
      <button
        type="button"
        onClick={handleCycleTip}
        className="absolute right-[max(1.25rem,env(safe-area-inset-right))] sm:right-[max(3rem,env(safe-area-inset-right))] landscape-sm:right-[max(1.5rem,env(safe-area-inset-right))] top-1/2 landscape-sm:top-[42%] -translate-y-1/2 z-10 text-right max-w-[260px] sm:max-w-[360px] landscape-sm:max-w-[250px] cursor-pointer group"
        title="タップで別のヒントを表示"
      >
        <div className="font-num font-black tracking-[0.1em] text-[18px] sm:text-[22px] landscape-sm:text-[16px] text-[#D4A657] drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]">
          TIPS
        </div>
        <p className="mt-1.5 landscape-sm:mt-1 text-[13px] sm:text-[15px] landscape-sm:text-[12px] font-medium leading-relaxed landscape-sm:leading-snug text-[#F2ECE0]/92 group-hover:text-white transition-colors drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]">
          {LOADING_TIPS[tipIndex]}
        </p>
      </button>

      {/* ===== Bottom-Right NOW LOADING... + Segmented Amber Progress Bar ===== */}
      <div className="pointer-events-none absolute right-[max(1.25rem,env(safe-area-inset-right))] sm:right-[max(2.5rem,env(safe-area-inset-right))] landscape-sm:right-[max(1.5rem,env(safe-area-inset-right))] bottom-[max(1.25rem,env(safe-area-inset-bottom))] sm:bottom-[max(2rem,env(safe-area-inset-bottom))] landscape-sm:bottom-[max(0.85rem,env(safe-area-inset-bottom))] z-10 flex flex-col items-end gap-1.5 landscape-sm:gap-1">
        <div className="font-num font-bold tracking-[0.14em] text-[13px] sm:text-[15px] landscape-sm:text-[12px] text-[#D4A657] drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]">
          NOW LOADING...
        </div>
        <div
          className="flex items-center gap-[4px] p-[4px] rounded-[4px] bg-[#16110B]/88 border border-[#8F6523]/75 shadow-[0_4px_16px_rgba(0,0,0,0.75)]"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={SEGMENT_COUNT}
          aria-valuenow={filledSegments}
        >
          {Array.from({ length: SEGMENT_COUNT }).map((_, idx) => {
            const active = idx < filledSegments;
            return (
              <div
                key={idx}
                className={[
                  'w-[10px] sm:w-[13px] h-[16px] sm:h-[20px] rounded-[2px] transition-opacity duration-150',
                  active
                    ? 'bg-gradient-to-b from-[#FFE680] via-[#F2AE1C] to-[#C8740A] opacity-100 shadow-[0_0_8px_rgba(242,174,28,0.65)]'
                    : 'bg-[#2E2416]/75 opacity-55',
                ].join(' ')}
              />
            );
          })}
        </div>
      </div>

      {fadeOutToBlack && (
        <div
          aria-hidden="true"
          className={[
            'pointer-events-none fixed inset-0 z-50 bg-black transition-opacity duration-[360ms] ease-out',
            fadingOut ? 'opacity-100' : 'opacity-0',
          ].join(' ')}
        />
      )}
    </div>
  );
};
