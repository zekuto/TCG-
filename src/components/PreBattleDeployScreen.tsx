import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Flame,
  Heart,
  Layers,
  Shield,
  Sparkles,
  Swords,
  UserRoundCheck,
  Users,
  Zap,
} from 'lucide-react';
import {
  CHARACTER_COLOR_MAP,
  CharacterConfig,
  CharacterRole,
  FormationPreset,
  MAX_DEPLOYED_COUNT,
  ROLE_META,
  SKILL_MAP,
  computeFormationSummary,
  isCharacterCustomized,
} from '../game/characters';
import { CardPictogram } from '../game/pictograms';
import type { BattleModeConfig } from './BattleSelectScreen';

interface PreBattleDeployScreenProps {
  mode: BattleModeConfig;
  characters: CharacterConfig[];
  formations: FormationPreset[];
  activeFormationId: string;
  onSelectFormation: (id: string) => void;
  onUpdateFormation: (updated: FormationPreset) => void;
  onOpenDeckEditor: () => void;
  onBack: () => void;
  onConfirmStart: () => void;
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

export const PreBattleDeployScreen: React.FC<PreBattleDeployScreenProps> = ({
  mode,
  characters,
  formations,
  activeFormationId,
  onSelectFormation,
  onUpdateFormation,
  onOpenDeckEditor,
  onBack,
  onConfirmStart,
  onUiClick,
}) => {
  const activeFormationIndex = Math.max(
    0,
    formations.findIndex((f) => f.id === activeFormationId),
  );
  const activeFormation = formations[activeFormationIndex] ?? formations[0];

  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 1800);
  };

  const deployedIds = activeFormation?.deployedIds ?? [];
  const deployedSet = useMemo(() => new Set(deployedIds), [deployedIds]);
  const deployedChars = useMemo(
    () =>
      deployedIds
        .map((id) => characters.find((c) => c.id === id))
        .filter((c): c is CharacterConfig => Boolean(c)),
    [deployedIds, characters],
  );
  const leaderChar = deployedChars[0] ?? null;

  const summary = useMemo(
    () => computeFormationSummary(characters, deployedIds),
    [characters, deployedIds],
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

  const handleToggleDeploy = (charId: string) => {
    if (!activeFormation) return;
    onUiClick?.();
    const exists = activeFormation.deployedIds.includes(charId);
    if (exists) {
      onUpdateFormation({
        ...activeFormation,
        deployedIds: activeFormation.deployedIds.filter((id) => id !== charId),
      });
      return;
    }
    if (activeFormation.deployedIds.length >= MAX_DEPLOYED_COUNT) {
      showToast(`出撃枠は最大 ${MAX_DEPLOYED_COUNT} 人までです`);
      return;
    }
    onUpdateFormation({
      ...activeFormation,
      deployedIds: [...activeFormation.deployedIds, charId],
    });
  };

  const isPvp = mode.id === 'online_pvp';
  const totalBattleHp = deployedChars.reduce((sum, c) => sum + Math.round(c.stats.hp * 2), 0);
  const canStart = deployedChars.length > 0;

  const statPanelRows = [
    { key: 'atk_r', color: '#E85342', Icon: Swords, leftVal: summary.byRole.attacker, rightVal: summary.avgStats.atk, title: '攻撃役人数 | 平均ATK' },
    { key: 'def_r', color: '#4E9EC2', Icon: Shield, leftVal: summary.byRole.defender, rightVal: summary.avgStats.def, title: '防御役人数 | 平均DEF' },
    { key: 'sup_r', color: '#61B86E', Icon: Heart, leftVal: summary.byRole.supporter, rightVal: summary.avgStats.hp, title: '支援役人数 | 平均HP' },
    { key: 'tac_r', color: '#B27CE0', Icon: Zap, leftVal: summary.byRole.tactician, rightVal: summary.avgStats.spd, title: '戦術役人数 | 平均SPD' },
    { key: 'dep', color: '#F0C04E', Icon: Users, leftVal: summary.deployedCount, rightVal: MAX_DEPLOYED_COUNT, title: '出撃人数 | 上限' },
    {
      key: 'hp_tot',
      color: '#FF9166',
      Icon: Flame,
      leftVal: totalBattleHp,
      rightVal: isPvp ? '対' : mode.difficulty === 'hard' ? '難' : '普',
      title: isPvp ? '部隊総HP | オンライン対人' : '部隊総HP | 難易度',
    },
  ];

  return (
    <div className="relative w-full h-dvh overflow-hidden bg-[#0E0B09] text-[#F5EAD2] select-none">
      {/* ===== Desktop 16:9 Console Stage (>= 1024px) ===== */}
      <div className="hidden lg:flex w-full h-full items-center justify-center">
        <div
          className="relative overflow-hidden shadow-[0_0_80px_rgba(0,0,0,0.95)]"
          style={{
            width: 'min(100vw, 177.78dvh)',
            height: 'min(100dvh, 56.25vw)',
            containerType: 'inline-size',
            background:
              'radial-gradient(ellipse at 50% 48%, #211C18 0%, #14110E 55%, #090706 100%)',
          }}
        >
          {/* Background architectural & hanging-rod SVG matching DeckEditorScreen */}
          <svg
            viewBox="0 0 1920 1080"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 w-full h-full"
            aria-hidden="true"
          >
            <rect x="0" y="0" width="1920" height="1080" fill="#13100E" fillOpacity="0.45" />
            <rect x="240" y="0" width="210" height="145" fill="#1D1916" fillOpacity="0.42" stroke="#3A312A" strokeWidth="1.5" />
            <rect x="780" y="6" width="210" height="130" fill="#1D1916" fillOpacity="0.38" stroke="#383029" strokeWidth="1.5" />
            <rect x="1080" y="-10" width="185" height="160" fill="#1A1613" fillOpacity="0.42" stroke="#352D26" strokeWidth="1.5" />
            <rect x="1310" y="8" width="175" height="145" fill="#1B1714" fillOpacity="0.4" stroke="#3A312A" strokeWidth="1.5" />
            <line x1="160" y1="60" x2="720" y2="115" stroke="#7A1D19" strokeWidth="2.5" opacity="0.4" />
            <line x1="1080" y1="55" x2="1500" y2="120" stroke="#7A1D19" strokeWidth="2" opacity="0.35" />
            <g>
              <rect x="382" y="0" width="22" height="122" fill="#2C1F14" stroke="#8C6740" strokeWidth="2" />
              <rect x="389" y="0" width="8" height="118" fill="#B88E54" />
              <path d="M362,126 L372,102 L414,102 L424,126 Z" fill="#5A3F25" stroke="#B88E54" strokeWidth="2" />
            </g>
            <g>
              <rect x="1452" y="0" width="22" height="122" fill="#2C1F14" stroke="#8C6740" strokeWidth="2" />
              <rect x="1459" y="0" width="8" height="118" fill="#B88E54" />
              <path d="M1432,126 L1442,102 L1484,102 L1494,126 Z" fill="#5A3F25" stroke="#B88E54" strokeWidth="2" />
            </g>
          </svg>

          {/* Top-Left Title Strip */}
          <div
            className="absolute z-20 flex items-center gap-[0.8cqw]"
            style={{ left: '5.2%', top: '3.2%' }}
          >
            <button
              type="button"
              onClick={() => {
                onUiClick?.();
                onBack();
              }}
              className="px-[0.8cqw] py-[0.55cqh] rounded-[2px] border-[2px] border-[#9B754B] bg-[#1F1711]/95 hover:border-[#FFE074] hover:bg-[#2F2318] text-[#F5E8CE] inline-flex items-center gap-[0.35cqw] text-[0.86cqw] font-black cursor-pointer shadow-[0_4px_12px_rgba(0,0,0,0.8)]"
            >
              <ArrowLeft className="w-[1.0cqw] h-[1.0cqw]" />
              戻る
            </button>
            <div className="px-[1.1cqw] py-[0.45cqh] rounded-[2px] border-[1.5px] border-[#8A6741] bg-[#18110C]/92 flex items-center gap-[0.6cqw] shadow">
              <div
                className="w-[1.7cqw] h-[1.7cqw] rounded-[3px] border flex items-center justify-center"
                style={{ borderColor: mode.borderColor, background: mode.bgGradient }}
              >
                <CardPictogram id={mode.icon} color={mode.textColor} accent="#18110C" className="w-[78%] h-[78%]" />
              </div>
              <div className="leading-tight">
                <div className="text-[0.58cqw] font-num font-black text-[#C8B084] tracking-wider">
                  出撃前編成 · {mode.sectorLabel}
                </div>
                <div className="text-[1.05cqw] font-black text-[#FFE8A6]">
                  {mode.name}
                </div>
              </div>
            </div>
          </div>

          {/* ===== Far-Left Top Preset Crest Box ===== */}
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
              <div className="h-[22%] flex items-center justify-center bg-[#5E4229] border-b border-[#9E784B]/80 px-[0.4cqw]">
                <span className="text-[0.82cqw] font-black text-[#F5E4BC] tracking-wide truncate tabular-nums">
                  プリセット#{activeFormationIndex + 1}
                </span>
              </div>
              <div className="flex-1 min-h-0 flex items-center justify-center">
                <div className="w-[4.0cqw] h-[4.0cqw] rounded-[4px] bg-[#100A07] border border-[#9E784B]/70 shadow-[inset_0_0_14px_rgba(234,92,45,0.45)] flex items-center justify-center">
                  <CardPictogram
                    id={activeFormation?.icon ?? 'mon_dragon'}
                    color="#FF9A3C"
                    accent="#100A07"
                    className="w-[78%] h-[78%]"
                  />
                </div>
              </div>
              <div className="h-[21%] flex items-center justify-center bg-[#18110C]/90 border-t border-[#755535]/60 px-[0.4cqw]">
                <span className="text-[0.84cqw] font-black text-[#F5E8CE] truncate">
                  {leaderChar?.name ?? activeFormation?.name}
                </span>
              </div>
            </div>
          </div>

          {/* ===== Far-Left 8-Slot 「編成」 List Panel ===== */}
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
              <div className="h-[10.5%] shrink-0 flex items-center justify-center bg-gradient-to-b from-[#7B5939] to-[#563C25] border-b-[2px] border-[#2C1D11]">
                <span className="text-[1.08cqw] font-black text-[#F8E9C8] tracking-[0.14em]">
                  編成
                </span>
              </div>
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
                          'w-full h-full flex items-center justify-between px-[0.5cqw]',
                          isActive
                            ? 'bg-gradient-to-b from-[#2A1D12] via-[#1B130B] to-[#120C07]'
                            : 'bg-gradient-to-b from-[#211810] to-[#150F0A]',
                        ].join(' ')}
                      >
                        <span
                          className={[
                            'text-[0.76cqw] font-black truncate tabular-nums',
                            isActive ? 'text-[#FFF1CC]' : 'text-[#D8C5A2]',
                          ].join(' ')}
                        >
                          {form.name || `編成 #${idx + 1}`}
                        </span>
                        <span className="font-num text-[0.62cqw] font-black text-[#C9A86A] shrink-0">
                          {form.deployedIds.length}/{MAX_DEPLOYED_COUNT}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
              <div className="h-[4.2%] shrink-0 flex items-center justify-center bg-[#23180F] border-t border-[#5C4128] text-[#B89868] text-[0.55cqw] leading-none">
                ▼
              </div>
            </div>
          </aside>

          {/* ===== Right Attached Stat Panel ===== */}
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
              <div className="h-[7.2%] shrink-0 flex items-center justify-center bg-gradient-to-b from-[#AA2B22] to-[#7D1B15] border-b border-[#2D1410]">
                <span className="font-num text-[0.72cqw] font-black tracking-[0.06em] text-[#FCEAD6] whitespace-nowrap">
                  STAT | AVG
                </span>
              </div>
              <div className="flex-1 min-h-0 flex flex-col justify-between py-[1.4cqh] px-[0.4cqw]">
                {statPanelRows.map(({ key, color, Icon, leftVal, rightVal, title }) => (
                  <div
                    key={key}
                    title={title}
                    className="flex items-center justify-between gap-[0.18cqw] px-[0.1cqw]"
                  >
                    <Icon
                      className="w-[1.22cqw] h-[1.22cqw] shrink-0 drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]"
                      style={{ color }}
                    />
                    <span className="font-num font-black text-[0.95cqw] text-[#FFF4DC] tabular-nums drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] text-right leading-none">
                      {leftVal}
                    </span>
                    <span className="w-[1px] h-[1.2cqw] bg-[#F2D9AE]/45 shrink-0" />
                    <span className="font-num font-black text-[0.95cqw] text-[#FFF4DC] tabular-nums drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] text-left leading-none">
                      {rightVal}
                    </span>
                  </div>
                ))}
              </div>
              <div className="px-[0.55cqw] pb-[1.1cqh] shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    onUiClick?.();
                    onOpenDeckEditor();
                  }}
                  className="w-full py-[0.72cqh] rounded-[2px] border-[2px] border-[#3B2B1C] bg-gradient-to-b from-[#F0E6D2] to-[#D8C9AF] hover:brightness-105 text-[#1E1610] text-[0.76cqw] font-black cursor-pointer shadow-[0_2px_6px_rgba(0,0,0,0.5)] whitespace-nowrap"
                >
                  編集へ
                </button>
              </div>
            </div>
          </aside>

          {/* ===== Far-Right 4 Stacked Category Buttons ===== */}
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
              { key: 'all' as const, label: '全キャラ', active: filterMode === 'all', Icon: Layers, onClick: () => setFilterMode('all') },
              { key: 'deployed' as const, label: '出撃中', active: filterMode === 'deployed', Icon: UserRoundCheck, onClick: () => setFilterMode('deployed') },
              { key: 'customized' as const, label: '編集済', active: filterMode === 'customized', Icon: Sparkles, onClick: () => setFilterMode('customized') },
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
                onClick={() => {
                  onUiClick?.();
                  onClick();
                }}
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

          {/* ===== Center Main Chamfered Board (matches DeckEditorScreen) ===== */}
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
            <div className="w-full h-full p-[3px] bg-[#18100A] flex flex-col" style={{ clipPath: BOARD_CLIP }}>
              <div
                className="w-full h-full flex flex-col px-[1.25cqw] pt-[1.2cqh] pb-[1.5cqh]"
                style={{
                  clipPath: BOARD_CLIP,
                  background: 'radial-gradient(ellipse at 50% 0%, #8E6A46 0%, #6A4B30 42%, #4A321E 100%)',
                }}
              >
                {/* Toolbar */}
                <div className="h-[8.8%] shrink-0 flex items-center justify-between gap-[0.6cqw] mb-[1.2cqh]">
                  <div className="flex items-center gap-[0.6cqw] h-full min-w-0">
                    <div className="h-full rounded-[2px] border-[2px] border-[#8A6741] bg-[#17100B] px-[0.9cqw] flex items-center gap-[0.55cqw]">
                      <span className="text-[1.02cqw] font-black text-[#F8EBD0] truncate">
                        {activeFormation?.name}
                      </span>
                      <span className="font-num text-[0.82cqw] font-black text-[#FFE074] tabular-nums">
                        出撃 {deployedIds.length}/{MAX_DEPLOYED_COUNT}
                      </span>
                    </div>
                    <span className="text-[0.76cqw] font-bold text-[#F3E4C4]/90 whitespace-nowrap">
                      カードをクリックして出撃メンバーを選択（最大{MAX_DEPLOYED_COUNT}人）
                    </span>
                  </div>
                  <div className="flex items-center gap-[0.5cqw] h-full shrink-0">
                    <span className="px-[0.7cqw] py-[0.4cqh] rounded-[2px] border border-[#C9A86A]/70 bg-[#1B130C]/90 font-num text-[0.78cqw] font-black text-[#FFE8A6]">
                      総HP {totalBattleHp}
                    </span>
                  </div>
                </div>

                {/* 6x2 Gold-Framed Character Cards (click anywhere on card to toggle deploy) */}
                <div className="flex-1 min-h-0">
                  {displayedCharacters.length === 0 ? (
                    <div className="h-full rounded-[4px] border border-[#3B2616] bg-[#1D140E]/75 flex flex-col items-center justify-center gap-2 text-[#E6CFA0]">
                      <Users className="w-[3cqw] h-[3cqw] opacity-60" />
                      <div className="text-[1.0cqw] font-black">該当するキャラクターがいません</div>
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
                        const deployIndex = deployedIds.indexOf(char.id);
                        const isDeployed = deployIndex !== -1;
                        const skill = SKILL_MAP[char.skillId];
                        return (
                          <button
                            key={char.id}
                            type="button"
                            onClick={() => handleToggleDeploy(char.id)}
                            className={[
                              'group relative w-full h-full cursor-pointer transition-transform duration-150 hover:scale-[1.02] hover:z-20 text-left',
                              isDeployed ? 'z-10' : 'opacity-65 hover:opacity-100',
                            ].join(' ')}
                            title={`${char.name}（${skill?.name ?? ''}：${skill?.description ?? ''}）`}
                          >
                            <div
                              className={[
                                'w-full h-full p-[3px] rounded-[4px] relative overflow-hidden',
                                isDeployed
                                  ? 'bg-gradient-to-b from-[#FFF09A] via-[#E8AC22] to-[#B5740E] shadow-[0_0_12px_rgba(255,204,64,0.7),0_4px_12px_rgba(0,0,0,0.85)]'
                                  : 'bg-gradient-to-b from-[#9E865C] via-[#6B5434] to-[#3B2D1B] shadow-[0_4px_10px_rgba(0,0,0,0.75)]',
                              ].join(' ')}
                            >
                              <div
                                className="relative w-full h-full rounded-[2px] overflow-hidden flex flex-col justify-end"
                                style={{
                                  background: `linear-gradient(155deg, ${colorMeta.hex}88 0%, ${colorMeta.softHex} 45%, #120D0A 100%)`,
                                }}
                              >
                                <div className="pointer-events-none absolute inset-0 flex items-center justify-center pb-[18%]">
                                  <div
                                    className="w-[74%] aspect-square rounded-full flex items-center justify-center border-[2px] transition-transform duration-200 group-hover:scale-105"
                                    style={{
                                      backgroundColor: 'rgba(18, 12, 9, 0.56)',
                                      borderColor: `${colorMeta.borderHex}99`,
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

                                <div className="relative z-10 w-full px-[0.4cqw] pt-[2.2cqh] pb-[0.5cqh] bg-gradient-to-t from-black/95 via-black/74 to-transparent text-center">
                                  <div className="flex items-center justify-between text-[0.62cqw] font-num font-black leading-none mb-[0.2cqh]">
                                    <span style={{ color: CARD_ROLE_ACCENT[char.role] }}>
                                      {roleMeta.shortLabel}
                                    </span>
                                    <span className="text-[#F5EAD2] tabular-nums">
                                      HP{char.stats.hp * 2}
                                    </span>
                                  </div>
                                  <div
                                    className="text-[0.84cqw] font-black leading-[1.1] truncate"
                                    style={{ color: isDeployed ? '#FFE26A' : '#E2D2B4' }}
                                  >
                                    {char.name}
                                  </div>
                                  <div className="text-[0.56cqw] font-num font-bold text-[#DCD0BC] leading-tight mt-[0.1cqh] truncate">
                                    ATK{char.stats.atk} · DEF{char.stats.def}
                                  </div>
                                </div>
                              </div>
                            </div>

                            {/* Slot / Deploy Order Badge */}
                            <div
                              className={[
                                'absolute -top-[0.4cqh] -right-[0.2cqw] z-20 w-[1.75cqw] h-[1.75cqw] rounded-full border-[2px] flex items-center justify-center font-num text-[0.74cqw] font-black shadow',
                                isDeployed
                                  ? 'bg-[#FFE074] border-[#261A10] text-[#1A120A]'
                                  : 'bg-[#1D1510]/95 border-[#8A6E4A] text-[#9E8B70]',
                              ].join(' ')}
                            >
                              {isDeployed ? deployIndex + 1 : '+'}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </main>

          {/* ===== Bottom Sortie Bar (Deployed Slots + Start Button) ===== */}
          <footer
            className="absolute z-20 flex items-center justify-between gap-[1.2cqw] px-[1.5cqw] rounded-[4px] border-[2px] border-[#8A6741] bg-gradient-to-b from-[#2A1D13]/96 to-[#140D09]/98 shadow-[0_10px_28px_rgba(0,0,0,0.92)]"
            style={{
              left: '15.6%',
              bottom: '5.6%',
              width: '67.6%',
              height: '13.5%',
            }}
          >
            {/* 5 Deployed Member Mini Slots */}
            <div className="flex items-center gap-[0.65cqw] min-w-0">
              {Array.from({ length: MAX_DEPLOYED_COUNT }).map((_, i) => {
                const c = deployedChars[i];
                if (!c) {
                  return (
                    <div
                      key={`empty_${i}`}
                      className="w-[3.4cqw] h-[4.5cqw] rounded-[3px] border border-dashed border-[#6E563B]/75 bg-[#0F0A07]/70 flex items-center justify-center font-num text-[0.7cqw] font-black text-[#6E5E48]"
                    >
                      {i + 1}
                    </div>
                  );
                }
                const col = CHARACTER_COLOR_MAP[c.color];
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => handleToggleDeploy(c.id)}
                    title={`${c.name}を外す`}
                    className="relative w-[3.4cqw] h-[4.5cqw] rounded-[3px] border-[2px] p-[0.2cqw] flex flex-col items-center justify-between cursor-pointer hover:brightness-115"
                    style={{
                      borderColor: '#FFE074',
                      background: `linear-gradient(155deg, ${col.hex}88 0%, ${col.softHex} 55%, #120D0A 100%)`,
                    }}
                  >
                    <CardPictogram id={c.icon} color={col.borderHex} accent="#120D0A" className="w-[2.2cqw] h-[2.2cqw] mt-[0.2cqh]" />
                    <span className="text-[0.54cqw] font-black text-[#FFF2CE] truncate w-full text-center leading-none">
                      {c.name}
                    </span>
                    <span className="absolute -top-[0.35cqh] -left-[0.22cqw] w-[1.1cqw] h-[1.1cqw] rounded-full bg-[#FFE074] border border-[#24160D] font-num text-[0.58cqw] font-black text-[#1A120A] flex items-center justify-center">
                      {i + 1}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Right: Deploy count + 出撃開始 CTA */}
            <div className="flex items-center gap-[0.9cqw] shrink-0">
              <div className="text-right leading-tight">
                <div className="text-[0.62cqw] font-bold text-[#C8B28E]">
                  {canStart
                    ? isPvp
                      ? `${activeFormation?.name} でPVP準備完了`
                      : `${activeFormation?.name} で出撃準備完了`
                    : '1人以上選択してください'}
                </div>
                <div className="font-num text-[0.92cqw] font-black text-[#FFE8A6] tabular-nums">
                  {deployedChars.length}/{MAX_DEPLOYED_COUNT} 人 · 総HP {totalBattleHp}
                </div>
              </div>
              <button
                type="button"
                disabled={!canStart}
                onClick={() => {
                  onUiClick?.();
                  onConfirmStart();
                }}
                className="px-[2.0cqw] py-[1.25cqh] rounded-[3px] border-[2px] border-[#FFE894] bg-gradient-to-b from-[#E8BA4E] via-[#B87D20] to-[#7A4E10] hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed text-[#1A1006] text-[1.08cqw] font-black tracking-[0.1em] inline-flex items-center gap-[0.45cqw] cursor-pointer shadow-[0_0_20px_rgba(242,174,46,0.45)]"
              >
                <Check className="w-[1.2cqw] h-[1.2cqw]" strokeWidth={3} />
                {isPvp ? 'PVPロビーへ' : '出撃開始'}
              </button>
            </div>
          </footer>

          {toastMsg && (
            <div className="pointer-events-none absolute left-1/2 top-[13.5%] -translate-x-1/2 z-40 px-4 py-1.5 rounded-[2px] bg-[#1A120C]/95 border border-[#FFE074] text-[#FFE8A6] text-[0.86cqw] font-black shadow">
              {toastMsg}
            </div>
          )}
        </div>
      </div>

      {/* ===== Mobile & Portrait Tablet Stacked Layout (< 1024px) ===== */}
      <div className="lg:hidden h-dvh w-full flex flex-col bg-[#14110E] text-[#F5EAD2]">
        <header className="pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] md:pl-[max(1.5rem,env(safe-area-inset-left))] md:pr-[max(1.5rem,env(safe-area-inset-right))] pt-[max(0.625rem,env(safe-area-inset-top))] landscape-sm:pt-[max(0.35rem,env(safe-area-inset-top))] pb-2.5 landscape-sm:pb-1.5 bg-[#1D1510] border-b border-[#8A6741] flex items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              onUiClick?.();
              onBack();
            }}
            className="min-h-[42px] landscape-sm:min-h-[34px] px-3 rounded-[3px] border border-[#9B754B] bg-[#120D09] text-[12px] font-black inline-flex items-center gap-1 cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4 landscape-sm:w-3.5 landscape-sm:h-3.5" />
            戻る
          </button>
          <div className="text-center min-w-0">
            <div className="text-[10px] md:text-[11px] landscape-sm:text-[9.5px] font-bold text-[#C8B084] leading-tight">{mode.name}</div>
            <div className="text-[14px] md:text-[16px] landscape-sm:text-[13px] font-black text-[#FFE8A6] truncate leading-tight">
              出撃 {deployedChars.length}/{MAX_DEPLOYED_COUNT}人
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenDeckEditor}
            className="min-h-[42px] landscape-sm:min-h-[34px] px-3.5 rounded-[3px] border border-[#8A6741] bg-[#2D2015] text-[12px] font-black cursor-pointer shrink-0"
          >
            編集
          </button>
        </header>

        {/* Formation preset selector strip */}
        <div className="pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] md:pl-[max(1.5rem,env(safe-area-inset-left))] md:pr-[max(1.5rem,env(safe-area-inset-right))] py-2 landscape-sm:py-1 border-b border-[#5A422B]/60 flex items-center gap-2 overflow-x-auto touch-scroll-x shrink-0 bg-[#18110C]">
          {formations.slice(0, 8).map((form) => {
            const active = form.id === activeFormation?.id;
            return (
              <button
                key={form.id}
                type="button"
                onClick={() => {
                  onUiClick?.();
                  onSelectFormation(form.id);
                }}
                className={[
                  'min-h-[38px] landscape-sm:min-h-[30px] px-3 landscape-sm:px-2.5 rounded-[3px] border text-[11px] md:text-[12px] landscape-sm:text-[10.5px] font-black shrink-0 cursor-pointer',
                  active
                    ? 'border-[#FFE074] bg-[#3B2814] text-[#FFF1CC]'
                    : 'border-[#6E5436] bg-[#1F1711] text-[#D8C5A2]',
                ].join(' ')}
              >
                {form.name} ({form.deployedIds.length}/{MAX_DEPLOYED_COUNT})
              </button>
            );
          })}
        </div>

        {/* Character grid */}
        <main className="flex-1 min-h-0 overflow-y-auto thin-scroll p-3 md:p-6 landscape-sm:p-2 pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] md:pl-[max(1.5rem,env(safe-area-inset-left))] md:pr-[max(1.5rem,env(safe-area-inset-right))]">
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-4 landscape-sm:grid-cols-6 gap-2.5 md:gap-4 landscape-sm:gap-2 max-w-4xl landscape-sm:max-w-none mx-auto">
            {characters.map((char) => {
              const col = CHARACTER_COLOR_MAP[char.color];
              const deployIndex = deployedIds.indexOf(char.id);
              const isDeployed = deployIndex !== -1;
              return (
                <button
                  key={char.id}
                  type="button"
                  onClick={() => handleToggleDeploy(char.id)}
                  className={[
                    'relative rounded-[6px] border-2 p-2.5 md:p-3.5 landscape-sm:p-1.5 flex flex-col items-center gap-1.5 landscape-sm:gap-0.5 text-center cursor-pointer transition-colors',
                    isDeployed
                      ? 'border-[#FFE074] bg-[#2B1F13]'
                      : 'border-[#5D4933] bg-[#18120E] opacity-75',
                  ].join(' ')}
                >
                  <div
                    className="w-11 h-11 md:w-14 md:h-14 landscape-sm:w-9 landscape-sm:h-9 rounded-full border flex items-center justify-center"
                    style={{ borderColor: col.borderHex, backgroundColor: col.softHex }}
                  >
                    <CardPictogram id={char.icon} color={col.borderHex} accent="#18120E" className="w-7 h-7 md:w-9 md:h-9 landscape-sm:w-6 landscape-sm:h-6" />
                  </div>
                  <div className="text-[11px] md:text-[13px] landscape-sm:text-[10.5px] font-black text-[#FFF2CE] truncate w-full">
                    {char.name}
                  </div>
                  <div className="font-num text-[9.5px] md:text-[11px] landscape-sm:text-[8.5px] text-[#C8B28E] tabular-nums leading-none">
                    HP{char.stats.hp * 2} · ATK{char.stats.atk}
                  </div>
                  {isDeployed && (
                    <span className="absolute -top-1.5 -right-1.5 w-6 h-6 landscape-sm:w-5 landscape-sm:h-5 rounded-full bg-[#FFE074] border border-[#1E140B] font-num text-[11px] landscape-sm:text-[10px] font-black text-[#1A1006] flex items-center justify-center shadow">
                      {deployIndex + 1}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </main>

        <footer className="pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] md:pl-[max(1.5rem,env(safe-area-inset-left))] md:pr-[max(1.5rem,env(safe-area-inset-right))] pt-2.5 landscape-sm:pt-1.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] landscape-sm:pb-[max(0.35rem,env(safe-area-inset-bottom))] bg-[#1D1510] border-t border-[#8A6741] flex items-center justify-between gap-3 shrink-0">
          <div className="text-[12px] md:text-[14px] landscape-sm:text-[12px] font-bold text-[#DCD0BC]">
            総HP <span className="font-num font-black text-[#FFE8A6] tabular-nums">{totalBattleHp}</span>
          </div>
          <button
            type="button"
            disabled={!canStart}
            onClick={() => {
              onUiClick?.();
              onConfirmStart();
            }}
            className="min-h-[46px] landscape-sm:min-h-[38px] px-7 md:px-10 landscape-sm:px-6 py-2 landscape-sm:py-1 rounded-[4px] border-2 border-[#FFE894] bg-gradient-to-b from-[#E8BA4E] to-[#946016] disabled:opacity-40 text-[#1A1006] text-[14px] landscape-sm:text-[13px] font-black cursor-pointer"
          >
            {isPvp ? 'PVPロビーへ' : '出撃開始'}
          </button>
        </footer>
      </div>
    </div>
  );
};
