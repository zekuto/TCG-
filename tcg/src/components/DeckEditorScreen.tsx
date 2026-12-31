import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronsLeft,
  Copy,
  Flame,
  Heart,
  Layers,
  Pencil,
  Plus,
  Shield,
  Sparkles,
  Swords,
  Trash2,
  UserRoundCheck,
  Users,
  Zap,
} from 'lucide-react';
import {
  BASE_CHARACTER_COUNT,
  CHARACTER_COLOR_MAP,
  CHARACTER_ICON_OPTIONS,
  CharacterConfig,
  CharacterRole,
  FormationPreset,
  MAX_DEPLOYED_COUNT,
  ROLE_META,
  SKILL_MAP,
  computeFormationSummary,
  isCharacterCustomized,
} from '../game/characters';
import { MAX_SKILL_DECK_SIZE } from '../game/skillCards';
import {
  PARCHMENT_BTN_CRIMSON_STYLE,
  PARCHMENT_BTN_STYLE,
  PARCHMENT_INSET_CLASS,
  ParchmentModalFrame,
} from './ParchmentFrame';
import { CardPictogram } from '../game/pictograms';
import { ConsoleBottomBar, ConsoleNavTab } from './ConsoleBottomBar';
import { CharacterCustomizeScreen } from './CharacterCustomizeScreen';
import { MatchStats } from '../game/types';

interface DeckEditorScreenProps {
  characters: CharacterConfig[];
  formations: FormationPreset[];
  activeFormationId: string;
  onSelectFormation: (id: string) => void;
  onUpdateFormation: (updated: FormationPreset) => void;
  onDuplicateFormation: (sourceId: string) => void;
  onUpdateCharacter: (updated: CharacterConfig) => void;
  onResetCharacter: (characterId: string) => void;
  onResetAllCharacters: () => void;
  stats: MatchStats;
  onNavigateHome: (initialModal?: null | 'catalog' | 'stats' | 'settings') => void;
  onOpenBattleSelect: () => void;
  onUiClick?: () => void;
}

type FilterMode = 'all' | 'deployed' | 'customized' | CharacterRole;

const ROLE_CYCLE: CharacterRole[] = ['attacker', 'defender', 'supporter', 'tactician'];

const BOARD_CLIP =
  'polygon(1.4% 0%, 98.6% 0%, 100% 2.5%, 100% 97.5%, 98.6% 100%, 1.4% 100%, 0% 97.5%, 0% 2.5%)';

const SIDE_CLIP =
  'polygon(7% 0%, 93% 0%, 100% 4%, 100% 96%, 93% 100%, 7% 100%, 0% 96%, 0% 4%)';

const LIST_CLIP =
  'polygon(7% 0%, 93% 0%, 100% 2%, 100% 98%, 93% 100%, 7% 100%, 0% 98%, 0% 2%)';

const SLOT_CLIP =
  'polygon(4% 0%, 96% 0%, 100% 18%, 100% 82%, 96% 100%, 4% 100%, 0% 82%, 0% 18%)';

const ATTACHED_CLIP =
  'polygon(0% 0%, 84% 0%, 100% 2.2%, 100% 97.8%, 84% 100%, 0% 100%)';

const CARD_ROLE_ACCENT: Record<CharacterRole, string> = {
  attacker: '#E85D43',
  defender: '#4F9BB5',
  supporter: '#59A674',
  tactician: '#B589D6',
};

export const DeckEditorScreen: React.FC<DeckEditorScreenProps> = ({
  characters,
  formations,
  activeFormationId,
  onSelectFormation,
  onUpdateFormation,
  onDuplicateFormation,
  onUpdateCharacter,
  onResetCharacter,
  onResetAllCharacters,
  stats,
  onNavigateHome,
  onOpenBattleSelect,
  onUiClick,
}) => {
  const activeFormationIndex = Math.max(
    0,
    formations.findIndex((f) => f.id === activeFormationId),
  );
  const activeFormation = formations[activeFormationIndex] ?? formations[0];

  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [editingCharId, setEditingCharId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput] = useState('');
  const [showIconPicker, setShowIconPicker] = useState(false);
  const [showInfoModal, setShowInfoModal] = useState(false);
  const [showResetAllModal, setShowResetAllModal] = useState(false);
  const [showStatsModal, setShowStatsModal] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 2000);
  };

  const deployedSet = useMemo(
    () => new Set(activeFormation?.deployedIds ?? []),
    [activeFormation],
  );

  const summary = useMemo(
    () => computeFormationSummary(characters, activeFormation?.deployedIds),
    [characters, activeFormation],
  );

  const customizedCount = useMemo(
    () => characters.filter(isCharacterCustomized).length,
    [characters],
  );

  const displayedCharacters = useMemo(() => {
    if (filterMode === 'all') return characters;
    if (filterMode === 'deployed') return characters.filter((c) => deployedSet.has(c.id));
    if (filterMode === 'customized') return characters.filter(isCharacterCustomized);
    return characters.filter((c) => c.role === filterMode);
  }, [characters, filterMode, deployedSet]);

  const isRoleFilter = ROLE_CYCLE.includes(filterMode as CharacterRole);

  const handleCycleRoleFilter = () => {
    onUiClick?.();
    if (!isRoleFilter) {
      setFilterMode(ROLE_CYCLE[0]);
      return;
    }
    const idx = ROLE_CYCLE.indexOf(filterMode as CharacterRole);
    setFilterMode(idx === ROLE_CYCLE.length - 1 ? 'all' : ROLE_CYCLE[idx + 1]);
  };

  const handleToggleDeploy = (charId: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (!activeFormation) return;
    onUiClick?.();
    const exists = activeFormation.deployedIds.includes(charId);
    const charName = characters.find((c) => c.id === charId)?.name ?? '';
    if (exists) {
      onUpdateFormation({
        ...activeFormation,
        deployedIds: activeFormation.deployedIds.filter((id) => id !== charId),
      });
      if (charName) showToast(`${charName} を出撃枠から外しました`);
      return;
    }
    if (activeFormation.deployedIds.length >= MAX_DEPLOYED_COUNT) {
      showToast(`出撃枠は最大${MAX_DEPLOYED_COUNT}人までです`);
      return;
    }
    onUpdateFormation({
      ...activeFormation,
      deployedIds: [...activeFormation.deployedIds, charId],
    });
    if (charName) showToast(`${charName} を出撃枠に追加しました`);
  };

  const openEditor = (char: CharacterConfig) => {
    onUiClick?.();
    setEditingCharId(char.id);
  };

  const closeEditor = () => {
    setEditingCharId(null);
  };

  const handleStartRename = () => {
    if (!activeFormation) return;
    setNameInput(activeFormation.name);
    setEditingName(true);
  };

  const handleConfirmRename = () => {
    if (!activeFormation) return;
    const trimmed = nameInput.trim();
    if (trimmed) {
      onUpdateFormation({ ...activeFormation, name: trimmed.slice(0, 16) });
    }
    setEditingName(false);
  };

  const handleBottomNav = (tab: ConsoleNavTab) => {
    if (tab === 'deck') return;
    if (tab === 'battle') {
      onOpenBattleSelect();
      return;
    }
    if (tab === 'home') {
      onNavigateHome(null);
      return;
    }
    onNavigateHome(tab);
  };

  // 7 rows mirroring the exact SIN | COST vertical stack on the attached right panel
  const statPanelRows: Array<{
    key: string;
    color: string;
    Icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
    leftVal: number;
    rightVal: number;
    title: string;
  }> = [
    {
      key: 'atk',
      color: '#E84C3D',
      Icon: Swords,
      leftVal: summary.byRole.attacker,
      rightVal: summary.avgStats.atk,
      title: '攻撃人数 / 平均ATK',
    },
    {
      key: 'def',
      color: '#E07A38',
      Icon: Shield,
      leftVal: summary.byRole.defender,
      rightVal: summary.avgStats.def,
      title: '防御人数 / 平均DEF',
    },
    {
      key: 'sup',
      color: '#E6B838',
      Icon: Heart,
      leftVal: summary.byRole.supporter,
      rightVal: summary.avgStats.hp,
      title: '支援人数 / 平均HP',
    },
    {
      key: 'tac',
      color: '#6BC24A',
      Icon: Zap,
      leftVal: summary.byRole.tactician,
      rightVal: summary.avgStats.spd,
      title: '戦術人数 / 平均SPD',
    },
    {
      key: 'dep',
      color: '#46A6D9',
      Icon: UserRoundCheck,
      leftVal: summary.deployedCount,
      rightVal: MAX_DEPLOYED_COUNT,
      title: '出撃人数 / 上限',
    },
    {
      key: 'cus',
      color: '#4E74D9',
      Icon: Sparkles,
      leftVal: customizedCount,
      rightVal: BASE_CHARACTER_COUNT,
      title: '編集済 / 全人数',
    },
    {
      key: 'pwr',
      color: '#9C59D1',
      Icon: Flame,
      leftVal: formations.length,
      rightVal: Math.round(summary.totalPower / 10),
      title: '編成枠 / 総戦力÷10',
    },
  ];

  // Calculate display leader name for top-left preset crest box
  const leaderChar =
    characters.find((c) => c.id === activeFormation?.deployedIds[0]) ?? characters[0];

  return (
    <div className="relative h-screen w-screen overflow-hidden select-none bg-[#080605] flex items-center justify-center">
      {/* ===== Desktop Exact 16:9 Stage (1920 x 1080 proportion) ===== */}
      <div className="hidden md:flex relative w-full h-full items-center justify-center bg-[#060504]">
        <div
          className="console-stage relative overflow-hidden"
          style={{
            width: 'min(100vw, 177.7778vh)',
            height: 'min(100vh, 56.25vw)',
            background:
              'radial-gradient(ellipse at 48% 36%, #241913 0%, #120C09 54%, #050403 100%)',
          }}
        >
          {/* ===== Decorative Background Tabletop Dossiers / Red Thread / Hanging Rods ===== */}
          <svg
            className="pointer-events-none absolute inset-0 w-full h-full"
            viewBox="0 0 1920 1080"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            {/* Subtle dark dossier silhouettes across top wall */}
            <rect x="65" y="18" width="160" height="190" fill="#1C1917" fillOpacity="0.45" stroke="#3B332C" strokeWidth="1.5" />
            <rect x="290" y="-12" width="175" height="165" fill="#1A1614" fillOpacity="0.4" stroke="#352D26" strokeWidth="1.5" />
            <rect x="570" y="-8" width="150" height="145" fill="#191512" fillOpacity="0.4" stroke="#352D26" strokeWidth="1.5" />
            <rect x="780" y="6" width="210" height="130" fill="#1D1916" fillOpacity="0.38" stroke="#383029" strokeWidth="1.5" />
            <rect x="1080" y="-10" width="185" height="160" fill="#1A1613" fillOpacity="0.42" stroke="#352D26" strokeWidth="1.5" />
            <rect x="1310" y="8" width="175" height="145" fill="#1B1714" fillOpacity="0.4" stroke="#3A312A" strokeWidth="1.5" />
            <rect x="1555" y="20" width="180" height="160" fill="#1B1714" fillOpacity="0.35" stroke="#3A312A" strokeWidth="1.5" />

            {/* Subtle blueprint grid sheet lower-right */}
            <g opacity="0.2" transform="translate(1520,760) rotate(-6)">
              <rect x="0" y="0" width="340" height="220" fill="#1C1D20" stroke="#70695C" strokeWidth="2" />
              <line x1="0" y1="70" x2="340" y2="70" stroke="#70695C" strokeWidth="1" />
              <line x1="120" y1="0" x2="120" y2="220" stroke="#70695C" strokeWidth="1" />
              <line x1="230" y1="0" x2="230" y2="220" stroke="#70695C" strokeWidth="1" />
            </g>

            {/* Crimson investigation threads */}
            <line x1="160" y1="60" x2="720" y2="115" stroke="#7A1D19" strokeWidth="2.5" opacity="0.45" />
            <line x1="395" y1="90" x2="1080" y2="55" stroke="#7A1D19" strokeWidth="2" opacity="0.35" />
            <line x1="1080" y1="55" x2="1500" y2="120" stroke="#7A1D19" strokeWidth="2" opacity="0.4" />
            <line x1="100" y1="840" x2="480" y2="800" stroke="#7A1D19" strokeWidth="2" opacity="0.3" />

            {/* Left diagonal riveted brass wall-mount brackets */}
            <g>
              <line x1="-10" y1="168" x2="105" y2="215" stroke="#7A5A36" strokeWidth="16" strokeLinecap="round" />
              <line x1="-10" y1="168" x2="105" y2="215" stroke="#22170E" strokeWidth="8" strokeLinecap="round" />
              <line x1="-10" y1="365" x2="105" y2="290" stroke="#7A5A36" strokeWidth="16" strokeLinecap="round" />
              <line x1="-10" y1="365" x2="105" y2="290" stroke="#22170E" strokeWidth="8" strokeLinecap="round" />
              <circle cx="52" cy="193" r="10" fill="#B68B50" stroke="#1E140B" strokeWidth="3" />
              <circle cx="52" cy="325" r="10" fill="#B68B50" stroke="#1E140B" strokeWidth="3" />
              <circle cx="52" cy="193" r="3" fill="#2A1C0F" />
              <circle cx="52" cy="325" r="3" fill="#2A1C0F" />
            </g>

            {/* Top Left Vertical Brass Hanging Rod */}
            <g>
              <rect x="382" y="0" width="22" height="122" fill="#2C1F14" stroke="#8C6740" strokeWidth="2" />
              <rect x="389" y="0" width="8" height="118" fill="#B88E54" />
              <path d="M362,126 L372,102 L414,102 L424,126 Z" fill="#5A3F25" stroke="#B88E54" strokeWidth="2" />
              <circle cx="393" cy="112" r="5" fill="#1C130C" stroke="#D8B372" strokeWidth="2" />
            </g>

            {/* Top Right Vertical Brass Hanging Rod */}
            <g>
              <rect x="1452" y="0" width="22" height="122" fill="#2C1F14" stroke="#8C6740" strokeWidth="2" />
              <rect x="1459" y="0" width="8" height="118" fill="#B88E54" />
              <path d="M1432,126 L1442,102 L1484,102 L1494,126 Z" fill="#5A3F25" stroke="#B88E54" strokeWidth="2" />
              <circle cx="1463" cy="112" r="5" fill="#1C130C" stroke="#D8B372" strokeWidth="2" />
            </g>
          </svg>

          {/* ===== Top-Right Info Button [i] (right: 4.5%, top: 2.5%) ===== */}
          <button
            type="button"
            onClick={() => {
              onUiClick?.();
              setShowInfoModal(true);
            }}
            title="編成・キャラクターガイド"
            aria-label="編成ガイドを開く"
            className="absolute z-20 flex items-center justify-center rounded-[2px] border-[2px] border-[#827566] bg-[#211C18]/95 hover:border-[#FFE074] hover:bg-[#332922] text-[#F4ECE0] font-num font-black text-[1.45cqw] shadow-[0_4px_12px_rgba(0,0,0,0.8)] cursor-pointer transition-colors"
            style={{
              right: '4.5%',
              top: '2.5%',
              width: '2.35cqw',
              height: '2.35cqw',
            }}
          >
            i
          </button>

          {/* ===== Far-Left Top Preset Crest Box (left: 5.2%, top: 13.0%, w: 9.8%, h: 15.6%) ===== */}
          <div
            className="absolute z-20 p-[2px] bg-gradient-to-b from-[#B68C55] via-[#7A5734] to-[#4A321C] shadow-[0_8px_22px_rgba(0,0,0,0.85)]"
            style={{
              left: '5.2%',
              top: '13.0%',
              width: '9.8%',
              height: '15.6%',
              clipPath: SIDE_CLIP,
            }}
          >
            <div
              className="w-full h-full flex flex-col justify-between bg-gradient-to-b from-[#5A3F27] via-[#2B1D13] to-[#1A120C]"
              style={{ clipPath: SIDE_CLIP }}
            >
              {/* Header strip */}
              <div className="h-[22%] flex items-center justify-center bg-[#5E4229] border-b border-[#9E784B]/80 px-[0.4cqw]">
                <span className="text-[0.82cqw] font-black text-[#F5E4BC] tracking-wide truncate tabular-nums">
                  プリセット#{activeFormationIndex + 1}
                </span>
              </div>

              {/* Center emblem button (click to pick icon) */}
              <button
                type="button"
                onClick={() => setShowIconPicker((v) => !v)}
                title="編成アイコンを変更"
                className="flex-1 min-h-0 flex items-center justify-center relative cursor-pointer hover:bg-white/5 transition-colors"
              >
                <div className="w-[4.0cqw] h-[4.0cqw] rounded-[4px] bg-[#100A07] border border-[#9E784B]/70 shadow-[inset_0_0_14px_rgba(234,92,45,0.45)] flex items-center justify-center">
                  <CardPictogram
                    id={activeFormation?.icon ?? 'mon_dragon'}
                    color="#FF9A3C"
                    accent="#100A07"
                    className="w-[78%] h-[78%]"
                  />
                </div>
              </button>

              {/* Bottom leader / formation label */}
              <div className="h-[21%] flex items-center justify-center bg-[#18110C]/90 border-t border-[#755535]/60 px-[0.4cqw]">
                <span className="text-[0.84cqw] font-black text-[#F5E8CE] truncate">
                  {leaderChar?.name ?? activeFormation?.name}
                </span>
              </div>
            </div>

            {/* Compact popover icon picker */}
            {showIconPicker && activeFormation && (
              <div className="absolute left-0 top-[102%] z-40 w-[13cqw] rounded-[3px] border-[2px] border-[#C59853] bg-[#1D140E] p-[0.45cqw] shadow-[0_12px_28px_rgba(0,0,0,0.92)] grid grid-cols-5 gap-[0.3cqw]">
                {CHARACTER_ICON_OPTIONS.slice(0, 10).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      onUpdateFormation({ ...activeFormation, icon: opt.id });
                      setShowIconPicker(false);
                    }}
                    title={opt.label}
                    className={[
                      'aspect-square rounded-[2px] border flex items-center justify-center cursor-pointer',
                      activeFormation.icon === opt.id
                        ? 'bg-[#452D18] border-[#FFE074]'
                        : 'bg-[#120C08] border-[#6D4F2D] hover:border-[#C59853]',
                    ].join(' ')}
                  >
                    <CardPictogram
                      id={opt.id}
                      color="#F2C85B"
                      accent="#120C08"
                      className="w-[76%] h-[76%]"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* ===== Far-Left 8-Slot 「編成」 List Panel (left: 5.2%, top: 29.4%, w: 9.8%, h: 45.4%) ===== */}
          <aside
            className="absolute z-10 p-[2px] bg-gradient-to-b from-[#A9824E] via-[#7A5734] to-[#4A321C] shadow-[0_10px_26px_rgba(0,0,0,0.88)]"
            style={{
              left: '5.2%',
              top: '29.4%',
              width: '9.8%',
              height: '45.4%',
              clipPath: LIST_CLIP,
            }}
          >
            <div
              className="w-full h-full flex flex-col bg-gradient-to-b from-[#6B4D31] via-[#45301F] to-[#2B1D12]"
              style={{ clipPath: LIST_CLIP }}
            >
              {/* Header: 編成 */}
              <div className="h-[10.5%] shrink-0 flex items-center justify-center bg-gradient-to-b from-[#7B5939] to-[#563C25] border-b-[2px] border-[#2C1D11]">
                <span className="text-[1.08cqw] font-black text-[#F8E9C8] tracking-[0.14em]">
                  編成
                </span>
              </div>

              {/* 8 uniform formation slots */}
              <div className="flex-1 min-h-0 flex flex-col justify-between gap-[0.42cqh] px-[0.48cqw] py-[0.7cqh]">
                {formations.slice(0, 8).map((form, idx) => {
                  const isActive = form.id === activeFormation?.id;
                  return (
                    <button
                      key={form.id}
                      type="button"
                      onClick={() => {
                        onUiClick?.();
                        onSelectFormation(form.id);
                      }}
                      style={{ clipPath: SLOT_CLIP }}
                      className={[
                        'flex-1 min-h-0 w-full p-[1.5px] cursor-pointer transition-all',
                        isActive
                          ? 'bg-gradient-to-b from-[#FFE688] via-[#F2AE2E] to-[#B87718] shadow-[0_0_10px_rgba(242,174,46,0.72)]'
                          : 'bg-[#8F704B] hover:bg-[#C9A46B]',
                      ].join(' ')}
                    >
                      <div
                        style={{ clipPath: SLOT_CLIP }}
                        className={[
                          'w-full h-full flex items-center justify-center px-[0.4cqw]',
                          isActive
                            ? 'bg-gradient-to-b from-[#2A1D12] via-[#1B130B] to-[#120C07]'
                            : 'bg-gradient-to-b from-[#211810] to-[#150F0A]',
                        ].join(' ')}
                      >
                        <span
                          className={[
                            'text-[0.82cqw] font-black tracking-wide truncate tabular-nums',
                            isActive ? 'text-[#FFF1CC]' : 'text-[#D8C5A2]',
                          ].join(' ')}
                        >
                          {form.name || `編成 #${idx + 1}`}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Tiny bottom scroll indicator chevron matching reference */}
              <div className="h-[4.2%] shrink-0 flex items-center justify-center bg-[#23180F] border-t border-[#5C4128] text-[#B89868] text-[0.55cqw] leading-none">
                ▼
              </div>
            </div>
          </aside>

          {/* ===== Right Attached Stat Panel (`ROLE | STAT`) (left: 83.2%, top: 13.0%, w: 6.4%, h: 55.6%) ===== */}
          <aside
            className="absolute z-10 p-[2px] bg-[#24160D] shadow-[0_10px_24px_rgba(0,0,0,0.85)]"
            style={{
              left: '83.0%',
              top: '13.0%',
              width: '6.6%',
              height: '55.6%',
              clipPath: ATTACHED_CLIP,
            }}
          >
            <div
              className="w-full h-full flex flex-col justify-between bg-gradient-to-b from-[#A07D58] via-[#816141] to-[#63472E] border-r border-[#C2A076]/50"
              style={{ clipPath: ATTACHED_CLIP }}
            >
              {/* Crimson header bar */}
              <div className="h-[7.2%] shrink-0 flex items-center justify-center bg-gradient-to-b from-[#AA2B22] to-[#7D1B15] border-b border-[#2D1410]">
                <span className="font-num text-[0.72cqw] font-black tracking-[0.06em] text-[#FCEAD6] whitespace-nowrap">
                  STAT | AVG
                </span>
              </div>

              {/* 7 color-coded stat rows */}
              <div className="flex-1 min-h-0 flex flex-col justify-between py-[1.2cqh] px-[0.4cqw]">
                {statPanelRows.map(({ key, color, Icon, leftVal, rightVal, title }) => (
                  <div
                    key={key}
                    title={title}
                    className="flex items-center justify-between gap-[0.18cqw] px-[0.1cqw]"
                  >
                    <Icon
                      className="w-[1.28cqw] h-[1.28cqw] shrink-0 drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]"
                      style={{ color }}
                    />
                    <span className="font-num font-black text-[1.05cqw] text-[#FFF4DC] tabular-nums drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] w-[1.3cqw] text-right leading-none">
                      {leftVal}
                    </span>
                    <span className="w-[1px] h-[1.3cqw] bg-[#F2D9AE]/45 shrink-0" />
                    <span className="font-num font-black text-[1.05cqw] text-[#FFF4DC] tabular-nums drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] w-[1.7cqw] text-left leading-none">
                      {rightVal}
                    </span>
                  </div>
                ))}
              </div>

              {/* Bottom cream 詳細 button */}
              <div className="px-[0.55cqw] pb-[1.1cqh] shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    onUiClick?.();
                    setShowStatsModal(true);
                  }}
                  className="w-full py-[0.72cqh] rounded-[2px] border-[2px] border-[#3B2B1C] bg-gradient-to-b from-[#F0E6D2] to-[#D8C9AF] hover:brightness-105 text-[#1E1610] text-[0.82cqw] font-black cursor-pointer shadow-[0_2px_6px_rgba(0,0,0,0.5)] whitespace-nowrap"
                >
                  詳細
                </button>
              </div>
            </div>
          </aside>

          {/* ===== Far-Right 4 Stacked Category Buttons (left: 90.4%, top: 16.5%, w: 4.8%, h: 41.2%) ===== */}
          <div
            className="absolute z-10 flex flex-col justify-between gap-[1.2cqh]"
            style={{
              left: '90.4%',
              top: '16.5%',
              width: '4.8%',
              height: '41.2%',
            }}
          >
            {[
              {
                key: 'all' as const,
                label: '全キャラ',
                active: filterMode === 'all',
                Icon: Layers,
                onClick: () => {
                  onUiClick?.();
                  setFilterMode('all');
                },
              },
              {
                key: 'deployed' as const,
                label: '出撃中',
                active: filterMode === 'deployed',
                Icon: UserRoundCheck,
                onClick: () => {
                  onUiClick?.();
                  setFilterMode('deployed');
                },
              },
              {
                key: 'customized' as const,
                label: '編集済',
                active: filterMode === 'customized',
                Icon: Sparkles,
                onClick: () => {
                  onUiClick?.();
                  setFilterMode('customized');
                },
              },
              {
                key: 'role' as const,
                label: isRoleFilter ? ROLE_META[filterMode as CharacterRole].shortLabel : '役割別',
                active: isRoleFilter,
                Icon: Users,
                onClick: handleCycleRoleFilter,
              },
            ].map(({ key, label, active, Icon, onClick }) => (
              <button
                key={key}
                type="button"
                onClick={onClick}
                title={key === 'role' ? 'クリックで役割フィルターを切替' : label}
                className={[
                  'flex-1 min-h-0 w-full rounded-[3px] border-[2px] flex flex-col items-center justify-center gap-[0.45cqh] cursor-pointer transition-all shadow-[0_4px_12px_rgba(0,0,0,0.75)]',
                  active
                    ? 'bg-gradient-to-b from-[#2B221A] to-[#17110C] border-[#EFE3CA] text-[#FAF0D8] shadow-[0_0_12px_rgba(245,228,188,0.35)]'
                    : 'bg-[#110D0A]/82 hover:bg-[#231B15] border-[#5D4C3B]/80 text-[#9B8A72] hover:text-[#E8D5B4]',
                ].join(' ')}
              >
                <Icon className="w-[1.95cqw] h-[1.95cqw]" />
                <span className="text-[0.68cqw] font-black leading-none whitespace-nowrap">
                  {label}
                </span>
              </button>
            ))}
          </div>

          {/* ===== Center Main Chamfered Board (left: 15.6%, top: 11.6%, w: 67.6%, h: 63.4%) ===== */}
          <main
            className="absolute z-20 p-[4px] bg-gradient-to-b from-[#9B754B] via-[#6B4A2D] to-[#3B2616] shadow-[0_14px_38px_rgba(0,0,0,0.92)]"
            style={{
              left: '15.6%',
              top: '11.6%',
              width: '67.6%',
              height: '63.4%',
              clipPath: BOARD_CLIP,
            }}
          >
            {/* Inner dark rim + mottled warm bronze-leather surface */}
            <div
              className="w-full h-full p-[3px] bg-[#18100A] flex flex-col"
              style={{ clipPath: BOARD_CLIP }}
            >
              <div
                className="w-full h-full flex flex-col px-[1.25cqw] pt-[1.2cqh] pb-[1.5cqh]"
                style={{
                  clipPath: BOARD_CLIP,
                  background:
                    'radial-gradient(ellipse at 50% 0%, #8E6A46 0%, #6A4B30 42%, #4A321E 100%)',
                }}
              >
                {/* Top Toolbar Row (matches 編成 #1 + Pencil | Copy | Spacer | ≪ 詳細 | Red Trash) */}
                <div className="h-[8.8%] shrink-0 flex items-center justify-between gap-[0.6cqw] mb-[1.2cqh]">
                  <div className="flex items-center gap-[0.55cqw] h-full flex-1 min-w-0">
                    {/* Dark Formation Name Input/Title Bar */}
                    <div className="h-full w-[34%] min-w-[140px] rounded-[2px] border-[2px] border-[#8A6741] bg-[#17100B] px-[0.75cqw] flex items-center justify-between gap-[0.5cqw] shadow-[inset_0_2px_6px_rgba(0,0,0,0.8)]">
                      {editingName ? (
                        <>
                          <input
                            type="text"
                            value={nameInput}
                            onChange={(e) => setNameInput(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleConfirmRename();
                              if (e.key === 'Escape') setEditingName(false);
                            }}
                            maxLength={16}
                            autoFocus
                            className="w-full bg-transparent text-[1.08cqw] font-black text-[#F8EBD0] outline-none"
                          />
                          <button
                            type="button"
                            onClick={handleConfirmRename}
                            className="text-[#FFE074] hover:text-white cursor-pointer shrink-0"
                            title="編成名を保存"
                          >
                            <Check className="w-[1.2cqw] h-[1.2cqw]" />
                          </button>
                        </>
                      ) : (
                        <>
                          <span className="text-[1.08cqw] font-black text-[#F8EBD0] truncate tracking-wide">
                            {activeFormation?.name}
                          </span>
                          <button
                            type="button"
                            onClick={handleStartRename}
                            title="編成名を編集"
                            aria-label="編成名を編集"
                            className="text-[#E6D5B8] hover:text-[#FFE074] cursor-pointer shrink-0 transition-colors"
                          >
                            <Pencil className="w-[1.12cqw] h-[1.12cqw]" />
                          </button>
                        </>
                      )}
                    </div>

                    {/* Cream Square Duplicate/Copy Button */}
                    <button
                      type="button"
                      onClick={() => {
                        if (!activeFormation) return;
                        onUiClick?.();
                        onDuplicateFormation(activeFormation.id);
                        showToast('次の編成枠に複製しました');
                      }}
                      title="編成を複製"
                      aria-label="編成を複製"
                      className="h-full aspect-[1.1/1] rounded-[2px] border-[2px] border-[#261A10] bg-gradient-to-b from-[#EFE5D1] to-[#D4C4A8] hover:brightness-105 text-[#1F160E] flex items-center justify-center cursor-pointer shadow-[0_2px_6px_rgba(0,0,0,0.55)] shrink-0"
                    >
                      <Copy className="w-[1.25cqw] h-[1.25cqw]" />
                    </button>
                  </div>

                  {/* Right Side: Wide Cream ≪ 詳細 + Crimson Trash Button */}
                  <div className="flex items-center gap-[0.55cqw] h-full shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        onUiClick?.();
                        setShowStatsModal(true);
                      }}
                      className="h-full px-[1.5cqw] rounded-[2px] border-[2px] border-[#261A10] bg-gradient-to-b from-[#F0E6D2] to-[#D6C6AA] hover:brightness-105 text-[#1E1610] inline-flex items-center justify-center gap-[0.65cqw] cursor-pointer shadow-[0_2px_6px_rgba(0,0,0,0.55)] whitespace-nowrap"
                    >
                      <ChevronsLeft className="w-[1.15cqw] h-[1.15cqw]" />
                      <span className="text-[1.0cqw] font-black tracking-wider">詳細</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onUiClick?.();
                        setShowResetAllModal(true);
                      }}
                      title="全12人を初期化"
                      aria-label="全12人を初期化"
                      className="h-full aspect-[1.12/1] rounded-[2px] border-[2px] border-[#2A100C] bg-gradient-to-b from-[#C92E22] to-[#961B13] hover:brightness-110 text-[#1C0A08] flex items-center justify-center cursor-pointer shadow-[0_2px_6px_rgba(0,0,0,0.6)] shrink-0"
                    >
                      <Trash2 className="w-[1.28cqw] h-[1.28cqw]" />
                    </button>
                  </div>
                </div>

                {/* 6x2 Tall Ornate Gold-Framed Portrait Cards */}
                <div className="flex-1 min-h-0">
                  {displayedCharacters.length === 0 ? (
                    <div className="h-full rounded-[4px] border border-[#3B2616] bg-[#1D140E]/75 flex flex-col items-center justify-center gap-2 text-[#E6CFA0]">
                      <Users className="w-[3cqw] h-[3cqw] opacity-60" />
                      <div className="text-[1.1cqw] font-black">
                        条件に一致するキャラクターがいません
                      </div>
                      <button
                        type="button"
                        onClick={() => setFilterMode('all')}
                        className="mt-1 px-4 py-1.5 rounded-[2px] border border-[#C59853] bg-[#2D1E13] text-[#FFE08A] text-[0.82cqw] font-black cursor-pointer"
                      >
                        全キャラを表示
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-6 grid-rows-2 gap-x-[0.58cqw] gap-y-[1.25cqh] h-full">
                      {displayedCharacters.map((char) => {
                        const colorMeta = CHARACTER_COLOR_MAP[char.color];
                        const roleMeta = ROLE_META[char.role];
                        const isDeployed = deployedSet.has(char.id);
                        const customized = isCharacterCustomized(char);
                        const powerLv = Math.round(
                          (char.stats.hp + char.stats.atk + char.stats.def + char.stats.spd) / 4,
                        );
                        return (
                          <div
                            key={char.id}
                            onClick={() => openEditor(char)}
                            role="button"
                            tabIndex={0}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                openEditor(char);
                              }
                            }}
                            className={[
                              'group relative w-full h-full cursor-pointer transition-transform duration-150 hover:scale-[1.02] hover:z-20',
                              isDeployed ? 'z-10' : 'opacity-82 hover:opacity-100',
                            ].join(' ')}
                          >
                            {/* Ornate Gold / Bronze Frame */}
                            <div
                              className={[
                                'w-full h-full p-[3px] rounded-[4px] relative overflow-hidden',
                                isDeployed
                                  ? 'bg-gradient-to-b from-[#FFF09A] via-[#E8AC22] to-[#B5740E] shadow-[0_0_12px_rgba(255,204,64,0.68),0_4px_12px_rgba(0,0,0,0.85)]'
                                  : 'bg-gradient-to-b from-[#9E865C] via-[#6B5434] to-[#3B2D1B] shadow-[0_4px_10px_rgba(0,0,0,0.75)]',
                              ].join(' ')}
                            >
                              {/* Card Interior Artwork Canvas */}
                              <div
                                className="relative w-full h-full rounded-[2px] overflow-hidden flex flex-col justify-end"
                                style={{
                                  background: `linear-gradient(155deg, ${colorMeta.hex}88 0%, ${colorMeta.softHex} 45%, #120D0A 100%)`,
                                }}
                              >
                                {/* Diagonal dramatic light ray */}
                                <div
                                  className="pointer-events-none absolute inset-0"
                                  style={{
                                    background:
                                      'linear-gradient(135deg, rgba(255,244,210,0.22) 0%, rgba(255,244,210,0) 42%, rgba(0,0,0,0.55) 100%)',
                                  }}
                                />

                                {/* Giant centered character emblem silhouette */}
                                <div className="pointer-events-none absolute inset-0 flex items-center justify-center pb-[18%]">
                                  <div
                                    className="w-[78%] aspect-square rounded-full flex items-center justify-center border-[2px] transition-transform duration-200 group-hover:scale-105"
                                    style={{
                                      backgroundColor: 'rgba(18, 12, 9, 0.56)',
                                      borderColor: `${colorMeta.borderHex}99`,
                                      boxShadow: `0 0 24px ${colorMeta.hex}55`,
                                    }}
                                  >
                                    <CardPictogram
                                      id={char.icon}
                                      color={colorMeta.borderHex}
                                      accent="#16100C"
                                      className="w-[76%] h-[76%]"
                                    />
                                  </div>
                                </div>

                                {/* Subtle inner gold corner ticks for ornate frame feel */}
                                {isDeployed && (
                                  <div className="pointer-events-none absolute inset-[3px] rounded-[2px] border border-[#FFE894]/55" />
                                )}

                                {/* Bottom dark vignette with Lv.XX + bold golden name */}
                                <div className="relative z-10 w-full px-[0.4cqw] pt-[2.8cqh] pb-[0.55cqh] bg-gradient-to-t from-black/95 via-black/72 to-transparent text-center">
                                  <div className="flex items-center justify-between text-[0.68cqw] font-num font-black leading-none mb-[0.25cqh]">
                                    <span
                                      className="tracking-tight"
                                      style={{ color: CARD_ROLE_ACCENT[char.role] }}
                                    >
                                      {roleMeta.shortLabel}
                                    </span>
                                    <span className="text-white tabular-nums drop-shadow-[0_1px_2px_rgba(0,0,0,1)]">
                                      Lv. {String(powerLv).padStart(2, '0')}
                                    </span>
                                  </div>
                                  <div
                                    className="text-[0.86cqw] font-black leading-[1.1] truncate drop-shadow-[0_2px_3px_rgba(0,0,0,1)]"
                                    style={{
                                      color: isDeployed ? '#FFE26A' : '#E2D2B4',
                                    }}
                                  >
                                    {char.name}
                                  </div>
                                  <div className="text-[0.58cqw] font-bold text-[#F0E2C4]/90 truncate leading-tight mt-[0.12cqh] drop-shadow-[0_1px_2px_rgba(0,0,0,1)]">
                                    {char.title}
                                  </div>
                                </div>
                              </div>
                            </div>

                            {/* Overlapping Top-Left Emblem/Number (mirrors golden 000 mark) */}
                            <div
                              className="pointer-events-none absolute -top-[0.45cqh] -left-[0.2cqw] z-20 font-num font-black italic text-[1.1cqw] leading-none tracking-[-0.06em] tabular-nums"
                              style={{
                                color: isDeployed ? '#FFE880' : '#C8B084',
                                textShadow:
                                  '0 2px 0 #1C1208, 1px 0 0 #1C1208, -1px 0 0 #1C1208, 0 -1px 0 #1C1208, 0 0 8px rgba(255,200,50,0.6)',
                              }}
                            >
                              {customized ? '★' : ''}
                              {String(char.slotNumber).padStart(2, '0')}
                            </div>

                            {/* Overlapping Top-Right Circular Badge (click toggles deploy!) */}
                            <button
                              type="button"
                              onClick={(e) => handleToggleDeploy(char.id, e)}
                              title={isDeployed ? '出撃中（クリックで外す）' : '未出撃（クリックで出撃に加える）'}
                              aria-label={`${char.name}の出撃状態を切り替える`}
                              className={[
                                'absolute -top-[0.5cqh] -right-[0.28cqw] z-30 w-[2.1cqw] h-[2.1cqw] rounded-full border-[2px] flex items-center justify-center cursor-pointer transition-transform hover:scale-110 shadow-[0_2px_6px_rgba(0,0,0,0.88)]',
                                isDeployed
                                  ? 'bg-[#F8F1E1] border-[#1E140B] text-[#8F2117]'
                                  : 'bg-[#2C221A] border-[#8A704B] text-[#C8B28E]',
                              ].join(' ')}
                            >
                              {isDeployed ? (
                                <Check className="w-[1.2cqw] h-[1.2cqw] stroke-[3]" />
                              ) : (
                                <Plus className="w-[1.05cqw] h-[1.05cqw]" />
                              )}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </main>

          {/* Toast Notification */}
          {toastMsg && (
            <div className="pointer-events-none absolute left-1/2 bottom-[16.5%] -translate-x-1/2 z-40 px-5 py-2 rounded-[3px] bg-[#1D130D]/95 border border-[#FFE074] text-[#FFE89C] text-[0.88cqw] font-black shadow-[0_8px_22px_rgba(0,0,0,0.85)]">
              {toastMsg}
            </div>
          )}

          {/* Shared Bottom Console Dock (exact reference coordinates) */}
          <ConsoleBottomBar
            activeTab="deck"
            activeDeckName={activeFormation?.name ?? '編成 #1'}
            activeDeckIcon={activeFormation?.icon ?? 'mon_dragon'}
            activeDeckBadge={`出撃 ${summary.deployedCount}/${MAX_DEPLOYED_COUNT}`}
            stats={stats}
            shortcutLabel="ホーム"
            shortcutIcon={<Sparkles className="w-[1.25cqw] h-[1.25cqw]" />}
            onShortcutClick={() => onNavigateHome(null)}
            onSelectTab={handleBottomNav}
          />
        </div>
      </div>

      {/* ===== Mobile Stacked Layout (< 768px) ===== */}
      <div className="md:hidden h-screen w-screen flex flex-col bg-[#120D0A] text-[#F4F1EA]">
        <header className="px-3 py-2.5 bg-gradient-to-b from-[#3A281A] to-[#1A120C] border-b border-[#8E6939] shrink-0 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h1 className="text-[16px] font-black text-[#FAF0D6] leading-tight">
                {activeFormation?.name}（12人）
              </h1>
              <div className="text-[11px] font-bold text-[#C8A670] tabular-nums">
                出撃 {summary.deployedCount}/{MAX_DEPLOYED_COUNT} · 編集済 {customizedCount}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowResetAllModal(true)}
              className="px-2.5 py-1.5 rounded-[2px] bg-[#9E2116] border border-[#2A100C] text-[#FFF1D6] text-[11px] font-black whitespace-nowrap cursor-pointer"
            >
              全員初期化
            </button>
          </div>

          <div className="flex gap-1.5 overflow-x-auto pb-0.5">
            {formations.map((f) => {
              const active = f.id === activeFormation?.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => onSelectFormation(f.id)}
                  className={[
                    'px-2.5 py-1 rounded-[2px] border text-[11px] font-black whitespace-nowrap shrink-0 cursor-pointer',
                    active
                      ? 'bg-[#2A1D12] border-[#F2AE2E] text-[#FFF1CC]'
                      : 'bg-[#1D150F] border-[#6D4F2D] text-[#C8A670]',
                  ].join(' ')}
                >
                  {f.name}
                </button>
              );
            })}
          </div>
        </header>

        <main className="flex-1 min-h-0 overflow-y-auto p-2.5">
          <div className="grid grid-cols-3 gap-2">
            {displayedCharacters.map((char) => {
              const colorMeta = CHARACTER_COLOR_MAP[char.color];
              const isDeployed = deployedSet.has(char.id);
              const powerLv = Math.round(
                (char.stats.hp + char.stats.atk + char.stats.def + char.stats.spd) / 4,
              );
              return (
                <div
                  key={char.id}
                  onClick={() => openEditor(char)}
                  className={[
                    'relative rounded-[4px] p-[2px] cursor-pointer',
                    isDeployed
                      ? 'bg-gradient-to-b from-[#FFE688] to-[#B5740E]'
                      : 'bg-[#5A4730]',
                  ].join(' ')}
                >
                  <div
                    className="rounded-[2px] overflow-hidden flex flex-col justify-between aspect-[0.72/1] p-1.5"
                    style={{
                      background: `linear-gradient(160deg, ${colorMeta.hex}70 0%, ${colorMeta.softHex} 50%, #120D0A 100%)`,
                    }}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-num text-[10px] font-black text-[#FFE880]">
                        {String(char.slotNumber).padStart(2, '0')}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => handleToggleDeploy(char.id, e)}
                        className={[
                          'w-5 h-5 rounded-full border flex items-center justify-center',
                          isDeployed
                            ? 'bg-[#F8F1E1] border-[#1E140B] text-[#8F2117]'
                            : 'bg-[#2C221A] border-[#8A704B] text-[#C8B28E]',
                        ].join(' ')}
                        aria-label={`${char.name}の出撃切替`}
                      >
                        {isDeployed ? <Check className="w-3 h-3 stroke-[3]" /> : <Plus className="w-3 h-3" />}
                      </button>
                    </div>
                    <div className="flex items-center justify-center my-auto">
                      <CardPictogram
                        id={char.icon}
                        color={colorMeta.borderHex}
                        accent="#140D09"
                        className="w-11 h-11"
                      />
                    </div>
                    <div className="text-center leading-tight">
                      <div className="font-num text-[9px] font-black text-white text-right">
                        Lv. {String(powerLv).padStart(2, '0')}
                      </div>
                      <div className="text-[11px] font-black text-[#FFE26A] truncate">
                        {char.name}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </main>

        <ConsoleBottomBar
          activeTab="deck"
          activeDeckName={activeFormation?.name ?? '編成 #1'}
          activeDeckIcon={activeFormation?.icon ?? 'mon_dragon'}
          activeDeckBadge={`出撃 ${summary.deployedCount}/${MAX_DEPLOYED_COUNT}`}
          stats={stats}
          shortcutLabel="ホーム"
          shortcutIcon={<Sparkles className="w-4 h-4" />}
          onShortcutClick={() => onNavigateHome(null)}
          onSelectTab={handleBottomNav}
        />
      </div>

      {/* ===== Full-Screen Character Customization View (exact reference layout) ===== */}
      {editingCharId && (
        <CharacterCustomizeScreen
          characters={characters}
          selectedCharacterId={editingCharId}
          deployedIds={activeFormation?.deployedIds ?? []}
          onSelectCharacter={(id) => setEditingCharId(id)}
          onSaveCharacter={(updated) => onUpdateCharacter(updated)}
          onResetCharacter={(id) => onResetCharacter(id)}
          onToggleDeploy={(id) => handleToggleDeploy(id)}
          onClose={closeEditor}
          onUiClick={onUiClick}
        />
      )}

      {/* ===== Formation Stats Detail Modal ===== */}
      {showStatsModal && (
        <div
          onClick={() => setShowStatsModal(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
        >
          <ParchmentModalFrame
            maxWidthClass="max-w-[520px]"
            onClose={() => setShowStatsModal(false)}
            title="編成ステータス詳細"
            subtitle={activeFormation?.name}
          >
            <div className="space-y-3">
              <div className={`${PARCHMENT_INSET_CLASS} p-3 grid grid-cols-2 gap-2.5 text-[12px]`}>
                <div>
                  <span className="font-bold text-[#5A4A38]">出撃人数：</span>
                  <span className="font-num font-black text-[#1A1410] tabular-nums">
                    {summary.deployedCount} / {MAX_DEPLOYED_COUNT}人
                  </span>
                </div>
                <div>
                  <span className="font-bold text-[#5A4A38]">総戦力：</span>
                  <span className="font-num font-black text-[#8F2A1A] tabular-nums">
                    {summary.totalPower}
                  </span>
                </div>
              </div>
              <div className={`${PARCHMENT_INSET_CLASS} p-3 space-y-2`}>
                <div className="text-[11px] font-black text-[#3C3126]">出撃メンバー一覧</div>
                {characters.filter((c) => deployedSet.has(c.id)).length === 0 ? (
                  <p className="text-[12px] text-[#5A4A38] font-bold">出撃メンバーが未選択です。</p>
                ) : (
                  characters
                    .filter((c) => deployedSet.has(c.id))
                    .map((c) => (
                      <div
                        key={c.id}
                        className="flex items-center justify-between text-[12px] border-b border-[#D2C3AB] pb-1 last:border-b-0 last:pb-0"
                      >
                        <span className="font-black text-[#1A1410]">
                          {String(c.slotNumber).padStart(2, '0')} {c.name}（{ROLE_META[c.role].shortLabel}）
                        </span>
                        <span className="font-num font-bold text-[#3C3126] tabular-nums">
                          {SKILL_MAP[c.skillId]?.name} · カード {c.skillCardIds.length}/{MAX_SKILL_DECK_SIZE}
                        </span>
                      </div>
                    ))
                )}
              </div>
              <button
                type="button"
                onClick={() => setShowStatsModal(false)}
                style={PARCHMENT_BTN_STYLE}
                className="w-full py-2 rounded-[2px] border-[2px] border-[#261E16] text-[#1A1410] font-black text-[13px] cursor-pointer"
              >
                閉じる
              </button>
            </div>
          </ParchmentModalFrame>
        </div>
      )}

      {/* ===== Info Modal ===== */}
      {showInfoModal && (
        <div
          onClick={() => setShowInfoModal(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
        >
          <ParchmentModalFrame
            maxWidthClass="max-w-[460px]"
            onClose={() => setShowInfoModal(false)}
            title="編成・キャラクターガイド"
          >
            <div className="space-y-3 text-[12px] text-[#2A2018] leading-relaxed font-medium">
              <div className={`${PARCHMENT_INSET_CLASS} p-3 space-y-1.5`}>
                <p>・各カードをクリックすると、名前・肩書き・役割・カラー・アイコン・スキルカード（最大{MAX_SKILL_DECK_SIZE}枚）・パッシブスキル・ステータスを編集できます。</p>
                <p>・カード右上の丸アイコンをクリックすると、出撃状態（最大{MAX_DEPLOYED_COUNT}人）をその場で切り替えられます。</p>
                <p>・左側の8つの編成スロット（編成 #1〜#8）で複数の編成を保存・複製できます。</p>
                <p>・右側の「STAT | AVG」パネルでは、現在の編成の役割人数と平均ステータスを確認できます。</p>
              </div>
              <button
                type="button"
                onClick={() => setShowInfoModal(false)}
                style={PARCHMENT_BTN_STYLE}
                className="w-full py-2 rounded-[2px] border-[2px] border-[#261E16] text-[#1A1410] font-black text-[13px] cursor-pointer"
              >
                閉じる
              </button>
            </div>
          </ParchmentModalFrame>
        </div>
      )}

      {/* ===== Reset All Confirmation Modal ===== */}
      {showResetAllModal && (
        <div
          onClick={() => setShowResetAllModal(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
        >
          <ParchmentModalFrame
            maxWidthClass="max-w-[420px]"
            onClose={() => setShowResetAllModal(false)}
            title="全12人を初期化"
          >
            <div className="space-y-4">
              <p className="text-[13px] font-bold text-[#1A1410] leading-relaxed">
                基本12人すべてのキャラクター設定を初期状態に戻します。よろしいですか？
              </p>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowResetAllModal(false)}
                  className="px-4 py-2 rounded-[2px] border border-[#8E7A61] bg-[#EAE0CC] text-[#2A2018] text-[12px] font-black cursor-pointer"
                >
                  キャンセル
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onResetAllCharacters();
                    setShowResetAllModal(false);
                    showToast('12人全員を初期値に戻しました');
                  }}
                  style={PARCHMENT_BTN_CRIMSON_STYLE}
                  className="px-4 py-2 rounded-[2px] border-[2px] border-[#261E16] text-[#FFF4D6] text-[12px] font-black cursor-pointer"
                >
                  初期化する
                </button>
              </div>
            </div>
          </ParchmentModalFrame>
        </div>
      )}
    </div>
  );
};
