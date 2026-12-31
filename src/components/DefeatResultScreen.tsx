import React, { useEffect, useState } from 'react';
import { Check, Heart, Layers, Shield, Swords, Trophy, X } from 'lucide-react';
import {
  CHARACTER_COLOR_MAP,
  CharacterColorId,
  CharacterConfig,
  CharacterRole,
  ROLE_META,
} from '../game/characters';
import { CardPictogram } from '../game/pictograms';
import { sound } from '../game/sound';

export interface UnitMatchStat {
  uid: string;
  name: string;
  role: CharacterRole;
  icon: string;
  color: CharacterColorId;
  damageDealt: number;
  damageTaken: number;
  healingDone: number;
  shieldGranted: number;
  cardsPlayed: number;
  hpRemaining: number;
  maxHp: number;
}

export interface BattleMatchStats {
  totalDamageDealt: number;
  totalDamageTaken: number;
  totalHealingDone: number;
  totalShieldGranted: number;
  cardsPlayed: number;
  enemiesDefeated: number;
  totalEnemies: number;
  unitStats: UnitMatchStat[];
}

export interface DefeatResultInfo {
  modeName: string;
  turns: number;
  formationName: string;
  squadCount: number;
  featuredCharacter: CharacterConfig;
  isRetire: boolean;
  matchStats: BattleMatchStats;
}

interface DefeatResultScreenProps {
  info: DefeatResultInfo;
  onConfirm: () => void;
}

const DEFAULT_DEFEAT_TIPS = [
  '各キャラクターは9枚デッキから開始4枚で戦い、手札が尽きる前に別の味方へ切り替えたり「ターン終了」で循環させましょう。',
  '防御が高い相手には、軽減を50%無視する「穿空突き」や強化カード（鼓舞・号令）を組み合わせて突破しましょう。',
  '「編成」画面で各キャラクターのステータス配分（HP / ATK / DEF / SPD）やスキルカードのコスト比率を見直すことができます。',
];

const MatchStatsBarsIcon: React.FC = () => (
  <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
    {[
      { x: 2.5, h: 9 },
      { x: 6.5, h: 15 },
      { x: 10.5, h: 11 },
      { x: 14.5, h: 17 },
      { x: 18.5, h: 10 },
    ].map((bar, i) => (
      <rect
        key={i}
        x={bar.x}
        y={20 - bar.h}
        width="2.5"
        height={bar.h}
        rx="0.6"
        fill="#E8CFA0"
      />
    ))}
  </svg>
);

const BronzeFramePanel: React.FC<{
  className?: string;
  innerClassName?: string;
  children: React.ReactNode;
}> = ({ className = '', innerClassName = '', children }) => (
  <div
    className={[
      'relative border-[3px] border-[#9E784B] bg-gradient-to-b from-[#6B4D2C] via-[#4A341E] to-[#362413] p-[3px] rounded-[4px] shadow-[0_14px_34px_rgba(0,0,0,0.92)]',
      className,
    ].join(' ')}
  >
    {/* Corner rivets/brackets echoing stepped antique-bronze frame cleanly without clip-path artifacts */}
    <span className="pointer-events-none absolute -top-[3px] -left-[3px] w-[10px] h-[10px] border-t-[3px] border-l-[3px] border-[#D9B675]" />
    <span className="pointer-events-none absolute -top-[3px] -right-[3px] w-[10px] h-[10px] border-t-[3px] border-r-[3px] border-[#D9B675]" />
    <span className="pointer-events-none absolute -bottom-[3px] -left-[3px] w-[10px] h-[10px] border-b-[3px] border-l-[3px] border-[#D9B675]" />
    <span className="pointer-events-none absolute -bottom-[3px] -right-[3px] w-[10px] h-[10px] border-b-[3px] border-r-[3px] border-[#D9B675]" />
    <div
      className={[
        'relative w-full h-full border border-[#C49A5E]/55 rounded-[2px]',
        innerClassName,
      ].join(' ')}
    >
      {children}
    </div>
  </div>
);

export const DefeatResultScreen: React.FC<DefeatResultScreenProps> = ({
  info,
  onConfirm,
}) => {
  const [showStatsModal, setShowStatsModal] = useState(false);

  const char = info.featuredCharacter;
  const col = CHARACTER_COLOR_MAP[char.color];
  const roleMeta = ROLE_META[char.role];
  const ms = info.matchStats;
  const maxUnitDamage = Math.max(
    1,
    ...ms.unitStats.map((u) => u.damageDealt),
  );

  useEffect(() => {
    if (!showStatsModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowStatsModal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showStatsModal]);

  return (
    <div className="relative h-dvh w-full overflow-hidden select-none bg-[#050404] text-[#F2E9CE] flex items-center justify-center">
      {/* Pitch-black outer fill transitioning into dark bronze-steel console */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(90deg, #040406 0%, #07070B 48%, #160F0A 72%, #110C08 100%)',
        }}
      />

      <div className="console-stage relative flex flex-col lg:block overflow-hidden">
        {/* Subtle vintage machine control rack details behind right panels */}
        <div className="hidden lg:block pointer-events-none absolute right-0 top-0 bottom-0 w-[52%] opacity-28 overflow-hidden">
          <div className="absolute left-[4%] right-[3%] top-[1.2%] h-[6.5%] border border-[#6E5132]/65 bg-[#120D09] flex items-center justify-between px-[1.5cqw]">
            <div className="flex items-center gap-[0.6cqw]">
              <div className="w-[1.2cqw] h-[1.2cqw] rounded-[2px] border border-[#9E4538] bg-[#4A1713]" />
              <div className="w-[1.2cqw] h-[1.2cqw] rounded-[2px] border border-[#7E5D38] bg-[#241A12]" />
            </div>
            <div className="flex items-center gap-[1.6cqw]">
              {Array.from({ length: 5 }).map((_, i) => (
                <div
                  key={i}
                  className="w-[2.0cqw] h-[2.0cqw] rounded-full border border-[#7D5E3A] bg-[#1C140E]"
                />
              ))}
            </div>
          </div>
          <div className="absolute left-[4%] right-[3%] bottom-[1.2%] h-[8%] border border-[#6E5132]/65 bg-[#120D09] flex items-center justify-between px-[1.8cqw]">
            <div className="text-[0.65cqw] font-num font-black tracking-[0.14em] text-[#8E6F45]">
              ⚠ DANGER
            </div>
            <div className="flex items-center gap-[0.45cqw]">
              {Array.from({ length: 8 }).map((_, i) => (
                <div
                  key={i}
                  className="w-[0.75cqw] h-[0.75cqw] rounded-full bg-[#5C1A15] border border-[#8E3930]"
                />
              ))}
            </div>
            <div className="flex items-center gap-[0.6cqw]">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="w-[0.4cqw] h-[2.8cqh] bg-[#5E452A] rounded-full" />
              ))}
            </div>
          </div>
        </div>

        {/* ===== DESKTOP 16:9 STAGE ===== */}
        <div className="relative z-10 w-full h-full grid grid-cols-1 landscape-sm:grid-cols-[44%_56%] lg:grid-cols-[49.5%_50.5%] overflow-y-auto landscape-sm:overflow-hidden lg:overflow-hidden">
          {/* ===== LEFT SIDE: Rainy Atmospheric Artwork + Match Stats Button + Faint DEFEAT Watermark ===== */}
          <section className="relative min-h-[280px] sm:min-h-[340px] landscape-sm:min-h-0 lg:min-h-0 h-full overflow-hidden flex flex-col justify-between p-4 pt-[max(1rem,env(safe-area-inset-top))] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] landscape-sm:p-3 landscape-sm:pl-[max(0.75rem,env(safe-area-inset-left))] lg:p-0 bg-[#050609]">
            <svg
              viewBox="0 0 640 720"
              preserveAspectRatio="xMidYMid slice"
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 w-full h-full"
            >
              <defs>
                <linearGradient id="rainNightBg" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#070B14" />
                  <stop offset="42%" stopColor="#1A2438" />
                  <stop offset="76%" stopColor="#0F1521" />
                  <stop offset="100%" stopColor="#050609" />
                </linearGradient>
                <radialGradient id="cityFlare" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
                  <stop offset="28%" stopColor="#9ECBFF" stopOpacity="0.52" />
                  <stop offset="100%" stopColor="#142033" stopOpacity="0" />
                </radialGradient>
                <linearGradient id="ribbonWisp" x1="0%" y1="50%" x2="100%" y2="50%">
                  <stop offset="0%" stopColor="#0B0F17" stopOpacity="0.92" />
                  <stop offset="50%" stopColor="#D7DEE8" stopOpacity="0.82" />
                  <stop offset="100%" stopColor="#111621" stopOpacity="0.9" />
                </linearGradient>
              </defs>

              <rect width="640" height="720" fill="url(#rainNightBg)" />

              <g fill="#0C111B" opacity="0.82">
                <rect x="42" y="130" width="76" height="480" />
                <rect x="138" y="88" width="92" height="520" />
                <rect x="268" y="112" width="110" height="500" />
                <rect x="415" y="70" width="88" height="540" />
                <rect x="520" y="145" width="95" height="460" />
              </g>

              <g opacity="0.85">
                <circle cx="172" cy="182" r="46" fill="url(#cityFlare)" />
                <rect x="64" y="180" width="216" height="3.5" fill="#DCEEFF" opacity="0.65" />
                <circle cx="496" cy="166" r="38" fill="url(#cityFlare)" />
                <rect x="408" y="164" width="176" height="3" fill="#DCEEFF" opacity="0.58" />
                <circle cx="318" cy="410" r="64" fill="url(#cityFlare)" />
                <rect x="168" y="408" width="300" height="4" fill="#DCEEFF" opacity="0.6" />
              </g>

              <path
                d="M 118 296 C 210 260, 290 320, 396 276 C 482 240, 560 205, 640 164 L 640 232 C 556 266, 472 296, 386 312 C 296 328, 212 290, 128 312 Z"
                fill="url(#ribbonWisp)"
                opacity="0.88"
              />
              <path
                d="M 0 512 C 88 452, 168 486, 250 436 L 238 468 C 162 508, 86 492, 0 558 Z"
                fill="#D4DCE8"
                opacity="0.32"
              />

              <path d="M 10 385 Q 90 278 190 342 L 10 398 Z" fill="#0B0F18" opacity="0.72" />
              <path d="M 438 355 Q 528 292 618 355 Z" fill="#0B0F18" opacity="0.65" />

              <g stroke="#CBD9EE" strokeWidth="1.2" opacity="0.22">
                {Array.from({ length: 34 }).map((_, i) => {
                  const x = (i * 23 + 11) % 640;
                  const y = (i * 67) % 620;
                  const len = 42 + (i % 4) * 24;
                  return (
                    <line key={i} x1={x} y1={y} x2={x + len * 0.14} y2={y + len} />
                  );
                })}
              </g>
            </svg>

            {/* Feathered black vignette */}
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                boxShadow: 'inset 0 0 85px 38px #050507',
                background:
                  'linear-gradient(90deg, rgba(4,4,6,0.88) 0%, rgba(4,4,6,0) 14%, rgba(4,4,6,0) 80%, rgba(8,6,5,0.98) 100%), linear-gradient(180deg, rgba(4,4,6,0.86) 0%, rgba(4,4,6,0) 18%, rgba(4,4,6,0) 76%, rgba(4,4,6,0.94) 100%)',
              }}
            />

            {/* Featured Defeated Character Emblem Silhouette */}
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="relative flex flex-col items-center">
                <div
                  className="w-[148px] h-[148px] sm:w-[172px] sm:h-[172px] landscape-sm:w-[116px] landscape-sm:h-[116px] lg:w-[15.5cqw] lg:h-[15.5cqw] rounded-full border-[2.5px] flex items-center justify-center shadow-[0_0_48px_rgba(160,200,255,0.22),inset_0_0_28px_rgba(0,0,0,0.88)]"
                  style={{
                    borderColor: 'rgba(218, 224, 236, 0.72)',
                    background: `radial-gradient(circle at 50% 35%, ${col.softHex}55 0%, #141923 68%, #07090E 100%)`,
                  }}
                >
                  <CardPictogram
                    id={char.icon}
                    color="#E8ECF4"
                    accent="#0B0F17"
                    className="w-[68%] h-[68%] drop-shadow-[0_6px_14px_rgba(0,0,0,0.85)]"
                  />
                </div>
                <div className="mt-2.5 landscape-sm:mt-1.5 flex items-center gap-2 px-3 py-0.5 rounded-[2px] border border-white/20 bg-black/55">
                  <span className="text-[10px] lg:text-[0.7cqw] font-bold text-[#C8D4E6]">
                    {roleMeta.label}
                  </span>
                  <span className="text-[12px] landscape-sm:text-[11px] lg:text-[0.88cqw] font-black text-[#F5F2EA] tracking-wider">
                    {char.name}
                  </span>
                </div>
              </div>
            </div>

            {/* Subtle overlapping translucent crimson DEFEAT stamp watermark */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute right-[3%] bottom-[8%] landscape-sm:bottom-[4%] lg:bottom-[9%] z-10 opacity-50 rotate-[11deg] select-none"
            >
              <div
                className="font-num font-black tracking-[0.06em] text-[52px] sm:text-[64px] landscape-sm:text-[40px] lg:text-[5.2cqw] leading-none"
                style={{
                  color: '#A81814',
                  textShadow: '0 0 18px rgba(224, 38, 26, 0.85), 0 2px 6px rgba(0,0,0,0.95)',
                  WebkitTextStroke: '1.5px rgba(255, 92, 70, 0.72)',
                }}
              >
                DEFEAT
              </div>
            </div>

            {/* Top-left Match Statistics Button (replaces audio toggle) */}
            <div className="relative z-20 lg:absolute lg:left-[6.2%] lg:top-[14.8%]">
              <button
                type="button"
                onClick={() => {
                  sound.select();
                  setShowStatsModal(true);
                }}
                title="マッチ統計を表示"
                aria-label="マッチ統計を表示"
                className="group w-[44px] h-[44px] landscape-sm:w-[38px] landscape-sm:h-[38px] lg:w-[3.2cqw] lg:h-[3.2cqw] rounded-[4px] border-[1.5px] border-[#B08A55] bg-[#16110D]/92 hover:border-[#FFE08A] hover:bg-[#261C14] flex items-center justify-center shadow-[0_6px_14px_rgba(0,0,0,0.85)] cursor-pointer transition-all"
              >
                <MatchStatsBarsIcon />
              </button>
            </div>
          </section>

          {/* ===== RIGHT SIDE: Two Stacked Antique-Bronze Panels ===== */}
          <section className="relative h-full flex flex-col justify-center gap-3 landscape-sm:gap-2 lg:gap-[2.4cqh] p-4 pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] landscape-sm:pt-[max(0.5rem,env(safe-area-inset-top))] landscape-sm:pb-[max(0.5rem,env(safe-area-inset-bottom))] landscape-sm:pl-2 landscape-sm:pr-[max(0.75rem,env(safe-area-inset-right))] lg:p-0 lg:pr-[2.2%] lg:pl-[1.2%] lg:pt-[8.8%] lg:pb-[10.4%]">
            {/* Upper Panel: 戦闘敗北 */}
            <BronzeFramePanel
              className="w-full lg:h-[31.5%] shrink-0"
              innerClassName="min-h-[82px] landscape-sm:min-h-[54px] lg:min-h-0 bg-gradient-to-r from-[#0F0A07] via-[#1B120C] to-[#281A10] flex items-center justify-end px-6 landscape-sm:px-4 lg:px-[4.2cqw]"
            >
              <div className="pointer-events-none absolute inset-x-[4%] bottom-[8px] h-[1px] bg-gradient-to-r from-transparent via-[#A8804C]/45 to-[#C99B58]/60" />
              <h1
                className="text-[34px] sm:text-[42px] landscape-sm:text-[26px] lg:text-[3.5cqw] font-black tracking-[0.06em] leading-none"
                style={{
                  color: '#C2221D',
                  textShadow:
                    '2px 3px 0 rgba(0,0,0,0.95), 0 0 18px rgba(194,34,29,0.42)',
                }}
              >
                戦闘敗北
              </h1>
            </BronzeFramePanel>

            {/* Lower Panel: 3 Diamond Tips + Two Framed Plaques + 確認 Button */}
            <BronzeFramePanel
              className="w-full flex-1 min-h-0"
              innerClassName="bg-gradient-to-b from-[#201710] via-[#17110C] to-[#110C08] flex flex-col justify-between px-5 py-4 landscape-sm:px-3.5 landscape-sm:py-2.5 lg:px-[2.4cqw] lg:py-[3.2cqh] overflow-y-auto thin-scroll"
            >
              <ul className="space-y-3 landscape-sm:space-y-1.5 lg:space-y-[2.6cqh]">
                {DEFAULT_DEFEAT_TIPS.map((tip, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 landscape-sm:gap-2 lg:gap-[0.9cqw]">
                    <span
                      aria-hidden="true"
                      className="mt-[0.42em] w-[8px] h-[8px] landscape-sm:w-[6px] landscape-sm:h-[6px] lg:w-[0.65cqw] lg:h-[0.65cqw] rotate-45 bg-[#D4AE6A] shrink-0 shadow-[0_0_6px_rgba(212,174,106,0.55)]"
                    />
                    <span className="text-[12.5px] sm:text-[14px] landscape-sm:text-[11px] lg:text-[1.06cqw] font-medium leading-[1.58] landscape-sm:leading-[1.35] text-[#EFE5D1]">
                      {tip}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="mt-5 landscape-sm:mt-2 lg:mt-auto pt-3 landscape-sm:pt-2 flex flex-wrap landscape-sm:flex-nowrap lg:flex-nowrap items-end justify-between gap-3 landscape-sm:gap-2">
                <div className="flex flex-wrap items-center gap-3 landscape-sm:gap-2.5 lg:gap-[2.0cqw]">
                  <div className="space-y-1.5 landscape-sm:space-y-0.5">
                    <span className="inline-block px-2.5 py-[3px] lg:px-[0.7cqw] lg:py-[0.4cqh] rounded-[2px] border border-[#9E7A4C]/85 bg-[#2A1F16] text-[11px] landscape-sm:text-[9.5px] lg:text-[0.86cqw] font-black text-[#E8CFA0] leading-none">
                      戦闘記録
                    </span>
                    <div className="font-num text-[11px] landscape-sm:text-[10px] lg:text-[0.78cqw] font-bold text-[#BFA988] tabular-nums pl-0.5">
                      {info.modeName} · {info.turns}ターン
                    </div>
                  </div>

                  <div className="space-y-1.5 landscape-sm:space-y-0.5">
                    <span className="inline-block px-2.5 py-[3px] lg:px-[0.7cqw] lg:py-[0.4cqh] rounded-[2px] border border-[#9E7A4C]/85 bg-[#2A1F16] text-[11px] landscape-sm:text-[9.5px] lg:text-[0.86cqw] font-black text-[#E8CFA0] leading-none">
                      出撃編成
                    </span>
                    <div className="font-num text-[11px] landscape-sm:text-[10px] lg:text-[0.78cqw] font-bold text-[#BFA988] tabular-nums pl-0.5">
                      {info.formationName} · {info.squadCount}人
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    sound.select();
                    onConfirm();
                  }}
                  className="ml-auto shrink-0 min-h-[48px] landscape-sm:min-h-[40px] px-7 py-2.5 landscape-sm:px-5 landscape-sm:py-1.5 lg:px-[2.4cqw] lg:py-[1.6cqh] rounded-[3px] border-[2.5px] border-[#C9A060] hover:border-[#FFE498] bg-gradient-to-b from-[#2A2018] via-[#1C150F] to-[#110C08] hover:brightness-120 text-[#FAF0D6] text-[16px] landscape-sm:text-[14px] lg:text-[1.45cqw] font-black tracking-[0.08em] inline-flex items-center gap-2 lg:gap-[0.5cqw] cursor-pointer shadow-[0_8px_20px_rgba(0,0,0,0.88),inset_0_1px_0_rgba(255,228,152,0.22)] transition-all"
                >
                  <Check className="w-5 h-5 landscape-sm:w-4 landscape-sm:h-4 lg:w-[1.55cqw] lg:h-[1.55cqw] text-[#F2E6CA]" strokeWidth={3.2} />
                  確認
                </button>
              </div>
            </BronzeFramePanel>
          </section>
        </div>
      </div>

      {/* ===== Match Statistics Modal ===== */}
      {showStatsModal && (
        <div
          className="fixed inset-0 z-50 bg-black/78 flex items-center justify-center p-3 sm:p-6 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))]"
          onClick={() => setShowStatsModal(false)}
        >
          <BronzeFramePanel
            className="w-full max-w-[680px] max-h-[86dvh]"
            innerClassName="bg-gradient-to-b from-[#1C1611] via-[#140F0B] to-[#0E0A08] p-4 sm:p-5 flex flex-col gap-3.5 overflow-y-auto thin-scroll"
          >
            <div
              className="flex items-center justify-between border-b border-[#9E784B]/45 pb-2.5"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-[3px] border border-[#9E784B] bg-[#241A12] flex items-center justify-center">
                  <MatchStatsBarsIcon />
                </div>
                <div>
                  <h2 className="text-[16px] font-black text-[#FAF0D6] leading-tight">
                    マッチ統計
                  </h2>
                  <div className="font-num text-[10.5px] font-bold text-[#BFA988]">
                    {info.modeName} · {info.turns}ターン · {info.isRetire ? 'リタイア' : '敗北'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  sound.select();
                  setShowStatsModal(false);
                }}
                aria-label="閉じる"
                className="p-1.5 rounded-[3px] border border-[#755A38] bg-[#211811] hover:border-[#FFE08A] text-[#E6CFA0] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Summary KPI tiles */}
            <div
              className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center"
              onClick={(e) => e.stopPropagation()}
            >
              {[
                { label: '総与ダメ', value: ms.totalDamageDealt, color: '#FF9E92', Icon: Swords },
                { label: '総被ダメ', value: ms.totalDamageTaken, color: '#DFB6FF', Icon: Swords },
                { label: '総回復', value: ms.totalHealingDone, color: '#A2F5AE', Icon: Heart },
                { label: '総シールド', value: ms.totalShieldGranted, color: '#93D4FF', Icon: Shield },
                { label: '使用枚数', value: ms.cardsPlayed, color: '#FFE08A', Icon: Layers },
                {
                  label: '撃破数',
                  value: `${ms.enemiesDefeated}/${ms.totalEnemies}`,
                  color: '#F5E8CE',
                  Icon: Trophy,
                },
              ].map((item) => (
                <div
                  key={item.label}
                  className="rounded-[3px] border border-white/10 bg-black/50 py-2 px-1"
                >
                  <div className="inline-flex items-center gap-1 text-[9.5px] font-bold text-[#B3A48C]">
                    <item.Icon className="w-2.5 h-2.5" style={{ color: item.color }} />
                    {item.label}
                  </div>
                  <div
                    className="font-num text-[16px] font-black mt-0.5 tabular-nums leading-none"
                    style={{ color: item.color }}
                  >
                    {item.value}
                  </div>
                </div>
              ))}
            </div>

            {/* Per-Unit Breakdown */}
            <div className="space-y-2" onClick={(e) => e.stopPropagation()}>
              <div className="text-[11px] font-black text-[#D8BE8E]">
                キャラクター別実績
              </div>
              <div className="space-y-1.5">
                {ms.unitStats.map((u) => {
                  const uCol = CHARACTER_COLOR_MAP[u.color];
                  const uRole = ROLE_META[u.role];
                  const dmgPct = Math.round((u.damageDealt / maxUnitDamage) * 100);
                  const hpPct = Math.max(0, Math.min(100, Math.round((u.hpRemaining / Math.max(1, u.maxHp)) * 100)));
                  return (
                    <div
                      key={u.uid}
                      className="rounded-[3px] border border-[#6E5637]/60 bg-black/45 p-2 flex flex-col sm:flex-row sm:items-center gap-2"
                    >
                      <div className="flex items-center gap-2 sm:w-[150px] shrink-0">
                        <div
                          className="w-8 h-8 rounded-full border flex items-center justify-center shrink-0"
                          style={{
                            borderColor: uCol.borderHex,
                            backgroundColor: `${uCol.softHex}33`,
                          }}
                        >
                          <CardPictogram
                            id={u.icon}
                            color={uCol.borderHex}
                            accent="#0D1117"
                            className="w-[70%] h-[70%]"
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="text-[12px] font-black text-[#FAF0D6] truncate leading-tight">
                            {u.name}
                          </div>
                          <div className="font-num text-[9.5px] font-bold text-[#BFA988]">
                            {uRole.shortLabel} · HP {u.hpRemaining}/{u.maxHp}
                          </div>
                          <div className="w-[82px] h-[3px] rounded-full bg-white/10 mt-0.5 overflow-hidden">
                            <div
                              className="h-full bg-[#54C268]"
                              style={{ width: `${hpPct}%` }}
                            />
                          </div>
                        </div>
                      </div>

                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-center justify-between font-num text-[10px] font-bold">
                          <span className="text-[#FF9E92]">与ダメ {u.damageDealt}</span>
                          <span className="text-[#C8BEB0] tabular-nums">
                            被ダメ {u.damageTaken} · 回復 {u.healingDone} · 盾 {u.shieldGranted} · 使用 {u.cardsPlayed}枚
                          </span>
                        </div>
                        <div className="h-[6px] rounded-full bg-white/10 overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-[#8E221A] to-[#FF6A57]"
                            style={{ width: `${dmgPct}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end pt-1" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => {
                  sound.select();
                  setShowStatsModal(false);
                }}
                className="px-5 py-1.5 rounded-[3px] border border-[#C9A060] bg-[#261C14] hover:bg-[#35261A] text-[12px] font-black text-[#FFE8A6] cursor-pointer"
              >
                閉じる
              </button>
            </div>
          </BronzeFramePanel>
        </div>
      )}
    </div>
  );
};
