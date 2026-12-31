import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Heart, Shield, Swords, Zap } from 'lucide-react';
import type { SkillCardDef } from '../game/skillCards';
import { ROLE_META, type CharacterRole } from '../game/characters';
import { CardPictogram } from '../game/pictograms';

export interface CardDetailPreviewState {
  card: SkillCardDef;
  rect: DOMRect;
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

const LONG_PRESS_MS = 1000;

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
  const hitSuffix = card.hits > 1 ? ` ×${card.hits}（計${card.powerMin * card.hits}〜${card.powerMax * card.hits}）` : '';
  return {
    label: card.id === 'sc_command' ? '威力/全体強化' : '威力',
    range: `${card.powerMin}〜${card.powerMax}${hitSuffix}`,
  };
}

export function useCardDetailPreview() {
  const [preview, setPreview] = useState<CardDetailPreviewState | null>(null);
  const timerRef = useRef<number | null>(null);
  const pointerStartRef = useRef<{ x: number; y: number } | null>(null);

  const cancelTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    pointerStartRef.current = null;
  }, []);

  const hideDetail = useCallback(() => {
    cancelTimer();
    setPreview(null);
  }, [cancelTimer]);

  const showByHover = useCallback((card: SkillCardDef, el: HTMLElement | null) => {
    if (!el) return;
    setPreview({ card, rect: el.getBoundingClientRect() });
  }, []);

  const getBindProps = useCallback(
    (card: SkillCardDef) => ({
      onMouseEnter: (e: React.MouseEvent<HTMLElement>) => {
        showByHover(card, e.currentTarget);
      },
      onMouseLeave: () => {
        hideDetail();
      },
      onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
        if (e.pointerType === 'mouse') return;
        cancelTimer();
        const el = e.currentTarget;
        pointerStartRef.current = { x: e.clientX, y: e.clientY };
        timerRef.current = window.setTimeout(() => {
          setPreview({ card, rect: el.getBoundingClientRect() });
          timerRef.current = null;
        }, LONG_PRESS_MS);
      },
      onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
        if (!pointerStartRef.current) return;
        const dx = Math.abs(e.clientX - pointerStartRef.current.x);
        const dy = Math.abs(e.clientY - pointerStartRef.current.y);
        if (dx > 10 || dy > 10) cancelTimer();
      },
      onPointerUp: () => {
        cancelTimer();
      },
      onPointerCancel: () => {
        cancelTimer();
      },
    }),
    [cancelTimer, hideDetail, showByHover],
  );

  useEffect(() => cancelTimer, [cancelTimer]);

  return { preview, hideDetail, cancelTimer, getBindProps };
}

interface SkillCardDetailPopoverProps {
  preview: CardDetailPreviewState | null;
}

export const SkillCardDetailPopover: React.FC<SkillCardDetailPopoverProps> = ({ preview }) => {
  if (!preview) return null;
  const { card, rect } = preview;
  const roleMeta = ROLE_META[card.role];
  const theme = ROLE_COLORS[card.role];
  const numeric = getCardNumericSummary(card);

  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 720;
  const popoverWidth = Math.min(268, vw - 24);
  const estHeight = 196;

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
      className="pointer-events-none fixed z-[90] rounded-[6px] border-2 bg-[#0D1117]/97 shadow-[0_16px_40px_rgba(0,0,0,0.88)] p-3 text-[#F4F1EA]"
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
            <span
              className="font-num text-[11px] font-black shrink-0"
              style={{ color: RARITY_COLOR[card.rarity] }}
            >
              {card.rarity}
            </span>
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
