import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  BookOpen,
  Compass,
  Heart,
  Mail,
  Megaphone,
  Play,
  RefreshCw,
  Settings,
  Shield,
  Sparkles,
  Swords,
  Users,
} from 'lucide-react';
import {
  CHARACTER_COLOR_MAP,
  CharacterConfig,
  FormationPreset,
  MAX_DEPLOYED_COUNT,
  ROLE_META,
  SKILL_MAP,
} from '../game/characters';
import { SKILL_CARDS } from '../game/skillCards';
import { CardPictogram } from '../game/pictograms';
import { ConsoleBottomBar, ConsoleNavTab } from './ConsoleBottomBar';
import { SettingsOverlay } from './SettingsOverlay';
import {
  PARCHMENT_BTN_STYLE,
  PARCHMENT_INSET_CLASS,
  ParchmentModalFrame,
} from './ParchmentFrame';
import {
  CardType,
  Difficulty,
  MatchStats,
  TEMPO_LABEL,
  TempoMode,
  getLevelProgressFromStats,
} from '../game/types';

interface HomeScreenProps {
  characters: CharacterConfig[];
  formations: FormationPreset[];
  activeFormationId: string;
  onSelectFormation: (id: string) => void;
  onOpenDeckEditor: () => void;
  onOpenBattleSelect: () => void;
  onOpenCatalog?: (category?: null | 'all' | CardType) => void;
  onOpenExtract?: () => void;
  onOpenVending?: () => void;
  initialModal?: null | 'catalog' | 'stats' | 'tips' | 'settings';
  difficulty: Difficulty;
  onSelectDifficulty: (d: Difficulty) => void;
  tempo: TempoMode;
  onSelectTempo: (t: TempoMode) => void;
  stats: MatchStats;
  muted: boolean;
  onToggleMute: () => void;
  onStartDuel: () => void;
  onReturnTitle: () => void;
  onUiClick?: () => void;
}

type HomeModal = null | 'catalog' | 'stats' | 'tips' | 'settings';

const HEX_CLIP = 'polygon(25% 3%, 75% 3%, 98% 50%, 75% 97%, 25% 97%, 2% 50%)';

export const HomeScreen: React.FC<HomeScreenProps> = ({
  characters,
  formations,
  activeFormationId,
  onSelectFormation,
  onOpenDeckEditor,
  onOpenBattleSelect,
  onOpenCatalog,
  onOpenExtract,
  onOpenVending,
  initialModal = null,
  difficulty,
  onSelectDifficulty,
  tempo,
  onSelectTempo,
  stats,
  muted,
  onToggleMute,
  onReturnTitle,
  onUiClick,
}) => {
  const [featuredId, setFeaturedId] = useState<string>(characters[0]?.id ?? 'char_01');
  const [modal, setModal] = useState<HomeModal>(initialModal);

  const leftRail = useMemo(() => characters.slice(0, 6), [characters]);
  const rightRail = useMemo(() => characters.slice(6, 12), [characters]);

  const featuredChar = useMemo(
    () => characters.find((c) => c.id === featuredId) ?? characters[0],
    [characters, featuredId],
  );
  const activeFormation = useMemo(
    () => formations.find((f) => f.id === activeFormationId) ?? formations[0],
    [formations, activeFormationId],
  );
  const deployedSet = useMemo(
    () => new Set(activeFormation?.deployedIds ?? []),
    [activeFormation],
  );

  const roleMeta = featuredChar ? ROLE_META[featuredChar.role] : ROLE_META.attacker;
  const colorMeta = featuredChar ? CHARACTER_COLOR_MAP[featuredChar.color] : CHARACTER_COLOR_MAP.crimson;
  const skillMeta = featuredChar ? SKILL_MAP[featuredChar.skillId] : undefined;

  const totalMatches = stats.wins + stats.losses;
  const winRate = totalMatches > 0 ? Math.round((stats.wins / totalMatches) * 100) : 0;
  const level = getLevelProgressFromStats(stats).level;

  const playClick = () => onUiClick?.();

  const openModal = (next: HomeModal) => {
    playClick();
    setModal(next);
  };

  const cycleFeatured = (step: number) => {
    if (characters.length === 0) return;
    playClick();
    const idx = characters.findIndex((c) => c.id === featuredChar?.id);
    const nextIdx = (idx + step + characters.length) % characters.length;
    setFeaturedId(characters[nextIdx].id);
  };

  const randomizeFeatured = () => {
    if (characters.length <= 1) return;
    playClick();
    const candidates = characters.filter((c) => c.id !== featuredChar?.id);
    const pick = candidates[Math.floor(Math.random() * candidates.length)] ?? characters[0];
    setFeaturedId(pick.id);
  };

  const renderMainWindowContent = (compact = false) => {
    if (!featuredChar) return null;
    const isDeployed = deployedSet.has(featuredChar.id);
    return (
      <button
        type="button"
        onClick={() => cycleFeatured(1)}
        className="group relative flex-1 min-w-0 min-h-0 rounded-[4px] border-[3px] border-[#0E0907] bg-[#16171A] overflow-hidden shadow-[inset_0_0_32px_rgba(0,0,0,0.92)] cursor-pointer text-left w-full h-full"
        aria-label="次のキャラクターを表示"
      >
        <div
          className="pointer-events-none absolute inset-0 transition-colors duration-300"
          style={{
            background: `radial-gradient(circle at 52% 44%, ${colorMeta.hex}55 0%, rgba(168,172,178,0.12) 28%, rgba(28,30,36,0.94) 68%, rgba(8,9,12,1) 100%)`,
          }}
        />

        {/* Geometric shattered prism glass motif */}
        <svg
          className="pointer-events-none absolute inset-0 w-full h-full"
          viewBox="0 0 800 460"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          <rect x="60" y="0" width="90" height="460" fill="#FFFFFF" fillOpacity="0.035" />
          <rect x="210" y="0" width="120" height="460" fill="#FFFFFF" fillOpacity="0.05" />
          <rect x="470" y="0" width="140" height="460" fill="#FFFFFF" fillOpacity="0.03" />
          <line x1="150" y1="0" x2="150" y2="460" stroke="#FFFFFF" strokeOpacity="0.1" strokeWidth="1" />
          <line x1="470" y1="0" x2="470" y2="460" stroke="#FFFFFF" strokeOpacity="0.08" strokeWidth="1" />
          <polygon points="520,220 680,60 760,180" fill="#0B0C10" fillOpacity="0.78" stroke="#F4F1EA" strokeOpacity="0.4" strokeWidth="2" />
          <polygon points="510,235 730,200 660,360" fill="#0E0F14" fillOpacity="0.65" stroke={colorMeta.hex} strokeOpacity="0.45" strokeWidth="1.5" />
          <polygon points="480,200 580,20 640,110" fill="#FFFFFF" fillOpacity="0.07" stroke="#F4F1EA" strokeOpacity="0.24" strokeWidth="1" />
          <polygon points="0,460 120,160 220,290 160,460" fill="#090A0D" fillOpacity="0.75" />
          <line x1="510" y1="225" x2="800" y2="95" stroke="#FFFFFF" strokeOpacity="0.55" strokeWidth="2" />
          <line x1="510" y1="225" x2="780" y2="330" stroke="#FFFFFF" strokeOpacity="0.38" strokeWidth="1.5" />
          <circle cx="400" cy="212" r="128" fill="none" stroke="#F4F1EA" strokeOpacity="0.14" strokeWidth="1.5" strokeDasharray="10 8" />
          <circle cx="400" cy="212" r="98" fill={colorMeta.softHex} fillOpacity="0.65" stroke={colorMeta.borderHex} strokeOpacity="0.45" strokeWidth="2" />
        </svg>

        {/* Top metadata line */}
        <div className={`relative z-10 flex items-start justify-between ${compact ? 'p-3' : 'p-[1.2cqw]'}`}>
          <div className={`inline-flex items-center gap-2 rounded bg-[#0E0F12]/80 border border-[#F4F1EA]/18 ${compact ? 'px-2 py-0.5 text-[10px]' : 'px-[0.7cqw] py-[0.35cqh] text-[0.78cqw]'}`}>
            <span className="font-num font-black text-[#FFE08A] tabular-nums">
              NO.{String(featuredChar.slotNumber).padStart(2, '0')}
            </span>
            <span className="text-[#8E9398]">·</span>
            <span className="font-black tracking-wide text-[#F4F1EA]">
              {roleMeta.label}
            </span>
            {isDeployed && (
              <>
                <span className="text-[#8E9398]">·</span>
                <span className="font-black text-[#7BC9A1]">出撃中</span>
              </>
            )}
          </div>

          <div className={`inline-flex items-center gap-2 rounded bg-[#0E0F12]/80 border border-[#F4F1EA]/18 font-num font-black tabular-nums ${compact ? 'px-2 py-0.5 text-[10px]' : 'px-[0.7cqw] py-[0.35cqh] text-[0.78cqw]'}`}>
            <span className="inline-flex items-center gap-1 text-[#F08A75]">
              <Swords className={compact ? 'w-3 h-3' : 'w-[0.85cqw] h-[0.85cqw]'} />
              {featuredChar.stats.atk}
            </span>
            <span className="inline-flex items-center gap-1 text-[#6EC4C1]">
              <Heart className={compact ? 'w-3 h-3' : 'w-[0.85cqw] h-[0.85cqw]'} />
              {featuredChar.stats.hp}
            </span>
            <span className="inline-flex items-center gap-1 text-[#A6C4DF]">
              <Shield className={compact ? 'w-3 h-3' : 'w-[0.85cqw] h-[0.85cqw]'} />
              {featuredChar.stats.def}
            </span>
          </div>
        </div>

        {/* Hero Pictogram Emblem */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center -mt-[4cqh] landscape-sm:-mt-6">
          <div
            className={[
              'rounded-full flex items-center justify-center shadow-[0_12px_40px_rgba(0,0,0,0.68)] transition-transform duration-300 group-hover:scale-105',
              compact ? 'w-28 h-28 landscape-sm:w-20 landscape-sm:h-20' : 'w-[14.5cqw] h-[14.5cqw]',
            ].join(' ')}
            style={{
              backgroundColor: 'rgba(246, 243, 236, 0.94)',
              border: `4px solid ${colorMeta.hex}`,
            }}
          >
            <CardPictogram
              id={featuredChar.icon}
              color={colorMeta.hex}
              accent="#F6F3EC"
              className={compact ? 'w-20 h-20 landscape-sm:w-14 landscape-sm:h-14' : 'w-[9.8cqw] h-[9.8cqw]'}
            />
          </div>
        </div>

        {/* Bottom dialogue subtitle */}
        <div className={`absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/88 via-black/50 to-transparent flex flex-col items-center text-center ${compact ? 'px-3 pb-3 pt-8 landscape-sm:px-2.5 landscape-sm:pb-1.5 landscape-sm:pt-5' : 'px-[2cqw] pb-[3.2cqh] pt-[8cqh]'}`}>
          <div className={`flex items-center gap-2 ${compact ? 'mb-0.5 landscape-sm:mb-0' : 'mb-[0.6cqh]'}`}>
            <span className={`font-black tracking-wide text-[#F7EAD0] ${compact ? 'text-[12px] landscape-sm:text-[11px]' : 'text-[1.1cqw]'}`}>
              {featuredChar.name}
            </span>
            <span className={`font-bold text-[#C8B28E] ${compact ? 'text-[10px]' : 'text-[0.8cqw]'}`}>
              · {featuredChar.title}
            </span>
            {skillMeta && (
              <span className={`font-black text-[#FFE08A] ${compact ? 'text-[9px]' : 'text-[0.72cqw]'}`}>
                · {skillMeta.name}
              </span>
            )}
          </div>
          <p className={`font-bold text-white/95 drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)] leading-snug ${compact ? 'text-[11px] landscape-sm:text-[10px] landscape-sm:line-clamp-1' : 'text-[1.08cqw] max-w-[88%]'}`}>
            {skillMeta ? skillMeta.description : `${featuredChar.title}`}
          </p>
        </div>

        <div
          className="pointer-events-none absolute inset-0 opacity-28"
          style={{
            background:
              'linear-gradient(125deg, rgba(255,255,255,0.14) 0%, rgba(255,255,255,0) 28%, rgba(0,0,0,0) 75%, rgba(0,0,0,0.35) 100%)',
          }}
        />
      </button>
    );
  };

  return (
    <div className="relative h-dvh w-full overflow-hidden select-none bg-[#0D0A08] text-[#F2E9CE] flex items-center justify-center">
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at 34% 40%, rgba(74, 42, 22, 0.4) 0%, rgba(20, 17, 15, 0.94) 58%, rgba(7, 6, 6, 1) 100%)',
        }}
      />

      <div className="console-stage flex flex-col">
        {/* Background blueprint sheet */}
        <div
          className="pointer-events-none hidden lg:flex absolute right-[-3%] bottom-[8%] w-[28%] h-[30%] rotate-[-11deg] border border-[#C9A66B]/18 bg-[#1E1A16]/65 rounded-sm p-[1.2cqw] opacity-60 flex-col justify-between"
          aria-hidden="true"
        >
          <div className="font-num font-black tracking-[0.16em] text-[2.2cqw] text-[#0E0B09]/75">
            PICTO DUEL
          </div>
          <div className="text-[0.65cqw] font-num tracking-[0.14em] text-[#C9A66B]/30 border-t border-[#C9A66B]/15 pt-[0.5cqh]">
            12 CHARACTERS / FORMATION
          </div>
        </div>

        {/* ===== DESKTOP / WIDE LANDSCAPE 16:9 LAYOUT (>= 1024px) ===== */}
        <div className="hidden lg:block absolute inset-0 z-10">
          {/* Retro CRT Monitor showing 12 Characters */}
          <section
            className="absolute"
            style={{
              left: '-0.6%',
              top: '10.6%',
              width: '71.0%',
              height: '67.8%',
              transform: 'rotate(-1.05deg)',
              transformOrigin: 'center center',
            }}
          >
            <div className="relative w-full h-full rounded-[0.8cqw] bg-gradient-to-br from-[#5A2D18] via-[#34190E] to-[#1E0E08] border-[3px] border-[#966335] shadow-[0_14px_42px_rgba(0,0,0,0.88),inset_0_1px_0_rgba(240,198,77,0.32)] flex flex-col p-[0.65cqw]">
              <div className="pointer-events-none absolute inset-[0.35cqw] rounded-[0.55cqw] border border-[#C9A66B]/25" />

              <div className="relative z-10 flex items-center justify-between px-[5.4cqw] pb-[0.55cqh] h-[6.2%] shrink-0">
                <div className="flex items-center gap-[0.45cqw]">
                  <button
                    type="button"
                    onClick={() => cycleFeatured(-1)}
                    className="h-[3.0cqh] px-[0.75cqw] rounded-[2px] bg-[#180E09] hover:bg-[#2A1910] border border-[#A67C43]/80 text-[#F2D59B] inline-flex items-center justify-center transition-colors cursor-pointer"
                    title="前のキャラクター"
                    aria-label="前のキャラクターを表示"
                  >
                    <ArrowLeftRight className="w-[0.95cqw] h-[0.95cqw]" />
                  </button>
                  <button
                    type="button"
                    onClick={randomizeFeatured}
                    className="h-[3.0cqh] px-[0.8cqw] rounded-[2px] bg-[#180E09] hover:bg-[#2A1910] border border-[#A67C43]/80 text-[#F2D59B] inline-flex items-center gap-[0.35cqw] text-[0.7cqw] font-num font-bold tracking-wider transition-colors cursor-pointer whitespace-nowrap"
                    title="ランダム表示"
                  >
                    <RefreshCw className="w-[0.75cqw] h-[0.75cqw]" />
                    <span>{roleMeta.badgeEn}</span>
                  </button>
                </div>
                <span className="text-[0.68cqw] font-num font-bold tracking-[0.12em] text-[#D8BE8B]/75 whitespace-nowrap">
                  {featuredChar ? `${String(featuredChar.slotNumber).padStart(2, '0')} · ${featuredChar.name}` : 'ROSTER'}
                </span>
              </div>

              <div className="relative z-10 flex-1 min-h-0 flex items-stretch gap-[0.55cqw]">
                {/* Left Vertical Rail (Characters 1..6) */}
                <div className="w-[6.9%] shrink-0 flex flex-col justify-between gap-[0.7cqh] py-[0.3cqh]">
                  {leftRail.map((char) => {
                    const active = featuredChar?.id === char.id;
                    const c = CHARACTER_COLOR_MAP[char.color];
                    const deployed = deployedSet.has(char.id);
                    return (
                      <button
                        key={char.id}
                        type="button"
                        onClick={() => {
                          playClick();
                          setFeaturedId(char.id);
                        }}
                        title={`${String(char.slotNumber).padStart(2, '0')} ${char.name}${deployed ? '（出撃中）' : ''}`}
                        aria-label={`${char.name}を表示`}
                        className={[
                          'flex-1 min-h-0 rounded-[4px] border-2 flex items-center justify-center transition-all cursor-pointer relative overflow-hidden',
                          active
                            ? 'bg-[#ECE6D8] border-[#FFE680] shadow-[0_0_12px_rgba(234,183,49,0.55)]'
                            : deployed
                            ? 'bg-[#2C1A12] border-[#C9A66B] hover:border-[#FFE08A]'
                            : 'bg-[#171210]/90 border-[#6E4D2D]/80 hover:border-[#C9A66B] opacity-82 hover:opacity-100',
                        ].join(' ')}
                      >
                        <CardPictogram
                          id={char.icon}
                          color={active ? c.hex : c.borderHex}
                          accent={active ? '#ECE6D8' : '#171210'}
                          className="w-[70%] h-[70%]"
                        />
                      </button>
                    );
                  })}
                </div>

                {/* Center Display Glass */}
                <div className="flex-1 min-w-0 min-h-0 flex">
                  {renderMainWindowContent(false)}
                </div>

                {/* Right Vertical Rail (Characters 7..12) */}
                <div className="w-[6.9%] shrink-0 flex flex-col justify-between gap-[0.7cqh] py-[0.3cqh]">
                  {rightRail.map((char) => {
                    const active = featuredChar?.id === char.id;
                    const c = CHARACTER_COLOR_MAP[char.color];
                    const deployed = deployedSet.has(char.id);
                    return (
                      <button
                        key={char.id}
                        type="button"
                        onClick={() => {
                          playClick();
                          setFeaturedId(char.id);
                        }}
                        title={`${String(char.slotNumber).padStart(2, '0')} ${char.name}${deployed ? '（出撃中）' : ''}`}
                        aria-label={`${char.name}を表示`}
                        className={[
                          'flex-1 min-h-0 rounded-[4px] border-2 flex items-center justify-center transition-all cursor-pointer relative overflow-hidden',
                          active
                            ? 'bg-[#ECE6D8] border-[#FFE680] shadow-[0_0_12px_rgba(234,183,49,0.55)]'
                            : deployed
                            ? 'bg-[#2C1A12] border-[#C9A66B] hover:border-[#FFE08A]'
                            : 'bg-[#171210]/90 border-[#6E4D2D]/80 hover:border-[#C9A66B] opacity-82 hover:opacity-100',
                        ].join(' ')}
                      >
                        <CardPictogram
                          id={char.icon}
                          color={active ? c.hex : c.borderHex}
                          accent={active ? '#ECE6D8' : '#171210'}
                          className="w-[70%] h-[70%]"
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>

          {/* Right Top Utility Icon Rail */}
          <div
            className="absolute flex items-center justify-between"
            style={{
              left: '72.8%',
              top: '13.4%',
              width: '25.0%',
              height: '8.6%',
            }}
          >
            <div className="pointer-events-none absolute inset-x-[4%] top-1/2 -translate-y-1/2 h-[38%] bg-[#521412]/72 border-y border-[#8A5B2F]/45" />

            <button
              type="button"
              onClick={randomizeFeatured}
              title="表示キャラクター切替"
              aria-label="表示キャラクターをランダムに変更"
              className="relative z-10 h-[78%] aspect-square rounded-full bg-[#201613] hover:bg-[#31211B] border-2 border-[#A67C43] flex items-center justify-center text-[#E4C994] shadow-[0_4px_12px_rgba(0,0,0,0.68)] transition-colors cursor-pointer"
            >
              <RefreshCw className="w-[46%] h-[46%]" />
            </button>

            <div className="relative z-10 flex items-center gap-[0.8cqw] h-full">
              {[
                { key: 'tips' as const, Icon: Megaphone, label: '編成ガイド' },
                { key: 'stats' as const, Icon: Mail, label: '戦績レポート' },
                { key: 'settings' as const, Icon: Settings, label: '設定' },
              ].map(({ key, Icon, label }) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => openModal(key)}
                  title={label}
                  aria-label={label}
                  style={{ clipPath: HEX_CLIP }}
                  className="h-[88%] aspect-[1.08/1] bg-[#A67C43] hover:bg-[#EAB731] p-[2px] transition-colors cursor-pointer shadow-[0_4px_12px_rgba(0,0,0,0.65)]"
                >
                  <span
                    style={{ clipPath: HEX_CLIP }}
                    className="w-full h-full bg-[#241612] hover:bg-[#352019] flex items-center justify-center text-[#D8B97E]"
                  >
                    <Icon className="w-[44%] h-[44%]" />
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Right 3 Stacked Feature Banners */}
          <aside
            className="absolute flex flex-col justify-between gap-[2.3cqh]"
            style={{
              left: '72.8%',
              top: '25.8%',
              width: '25.0%',
              height: '50.6%',
            }}
          >
            {/* Banner 1: 対戦選択 */}
            <button
              type="button"
              onClick={() => {
                playClick();
                onOpenBattleSelect();
              }}
              className="group relative flex-1 min-h-0 rounded-[0.45cqw] border-2 border-[#B38849] hover:border-[#FFE08A] bg-gradient-to-br from-[#1C2A3B] via-[#283B52] to-[#121B26] overflow-hidden shadow-[0_6px_18px_rgba(0,0,0,0.68),inset_0_1px_0_rgba(255,255,255,0.2)] cursor-pointer transition-transform active:scale-[0.985] text-left px-[1.2cqw] py-[1.1cqh] flex flex-col justify-between"
            >
              <div className="pointer-events-none absolute right-[-4%] bottom-[-12%] opacity-25 group-hover:opacity-42 transition-opacity">
                <Swords className="w-[6.2cqw] h-[6.2cqw] text-[#9DC5F5]" />
              </div>
              <div className="relative z-10 flex items-center justify-between">
                <span className="text-[0.65cqw] font-num font-black tracking-[0.18em] text-[#B8D5F8]">
                  BATTLE SELECT
                </span>
                <span className="inline-flex items-center gap-[0.25cqw] px-[0.5cqw] py-[0.2cqh] rounded-[2px] bg-[#EAB731] text-[#1A130A] text-[0.68cqw] font-black whitespace-nowrap">
                  <Play className="w-[0.62cqw] h-[0.62cqw] fill-current" />
                  開く
                </span>
              </div>
              <div className="relative z-10">
                <div className="font-black text-[1.65cqw] tracking-[0.05em] text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)] leading-tight">
                  フリー対戦
                </div>
                <div className="text-[0.76cqw] font-bold text-[#CFE0F5]/90 truncate mt-[0.25cqh]">
                  {difficulty === 'normal' ? 'ふつう' : 'つよい'} · {TEMPO_LABEL[tempo]}
                </div>
              </div>
            </button>

            {/* Banner 2: 編成 (12-character customization) */}
            <div className="group relative flex-1 min-h-0 rounded-[0.45cqw] border-2 border-[#B38849] hover:border-[#FFE08A] bg-gradient-to-br from-[#2B1F0F] via-[#1B140C] to-[#120D08] overflow-hidden shadow-[0_6px_18px_rgba(0,0,0,0.68),inset_0_1px_0_rgba(234,183,49,0.22)] flex flex-col justify-between px-[1.2cqw] py-[1.1cqh]">
              <button
                type="button"
                onClick={() => {
                  playClick();
                  onOpenDeckEditor();
                }}
                className="absolute inset-0 cursor-pointer"
                aria-label="編成を開く"
              />
              <div className="pointer-events-none absolute right-[4%] top-1/2 -translate-y-1/2 opacity-24 group-hover:opacity-40 transition-opacity">
                <CardPictogram
                  id={activeFormation?.icon ?? 'mon_dragon'}
                  color="#EAB731"
                  accent="#1B140C"
                  className="w-[5.2cqw] h-[5.2cqw]"
                />
              </div>
              <div className="pointer-events-none relative z-10 text-[0.65cqw] font-num font-black tracking-[0.18em] text-[#E6C36B]">
                FORMATION · 12
              </div>
              <div className="pointer-events-none relative z-10">
                <div className="font-black text-[1.65cqw] tracking-[0.05em] text-[#FFD86B] drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)] leading-tight">
                  編成
                </div>
                <div className="text-[0.76cqw] font-bold text-[#D9C79E]/88 truncate mt-[0.25cqh] tabular-nums">
                  {activeFormation?.name} · 全{characters.length}人
                </div>
              </div>
              <div className="relative z-10 flex items-center justify-center gap-[0.45cqw]">
                {formations.map((form) => (
                  <button
                    key={form.id}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      playClick();
                      onSelectFormation(form.id);
                    }}
                    aria-label={`${form.name}に切替`}
                    className={[
                      'w-[0.45cqw] h-[0.45cqw] rounded-full transition-all cursor-pointer',
                      activeFormationId === form.id
                        ? 'bg-[#FFE08A] scale-125'
                        : 'bg-[#8A7550]/65 hover:bg-[#C9A66B]',
                    ].join(' ')}
                  />
                ))}
              </div>
            </div>

            {/* Banner 3: 図鑑 */}
            <div className="group relative flex-1 min-h-0 rounded-[0.45cqw] border-2 border-[#B38849] hover:border-[#FFE08A] bg-gradient-to-br from-[#14282C] via-[#1B333A] to-[#0E1A1E] overflow-hidden shadow-[0_6px_18px_rgba(0,0,0,0.68),inset_0_1px_0_rgba(110,196,193,0.2)] flex flex-col justify-between px-[1.2cqw] py-[1.1cqh]">
              <button
                type="button"
                onClick={() => {
                  if (onOpenCatalog) onOpenCatalog(null);
                  else openModal('catalog');
                }}
                className="absolute inset-0 cursor-pointer"
                aria-label="図鑑を開く"
              />
              <div className="pointer-events-none absolute right-[2%] top-1/2 -translate-y-1/2 opacity-24 group-hover:opacity-40 transition-opacity">
                <BookOpen className="w-[5.2cqw] h-[5.2cqw] text-[#7AD2CE]" />
              </div>
              <div className="pointer-events-none relative z-10 text-[0.65cqw] font-num font-black tracking-[0.18em] text-[#84D3CF]">
                ARCHIVE
              </div>
              <div className="pointer-events-none relative z-10">
                <div className="font-black text-[1.65cqw] tracking-[0.05em] text-[#D8F3F2] drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)] leading-tight">
                  図鑑
                </div>
                <div className="text-[0.76cqw] font-bold text-[#9AC9C7]/90 truncate mt-[0.25cqh]">
                  カード {SKILL_CARDS.length}種・キャラ {characters.length}人
                </div>
              </div>
            </div>
          </aside>
        </div>

        {/* ===== MOBILE & PORTRAIT TABLET LAYOUT (< 1024px) ===== */}
        <div className="lg:hidden relative z-10 flex-1 min-h-0 flex flex-col gap-2.5 md:gap-4 landscape-sm:gap-1.5 pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] md:pl-[max(1.5rem,env(safe-area-inset-left))] md:pr-[max(1.5rem,env(safe-area-inset-right))] pt-[max(0.75rem,env(safe-area-inset-top))] landscape-sm:pt-[max(0.35rem,env(safe-area-inset-top))] pb-1 overflow-hidden">
          <div className="flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 landscape-sm:gap-1.5">
              <button
                type="button"
                onClick={() => cycleFeatured(-1)}
                className="min-h-[40px] min-w-[40px] md:min-h-[44px] md:min-w-[44px] landscape-sm:min-h-[34px] landscape-sm:min-w-[34px] px-2.5 landscape-sm:px-2 rounded bg-[#180E09] border border-[#A67C43] text-[#F2D59B] inline-flex items-center justify-center cursor-pointer active:bg-[#2A1910]"
                aria-label="前のキャラクター"
              >
                <ArrowLeftRight className="w-4 h-4 landscape-sm:w-3.5 landscape-sm:h-3.5" />
              </button>
              <button
                type="button"
                onClick={randomizeFeatured}
                className="min-h-[40px] md:min-h-[44px] landscape-sm:min-h-[34px] px-3 landscape-sm:px-2.5 rounded bg-[#180E09] border border-[#A67C43] text-[#F2D59B] inline-flex items-center gap-1.5 text-[11px] md:text-[12px] font-num font-bold cursor-pointer whitespace-nowrap active:bg-[#2A1910]"
              >
                <RefreshCw className="w-3.5 h-3.5 landscape-sm:w-3 landscape-sm:h-3" />
                {roleMeta.shortLabel}
              </button>
            </div>
            <div className="flex items-center gap-2 landscape-sm:gap-1.5">
              {[
                { key: 'tips' as const, Icon: Megaphone, label: 'ヒント' },
                { key: 'stats' as const, Icon: Mail, label: '戦績' },
                { key: 'settings' as const, Icon: Settings, label: '設定' },
              ].map(({ key, Icon, label }) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => openModal(key)}
                  aria-label={label}
                  className="w-10 h-10 md:w-11 md:h-11 landscape-sm:w-[34px] landscape-sm:h-[34px] rounded bg-[#241612] border border-[#A67C43] text-[#D8B97E] flex items-center justify-center cursor-pointer active:bg-[#352019]"
                >
                  <Icon className="w-4 h-4 md:w-5 md:h-5 landscape-sm:w-4 landscape-sm:h-4" />
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 min-h-0 flex flex-col landscape-sm:grid landscape-sm:grid-cols-[1.45fr_0.55fr] gap-2.5 md:gap-4 landscape-sm:gap-2">
            <div className="flex-1 min-h-0 rounded-lg bg-[#2C150C] border-2 border-[#8A5B2F] p-1.5 md:p-2.5 landscape-sm:p-1.5 flex flex-col gap-2 landscape-sm:gap-1">
              {renderMainWindowContent(true)}
              <div className="flex items-center md:justify-center gap-1.5 md:gap-2 landscape-sm:gap-1 overflow-x-auto touch-scroll-x pt-0.5 pb-0.5 shrink-0">
                {characters.map((char) => {
                  const active = featuredChar?.id === char.id;
                  const c = CHARACTER_COLOR_MAP[char.color];
                  return (
                    <button
                      key={char.id}
                      type="button"
                      onClick={() => {
                        playClick();
                        setFeaturedId(char.id);
                      }}
                      className={[
                        'w-10 h-10 md:w-12 md:h-12 landscape-sm:w-8 landscape-sm:h-8 shrink-0 rounded border-2 flex items-center justify-center cursor-pointer transition-colors',
                        active ? 'bg-[#ECE6D8] border-[#FFE680]' : 'bg-[#171210] border-[#6E4D2D]',
                      ].join(' ')}
                      aria-label={char.name}
                    >
                      <CardPictogram
                        id={char.icon}
                        color={active ? c.hex : c.borderHex}
                        accent={active ? '#ECE6D8' : '#171210'}
                        className="w-6 h-6 md:w-7 md:h-7 landscape-sm:w-5 landscape-sm:h-5"
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-3 landscape-sm:grid-cols-1 landscape-sm:grid-rows-3 gap-2 md:gap-3.5 landscape-sm:gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  playClick();
                  onOpenBattleSelect();
                }}
                className="min-h-[52px] md:min-h-[72px] landscape-sm:min-h-0 landscape-sm:h-full rounded-md border-2 border-[#B38849] bg-gradient-to-br from-[#1C2A3B] to-[#121B26] py-2.5 md:py-3 landscape-sm:py-1 px-2 md:px-4 landscape-sm:px-3 text-center landscape-sm:text-left flex flex-col landscape-sm:flex-row items-center justify-center landscape-sm:justify-start gap-0.5 landscape-sm:gap-2 cursor-pointer active:scale-[0.98]"
              >
                <Swords className="w-4 h-4 md:w-5 md:h-5 landscape-sm:w-5 landscape-sm:h-5 text-[#9DC5F5] shrink-0" />
                <div className="flex flex-col landscape-sm:items-start min-w-0">
                  <div className="text-[12px] md:text-[15px] landscape-sm:text-[13px] font-black text-white whitespace-nowrap">フリー対戦</div>
                  <div className="hidden md:block landscape-sm:hidden text-[11px] font-bold text-[#B8D5F8]">
                    {difficulty === 'normal' ? 'ふつう' : 'つよい'} · {TEMPO_LABEL[tempo]}
                  </div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  playClick();
                  onOpenDeckEditor();
                }}
                className="min-h-[52px] md:min-h-[72px] landscape-sm:min-h-0 landscape-sm:h-full rounded-md border-2 border-[#B38849] bg-gradient-to-br from-[#2B1F0F] to-[#120D08] py-2.5 md:py-3 landscape-sm:py-1 px-2 md:px-4 landscape-sm:px-3 text-center landscape-sm:text-left flex flex-col landscape-sm:flex-row items-center justify-center landscape-sm:justify-start gap-0.5 landscape-sm:gap-2 cursor-pointer active:scale-[0.98]"
              >
                <Users className="w-4 h-4 md:w-5 md:h-5 landscape-sm:w-5 landscape-sm:h-5 text-[#EAB731] shrink-0" />
                <div className="flex flex-col landscape-sm:items-start min-w-0">
                  <div className="text-[12px] md:text-[15px] landscape-sm:text-[13px] font-black text-[#FFD86B] whitespace-nowrap">編成</div>
                  <div className="hidden md:block landscape-sm:hidden text-[11px] font-bold text-[#D9C79E] truncate max-w-full">
                    {activeFormation?.name} · 全{characters.length}人
                  </div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (onOpenCatalog) onOpenCatalog(null);
                  else openModal('catalog');
                }}
                className="min-h-[52px] md:min-h-[72px] landscape-sm:min-h-0 landscape-sm:h-full rounded-md border-2 border-[#B38849] bg-gradient-to-br from-[#14282C] to-[#0E1A1E] py-2.5 md:py-3 landscape-sm:py-1 px-2 md:px-4 landscape-sm:px-3 text-center landscape-sm:text-left flex flex-col landscape-sm:flex-row items-center justify-center landscape-sm:justify-start gap-0.5 landscape-sm:gap-2 cursor-pointer active:scale-[0.98]"
              >
                <BookOpen className="w-4 h-4 md:w-5 md:h-5 landscape-sm:w-5 landscape-sm:h-5 text-[#7AD2CE] shrink-0" />
                <div className="flex flex-col landscape-sm:items-start min-w-0">
                  <div className="text-[12px] md:text-[15px] landscape-sm:text-[13px] font-black text-[#D8F3F2] whitespace-nowrap">図鑑</div>
                  <div className="hidden md:block landscape-sm:hidden text-[11px] font-bold text-[#9AC9C7]">
                    カード {SKILL_CARDS.length}種
                  </div>
                </div>
              </button>
            </div>
          </div>
        </div>

        <ConsoleBottomBar
          activeTab="home"
          activeDeckName={activeFormation?.name ?? '第一編成'}
          activeDeckIcon={activeFormation?.icon ?? 'mon_dragon'}
          activeDeckBadge={`出撃 ${activeFormation?.deployedIds.length ?? 0}/${MAX_DEPLOYED_COUNT}`}
          stats={stats}
          shortcutLabel="編成 12人"
          shortcutIcon={<Users className="w-5 h-5" />}
          onShortcutClick={() => {
            playClick();
            onOpenDeckEditor();
          }}
          onActiveDeckClick={() => {
            playClick();
            onOpenDeckEditor();
          }}
          onSelectTab={(tab: ConsoleNavTab) => {
            playClick();
            if (tab === 'home') openModal(null);
            else if (tab === 'deck') onOpenDeckEditor();
            else if (tab === 'battle') onOpenBattleSelect();
            else if (tab === 'catalog') {
              if (onOpenCatalog) onOpenCatalog(null);
              else openModal('catalog');
            } else if (tab === 'stats') {
              if (onOpenExtract) onOpenExtract();
              else openModal('stats');
            } else if (tab === 'settings') {
              if (onOpenVending) onOpenVending();
              else openModal('settings');
            }
          }}
        />
      </div>

      {modal === 'settings' && (
        <SettingsOverlay
          difficulty={difficulty}
          tempo={tempo}
          muted={muted}
          stats={stats}
          onSelectDifficulty={onSelectDifficulty}
          onSelectTempo={onSelectTempo}
          onToggleMute={onToggleMute}
          onReturnTitle={onReturnTitle}
          onClose={() => setModal(null)}
          onUiClick={onUiClick}
        />
      )}

      {modal && modal !== 'settings' && (
        <div
          onClick={() => setModal(null)}
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/58 p-4 cursor-pointer"
        >
          <ParchmentModalFrame
            maxWidthClass="max-w-[540px]"
            onClose={() => setModal(null)}
            watermarkSizeClass="w-56 h-56"
            title={
              <span className="inline-flex items-center gap-2">
                {modal === 'catalog' && (
                  <>
                    <BookOpen className="w-5 h-5 text-[#1D6F72]" />
                    カード図鑑（{SKILL_CARDS.length}種）
                  </>
                )}
                {modal === 'stats' && (
                  <>
                    <Shield className="w-5 h-5 text-[#1D6F72]" />
                    戦績レポート
                  </>
                )}
                {modal === 'tips' && (
                  <>
                    <Compass className="w-5 h-5 text-[#1D6F72]" />
                    編成・操作ガイド
                  </>
                )}
              </span>
            }
          >
            <div className="max-h-[68vh] overflow-y-auto thin-scroll pr-1">
              {modal === 'catalog' && (
                <div className="space-y-4">
                  <div className={`${PARCHMENT_INSET_CLASS} p-4 text-center space-y-2`}>
                    <div className="text-[14px] font-black text-[#1A1410]">
                      スキルカード {SKILL_CARDS.length}種・キャラクター {characters.length}人
                    </div>
                    <p className="text-[12px] text-[#3C3126] font-medium leading-relaxed">
                      下部ナビの「図鑑」からすべてのカード詳細・効果式・搭載キャラクターを確認できます。
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setModal(null);
                      onOpenDeckEditor();
                    }}
                    style={PARCHMENT_BTN_STYLE}
                    className="w-full py-2.5 rounded-[2px] border-[2px] border-[#261E16] font-black text-[13px] text-[#1A1410] cursor-pointer"
                  >
                    編成を開く
                  </button>
                </div>
              )}

              {modal === 'stats' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {[
                      { label: 'ランク', value: `LV ${String(level).padStart(2, '0')}` },
                      { label: '勝利', value: `${stats.wins}` },
                      { label: '敗北', value: `${stats.losses}` },
                      { label: '勝率', value: `${winRate}%` },
                    ].map((item) => (
                      <div key={item.label} className={`${PARCHMENT_INSET_CLASS} p-3 text-center`}>
                        <div className="text-[11px] font-bold text-[#3C3126]">{item.label}</div>
                        <div className="text-[22px] font-num font-black text-[#1A1410] mt-0.5 tabular-nums">
                          {item.value}
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className={`${PARCHMENT_INSET_CLASS} p-4 flex items-center justify-between text-[13px] font-bold`}>
                    <span className="text-[#3C3126]">登録キャラクター数</span>
                    <span className="font-num font-black text-[16px] text-[#1A1410] tabular-nums">
                      {characters.length} 人
                    </span>
                  </div>
                </div>
              )}

              {modal === 'tips' && (
                <ul className="space-y-2.5 text-[13px] text-[#2D2218] font-medium leading-relaxed">
                  <li className={`${PARCHMENT_INSET_CLASS} flex items-start gap-2.5 p-3`}>
                    <Sparkles className="w-4 h-4 text-[#9A6A16] shrink-0 mt-0.5" />
                    <span>
                      <strong>編成（12人カスタマイズ）:</strong> 画面下の「編成」または右バナーから、基本12人の名前・役割・アイコン・カラー・スキル・ステータスを編集できます。
                    </span>
                  </li>
                  <li className={`${PARCHMENT_INSET_CLASS} flex items-start gap-2.5 p-3`}>
                    <Sparkles className="w-4 h-4 text-[#1D6F72] shrink-0 mt-0.5" />
                    <span>
                      <strong>出撃編成プリセット:</strong> 各編成ごとに最大{MAX_DEPLOYED_COUNT}人の出撃メンバーを選択して保存できます。
                    </span>
                  </li>
                  <li className={`${PARCHMENT_INSET_CLASS} flex items-start gap-2.5 p-3`}>
                    <Sparkles className="w-4 h-4 text-[#8E1F18] shrink-0 mt-0.5" />
                    <span>
                      <strong>カードデータ:</strong> すべてのカードは削除済みです。ホーム画面両側のスロットには12人のキャラクターが表示されます。
                    </span>
                  </li>
                </ul>
              )}
            </div>
          </ParchmentModalFrame>
        </div>
      )}
    </div>
  );
};
