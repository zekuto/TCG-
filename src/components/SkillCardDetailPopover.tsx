import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Heart, Shield, Swords, X, Zap } from 'lucide-react';
import {
  AEGIS_TEAM_RATIO,
  CHEER_ATK_BUFF,
  COMMAND_ATK_BUFF,
  HEAL_POWER_MULT,
  HEAL_SPD_RATIO,
  MAX_ATK_BUFF,
  MIN_AEGIS_SHIELD,
  MIN_ATTACK_DAMAGE,
  MIN_HEAL_GAIN,
  MIN_SHIELD_GAIN,
  SANCTUARY_FLAT_SHIELD,
  SANCTUARY_TEAM_RATIO,
  SHIELD_DEF_RATIO,
  SHIELD_POWER_MULT,
  getCardActualRange,
  type CardActorStats,
  type CardTargetStats,
  type SkillCardDef,
} from '../game/skillCards';
import { ROLE_META, type CharacterRole } from '../game/characters';
import { CardPictogram } from '../game/pictograms';

export interface CardDetailPreviewState {
  card: SkillCardDef;
  rect: DOMRect;
  mode: 'hover' | 'pinned';
  sourceKey?: string;
  actorStats?: CardActorStats;
  targetStats?: CardTargetStats;
}

const ROLE_COLORS: Record<
  CharacterRole,
  { border: string; badgeBg: string; badgeText: string; softBg: string }
> = {
  attacker: { border: '#C94E3A', badgeBg: '#7A2319', badgeText: '#FFD6CC', softBg: '#2A1110' },
  defender: { border: '#3E8C9E', badgeBg: '#164652', badgeText: '#C8F1FA', softBg: '#0E2026' },
  supporter: { border: '#4C9A6A', badgeBg: '#1C4E30', badgeText: '#CCF2DB', softBg: '#0F2217' },
  tactician: { border: '#B58438', badgeBg: '#5C3D12', badgeText: '#FCE7B6', softBg: '#261A0C' },
};

const RARITY_COLOR: Record<SkillCardDef['rarity'], string> = {
  N: '#CFC8BC',
  R: '#7ACBF0',
  SR: '#FFE074',
};

const HOVER_DELAY_MS = 500;

export function getCardNumericSummary(
  card: SkillCardDef,
  actorStats?: CardActorStats,
  targetStats?: CardTargetStats,
): {
  label: string;
  range: string;
  actualRange: string | null;
  actualNote: string | null;
} {
  const actual = actorStats ? getCardActualRange(card, actorStats, targetStats) : null;
  const actualRange = actual && actual.hasScaling ? actual.actualLabel : null;
  const actualNote = actual?.hasSightShiftBonus ? '35%で+6' : null;

  if (card.role === 'defender') {
    const minVal = Math.round(card.powerMin * SHIELD_POWER_MULT);
    const maxVal = Math.round(card.powerMax * SHIELD_POWER_MULT);
    const defPct = Math.round(SHIELD_DEF_RATIO * 100);
    if (card.id === 'sc_aegis') {
      const teamPct = Math.round(AEGIS_TEAM_RATIO * 100);
      return {
        label: '全体盾(基礎)',
        range: `(${minVal}〜${maxVal} + DEF×${defPct}%)×${teamPct}%（最低${MIN_AEGIS_SHIELD}）`,
        actualRange,
        actualNote,
      };
    }
    return {
      label: '自身盾(基礎)',
      range: `${minVal}〜${maxVal} + DEF×${defPct}%（最低${MIN_SHIELD_GAIN}）`,
      actualRange,
      actualNote,
    };
  }
  if (card.role === 'supporter') {
    if (card.id === 'sc_cheer') {
      return {
        label: '全体強化',
        range: `ATK +${CHEER_ATK_BUFF}（上限 +${MAX_ATK_BUFF}）`,
        actualRange: null,
        actualNote: null,
      };
    }
    const minVal = Math.round(card.powerMin * HEAL_POWER_MULT);
    const maxVal = Math.round(card.powerMax * HEAL_POWER_MULT);
    const spdPct = Math.round(HEAL_SPD_RATIO * 100);
    if (card.id === 'sc_sanctuary') {
      const teamPct = Math.round(SANCTUARY_TEAM_RATIO * 100);
      return {
        label: '全体回復/盾',
        range: `(${minVal}〜${maxVal} + SPD×${spdPct}%)×${teamPct}%・盾${SANCTUARY_FLAT_SHIELD}`,
        actualRange: actualRange ? `${actualRange}・盾${SANCTUARY_FLAT_SHIELD}` : null,
        actualNote,
      };
    }
    return {
      label: '最低HP回復',
      range: `${minVal}〜${maxVal} + SPD×${spdPct}%（最低${MIN_HEAL_GAIN}）`,
      actualRange,
      actualNote,
    };
  }
  const hitSuffix =
    card.hits > 1 ? ` ×${card.hits}（計${card.powerMin * card.hits}〜${card.powerMax * card.hits}）` : '';
  if (card.id === 'sc_command') {
    return {
      label: '威力/全体強化',
      range: `${card.powerMin}〜${card.powerMax}（最低${MIN_ATTACK_DAMAGE}）/ ATK+${COMMAND_ATK_BUFF}`,
      actualRange: actualRange ? `${actualRange} / ATK+${COMMAND_ATK_BUFF}` : null,
      actualNote,
    };
  }
  return {
    label: '威力',
    range: `${card.powerMin}〜${card.powerMax}${hitSuffix}（最低${MIN_ATTACK_DAMAGE}）`,
    actualRange,
    actualNote,
  };
}

export interface BindCardDetailOptions {
  sourceKey?: string;
  disableClick?: boolean;
  stopPropagation?: boolean;
  actorStats?: CardActorStats;
  targetStats?: CardTargetStats;
}

export function useCardDetailPreview() {
  const [preview, setPreview] = useState<CardDetailPreviewState | null>(null);
  const timerRef = useRef<number | null>(null);
  const previewRef = useRef<CardDetailPreviewState | null>(null);
  const suppressNextClickRef = useRef(false);

  useEffect(() => {
    previewRef.current = preview;
  }, [preview]);

  const cancelTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const hideDetail = useCallback(() => {
    cancelTimer();
    setPreview(null);
  }, [cancelTimer]);

  const showPinned = useCallback(
    (
      card: SkillCardDef,
      el: HTMLElement | null,
      sourceKey?: string,
      actorStats?: CardActorStats,
      targetStats?: CardTargetStats,
    ) => {
      if (!el) return;
      cancelTimer();
      const rect = el.getBoundingClientRect();
      setPreview((prev) => {
        if (
          prev &&
          prev.mode === 'pinned' &&
          prev.card.id === card.id &&
          ((sourceKey && prev.sourceKey === sourceKey) ||
            (!sourceKey &&
              !prev.sourceKey &&
              Math.abs(prev.rect.left - rect.left) < 8 &&
              Math.abs(prev.rect.top - rect.top) < 8))
        ) {
          return null;
        }
        return { card, rect, mode: 'pinned', sourceKey, actorStats, targetStats };
      });
    },
    [cancelTimer],
  );

  const startHoverTimer = useCallback(
    (
      card: SkillCardDef,
      el: HTMLElement | null,
      sourceKey?: string,
      actorStats?: CardActorStats,
      targetStats?: CardTargetStats,
    ) => {
      if (!el) return;
      cancelTimer();
      // Do not replace an already pinned card detail on hover
      if (previewRef.current?.mode === 'pinned') return;
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        if (previewRef.current?.mode === 'pinned') return;
        if (!el.isConnected) return;
        setPreview({
          card,
          rect: el.getBoundingClientRect(),
          mode: 'hover',
          sourceKey,
          actorStats,
          targetStats,
        });
      }, HOVER_DELAY_MS);
    },
    [cancelTimer],
  );

  const getBindProps = useCallback(
    (card: SkillCardDef, options?: BindCardDetailOptions) => ({
      'data-card-detail-trigger': 'true',
      onMouseEnter: (e: React.MouseEvent<HTMLElement>) => {
        startHoverTimer(
          card,
          e.currentTarget,
          options?.sourceKey,
          options?.actorStats,
          options?.targetStats,
        );
      },
      onMouseLeave: () => {
        cancelTimer();
        setPreview((prev) => (prev && prev.mode === 'hover' ? null : prev));
      },
      onClick: options?.disableClick
        ? undefined
        : (e: React.MouseEvent<HTMLElement>) => {
            if (options?.stopPropagation) e.stopPropagation();
            if (suppressNextClickRef.current) {
              suppressNextClickRef.current = false;
              return;
            }
            showPinned(
              card,
              e.currentTarget,
              options?.sourceKey,
              options?.actorStats,
              options?.targetStats,
            );
          },
    }),
    [cancelTimer, showPinned, startHoverTimer],
  );

  // Dismiss pinned popover on outside tap/click or Escape
  useEffect(() => {
    if (!preview || preview.mode !== 'pinned') return;
    const onDocPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (target.closest('[data-card-detail-popover="true"]')) return;
      if (target.closest('[data-card-detail-trigger="true"]')) return;
      hideDetail();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') hideDetail();
    };
    document.addEventListener('pointerdown', onDocPointerDown, true);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onDocPointerDown, true);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [preview, hideDetail]);

  useEffect(() => cancelTimer, [cancelTimer]);

  return {
    preview,
    hideDetail,
    showPinned,
    startHoverTimer,
    cancelTimer,
    getBindProps,
  };
}

interface SkillCardDetailPopoverProps {
  preview: CardDetailPreviewState | null;
  onClose?: () => void;
}

export const SkillCardDetailPopover: React.FC<SkillCardDetailPopoverProps> = ({
  preview,
  onClose,
}) => {
  if (!preview) return null;
  const { card, rect, mode, actorStats, targetStats } = preview;
  const roleMeta = ROLE_META[card.role];
  const theme = ROLE_COLORS[card.role];
  const numeric = getCardNumericSummary(card, actorStats, targetStats);
  const isPinned = mode === 'pinned';

  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh =
    typeof window !== 'undefined'
      ? (window.visualViewport?.height ?? window.innerHeight)
      : 720;
  const popoverWidth = Math.min(300, vw - 24);
  const estHeight = numeric.actualRange ? 236 : 208;

  // Position above card by default; fall back below if near top edge
  const spaceAbove = rect.top;
  const showBelow = spaceAbove < estHeight + 16 && vh - rect.bottom > spaceAbove;
  const top = showBelow
    ? Math.min(vh - estHeight - 16, rect.bottom + 10)
    : Math.max(12, rect.top - estHeight - 10);
  const idealLeft = rect.left + rect.width / 2 - popoverWidth / 2;
  const left = Math.max(12, Math.min(vw - popoverWidth - 12, idealLeft));

  return (
    <div
      data-card-detail-popover="true"
      className={[
        'fixed z-[90] rounded-[6px] border-2 bg-[#0D1117]/97 shadow-[0_16px_40px_rgba(0,0,0,0.88)] p-3 text-[#F4F1EA]',
        isPinned ? 'pointer-events-auto' : 'pointer-events-none',
      ].join(' ')}
      style={{
        left,
        top,
        width: popoverWidth,
        borderColor: theme.border,
      }}
      role="tooltip"
    >
      {/* Header: Icon + Name + Cost/Rarity */}
      <div className="flex items-start gap-2.5 pb-2 mb-2 border-b border-white/12">
        <div
          className="w-10 h-10 rounded-[5px] border flex items-center justify-center shrink-0"
          style={{ backgroundColor: theme.softBg, borderColor: `${theme.border}BB` }}
        >
          <CardPictogram id={card.icon} color={theme.badgeText} accent="#0D1117" className="w-7 h-7" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[14px] font-black text-[#FFF4DC] truncate leading-tight">
              {card.name}
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              <span
                className="font-num text-[11px] font-black"
                style={{ color: RARITY_COLOR[card.rarity] }}
              >
                {card.rarity}
              </span>
              {isPinned && onClose && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onClose();
                  }}
                  className="w-7 h-7 -mr-1 -my-1 rounded-full bg-white/12 hover:bg-white/24 text-[#E6DEC8] flex items-center justify-center cursor-pointer"
                  aria-label="詳細を閉じる"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
          <div className="flex items-center gap-1.5 mt-1">
            <span
              className="px-1.5 py-0.5 rounded-[3px] text-[10px] font-black leading-none"
              style={{ backgroundColor: theme.badgeBg, color: theme.badgeText }}
            >
              {roleMeta.shortLabel} · {card.tag}
            </span>
            <span className="font-num text-[11px] font-black text-[#FFE08A] leading-none tabular-nums">
              コスト {card.cost}
            </span>
          </div>
        </div>
      </div>

      {/* Concrete Numeric Summary */}
      <div className="rounded-[4px] border border-white/10 bg-black/45 px-2.5 py-1.5 mb-2 space-y-1 text-[11px]">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 font-bold text-[#CFC6B6] shrink-0">
            {card.role === 'defender' ? (
              <Shield className="w-3.5 h-3.5 text-[#7ACBF0]" />
            ) : card.role === 'supporter' ? (
              <Heart className="w-3.5 h-3.5 text-[#7CE0A0]" />
            ) : card.role === 'tactician' ? (
              <Zap className="w-3.5 h-3.5 text-[#FFE08A]" />
            ) : (
              <Swords className="w-3.5 h-3.5 text-[#FF9B85]" />
            )}
            {numeric.label}
          </span>
          <span className="font-num font-black text-[#FFE6A3] text-right tabular-nums">
            {numeric.range}
          </span>
        </div>
        {numeric.actualRange && (
          <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-1">
            <span className="text-[10.5px] font-bold text-[#89C8C3] shrink-0">
              {targetStats
                ? '対対象の予測'
                : card.role === 'attacker' || card.role === 'tactician'
                ? '実効値（敵DEF前）'
                : '実効値'}
            </span>
            <span className="font-num font-black text-[#7CF0E6] text-right tabular-nums">
              {numeric.actualRange}
              {numeric.actualNote ? (
                <span className="ml-1 text-[9.5px] font-bold text-[#FFE08A]">
                  （{numeric.actualNote}）
                </span>
              ) : null}
            </span>
          </div>
        )}
      </div>

      {/* Effect Detail (no flavor text) */}
      <div className="text-[11px] leading-relaxed font-medium text-[#EFE7D6]">
        <span className="font-black text-[#9ADBC8] mr-1">効果:</span>
        {card.description}
      </div>
    </div>
  );
};
