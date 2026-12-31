import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Flame,
  Heart,
  Minus,
  Palette,
  Plus,
  RotateCcw,
  Search,
  Shield,
  Sparkles,
  Swords,
  UserRound,
  X,
  Zap,
} from 'lucide-react';
import {
  CHARACTER_COLOR_MAP,
  CHARACTER_COLORS,
  CHARACTER_ICON_OPTIONS,
  CHARACTER_SKILLS,
  CharacterColorId,
  CharacterConfig,
  CharacterRole,
  CharacterStats,
  MAX_DEPLOYED_COUNT,
  ROLE_LIST,
  ROLE_META,
  SKILL_MAP,
  STAT_LIMITS,
  STAT_POINT_BUDGET,
  clampStat,
  getDefaultCharacterById,
  getTotalStatPoints,
  isCharacterCustomized,
} from '../game/characters';
import {
  MAX_SKILL_CARD_COPIES,
  MAX_SKILL_DECK_SIZE,
  SKILL_CARDS,
  SKILL_CARD_MAP,
  SkillCardRarity,
  areSkillCardIdsEqual,
  getAverageSkillCardCost,
  getBattleStartActorStats,
  getCardDisplayRange,
} from '../game/skillCards';
import { CardPictogram } from '../game/pictograms';
import { SkillCardDetailPopover, useCardDetailPreview } from './SkillCardDetailPopover';

interface CharacterCustomizeScreenProps {
  characters: CharacterConfig[];
  selectedCharacterId: string;
  deployedIds?: string[];
  showDeployControls?: boolean;
  onSelectCharacter: (id: string) => void;
  onSaveCharacter: (updated: CharacterConfig) => void;
  onResetCharacter: (characterId: string) => void;
  onToggleDeploy?: (characterId: string) => void;
  onClose: () => void;
  onUiClick?: () => void;
}

type CustomTab = 'cards' | 'profile' | 'stats';
type SkillRoleFilter = 'all' | CharacterRole;
type SkillCostFilter = 'all' | 0 | 1 | 2 | 3;

const STAT_KEYS: (keyof CharacterStats)[] = ['hp', 'atk', 'def', 'spd'];

const RARITY_COLOR: Record<SkillCardRarity, string> = {
  N: '#C8BFA8',
  R: '#72C2F0',
  SR: '#FFE07A',
};

const ROLE_GLOW: Record<CharacterRole | 'any', { border: string; bg: string; text: string; short: string }> = {
  attacker: { border: '#D94D43', bg: 'rgba(130, 32, 26, 0.45)', text: '#FF9E92', short: '攻' },
  defender: { border: '#3E8EC4', bg: 'rgba(24, 72, 112, 0.45)', text: '#93D4FF', short: '防' },
  supporter: { border: '#54C268', bg: 'rgba(26, 98, 48, 0.45)', text: '#A2F5AE', short: '支' },
  tactician: { border: '#9D5CD9', bg: 'rgba(72, 34, 118, 0.45)', text: '#DFB6FF', short: '戦' },
  any: { border: '#C9A86A', bg: 'rgba(92, 68, 32, 0.45)', text: '#FFE09E', short: '汎' },
};

const QUICK_STAT_PRESETS: Array<{ label: string; stats: CharacterStats }> = [
  { label: '均衡型', stats: { hp: 80, atk: 55, def: 55, spd: 50 } },
  { label: '攻撃特化', stats: { hp: 65, atk: 85, def: 35, spd: 55 } },
  { label: '鉄壁型', stats: { hp: 105, atk: 30, def: 80, spd: 25 } },
  { label: '高速支援', stats: { hp: 70, atk: 40, def: 50, spd: 80 } },
];

export const CharacterCustomizeScreen: React.FC<CharacterCustomizeScreenProps> = ({
  characters,
  selectedCharacterId,
  deployedIds = [],
  showDeployControls = true,
  onSelectCharacter,
  onSaveCharacter,
  onResetCharacter,
  onToggleDeploy,
  onClose,
  onUiClick,
}) => {
  const sourceChar = useMemo(
    () => characters.find((c) => c.id === selectedCharacterId) ?? characters[0],
    [characters, selectedCharacterId],
  );

  const [activeTab, setActiveTab] = useState<CustomTab>('cards');
  const [draft, setDraft] = useState<CharacterConfig>(() => ({
    ...sourceChar,
    stats: { ...sourceChar.stats },
    skillCardIds: [...sourceChar.skillCardIds],
  }));
  const [searchQuery, setSearchQuery] = useState('');
  const [skillFilter, setSkillFilter] = useState<SkillRoleFilter>('all');
  const [costFilter, setCostFilter] = useState<SkillCostFilter>('all');
  const [rosterOffset, setRosterOffset] = useState<number>(() => {
    const idx = characters.findIndex((c) => c.id === selectedCharacterId);
    return Math.max(0, Math.min(characters.length - 5, idx - 1));
  });
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<
    | null
    | { type: 'close' }
    | { type: 'switch'; targetId: string }
  >(null);
  const [dragState, setDragState] = useState<
    | null
    | { source: 'catalog'; cardId: string }
    | { source: 'deck'; slotIndex: number; cardId: string }
  >(null);
  const [dragOverSlot, setDragOverSlot] = useState<number | null>(null);
  const [dragOverCatalog, setDragOverCatalog] = useState<boolean>(false);
  const cardDetail = useCardDetailPreview();

  // Sync draft when switching character
  useEffect(() => {
    if (!sourceChar) return;
    setDraft({
      ...sourceChar,
      stats: { ...sourceChar.stats },
      skillCardIds: [...sourceChar.skillCardIds],
    });
    const idx = characters.findIndex((c) => c.id === sourceChar.id);
    if (idx !== -1) {
      setRosterOffset((curr) => {
        if (idx < curr) return idx;
        if (idx >= curr + 5) return Math.max(0, Math.min(characters.length - 5, idx - 4));
        return curr;
      });
    }
  }, [sourceChar, characters]);

  const hasUnsavedChanges = useMemo(() => {
    if (!sourceChar) return false;
    return (
      draft.name !== sourceChar.name ||
      draft.title !== sourceChar.title ||
      draft.role !== sourceChar.role ||
      draft.color !== sourceChar.color ||
      draft.icon !== sourceChar.icon ||
      draft.skillId !== sourceChar.skillId ||
      !areSkillCardIdsEqual(draft.skillCardIds, sourceChar.skillCardIds) ||
      draft.stats.hp !== sourceChar.stats.hp ||
      draft.stats.atk !== sourceChar.stats.atk ||
      draft.stats.def !== sourceChar.stats.def ||
      draft.stats.spd !== sourceChar.stats.spd
    );
  }, [draft, sourceChar]);

  const requestClose = React.useCallback(() => {
    if (hasUnsavedChanges) {
      setPendingAction({ type: 'close' });
      return;
    }
    onClose();
  }, [hasUnsavedChanges, onClose]);

  const requestSelectCharacter = React.useCallback(
    (targetId: string) => {
      if (targetId === draft.id) return;
      if (hasUnsavedChanges) {
        setPendingAction({ type: 'switch', targetId });
        return;
      }
      onSelectCharacter(targetId);
    },
    [draft.id, hasUnsavedChanges, onSelectCharacter],
  );

  // ESC closes confirmation dialog first, otherwise requests returning to formation board
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (pendingAction) {
          setPendingAction(null);
        } else {
          requestClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pendingAction, requestClose]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 1800);
  };

  const isDeployed = deployedIds.includes(draft.id);
  const roleMeta = ROLE_META[draft.role];
  const colorMeta = CHARACTER_COLOR_MAP[draft.color];
  const equippedSkill = SKILL_MAP[draft.skillId] ?? CHARACTER_SKILLS[0];
  const totalPoints = getTotalStatPoints(draft.stats);
  const remainingPoints = STAT_POINT_BUDGET - totalPoints;
  const powerLv = Math.round(totalPoints / 4);
  const customized = isCharacterCustomized(draft);

  const skillCardCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const id of draft.skillCardIds) {
      map.set(id, (map.get(id) ?? 0) + 1);
    }
    return map;
  }, [draft.skillCardIds]);

  const avgCardCost = useMemo(
    () => getAverageSkillCardCost(draft.skillCardIds),
    [draft.skillCardIds],
  );

  const draftActorStats = useMemo(() => getBattleStartActorStats(draft), [draft]);

  const filteredSkillCards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return SKILL_CARDS.filter((card) => {
      if (skillFilter !== 'all' && card.role !== skillFilter) return false;
      if (costFilter !== 'all' && card.cost !== costFilter) return false;
      if (!q) return true;
      return (
        card.name.toLowerCase().includes(q) ||
        card.tag.toLowerCase().includes(q) ||
        card.description.toLowerCase().includes(q)
      );
    });
  }, [searchQuery, skillFilter, costFilter]);

  const handleAddSkillCard = (cardId: string) => {
    const card = SKILL_CARD_MAP[cardId];
    if (!card) return;
    onUiClick?.();
    if (draft.skillCardIds.length >= MAX_SKILL_DECK_SIZE) {
      showToast(`スキルカードは最大 ${MAX_SKILL_DECK_SIZE} 枚までです`);
      return;
    }
    const count = skillCardCounts.get(cardId) ?? 0;
    if (count >= MAX_SKILL_CARD_COPIES) {
      showToast(`「${card.name}」は最大 ${MAX_SKILL_CARD_COPIES} 枚までです`);
      return;
    }
    setDraft((prev) => ({
      ...prev,
      skillCardIds: [...prev.skillCardIds, cardId],
    }));
  };

  const handleRemoveSkillCardAt = (slotIndex: number) => {
    onUiClick?.();
    setDraft((prev) => ({
      ...prev,
      skillCardIds: prev.skillCardIds.filter((_, idx) => idx !== slotIndex),
    }));
  };

  const handleClearSkillCards = () => {
    if (draft.skillCardIds.length === 0) return;
    onUiClick?.();
    setDraft((prev) => ({
      ...prev,
      skillCardIds: [],
    }));
    showToast('スキルカード構成を空にしました');
  };

  const clearDragState = () => {
    setDragState(null);
    setDragOverSlot(null);
    setDragOverCatalog(false);
  };

  const handleDropOnDeckSlot = (targetIndex: number) => {
    if (!dragState) return;
    if (dragState.source === 'catalog') {
      const card = SKILL_CARD_MAP[dragState.cardId];
      if (!card) {
        clearDragState();
        return;
      }
      const existingAtTarget = draft.skillCardIds[targetIndex];
      if (existingAtTarget) {
        // Replace target slot (ignore target card copy count when checking max copies)
        if (existingAtTarget === card.id) {
          clearDragState();
          return;
        }
        const otherCount = draft.skillCardIds.filter(
          (id, idx) => idx !== targetIndex && id === card.id,
        ).length;
        if (otherCount >= MAX_SKILL_CARD_COPIES) {
          showToast(`「${card.name}」は最大 ${MAX_SKILL_CARD_COPIES} 枚までです`);
          clearDragState();
          return;
        }
        onUiClick?.();
        setDraft((prev) => {
          const next = [...prev.skillCardIds];
          next[targetIndex] = card.id;
          return { ...prev, skillCardIds: next };
        });
        showToast(`「${card.name}」に入れ替えました`);
      } else {
        // Insert into deck if room remains
        handleAddSkillCard(card.id);
      }
    } else if (dragState.source === 'deck') {
      const fromIdx = dragState.slotIndex;
      if (fromIdx === targetIndex || fromIdx < 0 || fromIdx >= draft.skillCardIds.length) {
        clearDragState();
        return;
      }
      onUiClick?.();
      setDraft((prev) => {
        const next = [...prev.skillCardIds];
        if (targetIndex < next.length) {
          // Swap two equipped slots
          const temp = next[targetIndex];
          next[targetIndex] = next[fromIdx];
          next[fromIdx] = temp;
        } else {
          // Move card to end when dropped on an empty slot
          const [moved] = next.splice(fromIdx, 1);
          next.push(moved);
        }
        return { ...prev, skillCardIds: next };
      });
    }
    clearDragState();
  };

  const handleDropOnCatalog = () => {
    if (dragState?.source === 'deck') {
      const card = SKILL_CARD_MAP[dragState.cardId];
      handleRemoveSkillCardAt(dragState.slotIndex);
      if (card) {
        showToast(`「${card.name}」をデッキから戻しました`);
      }
    }
    clearDragState();
  };

  const visibleRosterStrip = useMemo(
    () => characters.slice(rosterOffset, rosterOffset + 5),
    [characters, rosterOffset],
  );

  const handleAdjustStat = (key: keyof CharacterStats, delta: number) => {
    onUiClick?.();
    const nextVal = clampStat(key, draft.stats[key] + delta);
    if (nextVal === draft.stats[key]) return;
    const diff = nextVal - draft.stats[key];
    if (diff > 0 && totalPoints + diff > STAT_POINT_BUDGET) {
      showToast(`合計上限は ${STAT_POINT_BUDGET} です`);
      return;
    }
    setDraft((prev) => ({
      ...prev,
      stats: { ...prev.stats, [key]: nextVal },
    }));
  };

  const commitDraft = () => {
    const base = getDefaultCharacterById(draft.id);
    const cleaned: CharacterConfig = {
      ...draft,
      name: draft.name.trim() || base?.name || draft.name,
      title: draft.title.trim() || base?.title || draft.title,
      skillCardIds: [...draft.skillCardIds],
    };
    setDraft(cleaned);
    onSaveCharacter(cleaned);
    return cleaned;
  };

  const handleSave = () => {
    const cleaned = commitDraft();
    onUiClick?.();
    showToast(`${cleaned.name} の設定を保存しました`);
  };

  const executePendingAction = (action: { type: 'close' } | { type: 'switch'; targetId: string }) => {
    setPendingAction(null);
    if (action.type === 'close') {
      onClose();
    } else {
      onSelectCharacter(action.targetId);
    }
  };

  const handleConfirmSaveAndProceed = () => {
    if (!pendingAction) return;
    onUiClick?.();
    commitDraft();
    executePendingAction(pendingAction);
  };

  const handleConfirmDiscardAndProceed = () => {
    if (!pendingAction) return;
    onUiClick?.();
    executePendingAction(pendingAction);
  };

  const pendingTargetChar =
    pendingAction?.type === 'switch'
      ? characters.find((c) => c.id === pendingAction.targetId) ?? null
      : null;

  const handleReset = () => {
    const base = getDefaultCharacterById(draft.id);
    if (!base) return;
    onUiClick?.();
    setDraft(base);
    onResetCharacter(draft.id);
    showToast(`${base.name} を初期値に戻しました`);
  };

  const handleDeployToggle = () => {
    if (!onToggleDeploy) return;
    onUiClick?.();
    if (!isDeployed && deployedIds.length >= MAX_DEPLOYED_COUNT) {
      showToast(`出撃枠は最大${MAX_DEPLOYED_COUNT}人までです`);
      return;
    }
    onToggleDeploy(draft.id);
    showToast(isDeployed ? `${draft.name} を出撃枠から外しました` : `${draft.name} を出撃枠に追加しました`);
  };

  const tabItems: Array<{ key: CustomTab; label: string }> = [
    { key: 'cards', label: 'スキルカード' },
    { key: 'profile', label: '基本設定' },
    { key: 'stats', label: 'ステータス' },
  ];

  // 9 Left-Panel Equipped Skill Card Slots (exact 3x3 silhouette matching reference screenshot)
  const skillDeckSlots = Array.from({ length: MAX_SKILL_DECK_SIZE }, (_, idx) => {
    const cardId = draft.skillCardIds[idx];
    return {
      index: idx,
      card: cardId ? SKILL_CARD_MAP[cardId] ?? null : null,
    };
  });

  return (
    <div className="fixed inset-0 z-50 bg-[#04060A] flex items-center justify-center select-none overflow-hidden">
      {/* ===== Desktop Exact 16:9 Stage (>= 1024px) ===== */}
      <div className="hidden lg:flex relative w-full h-full items-center justify-center bg-[#04060A]">
        <div
          className="console-stage relative overflow-hidden text-[#F2E9D4]"
          style={{
            width: 'min(100vw, 177.7778dvh)',
            height: 'min(100dvh, 56.25vw)',
            background:
              'radial-gradient(ellipse at 50% 42%, #181E27 0%, #0C1016 58%, #040609 100%)',
          }}
        >
          {/* Subtle atmospheric gold dust & vertical vignette */}
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 20% 24%, rgba(201,164,101,0.12) 0%, transparent 38%), radial-gradient(circle at 82% 70%, rgba(56,122,158,0.14) 0%, transparent 45%)',
            }}
          />

          {/* ===== Top-Left Back Button (returns to formation board) ===== */}
          <button
            type="button"
            onClick={() => {
              onUiClick?.();
              requestClose();
            }}
            title={hasUnsavedChanges ? '未保存の変更があります — 編成画面に戻る (ESC)' : '編成画面に戻る (ESC)'}
            aria-label="編成に戻る"
            className={[
              'absolute z-40 flex items-center justify-center rounded-[3px] border bg-gradient-to-b from-[#231B11]/95 to-[#0D0A07]/95 text-[#F2D7A0] hover:border-[#6CE0D4] hover:text-[#B8FFF7] hover:shadow-[0_0_12px_rgba(108,224,212,0.5)] shadow-[0_4px_14px_rgba(0,0,0,0.85)] transition-all cursor-pointer',
              hasUnsavedChanges
                ? 'border-[#FFB85C] shadow-[0_0_12px_rgba(255,184,92,0.45)]'
                : 'border-[#D4B172]',
            ].join(' ')}
            style={{
              left: '0.6%',
              top: '0.5%',
              width: '2.75cqw',
              height: '2.75cqw',
            }}
          >
            <ArrowLeft className="w-[1.45cqw] h-[1.45cqw]" />
            {hasUnsavedChanges && (
              <span
                aria-hidden="true"
                className="absolute -top-[0.18cqw] -right-[0.18cqw] w-[0.62cqw] h-[0.62cqw] rounded-full bg-[#FFB85C] border border-[#140E08] shadow-[0_0_8px_rgba(255,184,92,0.9)]"
              />
            )}
          </button>

          {/* ===== Top-Left Diagonal Gold-Trimmed Ribbon (mirrors バトルページ) ===== */}
          <div
            className="pointer-events-none absolute z-30 flex items-center justify-center"
            style={{
              left: '-4.2%',
              top: '1.2%',
              width: '25.5%',
              height: '8.6%',
              transform: 'rotate(-23deg)',
              transformOrigin: 'center center',
              background:
                'linear-gradient(180deg, rgba(16,14,12,0.96) 0%, rgba(42,30,18,0.94) 50%, rgba(12,10,8,0.98) 100%)',
              borderTop: '2px solid #D9B675',
              borderBottom: '2px solid #D9B675',
              boxShadow: '0 6px 24px rgba(0,0,0,0.85)',
            }}
          >
            <span className="text-[1.7cqw] font-black tracking-[0.16em] text-[#F2D7A0] drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)] whitespace-nowrap">
              キャラ編集
            </span>
          </div>

          {/* Character Name beside diagonal ribbon */}
          <div
            className="absolute z-20 text-[1.95cqw] font-black tracking-wide text-[#F6EAC8] drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)] truncate"
            style={{ left: '16.5%', top: '5.5%', maxWidth: '15%' }}
          >
            {draft.name}
          </div>

          {/* ===== Top-Center Horizontal 3 Tabs (バトルページ / コアページ / 司書の情報) ===== */}
          <nav
            aria-label="編集カテゴリ"
            className="absolute z-30 flex items-center justify-center gap-[2.8cqw] border-b border-[#8C7552]/35"
            style={{
              left: '31.5%',
              top: '1.6%',
              width: '39.5%',
              height: '5.8%',
            }}
          >
            {tabItems.map((tab) => {
              const active = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => {
                    onUiClick?.();
                    setActiveTab(tab.key);
                  }}
                  className={[
                    'relative h-full px-[0.8cqw] flex items-center justify-center text-[1.28cqw] font-black tracking-[0.06em] cursor-pointer transition-colors whitespace-nowrap',
                    active
                      ? 'text-[#7CF0E6] drop-shadow-[0_0_10px_rgba(107,227,216,0.75)]'
                      : 'text-[#CFC0A4] hover:text-[#F8EBD0]',
                  ].join(' ')}
                >
                  {tab.label}
                  {active && (
                    <span
                      className="pointer-events-none absolute -bottom-[1px] inset-x-[-10%] h-[3px]"
                      style={{
                        background:
                          'linear-gradient(90deg, transparent 0%, #6CE0D4 20%, #D9FFF9 50%, #6CE0D4 80%, transparent 100%)',
                        boxShadow: '0 0 12px rgba(108,224,212,0.85)',
                      }}
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* ===== Top-Right 5 Crest Filter Icons ===== */}
          <div
            className="absolute z-20 flex items-center justify-between gap-[0.5cqw]"
            style={{
              left: '73.2%',
              top: '1.0%',
              width: '21.5%',
              height: '7.0%',
            }}
          >
            {[
              { key: 'all' as SkillRoleFilter, Icon: Sparkles, label: '全カード' },
              { key: 'attacker' as SkillRoleFilter, Icon: Swords, label: '攻撃' },
              { key: 'defender' as SkillRoleFilter, Icon: Shield, label: '防御' },
              { key: 'supporter' as SkillRoleFilter, Icon: Heart, label: '支援' },
              { key: 'tactician' as SkillRoleFilter, Icon: Zap, label: '戦術' },
            ].map(({ key, Icon, label }) => {
              const active = skillFilter === key && activeTab === 'cards';
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    onUiClick?.();
                    setActiveTab('cards');
                    setSkillFilter(key);
                  }}
                  title={label}
                  className={[
                    'flex-1 h-[82%] rounded-[4px] border flex items-center justify-center cursor-pointer transition-all',
                    active
                      ? 'border-[#FFE08A] bg-[#2D2418]/80 text-[#FFE08A] shadow-[0_0_12px_rgba(255,224,138,0.4)]'
                      : 'border-transparent hover:border-[#8C7552]/60 text-[#A89A80] hover:text-[#F5E4C0]',
                  ].join(' ')}
                >
                  <Icon className="w-[1.8cqw] h-[1.8cqw]" />
                </button>
              );
            })}
          </div>

          {/* ===== Far-Left 3 Glowing Gold Hex Icons ===== */}
          <aside
            className="absolute z-20 flex flex-col items-center gap-[2.0cqh]"
            style={{
              left: '0.5%',
              top: '19.0%',
              width: '4.1%',
              height: '38%',
            }}
          >
            {[
              { key: 'cards' as CustomTab, label: 'カード', Icon: Swords },
              { key: 'profile' as CustomTab, label: '基本', Icon: Palette },
              { key: 'stats' as CustomTab, label: '能力', Icon: UserRound },
            ].map(({ key, label, Icon }) => {
              const active = activeTab === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    onUiClick?.();
                    setActiveTab(key);
                  }}
                  title={label}
                  className={[
                    'w-[3.1cqw] h-[3.1cqw] rounded-full border-[2px] flex items-center justify-center cursor-pointer transition-all',
                    active
                      ? 'border-[#F8D98A] bg-[#2E2112] text-[#FFE8A6] shadow-[0_0_14px_rgba(248,217,138,0.65)]'
                      : 'border-[#7E633D] bg-[#14110D]/90 text-[#B89B6B] hover:border-[#D9B675]',
                  ].join(' ')}
                >
                  <Icon className="w-[1.5cqw] h-[1.5cqw]" />
                </button>
              );
            })}
          </aside>

          {/* ===== LEFT PANEL: Character Loadout 3x3 Grid (x:5.5% y:11.4% w:25.0% h:82.0%) ===== */}
          <section
            className="absolute z-20 rounded-[3px] border border-[#3E789A] bg-[#0B0F16]/90 shadow-[0_0_24px_rgba(46,106,138,0.28),inset_0_0_24px_rgba(0,0,0,0.65)] flex flex-col px-[1.0cqw] py-[1.2cqh]"
            style={{
              left: '5.5%',
              top: '11.4%',
              width: '25.0%',
              height: '82.0%',
            }}
          >
            {/* Header title */}
            <div className="flex items-center justify-center gap-[0.55cqw] pb-[0.8cqh] border-b border-[#3E789A]/45 shrink-0">
              <CardPictogram
                id={draft.icon}
                color={colorMeta.borderHex}
                accent="#0B0F16"
                className="w-[1.6cqw] h-[1.6cqw]"
              />
              <h2 className="text-[1.42cqw] font-black text-[#F6EFE0] tracking-wide truncate">
                {draft.title}
              </h2>
            </div>

            {/* Deck stats & quick clear/reset actions mirroring < ページを空にする > */}
            <div className="flex items-center justify-between gap-2 py-[0.7cqh] px-[0.2cqw] shrink-0 text-[0.7cqw] font-bold">
              <span className="font-num text-[#B7C9D6] tabular-nums">
                構成 <strong className="text-[#7CF0E6]">{draft.skillCardIds.length}/{MAX_SKILL_DECK_SIZE}</strong> 枚 · 平均コスト <strong className="text-[#FFE08A]">{avgCardCost.toFixed(1)}</strong>
              </span>
              <div className="flex items-center gap-[0.6cqw]">
                <button
                  type="button"
                  onClick={handleClearSkillCards}
                  disabled={draft.skillCardIds.length === 0}
                  className="text-[#B89A9A] hover:text-[#FF9E9E] disabled:opacity-35 transition-colors cursor-pointer"
                >
                  空にする
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-[0.25cqw] text-[#9BA6B2] hover:text-[#FFE08A] transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-[0.7cqw] h-[0.7cqw]" />
                  <span>初期化</span>
                </button>
              </div>
            </div>

            {/* 3x3 Equipped Skill Card Slots Grid */}
            <div className="flex-1 min-h-0 grid grid-cols-3 grid-rows-3 gap-[0.58cqw]">
              {skillDeckSlots.map(({ index, card }) => {
                const isSlotHovered = dragOverSlot === index && dragState !== null;
                if (!card) {
                  return (
                    <button
                      key={`empty_${index}`}
                      type="button"
                      onClick={() => {
                        onUiClick?.();
                        setActiveTab('cards');
                      }}
                      onDragOver={(e) => {
                        if (!dragState) return;
                        e.preventDefault();
                        e.dataTransfer.dropEffect = dragState.source === 'catalog' ? 'copy' : 'move';
                        if (dragOverSlot !== index) setDragOverSlot(index);
                      }}
                      onDragLeave={() => {
                        if (dragOverSlot === index) setDragOverSlot(null);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        handleDropOnDeckSlot(index);
                      }}
                      title="右のカタログからドラッグまたはクリックで追加"
                      className={[
                        'group relative rounded-[3px] border border-dashed flex flex-col items-center justify-center gap-[0.3cqh] cursor-pointer transition-all',
                        isSlotHovered
                          ? 'border-[#7CF0E6] bg-[#14353D]/90 shadow-[0_0_16px_rgba(108,224,212,0.55)] scale-[1.03]'
                          : 'border-[#3B4C5D] bg-[#0B1017]/65 hover:border-[#6CE0D4]/80 hover:bg-[#101C26]/80',
                      ].join(' ')}
                    >
                      <Plus
                        className={[
                          'w-[1.8cqw] h-[1.8cqw] transition-colors',
                          isSlotHovered
                            ? 'text-[#B8FFF7]'
                            : 'text-[#4C6073] group-hover:text-[#7CF0E6]',
                        ].join(' ')}
                      />
                      <span
                        className={[
                          'text-[0.62cqw] font-bold',
                          isSlotHovered
                            ? 'text-[#B8FFF7]'
                            : 'text-[#5E7185] group-hover:text-[#9FD8D4]',
                        ].join(' ')}
                      >
                        {isSlotHovered ? 'ここに追加' : '空き枠'}
                      </span>
                    </button>
                  );
                }

                const meta = ROLE_GLOW[card.role];
                const isDraggingSelf =
                  dragState?.source === 'deck' && dragState.slotIndex === index;
                return (
                  <button
                    key={`${card.id}_${index}`}
                    type="button"
                    draggable
                    onDragStart={(e) => {
                      cardDetail.hideDetail();
                      e.dataTransfer.effectAllowed = 'move';
                      e.dataTransfer.setData('text/plain', card.id);
                      setDragState({ source: 'deck', slotIndex: index, cardId: card.id });
                    }}
                    onDragEnd={clearDragState}
                    onDragOver={(e) => {
                      if (!dragState) return;
                      e.preventDefault();
                      e.dataTransfer.dropEffect = dragState.source === 'catalog' ? 'copy' : 'move';
                      if (dragOverSlot !== index) setDragOverSlot(index);
                    }}
                    onDragLeave={() => {
                      if (dragOverSlot === index) setDragOverSlot(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      handleDropOnDeckSlot(index);
                    }}
                    {...cardDetail.getBindProps(card, { actorStats: draftActorStats })}
                    className={[
                      'group relative rounded-[3px] border-[2px] flex flex-col justify-between p-[0.38cqw] cursor-grab active:cursor-grabbing transition-all overflow-hidden text-left hover:brightness-115',
                      isDraggingSelf ? 'opacity-40 scale-95' : '',
                      isSlotHovered ? 'scale-[1.04] z-10' : '',
                    ].join(' ')}
                    style={{
                      borderColor: isSlotHovered ? '#7CF0E6' : meta.border,
                      background: `linear-gradient(160deg, ${meta.bg} 0%, #0D1219 65%, #070A0F 100%)`,
                      boxShadow: isSlotHovered
                        ? '0 0 18px rgba(108,224,212,0.7), inset 0 0 12px rgba(108,224,212,0.25)'
                        : `0 0 10px ${meta.border}40, inset 0 0 12px rgba(0,0,0,0.75)`,
                    }}
                  >
                    {/* Top cost & rarity bar */}
                    <div className="flex items-center justify-between gap-1 leading-none">
                      <span
                        className="font-num text-[0.72cqw] font-black px-[0.28cqw] py-[0.12cqh] rounded-[2px] bg-black/80 border"
                        style={{ color: '#FFE8A6', borderColor: `${meta.border}AA` }}
                      >
                        {card.cost}
                      </span>
                      <span
                        className="font-num text-[0.58cqw] font-black"
                        style={{ color: RARITY_COLOR[card.rarity] }}
                      >
                        {card.rarity}
                      </span>
                    </div>

                    {/* Center icon */}
                    <div className="flex-1 min-h-0 flex items-center justify-center">
                      <CardPictogram
                        id={card.icon}
                        color={meta.text}
                        accent="#0D1219"
                        className="w-[2.5cqw] h-[2.5cqw] group-hover:scale-105 transition-transform"
                      />
                    </div>

                    {/* Bottom name & power */}
                    <div className="text-center space-y-[0.15cqh]">
                      <div className="text-[0.68cqw] font-black text-[#FFF5DD] truncate leading-tight drop-shadow-[0_1px_2px_rgba(0,0,0,1)]">
                        {card.name}
                      </div>
                      <div className="font-num text-[0.56cqw] font-bold text-[#D9D0BF] leading-none tabular-nums truncate">
                        {(() => {
                          const disp = getCardDisplayRange(card, draftActorStats);
                          return (
                            <>
                              {disp.baseShort}
                              {disp.actualShort !== null && (
                                <span className="text-[#7CF0E6] ml-[0.12cqw]">
                                  ({disp.actualShort})
                                </span>
                              )}
                            </>
                          );
                        })()}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="mt-[0.5cqh] text-center text-[0.56cqw] font-bold text-[#8FA4B5] shrink-0">
              D&amp;Dで追加・入替・外す（タップ／0.5秒ホバーで詳細）
            </div>

            {/* Bottom Tapered Antique-Gold Action Button(s) */}
            <div className="mt-[1.6cqh] flex flex-col items-center gap-[0.85cqh] shrink-0">
              <button
                type="button"
                onClick={handleSave}
                className={[
                  'w-[74%] py-[0.85cqh] rounded-[2px] border text-[0.9cqw] font-black tracking-[0.08em] cursor-pointer transition-all whitespace-nowrap flex items-center justify-center gap-[0.4cqw]',
                  hasUnsavedChanges
                    ? 'border-[#FFE08A] bg-gradient-to-r from-[#2D210E] via-[#6B4F22] to-[#2D210E] hover:brightness-120 text-[#FFF4CE] shadow-[0_0_16px_rgba(255,200,90,0.45)]'
                    : 'border-[#D4B172] bg-gradient-to-r from-[#1A1610] via-[#4A3B24] to-[#1A1610] hover:brightness-120 text-[#F8E7C0] shadow-[0_0_12px_rgba(212,177,114,0.25)]',
                ].join(' ')}
              >
                {hasUnsavedChanges && (
                  <span className="w-[0.45cqw] h-[0.45cqw] rounded-full bg-[#FFB85C] shrink-0" />
                )}
                <span>{hasUnsavedChanges ? '設定を保存（未保存）' : '設定を保存'}</span>
              </button>
              {showDeployControls && onToggleDeploy && (
                <button
                  type="button"
                  onClick={handleDeployToggle}
                  className="w-[74%] py-[0.85cqh] rounded-[2px] border border-[#D4B172] bg-gradient-to-r from-[#161410] via-[#3A301F] to-[#161410] hover:brightness-120 text-[#EED9B0] text-[0.9cqw] font-black tracking-[0.08em] cursor-pointer transition-all whitespace-nowrap"
                >
                  {isDeployed ? '出撃から外す' : '出撃に装着'}
                </button>
              )}
            </div>
          </section>

          {/* ===== CENTER MAIN PANEL (x:32.0% y:9.2% w:39.0% h:85.0%) ===== */}
          <main
            className="absolute z-20 flex flex-col"
            style={{
              left: '32.0%',
              top: '9.2%',
              width: '39.0%',
              height: '85.0%',
            }}
          >
            {/* Top 4 ornamental category icons (above Search bar) */}
            <div className="h-[6.5%] flex items-center justify-center gap-[1.8cqw] shrink-0">
              {ROLE_LIST.map((r) => {
                const active = activeTab === 'cards' && skillFilter === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      onUiClick?.();
                      setActiveTab('cards');
                      setSkillFilter((curr) => (curr === r.id ? 'all' : r.id));
                    }}
                    title={`${r.label}カードで絞り込み`}
                    className={[
                      'w-[2.5cqw] h-[2.5cqw] flex items-center justify-center cursor-pointer transition-all',
                      active
                        ? 'text-[#FFE08A] scale-110 drop-shadow-[0_0_8px_rgba(255,224,138,0.65)]'
                        : 'text-[#B5A078]/75 hover:text-[#F5DFB0]',
                    ].join(' ')}
                  >
                    {r.id === 'attacker' && <Swords className="w-[1.85cqw] h-[1.85cqw]" />}
                    {r.id === 'defender' && <Shield className="w-[1.85cqw] h-[1.85cqw]" />}
                    {r.id === 'supporter' && <Heart className="w-[1.85cqw] h-[1.85cqw]" />}
                    {r.id === 'tactician' && <Zap className="w-[1.85cqw] h-[1.85cqw]" />}
                  </button>
                );
              })}
            </div>

            {/* Search / Cost Filter Circles / Detail Toolbar */}
            <div className="h-[5.4%] flex items-center justify-between gap-[0.6cqw] mb-[1.1cqh] shrink-0">
              <div className="flex items-center gap-[0.35cqw] bg-[#0E1217]/90 border border-[#6E5C42]/80 rounded-[2px] px-[0.5cqw] h-[86%] w-[34%]">
                <Search className="w-[0.95cqw] h-[0.95cqw] text-[#C8B288] shrink-0" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    if (activeTab !== 'cards') setActiveTab('cards');
                  }}
                  placeholder="Search..."
                  className="w-full h-full min-h-0 py-0 leading-none bg-transparent text-[0.78cqw] font-bold text-[#F5EAD2] placeholder:text-[#8E8168] outline-none"
                />
              </div>

              <div className="flex items-center gap-[0.28cqw] shrink-0">
                <span className="text-[0.7cqw] font-bold text-[#D9C49B] mr-[0.18cqw] whitespace-nowrap">
                  コスト
                </span>
                {(['all', 0, 1, 2, 3] as const).map((item) => {
                  const active = activeTab === 'cards' && costFilter === item;
                  return (
                    <button
                      key={String(item)}
                      type="button"
                      onClick={() => {
                        onUiClick?.();
                        setActiveTab('cards');
                        setCostFilter(item);
                      }}
                      className={[
                        'w-[1.55cqw] h-[1.55cqw] rounded-full border font-num text-[0.68cqw] font-black flex items-center justify-center cursor-pointer transition-all',
                        active
                          ? 'border-[#FFE08A] bg-[#3E3018] text-[#FFE8A6]'
                          : 'border-[#7E6B4D] bg-[#12161B] text-[#CFC0A4] hover:border-[#C9A86A]',
                      ].join(' ')}
                    >
                      {item === 'all' ? '全' : item}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => {
                  onUiClick?.();
                  setActiveTab(activeTab === 'cards' ? 'profile' : 'cards');
                }}
                className="px-[0.95cqw] h-[80%] rounded-[2px] border border-[#8E744C] bg-gradient-to-b from-[#2A2319] to-[#17120D] hover:border-[#FFE08A] text-[#EED9B0] text-[0.74cqw] font-black cursor-pointer whitespace-nowrap shrink-0"
              >
                {activeTab === 'cards' ? '詳細' : '一覧'}
              </button>
            </div>

            {/* Center Body depending on activeTab */}
            <div className="flex-1 min-h-0 overflow-hidden relative">
              {activeTab === 'cards' && (
                <div
                  className={[
                    'h-full overflow-y-auto pr-[0.25cqw] rounded-[4px] transition-all',
                    dragState?.source === 'deck'
                      ? dragOverCatalog
                        ? 'ring-2 ring-[#FF9E9E] bg-[#361116]/35'
                        : 'ring-1 ring-dashed ring-[#FF9E9E]/60'
                      : '',
                  ].join(' ')}
                  onDragOver={(e) => {
                    if (dragState?.source !== 'deck') return;
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                    if (!dragOverCatalog) setDragOverCatalog(true);
                  }}
                  onDragLeave={(e) => {
                    if (e.currentTarget === e.target) setDragOverCatalog(false);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    handleDropOnCatalog();
                  }}
                >
                  {dragState?.source === 'deck' && (
                    <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center rounded-[4px] bg-[#1A090C]/65 backdrop-blur-[1px]">
                      <div
                        className={[
                          'px-[1.6cqw] py-[1.6cqh] rounded-[4px] border-2 border-dashed text-[1.05cqw] font-black tracking-wide transition-transform',
                          dragOverCatalog
                            ? 'border-[#FFB5B5] bg-[#42141A]/95 text-[#FFE6E6] scale-105 shadow-[0_0_24px_rgba(255,140,140,0.45)]'
                            : 'border-[#D97C7C]/80 bg-[#220B0E]/90 text-[#FFD0D0]',
                        ].join(' ')}
                      >
                        ここにドロップしてデッキから外す
                      </div>
                    </div>
                  )}
                  {filteredSkillCards.length === 0 ? (
                    <div className="h-full flex items-center justify-center text-[0.9cqw] font-bold text-[#9BA6B2]">
                      該当するスキルカードがありません
                    </div>
                  ) : (
                    <div className="grid grid-cols-4 gap-[0.62cqw] pb-[0.8cqh]">
                      {filteredSkillCards.map((card) => {
                        const meta = ROLE_GLOW[card.role];
                        const count = skillCardCounts.get(card.id) ?? 0;
                        const atMaxCopies = count >= MAX_SKILL_CARD_COPIES;
                        const deckFull = draft.skillCardIds.length >= MAX_SKILL_DECK_SIZE;
                        return (
                          <button
                            key={card.id}
                            type="button"
                            draggable={!atMaxCopies}
                            onDragStart={(e) => {
                              cardDetail.hideDetail();
                              e.dataTransfer.effectAllowed = 'copy';
                              e.dataTransfer.setData('text/plain', card.id);
                              setDragState({ source: 'catalog', cardId: card.id });
                            }}
                            onDragEnd={clearDragState}
                            {...cardDetail.getBindProps(card, { actorStats: draftActorStats })}
                            className={[
                              'group relative rounded-[4px] border-[2px] flex flex-col justify-between p-[0.44cqw] text-left transition-all overflow-hidden aspect-[3/4.05]',
                              atMaxCopies
                                ? 'opacity-55 cursor-not-allowed'
                                : 'cursor-grab active:cursor-grabbing hover:brightness-120 hover:-translate-y-[1px]',
                              deckFull && !atMaxCopies ? 'opacity-80' : '',
                            ].join(' ')}
                            style={{
                              borderColor: count > 0 ? '#FFE88A' : meta.border,
                              background: `linear-gradient(160deg, ${meta.bg} 0%, #0D1117 65%, #07090D 100%)`,
                              boxShadow:
                                count > 0
                                  ? `0 0 12px rgba(255,232,138,0.45), inset 0 0 12px ${meta.border}55`
                                  : `0 0 8px ${meta.border}38`,
                            }}
                          >
                            {/* Top cost / rarity / tag bar */}
                            <div className="flex items-center justify-between gap-1 leading-none">
                              <span
                                className="font-num text-[0.72cqw] font-black px-[0.28cqw] py-[0.12cqh] rounded-[2px] bg-black/80 border"
                                style={{ color: '#FFE8A6', borderColor: `${meta.border}AA` }}
                              >
                                {card.cost}
                              </span>
                              <div className="flex items-center gap-[0.25cqw] min-w-0">
                                <span
                                  className="font-num text-[0.58cqw] font-black"
                                  style={{ color: RARITY_COLOR[card.rarity] }}
                                >
                                  {card.rarity}
                                </span>
                                <span className="text-[0.56cqw] font-bold text-[#F5E8CE] truncate">
                                  {card.tag}
                                </span>
                              </div>
                            </div>

                            {/* Center emblem & card title */}
                            <div className="flex-1 min-h-0 flex flex-col items-center justify-center gap-[0.3cqh] text-center">
                              <div
                                className="w-[2.95cqw] h-[2.95cqw] rounded-full border flex items-center justify-center bg-black/45 group-hover:scale-105 transition-transform"
                                style={{ borderColor: `${meta.border}99` }}
                              >
                                <CardPictogram
                                  id={card.icon}
                                  color={meta.text}
                                  accent="#0D1117"
                                  className="w-[70%] h-[70%]"
                                />
                              </div>
                              <div className="text-[0.76cqw] font-black text-[#FAF0D8] leading-tight line-clamp-1">
                                {card.name}
                              </div>
                              <div className="font-num text-[0.62cqw] font-black text-[#FFE08A] leading-none tabular-nums truncate max-w-full">
                                {(() => {
                                  const disp = getCardDisplayRange(card, draftActorStats);
                                  const label =
                                    card.role === 'defender'
                                      ? card.id === 'sc_aegis'
                                        ? `全体盾 (${disp.baseShort})×78%`
                                        : `自身盾 ${disp.baseShort}`
                                      : card.role === 'supporter'
                                      ? card.id === 'sc_cheer'
                                        ? disp.compactLabel
                                        : card.id === 'sc_sanctuary'
                                        ? `全体回復 (${disp.baseShort})×75%`
                                        : `回復 ${disp.baseShort}`
                                      : `威力 ${disp.baseShort}`;
                                  return (
                                    <>
                                      {label}
                                      {disp.actualShort !== null && (
                                        <span className="text-[#7CF0E6] ml-[0.18cqw]">
                                          ({disp.actualShort})
                                        </span>
                                      )}
                                    </>
                                  );
                                })()}
                              </div>
                            </div>

                            {/* Bottom description & copy count badge */}
                            <div className="border-t border-white/10 pt-[0.28cqh] flex items-center justify-between gap-1">
                              <span className="text-[0.54cqw] font-bold text-[#C8BEB0] truncate">
                                {card.description}
                              </span>
                              <span
                                className={[
                                  'font-num text-[0.58cqw] font-black shrink-0 px-[0.24cqw] py-[0.06cqh] rounded-[2px] tabular-nums',
                                  atMaxCopies
                                    ? 'bg-[#FFE08A]/25 text-[#FFE88A]'
                                    : count > 0
                                    ? 'bg-[#6CE0D4]/20 text-[#9CF7EE]'
                                    : 'text-[#8F9BA6]',
                                ].join(' ')}
                              >
                                {count > 0 ? `×${count}` : '+'}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'profile' && (
                <div className="h-full overflow-y-auto space-y-[1.2cqh] pr-[0.3cqw]">
                  {/* Name / Title / Quote */}
                  <div className="rounded-[3px] border border-[#3E789A]/70 bg-[#0B1017]/90 p-[0.9cqw] space-y-[0.9cqh]">
                    <div className="grid grid-cols-2 gap-[0.7cqw]">
                      <label className="block">
                        <span className="text-[0.72cqw] font-black text-[#C9B38A]">名前（最大14文字）</span>
                        <input
                          type="text"
                          maxLength={14}
                          value={draft.name}
                          onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                          className="mt-[0.3cqh] w-full px-[0.6cqw] py-[0.65cqh] rounded-[2px] bg-[#141A22] border border-[#5D6B7A] focus:border-[#6CE0D4] text-[0.92cqw] font-black text-[#FAF0D8] outline-none"
                        />
                      </label>
                      <label className="block">
                        <span className="text-[0.72cqw] font-black text-[#C9B38A]">二つ名・肩書き</span>
                        <input
                          type="text"
                          maxLength={18}
                          value={draft.title}
                          onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                          className="mt-[0.3cqh] w-full px-[0.6cqw] py-[0.65cqh] rounded-[2px] bg-[#141A22] border border-[#5D6B7A] focus:border-[#6CE0D4] text-[0.92cqw] font-bold text-[#FAF0D8] outline-none"
                        />
                      </label>
                    </div>
                  </div>

                  {/* Role & Color */}
                  <div className="grid grid-cols-2 gap-[0.8cqw]">
                    <div className="rounded-[3px] border border-[#3E789A]/70 bg-[#0B1017]/90 p-[0.75cqw] space-y-[0.6cqh]">
                      <div className="text-[0.74cqw] font-black text-[#C9B38A]">役割</div>
                      <div className="grid grid-cols-2 gap-[0.4cqw]">
                        {ROLE_LIST.map((r) => {
                          const active = draft.role === r.id;
                          return (
                            <button
                              key={r.id}
                              type="button"
                              onClick={() => {
                                onUiClick?.();
                                setDraft({ ...draft, role: r.id });
                              }}
                              className={[
                                'py-[0.6cqh] rounded-[2px] border text-[0.76cqw] font-black cursor-pointer transition-colors whitespace-nowrap',
                                active
                                  ? 'border-[#6CE0D4] bg-[#1A3942] text-[#B8FFF7]'
                                  : 'border-[#3B4856] bg-[#131820] text-[#B8B0A0] hover:border-[#C9A86A]',
                              ].join(' ')}
                            >
                              {r.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="rounded-[3px] border border-[#3E789A]/70 bg-[#0B1017]/90 p-[0.75cqw] space-y-[0.6cqh]">
                      <div className="text-[0.74cqw] font-black text-[#C9B38A]">イメージカラー</div>
                      <div className="grid grid-cols-3 gap-[0.38cqw]">
                        {CHARACTER_COLORS.map((col) => {
                          const active = draft.color === col.id;
                          return (
                            <button
                              key={col.id}
                              type="button"
                              onClick={() => {
                                onUiClick?.();
                                setDraft({ ...draft, color: col.id as CharacterColorId });
                              }}
                              className={[
                                'py-[0.6cqh] rounded-[2px] border text-[0.72cqw] font-black flex items-center justify-center gap-[0.28cqw] cursor-pointer whitespace-nowrap',
                                active
                                  ? 'border-[#FFE08A] bg-[#2D2418] text-[#FFF1CC]'
                                  : 'border-[#3B4856] bg-[#131820] text-[#B8B0A0] hover:border-[#C9A86A]',
                              ].join(' ')}
                            >
                              <span
                                className="w-[0.65cqw] h-[0.65cqw] rounded-full shrink-0"
                                style={{ backgroundColor: col.hex }}
                              />
                              {col.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Icon Picker (5 x 4) */}
                  <div className="rounded-[3px] border border-[#3E789A]/70 bg-[#0B1017]/90 p-[0.75cqw] space-y-[0.6cqh]">
                    <div className="text-[0.74cqw] font-black text-[#C9B38A]">アイコン選択</div>
                    <div className="grid grid-cols-10 gap-[0.42cqw]">
                      {CHARACTER_ICON_OPTIONS.map((opt) => {
                        const active = draft.icon === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              onUiClick?.();
                              setDraft({ ...draft, icon: opt.id });
                            }}
                            title={opt.label}
                            className={[
                              'aspect-square rounded-[3px] border flex items-center justify-center cursor-pointer transition-all',
                              active
                                ? 'border-[#6CE0D4] bg-[#17363E] shadow-[0_0_8px_rgba(108,224,212,0.5)]'
                                : 'border-[#3A4652] bg-[#12171F] hover:border-[#C9A86A]',
                            ].join(' ')}
                          >
                            <CardPictogram
                              id={opt.id}
                              color={active ? colorMeta.hex : '#C8BFA8'}
                              accent="#12171F"
                              className="w-[74%] h-[74%]"
                            />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  {/* Passive Skill selector (moved into 基本設定 so Skill Cards occupy the main deck tab) */}
                  <div className="rounded-[3px] border border-[#3E789A]/70 bg-[#0B1017]/90 p-[0.75cqw] space-y-[0.55cqh]">
                    <div className="flex items-center justify-between">
                      <span className="text-[0.74cqw] font-black text-[#C9B38A]">パッシブスキル</span>
                      <span className="text-[0.66cqw] font-bold text-[#7ACBF0]">
                        {equippedSkill.name}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-[0.38cqw]">
                      {CHARACTER_SKILLS.map((sk) => {
                        const active = draft.skillId === sk.id;
                        const glow = ROLE_GLOW[sk.role];
                        return (
                          <button
                            key={sk.id}
                            type="button"
                            onClick={() => {
                              onUiClick?.();
                              setDraft((prev) => ({ ...prev, skillId: sk.id }));
                            }}
                            title={sk.description}
                            className={[
                              'px-[0.45cqw] py-[0.52cqh] rounded-[2px] border text-left cursor-pointer transition-colors overflow-hidden',
                              active
                                ? 'bg-[#1D2B36] border-[#FFE08A] text-[#FFF4CE]'
                                : 'bg-[#12171F] border-[#334150] text-[#CFC5B2] hover:border-[#C9A86A]',
                            ].join(' ')}
                          >
                            <div className="flex items-center justify-between gap-1 text-[0.66cqw] font-black">
                              <span className="truncate">{sk.name}</span>
                              <span className="text-[0.54cqw] shrink-0" style={{ color: glow.text }}>
                                {sk.tag}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'stats' && (
                <div className="h-full flex flex-col justify-between gap-[1.2cqh]">
                  <div className="rounded-[3px] border border-[#3E789A]/75 bg-[#0B1017]/90 p-[1.1cqw] space-y-[1.4cqh] flex-1">
                    <div className="flex items-center justify-between border-b border-[#3E789A]/35 pb-[0.7cqh]">
                      <span className="text-[1.0cqw] font-black text-[#F6EBD2]">
                        ステータス配分
                      </span>
                      <span
                        className={[
                          'font-num text-[0.92cqw] font-black tabular-nums',
                          remainingPoints === 0 ? 'text-[#6CE0D4]' : 'text-[#FFE08A]',
                        ].join(' ')}
                      >
                        残り {remainingPoints} / 合計 {totalPoints} (上限 {STAT_POINT_BUDGET})
                      </span>
                    </div>

                    <div className="space-y-[1.45cqh]">
                      {STAT_KEYS.map((key) => {
                        const meta = STAT_LIMITS[key];
                        const val = draft.stats[key];
                        const barColor =
                          key === 'hp'
                            ? '#D95A4E'
                            : key === 'atk'
                            ? '#E5A83A'
                            : key === 'def'
                            ? '#4C9ED6'
                            : '#9D5CD9';
                        return (
                          <div key={key} className="flex items-center gap-[0.7cqw]">
                            <span className="font-num text-[0.92cqw] font-black text-[#E8D8B8] w-[3.2cqw]">
                              {meta.label}
                            </span>
                            <div className="flex-1 h-[1.35cqh] rounded-[2px] bg-[#161D26] border border-[#344252] overflow-hidden">
                              <div
                                className="h-full transition-all duration-150"
                                style={{
                                  width: `${Math.round((val / meta.max) * 100)}%`,
                                  backgroundColor: barColor,
                                }}
                              />
                            </div>
                            <span className="font-num text-[1.12cqw] font-black text-white w-[2.8cqw] text-right tabular-nums">
                              {val}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleAdjustStat(key, -meta.step)}
                              disabled={val <= meta.min}
                              className="w-[2.0cqw] h-[2.0cqw] rounded-[2px] border border-[#5D6B7A] bg-[#182029] hover:bg-[#24303D] disabled:opacity-35 text-[#F6EBD2] flex items-center justify-center cursor-pointer"
                            >
                              <Minus className="w-[1.0cqw] h-[1.0cqw]" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleAdjustStat(key, meta.step)}
                              disabled={val >= meta.max || remainingPoints < meta.step}
                              className="w-[2.0cqw] h-[2.0cqw] rounded-[2px] border border-[#5D6B7A] bg-[#182029] hover:bg-[#24303D] disabled:opacity-35 text-[#F6EBD2] flex items-center justify-center cursor-pointer"
                            >
                              <Plus className="w-[1.0cqw] h-[1.0cqw]" />
                            </button>
                          </div>
                        );
                      })}
                    </div>

                    {/* Quick presets */}
                    <div className="pt-[1.0cqh] border-t border-[#3E789A]/30">
                      <div className="text-[0.74cqw] font-black text-[#C9B38A] mb-[0.7cqh]">
                        クイック配分
                      </div>
                      <div className="grid grid-cols-4 gap-[0.55cqw]">
                        {QUICK_STAT_PRESETS.map((preset) => (
                          <button
                            key={preset.label}
                            type="button"
                            onClick={() => {
                              onUiClick?.();
                              setDraft((prev) => ({
                                ...prev,
                                stats: { ...preset.stats },
                              }));
                            }}
                            className="py-[0.75cqh] rounded-[2px] border border-[#7E6B4D] bg-[#161C24] hover:border-[#6CE0D4] hover:text-[#B8FFF7] text-[0.78cqw] font-black text-[#E8D8B8] cursor-pointer transition-colors whitespace-nowrap"
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </main>

          {/* ===== Subtle Gold Vertical Divider & Down Arrow (x:71.8%) ===== */}
          <div
            className="pointer-events-none absolute z-20 flex flex-col items-center justify-between py-[2cqh]"
            style={{
              left: '71.4%',
              top: '12.5%',
              width: '1.6%',
              height: '80.5%',
            }}
          >
            <span className="text-[#C9A86A] text-[0.7cqw] leading-none">▲</span>
            <div className="flex-1 w-[1px] bg-gradient-to-b from-[#8C7552]/30 via-[#C9A86A]/55 to-[#8C7552]/30 my-[1cqh] flex flex-col items-center justify-evenly">
              {[0, 1, 2, 3].map((i) => (
                <span
                  key={i}
                  className="w-[0.4cqw] h-[0.4cqw] rounded-full border border-[#C9A86A] bg-[#0B0F16]"
                />
              ))}
            </div>
            <span className="text-[#F2CB79] text-[1.4cqw] leading-none">▼</span>
          </div>

          {/* ===== RIGHT COLUMN (x:73.4% y:9.2% w:25.2% h:85.0%) ===== */}
          <aside
            className="absolute z-20 flex flex-col justify-between gap-[1.5cqh]"
            style={{
              left: '73.4%',
              top: '9.2%',
              width: '25.2%',
              height: '85.0%',
            }}
          >
            {/* Top 5-Slot Character Strip */}
            <div className="h-[23.5%] shrink-0 relative flex items-stretch gap-[0.38cqw]">
              {rosterOffset > 0 && (
                <button
                  type="button"
                  onClick={() => setRosterOffset((o) => Math.max(0, o - 1))}
                  className="absolute -left-[1.2cqw] top-1/2 -translate-y-1/2 z-30 w-[1.4cqw] h-[3.2cqw] rounded-[2px] bg-[#0E131B]/95 border border-[#8C7552] text-[#F2D7A0] flex items-center justify-center cursor-pointer hover:border-[#6CE0D4]"
                  aria-label="前のキャラクター"
                >
                  <ChevronLeft className="w-[1.0cqw] h-[1.0cqw]" />
                </button>
              )}
              {visibleRosterStrip.map((c) => {
                const active = c.id === draft.id;
                const col = CHARACTER_COLOR_MAP[c.color];
                const dep = deployedIds.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      onUiClick?.();
                      requestSelectCharacter(c.id);
                    }}
                    className={[
                      'flex-1 min-w-0 rounded-[3px] border-[2px] flex flex-col justify-between p-[0.32cqw] cursor-pointer transition-all relative overflow-hidden',
                      active
                        ? 'border-[#6CE0D4] bg-gradient-to-b from-[#173A3D] via-[#0F1B22] to-[#0B0F14] shadow-[0_0_12px_rgba(108,224,212,0.55)]'
                        : 'border-[#3B424D] bg-[#0D1117]/90 hover:border-[#8C7552]',
                    ].join(' ')}
                  >
                    <div className="flex-1 min-h-0 flex items-center justify-center">
                      <div
                        className="w-[82%] aspect-square rounded-full border flex items-center justify-center"
                        style={{
                          backgroundColor: `${col.softHex}B0`,
                          borderColor: active ? '#6CE0D4' : col.borderHex,
                        }}
                      >
                        <CardPictogram
                          id={c.icon}
                          color={active ? '#F5FFF9' : col.borderHex}
                          accent="#0D1117"
                          className="w-[74%] h-[74%]"
                        />
                      </div>
                    </div>
                    <div
                      className={[
                        'text-[0.68cqw] font-black text-center truncate pt-[0.25cqh] border-t',
                        active
                          ? 'text-[#FFE88A] border-[#FFE88A]'
                          : 'text-[#CFC7B8] border-transparent',
                      ].join(' ')}
                    >
                      {c.name}
                    </div>
                    {showDeployControls && dep && (
                      <span
                        title="出撃中"
                        className="absolute top-[0.25cqh] right-[0.25cqw] w-[0.42cqw] h-[0.42cqw] rounded-full bg-[#FFE074]"
                      />
                    )}
                  </button>
                );
              })}
              {rosterOffset < characters.length - 5 && (
                <button
                  type="button"
                  onClick={() =>
                    setRosterOffset((o) => Math.min(characters.length - 5, o + 1))
                  }
                  className="absolute -right-[1.0cqw] top-1/2 -translate-y-1/2 z-30 w-[1.4cqw] h-[3.2cqw] rounded-[2px] bg-[#0E131B]/95 border border-[#8C7552] text-[#F2D7A0] flex items-center justify-center cursor-pointer hover:border-[#6CE0D4]"
                  aria-label="次のキャラクター"
                >
                  <ChevronRight className="w-[1.0cqw] h-[1.0cqw]" />
                </button>
              )}
            </div>

            {/* Middle Character Inspector Panel (glowing blue frame + X close button) */}
            <div className="h-[40.5%] shrink-0 rounded-[3px] border border-[#3E789A] bg-[#0A0F16]/94 shadow-[0_0_20px_rgba(46,106,138,0.28)] flex flex-col overflow-hidden">
              {/* Inspector Header + X button */}
              <div className="h-[14.5%] shrink-0 flex items-center justify-between px-[0.75cqw] border-b border-[#3E789A]/50 bg-gradient-to-r from-[#122030] via-[#0E1824] to-[#122030]">
                <div className="flex items-center gap-[0.4cqw] min-w-0">
                  <CardPictogram
                    id={draft.icon}
                    color={colorMeta.borderHex}
                    accent="#0E1824"
                    className="w-[1.15cqw] h-[1.15cqw] shrink-0"
                  />
                  <span className="text-[1.02cqw] font-black text-[#F5ECD8] truncate">
                    {draft.name}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onUiClick?.();
                    requestClose();
                  }}
                  title="編成画面に戻る (ESC)"
                  aria-label="閉じる"
                  className="w-[1.6cqw] h-[1.6cqw] rounded-[2px] border border-[#6E3E44] bg-[#2D1418] hover:bg-[#521F26] text-[#F5B0B8] flex items-center justify-center cursor-pointer shrink-0"
                >
                  <X className="w-[1.0cqw] h-[1.0cqw]" />
                </button>
              </div>

              {/* Portrait + Stats Summary */}
              <div className="h-[46.5%] flex items-stretch gap-[0.65cqw] p-[0.65cqw]">
                <div
                  className="w-[34%] rounded-[3px] border flex items-center justify-center shrink-0"
                  style={{
                    background: `radial-gradient(circle at 50% 45%, ${colorMeta.hex}55 0%, ${colorMeta.softHex} 60%, #090C11 100%)`,
                    borderColor: colorMeta.borderHex,
                  }}
                >
                  <CardPictogram
                    id={draft.icon}
                    color={colorMeta.borderHex}
                    accent="#090C11"
                    className="w-[78%] h-[78%]"
                  />
                </div>

                <div className="flex-1 min-w-0 flex flex-col justify-between py-[0.15cqh]">
                  {/* Top numeric trio (HP / ATK / Lv) */}
                  <div className="flex items-center justify-between font-num font-black text-[0.92cqw] tabular-nums">
                    <span className="inline-flex items-center gap-[0.25cqw] text-[#FF8C7A]">
                      <Heart className="w-[0.85cqw] h-[0.85cqw]" />
                      {draft.stats.hp}
                    </span>
                    <span className="inline-flex items-center gap-[0.25cqw] text-[#FFE074]">
                      <Swords className="w-[0.85cqw] h-[0.85cqw]" />
                      {draft.stats.atk}
                    </span>
                    <span className="inline-flex items-center gap-[0.25cqw] text-[#E8DAC0]">
                      <Flame className="w-[0.85cqw] h-[0.85cqw]" />
                      Lv.{powerLv}
                    </span>
                  </div>

                  {/* 2x3 detail grid matching reference resistance rows */}
                  <div className="grid grid-cols-2 gap-x-[0.5cqw] gap-y-[0.35cqh] text-[0.68cqw] font-bold">
                    <div className="flex items-center justify-between border-b border-white/10 pb-[0.15cqh]">
                      <span className="text-[#9AA8B5]">役割</span>
                      <span className="text-[#F5E8CE]">{roleMeta.shortLabel}</span>
                    </div>
                    <div className="flex items-center justify-between border-b border-white/10 pb-[0.15cqh]">
                      <span className="text-[#9AA8B5]">DEF</span>
                      <span className="font-num text-[#93D4FF] tabular-nums">{draft.stats.def}</span>
                    </div>
                    <div className="flex items-center justify-between border-b border-white/10 pb-[0.15cqh]">
                      <span className="text-[#9AA8B5]">色</span>
                      <span className="text-[#F5E8CE]">{colorMeta.label}</span>
                    </div>
                    <div className="flex items-center justify-between border-b border-white/10 pb-[0.15cqh]">
                      <span className="text-[#9AA8B5]">SPD</span>
                      <span className="font-num text-[#DFB6FF] tabular-nums">{draft.stats.spd}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[#9AA8B5]">{showDeployControls ? '状態' : '番号'}</span>
                      {showDeployControls ? (
                        <span className={isDeployed ? 'text-[#6CE0D4]' : 'text-[#C8BEB0]'}>
                          {isDeployed ? '出撃中' : '待機'}
                        </span>
                      ) : (
                        <span className="font-num text-[#E8DAC0] tabular-nums">
                          NO.{String(draft.slotNumber).padStart(2, '0')}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[#9AA8B5]">編集</span>
                      <span className={customized ? 'text-[#FFE08A]' : 'text-[#9AA8B5]'}>
                        {customized ? 'カスタム' : '初期値'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Lower passive skill / card count / quote readout */}
              <div className="flex-1 min-h-0 border-t border-[#3E789A]/40 bg-[#070A0E]/85 px-[0.7cqw] py-[0.55cqh] flex flex-col gap-[0.35cqh]">
                <div className="flex items-center justify-between text-[0.66cqw] font-black text-[#A89B84] tracking-wider">
                  <span>パッシブ / カード構成</span>
                  <span className="font-num text-[#7CF0E6] tabular-nums">
                    {draft.skillCardIds.length}/{MAX_SKILL_DECK_SIZE}枚 · 平均 {avgCardCost.toFixed(1)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-[0.4cqw] text-[0.74cqw] font-black bg-[#10161F] border border-[#2C3E50] rounded-[2px] px-[0.45cqw] py-[0.28cqh]">
                  <span className="text-[#7ACBF0] truncate">{equippedSkill.name}</span>
                  <span className="text-[#E6D9C0] text-[0.64cqw] truncate">
                    {equippedSkill.description}
                  </span>
                </div>
              </div>
            </div>

            {/* Bottom Mini 6x2 All-12-Characters Quick-Switch Grid (mirrors mini card deck frame) */}
            <div className="flex-1 min-h-0 rounded-[3px] border border-[#327896] bg-[#091118]/92 shadow-[0_0_16px_rgba(50,120,150,0.25)] p-[0.5cqw] flex flex-col">
              <div className="flex-1 min-h-0 grid grid-cols-6 grid-rows-2 gap-[0.36cqw]">
                {characters.map((c) => {
                  const active = c.id === draft.id;
                  const col = CHARACTER_COLOR_MAP[c.color];
                  const dep = deployedIds.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        onUiClick?.();
                        requestSelectCharacter(c.id);
                      }}
                      title={`${String(c.slotNumber).padStart(2, '0')} ${c.name}`}
                      className={[
                        'rounded-[2px] border flex flex-col items-center justify-center p-[0.18cqw] cursor-pointer transition-all relative overflow-hidden',
                        active
                          ? 'border-[#6CE0D4] bg-[#16363E] shadow-[0_0_8px_rgba(108,224,212,0.6)]'
                          : showDeployControls && dep
                          ? 'border-[#C9A465] bg-[#1A1610] hover:border-[#FFE08A]'
                          : 'border-[#2E404E] bg-[#0D131A] hover:border-[#7EA4BE]',
                      ].join(' ')}
                    >
                      <CardPictogram
                        id={c.icon}
                        color={active ? '#C8FFF8' : col.borderHex}
                        accent="#0D131A"
                        className="w-[82%] h-[82%]"
                      />
                      <span className="font-num text-[0.5cqw] font-black text-[#E8DAC0] leading-none mt-[0.12cqh] tabular-nums">
                        {String(c.slotNumber).padStart(2, '0')}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </aside>

          {/* Bottom-Right Subtle Keycap Legend */}
          <div className="pointer-events-none absolute right-[1.6%] bottom-[0.9%] z-30 flex items-center gap-[1.0cqw] text-[0.68cqw] font-bold text-[#C9BDA6]/85">
            <span className="inline-flex items-center gap-[0.25cqw]">
              <kbd className="px-[0.3cqw] py-[0.1cqh] rounded-[2px] bg-[#1A1E24] border border-[#6E604A] font-num text-[0.6cqw] text-[#F5E8CE]">
                ESC
              </kbd>
              編成に戻る
            </span>
            <span className="inline-flex items-center gap-[0.25cqw]">
              <kbd className="px-[0.3cqw] py-[0.1cqh] rounded-[2px] bg-[#1A1E24] border border-[#6E604A] font-num text-[0.6cqw] text-[#F5E8CE]">
                NO.{String(draft.slotNumber).padStart(2, '0')}
              </kbd>
              {draft.name}
            </span>
          </div>

          {/* Toast */}
          {toastMsg && (
            <div className="pointer-events-none absolute left-1/2 bottom-[5.5%] -translate-x-1/2 z-40 px-5 py-2 rounded-[2px] bg-[#111922]/96 border border-[#6CE0D4] text-[#D8FFF9] text-[0.86cqw] font-black shadow-[0_8px_22px_rgba(0,0,0,0.85)]">
              {toastMsg}
            </div>
          )}
        </div>
      </div>

      {/* ===== Mobile & Portrait Tablet Stacked Layout (< 1024px) ===== */}
      <div className="lg:hidden h-dvh w-full flex flex-col bg-[#080B10] text-[#F4F1EA]">
        <header className="pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] md:pl-[max(1.5rem,env(safe-area-inset-left))] md:pr-[max(1.5rem,env(safe-area-inset-right))] pt-[max(0.625rem,env(safe-area-inset-top))] landscape-sm:pt-[max(0.35rem,env(safe-area-inset-top))] pb-2.5 landscape-sm:pb-1.5 bg-[#0E131B] border-b border-[#3E789A] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 landscape-sm:gap-2 min-w-0">
            <div
              className="w-10 h-10 landscape-sm:w-8 landscape-sm:h-8 rounded-full border flex items-center justify-center shrink-0"
              style={{ borderColor: colorMeta.borderHex, backgroundColor: colorMeta.softHex }}
            >
              <CardPictogram id={draft.icon} color={colorMeta.borderHex} accent="#0E131B" className="w-6 h-6 landscape-sm:w-5 landscape-sm:h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[14px] md:text-[16px] landscape-sm:text-[13px] font-black text-[#F6EBD2] truncate leading-tight">
                NO.{String(draft.slotNumber).padStart(2, '0')} {draft.name}
              </div>
              <div className="text-[10.5px] md:text-[12px] landscape-sm:text-[9.5px] font-bold text-[#8FB5CC] truncate leading-tight">
                {draft.title} · {roleMeta.label}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              onUiClick?.();
              requestClose();
            }}
            className="w-10 h-10 md:w-11 md:h-11 landscape-sm:w-8 landscape-sm:h-8 rounded-[3px] border border-[#6E3E44] bg-[#2D1418] text-[#F5B0B8] flex items-center justify-center cursor-pointer shrink-0"
            aria-label="閉じる"
          >
            <X className="w-5 h-5 landscape-sm:w-4 landscape-sm:h-4" />
          </button>
        </header>

        <nav className="flex border-b border-[#2C3E50] bg-[#0B0F16] pl-[max(0.5rem,env(safe-area-inset-left))] pr-[max(0.5rem,env(safe-area-inset-right))] shrink-0">
          {tabItems.map((tab) => {
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={[
                  'flex-1 min-h-[44px] landscape-sm:min-h-[34px] py-2 landscape-sm:py-1 text-[12px] md:text-[13px] landscape-sm:text-[11px] font-black border-b-2 cursor-pointer whitespace-nowrap',
                  active
                    ? 'border-[#6CE0D4] text-[#7CF0E6]'
                    : 'border-transparent text-[#9BA8B5]',
                ].join(' ')}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>

        <main className="flex-1 min-h-0 overflow-y-auto thin-scroll p-3 md:p-5 landscape-sm:p-2 pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] md:pl-[max(1.25rem,env(safe-area-inset-left))] md:pr-[max(1.25rem,env(safe-area-inset-right))] pb-[max(0.75rem,env(safe-area-inset-bottom))] md:pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-3 landscape-sm:space-y-2">
          {activeTab === 'cards' && (
            <div className="space-y-3">
              {/* Equipped 3x3 Skill Card Deck */}
              <div className="rounded-[3px] border border-[#3E789A] bg-[#0B1017] p-2.5 space-y-2">
                <div className="flex items-center justify-between text-[11px] font-bold">
                  <span className="font-num text-[#B7C9D6] tabular-nums">
                    装着中 <strong className="text-[#7CF0E6]">{draft.skillCardIds.length}/{MAX_SKILL_DECK_SIZE}</strong> 枚 · 平均 {avgCardCost.toFixed(1)}
                  </span>
                  <button
                    type="button"
                    onClick={handleClearSkillCards}
                    disabled={draft.skillCardIds.length === 0}
                    className="text-[#FF9E9E] disabled:opacity-35 font-black"
                  >
                    空にする
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {skillDeckSlots.map(({ index, card }) => {
                    const isSlotHovered = dragOverSlot === index;
                    if (!card) {
                      return (
                        <div
                          key={`m_empty_${index}`}
                          onDragOver={(e) => {
                            if (!dragState) return;
                            e.preventDefault();
                            if (dragOverSlot !== index) setDragOverSlot(index);
                          }}
                          onDragLeave={() => {
                            if (dragOverSlot === index) setDragOverSlot(null);
                          }}
                          onDrop={(e) => {
                            e.preventDefault();
                            handleDropOnDeckSlot(index);
                          }}
                          className={[
                            'h-14 rounded-[2px] border border-dashed flex items-center justify-center',
                            isSlotHovered
                              ? 'border-[#7CF0E6] bg-[#16363E]/60 text-[#7CF0E6]'
                              : 'border-[#3B4C5D] bg-[#090D13] text-[#4C6073]',
                          ].join(' ')}
                        >
                          <Plus className="w-4 h-4" />
                        </div>
                      );
                    }
                    const meta = ROLE_GLOW[card.role];
                    return (
                      <button
                        key={`m_${card.id}_${index}`}
                        type="button"
                        draggable
                        onDragStart={(e) => {
                          cardDetail.hideDetail();
                          e.dataTransfer.effectAllowed = 'move';
                          e.dataTransfer.setData('text/plain', card.id);
                          setDragState({ source: 'deck', slotIndex: index, cardId: card.id });
                        }}
                        onDragEnd={clearDragState}
                        onDragOver={(e) => {
                          if (!dragState) return;
                          e.preventDefault();
                          if (dragOverSlot !== index) setDragOverSlot(index);
                        }}
                        onDragLeave={() => {
                          if (dragOverSlot === index) setDragOverSlot(null);
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          handleDropOnDeckSlot(index);
                        }}
                        {...cardDetail.getBindProps(card, { actorStats: draftActorStats })}
                        className="h-14 rounded-[2px] border px-1.5 py-1 flex flex-col justify-between text-left cursor-grab active:cursor-grabbing"
                        style={{ borderColor: isSlotHovered ? '#7CF0E6' : meta.border, background: meta.bg }}
                      >
                        <div className="flex items-center justify-between text-[10px] font-num font-black leading-none">
                          <span className="text-[#FFE8A6]">{card.cost}</span>
                          <span style={{ color: RARITY_COLOR[card.rarity] }}>{card.rarity}</span>
                        </div>
                        <div className="text-[10.5px] font-black text-white truncate leading-tight">
                          {card.name}
                        </div>
                        <div className="font-num text-[8.5px] font-bold text-[#D9D0BF] leading-none tabular-nums truncate">
                          {(() => {
                            const disp = getCardDisplayRange(card, draftActorStats);
                            return (
                              <>
                                {disp.baseShort}
                                {disp.actualShort !== null && (
                                  <span className="text-[#7CF0E6] ml-[1px]">
                                    ({disp.actualShort})
                                  </span>
                                )}
                              </>
                            );
                          })()}
                        </div>
                      </button>
                    );
                  })}
                </div>
                <div className="text-center text-[10px] font-bold text-[#8FA4B5]">
                  D&amp;Dで追加・入替・外す（タップで詳細）
                </div>
              </div>

              {/* Cost filter */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {(['all', 0, 1, 2, 3] as const).map((item) => {
                  const active = costFilter === item;
                  return (
                    <button
                      key={`mc_${String(item)}`}
                      type="button"
                      onClick={() => setCostFilter(item)}
                      className={[
                        'px-3 py-1 rounded-full border text-[11px] font-black shrink-0',
                        active
                          ? 'border-[#FFE08A] bg-[#3E3018] text-[#FFE8A6]'
                          : 'border-[#4D5A66] bg-[#12161B] text-[#CFC0A4]',
                      ].join(' ')}
                    >
                      {item === 'all' ? '全コスト' : `コスト ${item}`}
                    </button>
                  );
                })}
              </div>

              {/* Card catalog (drag back here from deck to remove) */}
              <div
                onDragOver={(e) => {
                  if (dragState?.source !== 'deck') return;
                  e.preventDefault();
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  handleDropOnCatalog();
                }}
                className="grid grid-cols-2 gap-2"
              >
                {filteredSkillCards.map((card) => {
                  const meta = ROLE_GLOW[card.role];
                  const count = skillCardCounts.get(card.id) ?? 0;
                  const atMaxCopies = count >= MAX_SKILL_CARD_COPIES;
                  return (
                    <button
                      key={`mc_card_${card.id}`}
                      type="button"
                      draggable={!atMaxCopies}
                      onDragStart={(e) => {
                        cardDetail.hideDetail();
                        e.dataTransfer.effectAllowed = 'copy';
                        e.dataTransfer.setData('text/plain', card.id);
                        setDragState({ source: 'catalog', cardId: card.id });
                      }}
                      onDragEnd={clearDragState}
                      {...cardDetail.getBindProps(card, { actorStats: draftActorStats })}
                      className="rounded-[3px] border p-2 text-left space-y-1 cursor-grab active:cursor-grabbing"
                      style={{
                        borderColor: count > 0 ? '#FFE88A' : meta.border,
                        background: `linear-gradient(160deg, ${meta.bg} 0%, #0D1117 100%)`,
                      }}
                    >
                      <div className="flex items-center justify-between text-[11px] font-num font-black">
                        <span className="text-[#FFE8A6]">コスト {card.cost}</span>
                        <span style={{ color: RARITY_COLOR[card.rarity] }}>
                          {count > 0 ? `×${count}/${MAX_SKILL_CARD_COPIES}` : card.rarity}
                        </span>
                      </div>
                      <div className="text-[12px] font-black text-white">{card.name}</div>
                      <div className="font-num text-[10px] font-bold text-[#FFE08A] tabular-nums truncate">
                        {(() => {
                          const disp = getCardDisplayRange(card, draftActorStats);
                          const label =
                            card.role === 'defender'
                              ? card.id === 'sc_aegis'
                                ? `全体盾 (${disp.baseShort})×78%`
                                : `自身盾 ${disp.baseShort}`
                              : card.role === 'supporter'
                              ? card.id === 'sc_cheer'
                                ? disp.compactLabel
                                : card.id === 'sc_sanctuary'
                                ? `全体回復 (${disp.baseShort})×75%`
                                : `回復 ${disp.baseShort}`
                              : `威力 ${disp.baseShort}`;
                          return (
                            <>
                              {label}
                              {disp.actualShort !== null && (
                                <span className="text-[#7CF0E6] ml-1">({disp.actualShort})</span>
                              )}
                            </>
                          );
                        })()}
                      </div>
                      <div className="text-[10px] text-[#E0D6C4] line-clamp-2">{card.description}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'profile' && (
            <div className="space-y-3">
              <label className="block">
                <span className="text-[11px] font-black text-[#C9B38A]">名前</span>
                <input
                  type="text"
                  maxLength={14}
                  value={draft.name}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                  className="mt-1 w-full px-2.5 py-2 rounded-[2px] bg-[#141A22] border border-[#5D6B7A] text-[13px] font-black text-white"
                />
              </label>
              <label className="block">
                <span className="text-[11px] font-black text-[#C9B38A]">二つ名</span>
                <input
                  type="text"
                  maxLength={18}
                  value={draft.title}
                  onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                  className="mt-1 w-full px-2.5 py-2 rounded-[2px] bg-[#141A22] border border-[#5D6B7A] text-[13px] font-bold text-white"
                />
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {ROLE_LIST.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setDraft({ ...draft, role: r.id })}
                    className={[
                      'py-1.5 rounded-[2px] border text-[12px] font-black cursor-pointer',
                      draft.role === r.id
                        ? 'border-[#6CE0D4] bg-[#1A3942] text-[#B8FFF7]'
                        : 'border-[#3B4856] bg-[#131820] text-[#B8B0A0]',
                    ].join(' ')}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {CHARACTER_ICON_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setDraft({ ...draft, icon: opt.id })}
                    className={[
                      'aspect-square rounded-[2px] border flex items-center justify-center cursor-pointer',
                      draft.icon === opt.id
                        ? 'border-[#6CE0D4] bg-[#17363E]'
                        : 'border-[#3A4652] bg-[#12171F]',
                    ].join(' ')}
                  >
                    <CardPictogram id={opt.id} color={colorMeta.hex} accent="#12171F" className="w-7 h-7" />
                  </button>
                ))}
              </div>
              <div className="space-y-1.5">
                <div className="text-[11px] font-black text-[#C9B38A]">パッシブスキル</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {CHARACTER_SKILLS.map((sk) => {
                    const active = draft.skillId === sk.id;
                    return (
                      <button
                        key={`ms_${sk.id}`}
                        type="button"
                        onClick={() => setDraft((p) => ({ ...p, skillId: sk.id }))}
                        className={[
                          'py-1.5 px-2 rounded-[2px] border text-left text-[11px] font-black',
                          active
                            ? 'border-[#FFE08A] bg-[#2D2418] text-[#FFF4CE]'
                            : 'border-[#3A4652] bg-[#12171F] text-[#CFC5B2]',
                        ].join(' ')}
                      >
                        {sk.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'stats' && (
            <div className="space-y-3">
              <div className="text-[12px] font-black text-[#FFE08A] tabular-nums">
                残りポイント: {remainingPoints}（合計 {totalPoints}/{STAT_POINT_BUDGET}）
              </div>
              {STAT_KEYS.map((key) => {
                const meta = STAT_LIMITS[key];
                const val = draft.stats[key];
                return (
                  <div key={key} className="flex items-center gap-2 bg-[#12171F] border border-[#324150] rounded-[2px] p-2">
                    <span className="font-num text-[12px] font-black w-9">{meta.label}</span>
                    <div className="flex-1 h-2 bg-[#1F2933] rounded-full overflow-hidden">
                      <div className="h-full bg-[#6CE0D4]" style={{ width: `${Math.round((val / meta.max) * 100)}%` }} />
                    </div>
                    <span className="font-num text-[12px] font-black w-8 text-right tabular-nums">{val}</span>
                    <button
                      type="button"
                      onClick={() => handleAdjustStat(key, -meta.step)}
                      className="w-7 h-7 rounded-[2px] bg-[#1C2632] border border-[#4B5D70] flex items-center justify-center"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAdjustStat(key, meta.step)}
                      className="w-7 h-7 rounded-[2px] bg-[#1C2632] border border-[#4B5D70] flex items-center justify-center"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </main>

        <footer className="p-2.5 bg-[#0E131B] border-t border-[#3E789A] flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleReset}
            className="px-3 py-2 rounded-[2px] border border-[#7E633D] bg-[#1E1710] text-[12px] font-black text-[#E8D5B0]"
          >
            初期化
          </button>
          {showDeployControls && onToggleDeploy && (
            <button
              type="button"
              onClick={handleDeployToggle}
              className="flex-1 py-2 rounded-[2px] border border-[#6CE0D4] bg-[#122D36] text-[12px] font-black text-[#C4FFF8]"
            >
              {isDeployed ? '出撃から外す' : '出撃に加える'}
            </button>
          )}
          <button
            type="button"
            onClick={handleSave}
            className={[
              'flex-1 py-2 rounded-[2px] border text-[12px] font-black',
              hasUnsavedChanges
                ? 'border-[#FFE08A] bg-[#6B4F22] text-[#FFF4CE]'
                : 'border-[#D4B172] bg-[#4A3B24] text-[#FFF1CC]',
            ].join(' ')}
          >
            {hasUnsavedChanges ? '保存する（未保存）' : '保存する'}
          </button>
        </footer>
      </div>

      {/* ===== Unsaved Changes Confirmation Dialog ===== */}
      {pendingAction && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 backdrop-blur-[2px] p-4"
          onClick={() => setPendingAction(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="unsaved-dialog-title"
        >
          <div
            className="w-full max-w-[440px] rounded-[4px] border-[2px] border-[#D4B172] bg-gradient-to-b from-[#171C24] via-[#0F131A] to-[#090C11] shadow-[0_20px_50px_rgba(0,0,0,0.9),0_0_24px_rgba(255,184,92,0.18)] p-5 sm:p-6 space-y-4 text-[#F4EBD6]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-[3px] border border-[#FFB85C]/70 bg-[#2E200E] flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5 text-[#FFB85C]" />
              </div>
              <div className="min-w-0 space-y-1">
                <h3 id="unsaved-dialog-title" className="text-[16px] font-black text-[#FFE8A6]">
                  未保存の変更があります
                </h3>
                <p className="text-[13px] font-medium text-[#D8CBB4] leading-relaxed">
                  {pendingAction.type === 'close'
                    ? `「${draft.name}」の変更が保存されていません。保存せずに編成画面へ戻りますか？`
                    : `「${draft.name}」の変更が保存されていません。保存せずに「${pendingTargetChar?.name ?? '別のキャラ'}」へ切り替えますか？`}
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row-reverse items-stretch sm:items-center gap-2 pt-1">
              <button
                type="button"
                onClick={handleConfirmSaveAndProceed}
                className="flex-1 py-2.5 px-3 rounded-[2px] border border-[#FFE08A] bg-gradient-to-r from-[#2D210E] via-[#6B4F22] to-[#2D210E] hover:brightness-120 text-[#FFF4CE] text-[13px] font-black cursor-pointer whitespace-nowrap"
              >
                {pendingAction.type === 'close' ? '保存して戻る' : '保存して切替'}
              </button>
              <button
                type="button"
                onClick={handleConfirmDiscardAndProceed}
                className="flex-1 py-2.5 px-3 rounded-[2px] border border-[#9E454E] bg-[#36171C] hover:bg-[#4D2027] text-[#FFCDD2] text-[13px] font-black cursor-pointer whitespace-nowrap"
              >
                保存せず破棄
              </button>
              <button
                type="button"
                onClick={() => {
                  onUiClick?.();
                  setPendingAction(null);
                }}
                className="py-2.5 px-4 rounded-[2px] border border-[#4D5D6E] bg-[#161D26] hover:bg-[#202B38] text-[#D4DEE8] text-[13px] font-black cursor-pointer whitespace-nowrap"
              >
                キャンセル
              </button>
            </div>
          </div>
        </div>
      )}
      {/* ===== Card Detail Tap / 1.5s Hover Popover ===== */}
      <SkillCardDetailPopover preview={cardDetail.preview} onClose={cardDetail.hideDetail} />
    </div>
  );
};
