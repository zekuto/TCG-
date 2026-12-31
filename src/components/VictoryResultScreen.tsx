import React, { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import {
  CHARACTER_COLOR_MAP,
  CharacterConfig,
  ROLE_META,
} from '../game/characters';
import { CardPictogram } from '../game/pictograms';
import { sound } from '../game/sound';
import type { BattleMatchStats } from './DefeatResultScreen';

export interface VictoryResultInfo {
  modeName: string;
  turns: number;
  formationName: string;
  squadCount: number;
  featuredCharacter: CharacterConfig;
  level: number;
  leveledUp: boolean;
  expGain: number;
  prevCurrentExp: number;
  prevNextLevelExp: number;
  currentExp: number;
  nextLevelExp: number;
  rewards: {
    monsterShard: number;
    magicShard: number;
    manaShard: number;
  };
  rewardTotals?: {
    monster: number;
    magic: number;
    mana: number;
  };
  matchStats: BattleMatchStats;
}

interface VictoryResultScreenProps {
  info: VictoryResultInfo;
  onConfirm: () => void;
}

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

const RewardShardBadge: React.FC<{
  variant: 'monster' | 'magic' | 'mana';
  count: number;
  totalAfter?: number;
  label: string;
  shortLabel: string;
}> = ({ variant, count, totalAfter, label, shortLabel }) => {
  const palette =
    variant === 'monster'
      ? {
          outer: '#7AA8C4',
          outerDark: '#1E3C52',
          gemMain: '#3898CC',
          gemLight: '#9CE0FF',
          gemDark: '#144B6E',
          bg: '#0E2434',
        }
      : variant === 'magic'
        ? {
            outer: '#D6AE60',
            outerDark: '#523811',
            gemMain: '#D49A28',
            gemLight: '#FFE99E',
            gemDark: '#704B08',
            bg: '#2A1E08',
          }
        : {
            outer: '#C8CFD8',
            outerDark: '#3E454F',
            gemMain: '#8B96A4',
            gemLight: '#F2F6FA',
            gemDark: '#48505B',
            bg: '#1A1E24',
          };

  const tooltip =
    typeof totalAfter === 'number'
      ? `${label} +${count}（所持 ${totalAfter}）`
      : `${label} +${count}`;

  return (
    <div title={tooltip} className="flex flex-col items-center gap-1 select-none">
      <div className="relative flex flex-col items-center justify-center w-[48px] h-[52px] lg:w-[3.7cqw] lg:h-[4.0cqw]">
        <svg viewBox="0 0 64 68" className="w-full h-full drop-shadow-[0_6px_12px_rgba(0,0,0,0.85)]" aria-hidden="true">
          {/* Stepped octagonal medallion housing */}
          <polygon
            points="19,3 45,3 61,19 61,45 45,61 19,61 3,45 3,19"
            fill={palette.outerDark}
            stroke={palette.outer}
            strokeWidth="3.2"
          />
          <polygon
            points="21,8 43,8 56,21 56,43 43,56 21,56 8,43 8,21"
            fill={palette.bg}
            stroke={palette.gemLight}
            strokeWidth="1.2"
            strokeOpacity="0.6"
          />
          {/* Faceted crystal shard emblem */}
          <polygon
            points="32,14 44,28 38,48 26,48 20,28"
            fill={palette.gemMain}
            stroke={palette.gemLight}
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <polygon points="32,14 44,28 32,31" fill={palette.gemLight} fillOpacity="0.58" />
          <polygon points="32,31 44,28 38,48" fill={palette.gemDark} fillOpacity="0.52" />
          <polygon points="32,14 32,48 26,48 20,28" fill={palette.gemDark} fillOpacity="0.22" />
          <line x1="32" y1="14" x2="32" y2="48" stroke={palette.gemLight} strokeWidth="1" strokeOpacity="0.6" />
        </svg>
        <span
          className="font-num absolute bottom-[-1px] lg:bottom-[-0.15cqh] text-[13px] lg:text-[1.02cqw] font-black leading-none text-[#F7F1E2] tabular-nums"
          style={{
            textShadow:
              '-1.5px -1.5px 0 #0A0705, 1.5px -1.5px 0 #0A0705, -1.5px 1.5px 0 #0A0705, 1.5px 1.5px 0 #0A0705, 0 2px 5px rgba(0,0,0,0.95)',
          }}
        >
          +{count}
        </span>
      </div>
      <span className="text-[9.5px] lg:text-[0.68cqw] font-bold text-[#D9C7A3] leading-none whitespace-nowrap">
        {shortLabel}
      </span>
    </div>
  );
};

export const VictoryResultScreen: React.FC<VictoryResultScreenProps> = ({
  info,
  onConfirm,
}) => {
  const char = info.featuredCharacter;
  const col = CHARACTER_COLOR_MAP[char.color];
  const roleMeta = ROLE_META[char.role];

  const targetPct = Math.max(
    0,
    Math.min(100, (info.currentExp / Math.max(1, info.nextLevelExp)) * 100),
  );
  const startPct = info.leveledUp
    ? 0
    : Math.max(
        0,
        Math.min(
          targetPct,
          (info.prevCurrentExp / Math.max(1, info.prevNextLevelExp)) * 100,
        ),
      );
  const [barPct, setBarPct] = useState(startPct);

  useEffect(() => {
    setBarPct(startPct);
    const id = window.requestAnimationFrame(() => {
      window.setTimeout(() => setBarPct(targetPct), 160);
    });
    return () => window.cancelAnimationFrame(id);
  }, [startPct, targetPct]);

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
          {/* ===== LEFT SIDE: Dynamic Battle Artwork + Golden VICTORY Watermark + Bottom Quote ===== */}
          <section className="relative min-h-[290px] sm:min-h-[360px] landscape-sm:min-h-0 lg:min-h-0 h-full overflow-hidden flex flex-col justify-end p-4 pt-[max(1rem,env(safe-area-inset-top))] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] landscape-sm:p-3 landscape-sm:pl-[max(0.75rem,env(safe-area-inset-left))] lg:p-0 bg-[#050609]">
            <svg
              viewBox="0 0 640 720"
              preserveAspectRatio="xMidYMid slice"
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 w-full h-full"
            >
              <defs>
                <linearGradient id="vicNightBg" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#080A14" />
                  <stop offset="38%" stopColor="#1B2136" />
                  <stop offset="72%" stopColor="#191624" />
                  <stop offset="100%" stopColor="#050508" />
                </linearGradient>
                <radialGradient id="vicGoldBloom" cx="50%" cy="46%" r="48%">
                  <stop offset="0%" stopColor="#FFE69A" stopOpacity="0.44" />
                  <stop offset="36%" stopColor="#C9962C" stopOpacity="0.2" />
                  <stop offset="100%" stopColor="#0C0B10" stopOpacity="0" />
                </radialGradient>
                <linearGradient id="vicSlash" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#DCE8FF" stopOpacity="0" />
                  <stop offset="48%" stopColor="#FFEAB5" stopOpacity="0.78" />
                  <stop offset="100%" stopColor="#5D8CE0" stopOpacity="0" />
                </linearGradient>
                <linearGradient id="vicBlueSweep" x1="0%" y1="100%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#0A1730" stopOpacity="0" />
                  <stop offset="52%" stopColor="#3B6EB8" stopOpacity="0.35" />
                  <stop offset="100%" stopColor="#8FD0FF" stopOpacity="0.06" />
                </linearGradient>
              </defs>

              <rect width="640" height="720" fill="url(#vicNightBg)" />
              <ellipse cx="320" cy="336" rx="285" ry="260" fill="url(#vicGoldBloom)" />

              {/* Sweeping motion ribbons echoing dynamic blade victory art */}
              <path
                d="M -20 560 C 120 440, 290 360, 660 220 L 660 310 C 310 430, 140 500, -20 620 Z"
                fill="url(#vicBlueSweep)"
              />
              <path
                d="M 40 120 C 210 210, 420 190, 660 95 L 660 148 C 430 232, 220 250, 40 165 Z"
                fill="#121826"
                opacity="0.72"
              />

              {/* Diagonal golden & crimson energy streaks */}
              <g opacity="0.72">
                <polygon points="88,650 560,115 574,126 104,662" fill="url(#vicSlash)" opacity="0.58" />
                <polygon points="18,480 420,250 426,258 26,489" fill="url(#vicSlash)" opacity="0.4" />
                <polygon points="240,660 638,340 644,349 248,668" fill="#5CA8FF" opacity="0.28" />
                <polygon points="360,640 630,458 634,464 366,646" fill="#E04E38" opacity="0.34" />
              </g>

              {/* Soft ambient embers */}
              <g opacity="0.65">
                {[
                  { x: 112, y: 240, r: 2.2, c: '#FFE496' },
                  { x: 205, y: 162, r: 1.8, c: '#B8D8FF' },
                  { x: 468, y: 186, r: 2.5, c: '#FFE69C' },
                  { x: 528, y: 294, r: 2.0, c: '#9CCBFF' },
                  { x: 174, y: 452, r: 1.9, c: '#FFCA66' },
                  { x: 432, y: 498, r: 2.4, c: '#FFE599' },
                  { x: 554, y: 438, r: 1.7, c: '#FF755D' },
                  { x: 312, y: 128, r: 1.6, c: '#FFF2C4' },
                ].map((dot, idx) => (
                  <circle key={idx} cx={dot.x} cy={dot.y} r={dot.r} fill={dot.c} />
                ))}
              </g>
            </svg>

            {/* Feathered heavy black vignette merging smoothly into right panels */}
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                boxShadow: 'inset 0 0 85px 38px #050507',
                background:
                  'linear-gradient(90deg, rgba(4,4,6,0.88) 0%, rgba(4,4,6,0) 14%, rgba(4,4,6,0) 78%, rgba(8,6,5,0.98) 100%), linear-gradient(180deg, rgba(4,4,6,0.86) 0%, rgba(4,4,6,0) 18%, rgba(4,4,6,0) 62%, rgba(4,4,6,0.92) 100%)',
              }}
            />

            {/* Featured Victorious Character Emblem */}
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center pb-[12%] landscape-sm:pb-[8%] lg:pb-[10%]">
              <div className="relative flex flex-col items-center">
                <div
                  className="w-[144px] h-[144px] sm:w-[172px] sm:h-[172px] landscape-sm:w-[116px] landscape-sm:h-[116px] lg:w-[15.2cqw] lg:h-[15.2cqw] rounded-full border-[2.5px] flex items-center justify-center shadow-[0_0_54px_rgba(248,200,82,0.3),inset_0_0_26px_rgba(0,0,0,0.84)]"
                  style={{
                    borderColor: 'rgba(255, 224, 138, 0.78)',
                    background: `radial-gradient(circle at 50% 34%, ${col.softHex}66 0%, #241D14 66%, #0B0907 100%)`,
                  }}
                >
                  <CardPictogram
                    id={char.icon}
                    color="#FFF4D2"
                    accent="#161009"
                    className="w-[68%] h-[68%] drop-shadow-[0_6px_16px_rgba(0,0,0,0.9)]"
                  />
                </div>
                <div className="mt-2.5 landscape-sm:mt-1.5 flex items-center gap-2 px-3 py-0.5 rounded-[2px] border border-[#E8C478]/35 bg-black/58">
                  <span className="text-[10px] lg:text-[0.7cqw] font-bold text-[#E8CF96]">
                    {roleMeta.label}
                  </span>
                  <span className="text-[12px] landscape-sm:text-[11px] lg:text-[0.88cqw] font-black text-[#FAF3E2] tracking-wider">
                    {char.name}
                  </span>
                </div>
              </div>
            </div>

            {/* Translucent Overlapping Golden VICTORY Stamp Watermark (bottom-right of artwork) */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute right-[3%] bottom-[8%] landscape-sm:bottom-[4%] lg:bottom-[9%] z-10 opacity-45 rotate-[-10deg] select-none"
            >
              <div
                className="font-num font-black tracking-[0.05em] text-[52px] sm:text-[64px] landscape-sm:text-[40px] lg:text-[5.2cqw] leading-none"
                style={{
                  color: '#E5A81C',
                  textShadow:
                    '0 0 22px rgba(255, 198, 52, 0.85), 0 2px 6px rgba(0,0,0,0.95)',
                  WebkitTextStroke: '1.5px rgba(255, 238, 170, 0.82)',
                }}
              >
                VICTORY
              </div>
            </div>
          </section>

          {/* ===== RIGHT SIDE: Two Stacked Antique-Bronze Panels ===== */}
          <section className="relative h-full flex flex-col justify-center gap-3 landscape-sm:gap-2 lg:gap-[2.4cqh] p-4 pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] landscape-sm:pt-[max(0.5rem,env(safe-area-inset-top))] landscape-sm:pb-[max(0.5rem,env(safe-area-inset-bottom))] landscape-sm:pl-2 landscape-sm:pr-[max(0.75rem,env(safe-area-inset-right))] lg:p-0 lg:pr-[2.2%] lg:pl-[1.2%] lg:pt-[8.8%] lg:pb-[10.4%]">
            {/* Upper Panel: 戦闘勝利 + LV / EXP Progress Bar */}
            <BronzeFramePanel
              className="w-full lg:h-[31.5%] shrink-0"
              innerClassName="min-h-[112px] landscape-sm:min-h-0 lg:min-h-0 bg-gradient-to-r from-[#0F0A07] via-[#1C130C] to-[#281A10] flex flex-col justify-center gap-3 landscape-sm:gap-1.5 lg:gap-[2.2cqh] px-6 py-4 landscape-sm:px-4 landscape-sm:py-2.5 lg:px-[4.0cqw] lg:py-[2.0cqh]"
            >
              <div className="pointer-events-none absolute inset-x-[4%] bottom-[8px] h-[1px] bg-gradient-to-r from-transparent via-[#A8804C]/45 to-[#C99B58]/60" />

              {/* Title Row */}
              <div className="flex justify-end">
                <h1
                  className="text-[34px] sm:text-[42px] landscape-sm:text-[26px] lg:text-[3.55cqw] font-black tracking-[0.06em] leading-none"
                  style={{
                    color: '#F2BC3C',
                    textShadow:
                      '2px 3px 0 rgba(0,0,0,0.95), 0 0 20px rgba(242,188,60,0.38)',
                  }}
                >
                  戦闘勝利
                </h1>
              </div>

              {/* Level & EXP Bar Row */}
              <div className="flex items-end gap-4 landscape-sm:gap-3 lg:gap-[1.6cqw] lg:pl-[24%]">
                <div className="flex items-baseline gap-2 shrink-0">
                  <div className="font-num font-black text-[22px] landscape-sm:text-[18px] lg:text-[1.95cqw] leading-none tracking-[0.02em] text-[#F5E8C8] tabular-nums">
                    <span className="text-[16px] landscape-sm:text-[13px] lg:text-[1.3cqw] mr-0.5 text-[#E5D3AC]">LV.</span>
                    {info.level}
                  </div>
                  {info.leveledUp && (
                    <span className="font-num text-[10px] lg:text-[0.72cqw] font-black px-1.5 py-0.5 rounded-[2px] border border-[#FFE07A] bg-[#4A320C] text-[#FFE89C] leading-none tracking-wider">
                      LEVEL UP!
                    </span>
                  )}
                </div>

                <div className="flex-1 min-w-0 space-y-1 lg:space-y-[0.55cqh]">
                  <div className="flex items-baseline justify-between gap-2 font-num leading-none">
                    <div className="flex items-baseline gap-1">
                      <span className="text-[11px] lg:text-[0.8cqw] font-bold text-[#C7B390]">
                        EXP
                      </span>
                      <span className="text-[15px] landscape-sm:text-[13px] lg:text-[1.2cqw] font-black text-[#F5BC38] tabular-nums">
                        +{info.expGain}
                      </span>
                    </div>
                    <span className="text-[11px] lg:text-[0.82cqw] font-bold text-[#F0E2C2] tabular-nums">
                      {info.currentExp}/{info.nextLevelExp}
                    </span>
                  </div>

                  {/* Thin crimson-to-amber EXP progress bar */}
                  <div className="h-[7px] lg:h-[0.95cqh] w-full rounded-[1px] border border-[#7A5D3B]/85 bg-[#1B130D] overflow-hidden shadow-[inset_0_1px_4px_rgba(0,0,0,0.85)]">
                    <div
                      className="h-full bg-gradient-to-r from-[#6E1A11] via-[#BA351B] to-[#E85826] transition-[width] duration-700 ease-out"
                      style={{ width: `${barPct}%` }}
                    />
                  </div>
                </div>
              </div>
            </BronzeFramePanel>

            {/* Lower Panel: Clear Rewards (actual awarded shards) + 確認 Button */}
            <BronzeFramePanel
              className="w-full flex-1 min-h-[210px] landscape-sm:min-h-0 lg:min-h-0"
              innerClassName="bg-gradient-to-b from-[#201710] via-[#17110C] to-[#110C08] flex flex-col justify-end px-5 py-4 landscape-sm:px-3.5 landscape-sm:py-3 lg:px-[2.4cqw] lg:py-[3.2cqh]"
            >
              {/* Bottom Action & Rewards Row */}
              <div className="flex flex-wrap landscape-sm:flex-nowrap lg:flex-nowrap items-end justify-between gap-4 landscape-sm:gap-2 lg:gap-[1.6cqw]">
                {/* Left Group: クリア報酬 (3 actual shard rewards matching VendingScreen) */}
                <div className="flex flex-col items-start gap-2 landscape-sm:gap-1.5 lg:gap-[1.2cqh]">
                  <span className="inline-block px-3 py-[3px] lg:px-[0.95cqw] lg:py-[0.45cqh] rounded-[2px] border border-[#9E7A4C]/90 bg-[#2A1F16] text-[11px] landscape-sm:text-[10px] lg:text-[0.86cqw] font-black text-[#E8CFA0] leading-none shadow-[inset_0_1px_0_rgba(255,228,152,0.16)]">
                    クリア報酬（破片）
                  </span>
                  <div className="flex items-start gap-3 landscape-sm:gap-2 lg:gap-[1.0cqw]">
                    <RewardShardBadge
                      variant="monster"
                      count={info.rewards.monsterShard}
                      totalAfter={info.rewardTotals?.monster}
                      label="モンスター破片"
                      shortLabel="モンスター"
                    />
                    <RewardShardBadge
                      variant="magic"
                      count={info.rewards.magicShard}
                      totalAfter={info.rewardTotals?.magic}
                      label="魔法破片"
                      shortLabel="魔法"
                    />
                    <RewardShardBadge
                      variant="mana"
                      count={info.rewards.manaShard}
                      totalAfter={info.rewardTotals?.mana}
                      label="マナ破片"
                      shortLabel="マナ"
                    />
                  </div>
                </div>

                {/* Right Group: ✓ 確認 */}
                <button
                  type="button"
                  onClick={() => {
                    sound.select();
                    onConfirm();
                  }}
                  className="ml-auto shrink-0 min-h-[48px] landscape-sm:min-h-[42px] px-7 py-2.5 landscape-sm:px-5 landscape-sm:py-1.5 lg:px-[2.45cqw] lg:py-[1.65cqh] rounded-[3px] border-[2.5px] border-[#C9A060] hover:border-[#FFE498] bg-gradient-to-b from-[#2A2018] via-[#1C150F] to-[#110C08] hover:brightness-120 text-[#FAF0D6] text-[16px] landscape-sm:text-[14px] lg:text-[1.45cqw] font-black tracking-[0.08em] inline-flex items-center gap-2 lg:gap-[0.5cqw] cursor-pointer shadow-[0_8px_20px_rgba(0,0,0,0.88),inset_0_1px_0_rgba(255,228,152,0.22)] transition-all"
                >
                  <Check
                    className="w-5 h-5 landscape-sm:w-4 landscape-sm:h-4 lg:w-[1.55cqw] lg:h-[1.55cqw] text-[#F2E6CA]"
                    strokeWidth={3.2}
                  />
                  確認
                </button>
              </div>
            </BronzeFramePanel>
          </section>
        </div>
      </div>
    </div>
  );
};
