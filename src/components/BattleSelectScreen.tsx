import React, { useState } from 'react';
import {
  Flame,
  Play,
  ScrollText,
  Shield,
  Sparkles,
  Target,
  X,
} from 'lucide-react';
import { CustomDeckPreset } from '../game/cards';
import { CardPictogram } from '../game/pictograms';
import { DeckId, Difficulty, MatchStats, TempoMode } from '../game/types';
import { ConsoleBottomBar, ConsoleNavTab } from './ConsoleBottomBar';
import { PARCHMENT_INSET_CLASS, ParchmentModalFrame } from './ParchmentFrame';

export interface BattleModeConfig {
  id: string;
  name: string;
  sectorCode: string;
  sectorLabel: string;
  enemyDeck: DeckId;
  enemyDeckName: string;
  difficulty: Difficulty;
  suggestedTempo?: TempoMode;
  description: string;
  icon: string;
  borderColor: string;
  glowColor: string;
  bgGradient: string;
  textColor: string;
  mapX: number;
  mapY: number;
}

export const BATTLE_MODES: BattleModeConfig[] = [
  {
    id: 'practice',
    name: '基礎演習',
    sectorCode: 'N',
    sectorLabel: 'SECTOR 01',
    enemyDeck: 'balance',
    enemyDeckName: '均衡の書',
    difficulty: 'normal',
    suggestedTempo: 'relaxed',
    description: '基本の流れとマナ配分を確かめる穏やかな対戦。',
    icon: 'mon_slime',
    borderColor: '#C99A4E',
    glowColor: 'rgba(201,154,78,0.45)',
    bgGradient: 'linear-gradient(135deg, #3B2D17 0%, #1C160C 100%)',
    textColor: '#FFE08A',
    mapX: 112,
    mapY: 112,
  },
  {
    id: 'standard',
    name: '標準対戦',
    sectorCode: 'P',
    sectorLabel: 'SECTOR 02',
    enemyDeck: 'balance',
    enemyDeckName: '均衡の書',
    difficulty: 'normal',
    description: '守護と回復を備えた標準バランス編成との勝負。',
    icon: 'mon_turtle',
    borderColor: '#B8C4D4',
    glowColor: 'rgba(184,196,212,0.42)',
    bgGradient: 'linear-gradient(135deg, #242C36 0%, #12171D 100%)',
    textColor: '#F2F6FC',
    mapX: 256,
    mapY: 96,
  },
  {
    id: 'rush',
    name: '速攻対戦',
    sectorCode: 'H',
    sectorLabel: 'SECTOR 03',
    enemyDeck: 'rush',
    enemyDeckName: '疾風の牙',
    difficulty: 'normal',
    description: '序盤から攻め込む速攻編成を迎え撃つ緊張戦。',
    icon: 'mon_hawk',
    borderColor: '#7294B8',
    glowColor: 'rgba(114,148,184,0.45)',
    bgGradient: 'linear-gradient(135deg, #24374A 0%, #121B24 100%)',
    textColor: '#D6EBFF',
    mapX: 344,
    mapY: 168,
  },
  {
    id: 'strong',
    name: '強敵挑戦',
    sectorCode: 'D',
    sectorLabel: 'SECTOR 04',
    enemyDeck: 'balance',
    enemyDeckName: '均衡の書',
    difficulty: 'hard',
    description: '手堅い読みを仕掛けてくる上位AIとの真剣勝負。',
    icon: 'mon_golem',
    borderColor: '#37C266',
    glowColor: 'rgba(55,194,102,0.48)',
    bgGradient: 'linear-gradient(135deg, #103A20 0%, #091B10 100%)',
    textColor: '#A6F5BD',
    mapX: 274,
    mapY: 252,
  },
  {
    id: 'online_pvp',
    name: 'オンラインPVP',
    sectorCode: 'VS',
    sectorLabel: 'SECTOR 05',
    enemyDeck: 'rush',
    enemyDeckName: '全国のプレイヤー',
    difficulty: 'hard',
    description: 'リアルタイムで他のプレイヤーと対戦（クイックマッチ・ルーム作成・コード参加）。',
    icon: 'mon_bird',
    borderColor: '#4DB6E8',
    glowColor: 'rgba(77,182,232,0.58)',
    bgGradient: 'linear-gradient(135deg, #10324A 0%, #091926 100%)',
    textColor: '#A8E4FF',
    mapX: 164,
    mapY: 316,
  },
];

interface BattleSelectScreenProps {
  activePreset: CustomDeckPreset;
  activeFormationName?: string;
  activeFormationIcon?: string;
  activeFormationBadge?: string;
  deployedCount?: number;
  stats: MatchStats;
  onStartMode: (mode: BattleModeConfig) => void;
  onNavigateTab: (tab: ConsoleNavTab) => void;
  onUiClick?: () => void;
}

const MODE_CLIP = 'polygon(7% 0%, 93% 0%, 100% 22%, 100% 78%, 93% 100%, 7% 100%, 0% 78%, 0% 22%)';
const CARD_CLIP = 'polygon(9% 0%, 91% 0%, 100% 8%, 100% 92%, 91% 100%, 9% 100%, 0% 92%, 0% 8%)';

export const BattleSelectScreen: React.FC<BattleSelectScreenProps> = ({
  activePreset,
  activeFormationName,
  activeFormationIcon,
  activeFormationBadge,
  stats,
  onStartMode,
  onNavigateTab,
  onUiClick,
}) => {
  const [selectedModeId, setSelectedModeId] = useState<string>('standard');
  const [recordModalOpen, setRecordModalOpen] = useState<boolean>(false);

  const selectedMode =
    BATTLE_MODES.find((m) => m.id === selectedModeId) ?? BATTLE_MODES[1];
  const displayName = activeFormationName ?? activePreset.name;
  const displayIcon = activeFormationIcon ?? activePreset.icon;
  const displayBadge = activeFormationBadge ?? '出撃 5/5';
  const playClick = () => onUiClick?.();

  const handleLaunch = (mode: BattleModeConfig) => {
    playClick();
    onStartMode(mode);
  };

  return (
    <div className="relative h-dvh w-full overflow-hidden select-none bg-[#100C09] text-[#F2E9CE] flex items-center justify-center">
      {/* Dark industrial backdrop */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at 30% 42%, rgba(84, 52, 24, 0.34) 0%, rgba(20, 14, 10, 0.94) 60%, rgba(7, 5, 4, 1) 100%)',
        }}
      />

      {/* ===== Proportional 16:9 Stage (>= 1024px) ===== */}
      <div className="console-stage flex flex-col">
        {/* Industrial conduits, analog dials & lower rocker panel matching screenshot */}
        <svg
          className="pointer-events-none hidden lg:block absolute inset-0 w-full h-full opacity-38"
          viewBox="0 0 1920 1080"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {/* Vertical conduits behind left & center */}
          <rect x="364" y="0" width="16" height="1080" fill="#3A281A" />
          <rect x="392" y="0" width="6" height="1080" fill="#5A3F25" />
          <rect x="495" y="0" width="26" height="1080" fill="#1C140F" />
          {/* Left analog dials peeking beneath left cards */}
          <circle cx="350" cy="730" r="76" fill="#0B0908" stroke="#5A3F25" strokeWidth="6" />
          <circle cx="350" cy="730" r="58" fill="none" stroke="#8C6239" strokeWidth="2" strokeDasharray="6 6" />
          <circle cx="536" cy="730" r="76" fill="#0B0908" stroke="#5A3F25" strokeWidth="6" />
          <circle cx="536" cy="730" r="58" fill="none" stroke="#8C6239" strokeWidth="2" strokeDasharray="6 6" />
          {/* Lower rocker switch console under radar monitor */}
          <rect x="970" y="790" width="430" height="118" rx="8" fill="#1A1410" stroke="#5E4328" strokeWidth="3" />
          {[0, 1, 2, 3].map((i) => (
            <rect
              key={i}
              x={1010 + i * 78}
              y={818}
              width="52"
              height="62"
              rx="6"
              fill="#2B2119"
              stroke="#7A5835"
              strokeWidth="3"
            />
          ))}
          {/* Right mini oscilloscope */}
          <rect x="1450" y="788" width="320" height="124" rx="6" fill="#0D1112" stroke="#5E4328" strokeWidth="3" />
          <line x1="1474" y1="862" x2="1746" y2="862" stroke="#6E8282" strokeWidth="2" strokeDasharray="6 6" />
        </svg>

        {/* ===== DESKTOP EXACT 16:9 LAYOUT (>= 1024px) ===== */}
        <div className="hidden lg:block absolute inset-0 z-10">
          {/* Left Column: Top Event Card (x:4.1% y:13.5% w:18.8% h:44.8%) */}
          <button
            type="button"
            onClick={() => handleLaunch(BATTLE_MODES[4])}
            className="group absolute p-[3px] bg-gradient-to-b from-[#D9C08C] via-[#8E2A22] to-[#52110C] shadow-[0_10px_28px_rgba(0,0,0,0.82)] cursor-pointer transition-transform hover:-translate-y-0.5 active:scale-[0.985]"
            style={{
              left: '4.1%',
              top: '13.5%',
              width: '18.8%',
              height: '44.8%',
              clipPath: CARD_CLIP,
            }}
          >
            <div
              className="w-full h-full bg-gradient-to-b from-[#301110] via-[#1C0A09] to-[#120706] flex flex-col justify-between p-[1.1cqw] text-center relative overflow-hidden"
              style={{ clipPath: CARD_CLIP }}
            >
              <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_38%,rgba(224,61,45,0.34),transparent_65%)]" />
              <div className="relative z-10 text-[0.75cqw] font-num font-black tracking-[0.2em] text-[#FFE08A]">
                SPECIAL DUEL
              </div>
              <div className="relative z-10 flex flex-col items-center gap-[1.1cqh]">
                <div className="w-[6.2cqw] h-[6.2cqw] rounded-full border-2 border-[#EAB731] bg-[#2D100D] flex items-center justify-center shadow-[0_0_24px_rgba(224,61,45,0.45)] group-hover:scale-105 transition-transform">
                  <CardPictogram
                    id="mon_dragon"
                    color="#FFE08A"
                    accent="#2D100D"
                    className="w-[70%] h-[70%]"
                  />
                </div>
                <div className="font-black text-[1.6cqw] tracking-wide text-white drop-shadow leading-tight">
                  竜王決戦
                </div>
                <div className="text-[0.8cqw] font-bold text-[#F3B5A8]">
                  最難関AI · 疾風の牙
                </div>
              </div>
              <div className="relative z-10 py-[0.85cqh] rounded-[2px] bg-[#150A09]/92 border border-[#C99A4E]/80 text-[0.85cqw] font-black text-[#FFE08A] inline-flex items-center justify-center gap-[0.35cqw]">
                <Flame className="w-[0.95cqw] h-[0.95cqw] text-[#E04D3B]" />
                挑戦受付中
              </div>
            </div>
          </button>

          {/* Left Column: Bottom Record Card (x:4.1% y:61.2% w:18.8% h:22.8%) */}
          <button
            type="button"
            onClick={() => {
              playClick();
              setRecordModalOpen(true);
            }}
            className="group absolute p-[3px] bg-gradient-to-b from-[#D9C08C] via-[#8E2A22] to-[#52110C] shadow-[0_8px_22px_rgba(0,0,0,0.8)] cursor-pointer transition-transform hover:-translate-y-0.5"
            style={{
              left: '4.1%',
              top: '61.2%',
              width: '18.8%',
              height: '22.8%',
              clipPath: CARD_CLIP,
            }}
          >
            <div
              className="w-full h-full bg-gradient-to-b from-[#2A1B12] to-[#140D09] flex flex-col justify-between p-[1.0cqw] text-left"
              style={{ clipPath: CARD_CLIP }}
            >
              <div className="text-[0.95cqw] font-black text-[#FFE08A] tracking-wide text-center border-b border-[#8A6A3E]/45 pb-[0.6cqh]">
                戦績記録
              </div>
              <div className="flex items-center justify-between gap-[0.8cqw] px-[0.4cqw]">
                <div className="w-[3.4cqw] h-[3.4cqw] rounded-[4px] bg-[#3D2417] border border-[#C9A66B]/75 flex items-center justify-center shrink-0">
                  <ScrollText className="w-[1.8cqw] h-[1.8cqw] text-[#FFE08A]" />
                </div>
                <div className="flex-1 text-right">
                  <div className="text-[0.72cqw] font-bold text-[#D9C79E]">累計勝利</div>
                  <div className="font-num font-black text-[2.0cqw] text-white leading-none tabular-nums">
                    ×{stats.wins}
                  </div>
                </div>
              </div>
            </div>
          </button>

          {/* Center Column: 5 Stacked Chamfered Mode Banners (x:27.6% y:10.6% w:14.0% h:73.2%) */}
          <nav
            aria-label="対戦モード選択"
            className="absolute flex flex-col justify-between"
            style={{
              left: '27.6%',
              top: '10.6%',
              width: '14.0%',
              height: '73.2%',
            }}
          >
            {BATTLE_MODES.map((mode) => {
              const active = selectedModeId === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => {
                    playClick();
                    setSelectedModeId(mode.id);
                  }}
                  style={{
                    clipPath: MODE_CLIP,
                    background: mode.borderColor,
                    boxShadow: active ? `0 0 18px ${mode.glowColor}` : '0 4px 12px rgba(0,0,0,0.65)',
                    height: '17.8%',
                  }}
                  className="p-[2.5px] w-full transition-transform cursor-pointer hover:scale-[1.02] active:scale-[0.98]"
                >
                  <div
                    style={{
                      clipPath: MODE_CLIP,
                      background: mode.bgGradient,
                    }}
                    className={[
                      'w-full h-full px-[0.8cqw] flex flex-col items-center justify-center relative overflow-hidden',
                      active ? 'brightness-125' : 'opacity-84 hover:opacity-100',
                    ].join(' ')}
                  >
                    <span className="pointer-events-none absolute right-[-6%] bottom-[-14%] opacity-22">
                      <CardPictogram
                        id={mode.icon}
                        color={mode.textColor}
                        accent="#000000"
                        className="w-[4.2cqw] h-[4.2cqw]"
                      />
                    </span>
                    <span
                      className="text-[0.62cqw] font-num font-black tracking-[0.18em] opacity-80 leading-none mb-[0.35cqh]"
                      style={{ color: mode.textColor }}
                    >
                      {mode.sectorLabel}
                    </span>
                    <span
                      className="font-black text-[1.28cqw] tracking-wide drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)] whitespace-nowrap"
                      style={{ color: mode.textColor }}
                    >
                      {mode.name}
                    </span>
                  </div>
                </button>
              );
            })}
          </nav>

          {/* Right Large CRT Radar Monitor (x:43.2% y:8.5% w:56.8% h:60.5%) */}
          <section
            className="absolute"
            style={{
              left: '43.2%',
              top: '8.5%',
              width: '56.8%',
              height: '60.5%',
            }}
          >
            <div className="relative w-full h-full rounded-l-[0.8cqw] bg-gradient-to-br from-[#4D2614] via-[#2C150C] to-[#1A0D07] border-y-[3px] border-l-[3px] border-[#9C6C3A] shadow-[0_14px_40px_rgba(0,0,0,0.88),inset_0_1px_0_rgba(240,198,77,0.3)] p-[1.1cqw] pr-[0.4cqw] flex flex-col">
              <div className="relative flex-1 min-h-0 rounded-l-[0.35cqw] border-[3px] border-[#0C0806] bg-[#140505] overflow-hidden shadow-[inset_0_0_40px_rgba(0,0,0,0.95)]">
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background:
                      'radial-gradient(circle at 38% 50%, rgba(168, 18, 22, 0.56) 0%, rgba(78, 8, 10, 0.55) 45%, rgba(12, 4, 4, 0.98) 88%)',
                  }}
                />

                {/* Crimson Sector Radar SVG */}
                <svg
                  className="absolute inset-0 w-full h-full"
                  viewBox="0 0 700 400"
                  preserveAspectRatio="xMidYMid slice"
                >
                  <defs>
                    <pattern id="radarGrid" width="40" height="40" patternUnits="userSpaceOnUse">
                      <path
                        d="M 40 0 L 0 0 0 40"
                        fill="none"
                        stroke="#D63232"
                        strokeOpacity="0.14"
                        strokeWidth="1"
                      />
                    </pattern>
                  </defs>
                  <rect width="700" height="400" fill="url(#radarGrid)" />
                  <polygon
                    points="260,12 420,56 490,196 420,350 240,388 86,320 46,164 130,52"
                    fill="none"
                    stroke="#E04842"
                    strokeOpacity="0.45"
                    strokeWidth="1.5"
                  />
                  <polygon
                    points="262,72 374,104 422,200 370,304 252,332 146,278 122,172 178,100"
                    fill="#961012"
                    fillOpacity="0.18"
                    stroke="#E04842"
                    strokeOpacity="0.5"
                    strokeWidth="1.2"
                  />
                  <polygon
                    points="262,134 328,154 352,208 320,260 256,274 202,240 190,188 220,148"
                    fill="#B8161A"
                    fillOpacity="0.24"
                    stroke="#F06A62"
                    strokeOpacity="0.55"
                    strokeWidth="1.2"
                  />
                  <line x1="262" y1="200" x2="46" y2="164" stroke="#E04842" strokeOpacity="0.28" strokeWidth="1" />
                  <line x1="262" y1="200" x2="260" y2="12" stroke="#E04842" strokeOpacity="0.28" strokeWidth="1" />
                  <line x1="262" y1="200" x2="490" y2="196" stroke="#E04842" strokeOpacity="0.28" strokeWidth="1" />
                  <line x1="262" y1="200" x2="240" y2="388" stroke="#E04842" strokeOpacity="0.28" strokeWidth="1" />
                  <path
                    d="M 556 12 Q 596 200 546 392"
                    fill="none"
                    stroke="#F0564A"
                    strokeOpacity="0.7"
                    strokeWidth="2.5"
                  />
                  <path
                    d="M 556 12 Q 596 200 546 392"
                    fill="none"
                    stroke="#FFD2CC"
                    strokeOpacity="0.65"
                    strokeWidth="9"
                    strokeDasharray="2 14"
                  />
                  <g transform="translate(612, 336)" stroke="#E8584E" strokeOpacity="0.78">
                    <circle r="24" fill="none" strokeWidth="1.2" />
                    <polygon points="0,-20 5,0 0,20 -5,0" fill="#E8584E" fillOpacity="0.55" />
                    <polygon points="-20,0 0,-5 20,0 0,5" fill="#E8584E" fillOpacity="0.35" />
                    <text x="0" y="-27" textAnchor="middle" fill="#FF8C82" fontSize="10" fontWeight="900">N</text>
                    <text x="0" y="34" textAnchor="middle" fill="#FF8C82" fontSize="10" fontWeight="900">S</text>
                  </g>

                  {BATTLE_MODES.map((mode) => {
                    const active = mode.id === selectedMode.id;
                    return (
                      <g
                        key={mode.id}
                        transform={`translate(${mode.mapX}, ${mode.mapY})`}
                        onClick={() => {
                          playClick();
                          setSelectedModeId(mode.id);
                        }}
                        className="cursor-pointer"
                      >
                        {active && (
                          <circle
                            r="28"
                            fill="none"
                            stroke="#FFE08A"
                            strokeWidth="2"
                            strokeDasharray="6 4"
                            opacity="0.9"
                          />
                        )}
                        <circle
                          r={active ? 17 : 12}
                          fill={active ? '#8E151B' : '#2E0A0A'}
                          stroke={active ? '#FFE08A' : '#E8584E'}
                          strokeWidth={active ? 2.5 : 1.5}
                        />
                        <text
                          y="5"
                          textAnchor="middle"
                          fill={active ? '#FFE8A3' : '#FF9E94'}
                          fontSize={active ? '16' : '12'}
                          fontWeight="900"
                          className="font-num"
                        >
                          {mode.sectorCode}
                        </text>
                        <text
                          y={active ? 32 : 24}
                          textAnchor="middle"
                          fill={active ? '#FFE08A' : '#E88278'}
                          fontSize="10"
                          fontWeight="800"
                          className="font-num"
                        >
                          {mode.sectorLabel}
                        </text>
                      </g>
                    );
                  })}
                </svg>

                {/* Top-Right Iconic Gold & Crimson Mode Title Plate */}
                <div
                  className="pointer-events-none absolute z-10 p-[2px] bg-[#EAB731] shadow-[0_8px_24px_rgba(0,0,0,0.85)]"
                  style={{
                    top: '5%',
                    right: '3%',
                    width: '44%',
                    clipPath: 'polygon(6% 0%, 100% 0%, 94% 100%, 0% 100%)',
                  }}
                >
                  <div
                    className="relative bg-gradient-to-r from-[#2D090A] via-[#6E1216] to-[#260708] px-[1.2cqw] py-[1.0cqh] flex items-center justify-between gap-[0.8cqw]"
                    style={{ clipPath: 'polygon(6% 0%, 100% 0%, 94% 100%, 0% 100%)' }}
                  >
                    <div className="w-[3.1cqw] h-[3.1cqw] rounded-full bg-[#1C0A09] border-2 border-[#EAB731] flex items-center justify-center shrink-0">
                      <CardPictogram
                        id={selectedMode.icon}
                        color="#FFE08A"
                        accent="#1C0A09"
                        className="w-[65%] h-[65%]"
                      />
                    </div>
                    <div className="text-right min-w-0">
                      <div className="text-[0.65cqw] font-num font-bold tracking-[0.2em] text-[#FFE08A]/85">
                        {selectedMode.sectorLabel}
                      </div>
                      <div className="font-black text-[1.9cqw] tracking-wider text-white leading-tight drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)] truncate">
                        {selectedMode.name}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Bottom Overlay Info + Launch Button */}
                <div
                  className="absolute z-10 flex items-end justify-between gap-[1cqw]"
                  style={{ left: '3%', right: '4%', bottom: '4.5%' }}
                >
                  <div className="rounded-[4px] bg-[#120707]/90 border border-[#C99A4E]/60 px-[1cqw] py-[0.85cqh] max-w-[64%] shadow-[0_6px_18px_rgba(0,0,0,0.78)]">
                    <div className="flex items-center gap-[0.4cqw] text-[0.78cqw] font-bold text-[#FFE08A]">
                      <Target className="w-[0.9cqw] h-[0.9cqw]" />
                      <span>
                        {selectedMode.id === 'online_pvp'
                          ? '対戦形式: リアルタイムPVP（WebSocket通信）'
                          : `相手: ${selectedMode.enemyDeckName}（${selectedMode.difficulty === 'hard' ? 'つよい' : 'ふつう'}）`}
                      </span>
                    </div>
                    <p className="text-[0.78cqw] text-[#EBDAD5]/92 leading-snug mt-[0.25cqh]">
                      {selectedMode.description}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleLaunch(selectedMode)}
                    className="inline-flex items-center justify-center gap-[0.45cqw] px-[1.9cqw] py-[1.25cqh] rounded-[4px] bg-gradient-to-b from-[#EAB731] to-[#B87D16] hover:brightness-110 active:scale-[0.98] text-[#1A1106] border-2 border-[#FFE899] font-black text-[1.1cqw] tracking-wider shadow-[0_6px_20px_rgba(234,183,49,0.45)] cursor-pointer transition-all shrink-0 whitespace-nowrap"
                  >
                    <Play className="w-[1.0cqw] h-[1.0cqw] fill-current" />
                    {selectedMode.id === 'online_pvp' ? 'PVPロビーへ' : '対戦開始'}
                  </button>
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* ===== MOBILE & PORTRAIT TABLET LAYOUT (< 1024px) ===== */}
        <div className="lg:hidden relative z-10 flex-1 min-h-0 flex flex-col landscape-sm:flex-row gap-3 md:gap-4 landscape-sm:gap-2 pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] md:pl-[max(1.5rem,env(safe-area-inset-left))] md:pr-[max(1.5rem,env(safe-area-inset-right))] pt-[max(0.75rem,env(safe-area-inset-top))] landscape-sm:pt-[max(0.4rem,env(safe-area-inset-top))] pb-1 overflow-hidden">
          <div className="flex md:grid md:grid-cols-5 landscape-sm:flex landscape-sm:flex-col landscape-sm:w-[168px] landscape-sm:overflow-y-auto landscape-sm:overflow-x-hidden landscape-sm:pb-0 gap-2 md:gap-3 landscape-sm:gap-1.5 overflow-x-auto touch-scroll-x pb-1 shrink-0">
            {BATTLE_MODES.map((mode) => {
              const active = mode.id === selectedMode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => {
                    playClick();
                    setSelectedModeId(mode.id);
                  }}
                  style={{
                    borderColor: active ? '#FFE08A' : mode.borderColor,
                    background: mode.bgGradient,
                  }}
                  className={[
                    'min-h-[48px] md:min-h-[68px] landscape-sm:min-h-[38px] landscape-sm:flex-1 px-3.5 md:px-2.5 landscape-sm:px-2.5 py-2 landscape-sm:py-1 rounded-md border-2 shrink-0 flex flex-col landscape-sm:items-start items-center justify-center gap-0.5 text-center landscape-sm:text-left cursor-pointer transition-all',
                    active ? 'brightness-125 shadow-[0_0_16px_rgba(234,183,49,0.35)]' : 'opacity-80',
                  ].join(' ')}
                >
                  <span className="font-num text-[9px] font-bold tracking-wider opacity-80 leading-none" style={{ color: mode.textColor }}>
                    {mode.sectorCode}
                  </span>
                  <div className="text-[12px] md:text-[13px] landscape-sm:text-[12px] font-black whitespace-nowrap leading-tight" style={{ color: mode.textColor }}>
                    {mode.name}
                  </div>
                </button>
              );
            })}
          </div>
          <div
            className="flex-1 min-h-0 rounded-lg border-2 border-[#9C6C3A] p-4 md:p-6 landscape-sm:p-3 flex flex-col justify-between relative overflow-hidden"
            style={{ background: selectedMode.bgGradient }}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1 landscape-sm:space-y-0.5 min-w-0">
                <div className="text-[11px] landscape-sm:text-[10px] font-num font-bold tracking-[0.2em] text-[#FFE08A]">
                  {selectedMode.sectorLabel}
                </div>
                <div className="text-[24px] md:text-[32px] landscape-sm:text-[20px] font-black text-white leading-tight truncate">
                  {selectedMode.name}
                </div>
                <div className="inline-flex items-center gap-1.5 text-[12px] md:text-[13px] landscape-sm:text-[11px] font-bold text-[#FFE8A6]/90">
                  <Target className="w-4 h-4 landscape-sm:w-3.5 landscape-sm:h-3.5 shrink-0" />
                  <span className="truncate">
                    {selectedMode.id === 'online_pvp'
                      ? 'リアルタイムPVP（WebSocket通信）'
                      : `相手: ${selectedMode.enemyDeckName}（${selectedMode.difficulty === 'hard' ? 'つよい' : 'ふつう'}）`}
                  </span>
                </div>
              </div>
              <div
                className="w-16 h-16 md:w-20 md:h-20 landscape-sm:w-12 landscape-sm:h-12 rounded-full border-2 flex items-center justify-center shrink-0 bg-black/35"
                style={{ borderColor: selectedMode.borderColor }}
              >
                <CardPictogram
                  id={selectedMode.icon}
                  color={selectedMode.textColor}
                  accent="#140505"
                  className="w-10 h-10 md:w-12 md:h-12 landscape-sm:w-7 landscape-sm:h-7"
                />
              </div>
            </div>

            <div className="my-auto py-4 landscape-sm:py-1 flex items-center justify-center">
              <div className="w-full max-w-md landscape-sm:max-w-none rounded-md bg-black/35 border border-[#C99A4E]/45 p-3.5 md:p-4 landscape-sm:p-2.5 text-[13px] md:text-[14px] landscape-sm:text-[11.5px] text-[#F2E6DE] font-medium leading-relaxed landscape-sm:leading-snug">
                {selectedMode.description}
              </div>
            </div>

            <button
              type="button"
              onClick={() => handleLaunch(selectedMode)}
              className="w-full min-h-[48px] md:min-h-[54px] landscape-sm:min-h-[40px] py-2.5 landscape-sm:py-1.5 rounded-md bg-gradient-to-b from-[#EAB731] to-[#B87D16] active:scale-[0.99] text-[#1A1106] border-2 border-[#FFE899] font-black text-[15px] md:text-[17px] landscape-sm:text-[14px] inline-flex items-center justify-center gap-2 cursor-pointer shadow-[0_6px_20px_rgba(234,183,49,0.4)]"
            >
              <Play className="w-4 h-4 md:w-5 md:h-5 landscape-sm:w-4 landscape-sm:h-4 fill-current" />
              {selectedMode.id === 'online_pvp' ? 'PVPロビーへ' : '対戦開始'}
            </button>
          </div>
        </div>

        <ConsoleBottomBar
          activeTab="battle"
          activeDeckName={displayName}
          activeDeckIcon={displayIcon}
          activeDeckBadge={displayBadge}
          stats={stats}
          shortcutLabel="記録詳細"
          shortcutIcon={<ScrollText className="w-5 h-5" />}
          onShortcutClick={() => {
            playClick();
            setRecordModalOpen(true);
          }}
          onActiveDeckClick={() => {
            playClick();
            onNavigateTab('deck');
          }}
          onSelectTab={(tab) => {
            playClick();
            onNavigateTab(tab);
          }}
        />
      </div>

      {/* ===== Compact Match Record Modal ===== */}
      {recordModalOpen && (
        <div
          onClick={() => setRecordModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/58 p-4 cursor-pointer"
        >
          <ParchmentModalFrame
            maxWidthClass="max-w-[420px]"
            onClose={() => setRecordModalOpen(false)}
            title={
              <span className="inline-flex items-center gap-2">
                <Shield className="w-5 h-5 text-[#1D6F72]" />
                戦績・挑戦概要
              </span>
            }
          >
            <div className="grid grid-cols-3 gap-2.5 mb-3">
              <div className={`${PARCHMENT_INSET_CLASS} p-3 text-center`}>
                <div className="text-[11px] font-bold text-[#3C3126]">勝利</div>
                <div className="font-num font-black text-[22px] text-[#1D6F72] tabular-nums">{stats.wins}</div>
              </div>
              <div className={`${PARCHMENT_INSET_CLASS} p-3 text-center`}>
                <div className="text-[11px] font-bold text-[#3C3126]">敗北</div>
                <div className="font-num font-black text-[22px] text-[#8E1F18] tabular-nums">{stats.losses}</div>
              </div>
              <div className={`${PARCHMENT_INSET_CLASS} p-3 text-center`}>
                <div className="text-[11px] font-bold text-[#3C3126]">総ターン</div>
                <div className="font-num font-black text-[22px] text-[#1A1410] tabular-nums">
                  {stats.totalTurnsPlayed}
                </div>
              </div>
            </div>
            <div className={`${PARCHMENT_INSET_CLASS} p-3 text-[12px] text-[#2D2218] font-medium flex items-start gap-2`}>
              <Sparkles className="w-4 h-4 text-[#9A6A16] shrink-0 mt-0.5" />
              <span>
                マップ上の各セクター（N〜K）や中央の5ボタンから対戦相手と難易度を選んで出撃できます。
              </span>
            </div>
          </ParchmentModalFrame>
        </div>
      )}
    </div>
  );
};
