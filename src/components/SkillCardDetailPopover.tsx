import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Heart, Shield, Swords, X, Zap } from 'lucide-react';
import type { SkillCardDef } from '../game/skillCards';
import { ROLE_META, type CharacterRole } from '../game/characters';
import { CardPictogram } from '../game/pictograms';

export interface CardDetailPreviewState {
  card: SkillCardDef;
  rect: DOMRect;
  mode: 'hover' | 'pinned';
  sourceKey?: string;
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

const HOVER_DELAY_MS = 1500;

export function getCardNumericSummary(card: SkillCardDef): {
  label: string;
  range: string;
} {
  if (card.role === 'defender') {
    const minVal = Math.max(
      card.id === 'sc_aegis' ? 5 : 6,
      Math.round(card.powerMin * 1.6 * (card.id === 'sc_aegis' ? 0.78 : 1)),
    );
    const maxVal = Math.max(
      card.id === 'sc_aegis' ? 5 : 6,
      Math.round(card.powerMax * 1.6 * (card.id === 'sc_aegis' ? 0.78 : 1)),
    );
    return {
      label: card.id === 'sc_aegis' ? '全体盾(基礎)' : '盾(基礎)',
      range: `${minVal}〜${maxVal} + DEF×${card.id === 'sc_aegis' ? '17%' : '22%'}`,
    };
  }
  if (card.role === 'supporter') {
    if (card.id === 'sc_cheer') {
      return { label: '全体強化', range: 'ATK +8（上限 +18）' };
    }
    const mult = card.id === 'sc_sanctuary' ? 0.75 : 1;
    const minVal = Math.round(card.powerMin * 1.7 * mult);
    const maxVal = Math.round(card.powerMax * 1.7 * mult);
    return {
      label: card.id === 'sc_sanctuary' ? '全体回復(基礎)' : '回復(基礎)',
      range: `${minVal}〜${maxVal} + SPD×${card.id === 'sc_sanctuary' ? '11%' : '14%'}${
        card.id === 'sc_sanctuary' ? '・盾+6' : ''
      }`,
    };
  }
  const hitSuffix =
    card.hits > 1 ? ` ×${card.hits}（計${card.powerMin * card.hits}〜${card.powerMax * card.hits}）` : '';
  return {
    label: card.id === 'sc_command' ? '威力/全体強化' : '威力',
    range: `${card.powerMin}〜${card.powerMax}${hitSuffix}`,
  };
}

export interface BindCardDetailOptions {
  sourceKey?: string;
  disableClick?: boolean;
  stopPropagation?: boolean;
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
    (card: SkillCardDef, el: HTMLElement | null, sourceKey?: string) => {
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
        return { card, rect, mode: 'pinned', sourceKey };
      });
    },
    [cancelTimer],
  );

  const startHoverTimer = useCallback(
    (card: SkillCardDef, el: HTMLElement | null, sourceKey?: string) => {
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
        });
      }, HOVER_DELAY_MS);
    },
    [cancelTimer],
  );

  const getBindProps = useCallback(
    (card: SkillCardDef, options?: BindCardDetailOptions) => ({
      'data-card-detail-trigger': 'true',
      onMouseEnter: (e: React.MouseEvent<HTMLElement>) => {
        startHoverTimer(card, e.currentTarget, options?.sourceKey);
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
            showPinned(card, e.currentTarget, options?.sourceKey);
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
  const { card, rect, mode } = preview;
  const roleMeta = ROLE_META[card.role];
  const theme = ROLE_COLORS[card.role];
  const numeric = getCardNumericSummary(card);
  const isPinned = mode === 'pinned';

  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 720;
  const popoverWidth = Math.min(276, vw - 24);
  const estHeight = 204;

  // Position above card by default; fall back below if near top edge
  const spaceAbove = rect.top;
  const showBelow = spaceAbove < estHeight + 16 && vh - rect.bottom > spaceAbove;
  const top = showBelow
    ? Math.min(vh - estHeight - 12, rect.bottom + 10)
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
                  className="w-5 h-5 rounded-full bg-white/10 hover:bg-white/22 text-[#E6DEC8] flex items-center justify-center cursor-pointer"
                  aria-label="詳細を閉じる"
                >
                  <X className="w-3 h-3" />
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
      <div className="rounded-[4px] border border-white/10 bg-black/45 px-2.5 py-1.5 mb-2 flex items-center justify-between gap-2 text-[11px]">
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

      {/* Effect Detail (no flavor text) */}
      <div className="text-[11px] leading-relaxed font-medium text-[#EFE7D6]">
        <span className="font-black text-[#9ADBC8] mr-1">効果:</span>
        {card.description}
      </div>
    </div>
  );
};
