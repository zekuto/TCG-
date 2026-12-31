import type { CharacterRole } from './characters';

export type SkillCardRarity = 'N' | 'R' | 'SR';

export interface SkillCardDef {
  id: string;
  name: string;
  role: CharacterRole;
  cost: number; // 0..3
  powerMin: number;
  powerMax: number;
  hits: number;
  rarity: SkillCardRarity;
  icon: string;
  tag: string;
  description: string;
}

export const MAX_SKILL_DECK_SIZE = 9;
export const MAX_SKILL_CARD_COPIES = 3;

// Combat resolution constants (shared between battle logic, card UI, and popover)
export const ATTACK_ATK_RATIO = 0.28;
export const ATTACK_DEF_RATIO = 0.16;
export const THRUST_DEF_RATIO = 0.08;
export const MIN_ATTACK_DAMAGE = 4;

export const SHIELD_POWER_MULT = 1.6;
export const SHIELD_DEF_RATIO = 0.22;
export const MIN_SHIELD_GAIN = 6;
export const AEGIS_TEAM_RATIO = 0.78;
export const MIN_AEGIS_SHIELD = 5;

export const HEAL_POWER_MULT = 1.7;
export const HEAL_SPD_RATIO = 0.14;
export const MIN_HEAL_GAIN = 6;
export const SANCTUARY_TEAM_RATIO = 0.75;
export const SANCTUARY_FLAT_SHIELD = 6;

export const CHEER_ATK_BUFF = 8;
export const COMMAND_ATK_BUFF = 6;
export const MAX_ATK_BUFF = 18;

export const SKILL_CARDS: SkillCardDef[] = [
  // Attacker (攻撃)
  {
    id: 'sc_slash',
    name: '鋭閃斬',
    role: 'attacker',
    cost: 1,
    powerMin: 5,
    powerMax: 8,
    hits: 1,
    rarity: 'N',
    icon: 'mag_arrow',
    tag: '斬撃',
    description: '敵1体に威力5〜8ダメージ（ATK×28%加算・DEF×16%軽減・最低4）',
  },
  {
    id: 'sc_thrust',
    name: '穿空突き',
    role: 'attacker',
    cost: 2,
    powerMin: 6,
    powerMax: 11,
    hits: 1,
    rarity: 'R',
    icon: 'mag_bolt',
    tag: '貫通',
    description: '敵1体に威力6〜11ダメージ（ATK×28%加算・DEF軽減を50%無視・最低4）',
  },
  {
    id: 'sc_flurry',
    name: '連迅の刃',
    role: 'attacker',
    cost: 2,
    powerMin: 4,
    powerMax: 6,
    hits: 2,
    rarity: 'R',
    icon: 'mon_wolf',
    tag: '連撃',
    description: '敵1体に威力4〜6×2回（計8〜12）ダメージ（合計値にATK×28%加算・DEF×16%軽減・最低4）',
  },
  {
    id: 'sc_crimson_break',
    name: '紅蓮破',
    role: 'attacker',
    cost: 3,
    powerMin: 10,
    powerMax: 16,
    hits: 1,
    rarity: 'SR',
    icon: 'mon_dragon',
    tag: '強撃',
    description: '敵1体に威力10〜16ダメージ（ATK×28%加算・DEF×16%軽減・最低4）',
  },

  // Defender (防御)
  {
    id: 'sc_guard',
    name: '堅固な受け',
    role: 'defender',
    cost: 0,
    powerMin: 3,
    powerMax: 6,
    hits: 1,
    rarity: 'N',
    icon: 'mon_turtle',
    tag: '防御',
    description: '自身に盾5〜10＋DEF×22%付与（最低6・既存より大きい値のみ上書き）',
  },
  {
    id: 'sc_parry',
    name: '受け流し',
    role: 'defender',
    cost: 1,
    powerMin: 5,
    powerMax: 9,
    hits: 1,
    rarity: 'N',
    icon: 'mag_wave',
    tag: '反撃',
    description: '自身に盾8〜14＋DEF×22%付与（最低6・既存より大きい値のみ上書き）',
  },
  {
    id: 'sc_iron_wall',
    name: '鋼の障壁',
    role: 'defender',
    cost: 2,
    powerMin: 7,
    powerMax: 11,
    hits: 1,
    rarity: 'R',
    icon: 'mon_golem',
    tag: '鉄壁',
    description: '自身に盾11〜18＋DEF×22%付与（最低6・既存より大きい値のみ上書き）',
  },
  {
    id: 'sc_aegis',
    name: '不落の誓盾',
    role: 'defender',
    cost: 3,
    powerMin: 9,
    powerMax: 14,
    hits: 1,
    rarity: 'SR',
    icon: 'mon_bear',
    tag: '守護',
    description: '味方全員に盾(14〜22＋DEF×22%)×78%付与（最低5・既存より大きい値のみ上書き）',
  },

  // Supporter (支援)
  {
    id: 'sc_breath',
    name: '息を整える',
    role: 'supporter',
    cost: 0,
    powerMin: 2,
    powerMax: 4,
    hits: 1,
    rarity: 'N',
    icon: 'mag_sprout',
    tag: '小回復',
    description: 'HP割合最低の味方1人を3〜7＋SPD×14%回復（最低6）',
  },
  {
    id: 'sc_mend',
    name: '応急手当',
    role: 'supporter',
    cost: 1,
    powerMin: 4,
    powerMax: 7,
    hits: 1,
    rarity: 'N',
    icon: 'mag_heal',
    tag: '回復',
    description: 'HP割合最低の味方1人を7〜12＋SPD×14%回復（最低6）',
  },
  {
    id: 'sc_cheer',
    name: '鼓舞の調べ',
    role: 'supporter',
    cost: 2,
    powerMin: 5,
    powerMax: 8,
    hits: 1,
    rarity: 'R',
    icon: 'mag_boost',
    tag: '強化',
    description: '味方全員にATK+8付与（上限+18・次の攻撃時に消費）',
  },
  {
    id: 'sc_sanctuary',
    name: '翠風の加護',
    role: 'supporter',
    cost: 3,
    powerMin: 7,
    powerMax: 12,
    hits: 1,
    rarity: 'SR',
    icon: 'mon_deer',
    tag: '全体',
    description: '味方全員のHPを(12〜20＋SPD×14%)×75%回復（端数四捨五入）＋盾6（上位上書き）',
  },

  // Tactician (戦術)
  {
    id: 'sc_feint',
    name: '牽制の布石',
    role: 'tactician',
    cost: 0,
    powerMin: 2,
    powerMax: 5,
    hits: 1,
    rarity: 'N',
    icon: 'mon_fox',
    tag: '牽制',
    description: '敵1体に威力2〜5ダメージ（ATK×28%加算・DEF×16%軽減・最低4）',
  },
  {
    id: 'sc_focus',
    name: '観察と予測',
    role: 'tactician',
    cost: 1,
    powerMin: 4,
    powerMax: 7,
    hits: 1,
    rarity: 'N',
    icon: 'mon_owl',
    tag: '分析',
    description: '敵1体に威力4〜7ダメージ（ATK×28%加算・DEF×16%軽減・最低4）',
  },
  {
    id: 'sc_command',
    name: '連携号令',
    role: 'tactician',
    cost: 2,
    powerMin: 6,
    powerMax: 9,
    hits: 1,
    rarity: 'R',
    icon: 'mag_draw',
    tag: '号令',
    description: '敵1体に威力6〜9ダメージ（ATK×28%加算・DEF×16%軽減・最低4）＋味方全員にATK+6付与（上限+18・次の攻撃時に消費）',
  },
  {
    id: 'sc_checkmate',
    name: '詰みの一手',
    role: 'tactician',
    cost: 3,
    powerMin: 8,
    powerMax: 15,
    hits: 1,
    rarity: 'SR',
    icon: 'mana_crystal',
    tag: '奇策',
    description: '敵1体に威力8〜15ダメージ（ATK×28%加算・DEF×16%軽減・最低4）',
  },
];

export const SKILL_CARD_MAP: Record<string, SkillCardDef> = Object.fromEntries(
  SKILL_CARDS.map((card) => [card.id, card]),
);

export function sanitizeSkillCardIds(raw: unknown, fallback: string[]): string[] {
  if (!Array.isArray(raw)) return [...fallback];
  const counts = new Map<string, number>();
  const result: string[] = [];
  for (const item of raw) {
    if (result.length >= MAX_SKILL_DECK_SIZE) break;
    if (typeof item !== 'string' || !SKILL_CARD_MAP[item]) continue;
    const nextCount = (counts.get(item) ?? 0) + 1;
    if (nextCount > MAX_SKILL_CARD_COPIES) continue;
    counts.set(item, nextCount);
    result.push(item);
  }
  return result;
}

export function areSkillCardIdsEqual(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

export function getAverageSkillCardCost(cardIds: string[]): number {
  const valid = cardIds.map((id) => SKILL_CARD_MAP[id]).filter(Boolean);
  if (valid.length === 0) return 0;
  const total = valid.reduce((sum, c) => sum + c.cost, 0);
  return Math.round((total / valid.length) * 10) / 10;
}

export interface CardActorStats {
  atk: number;
  atkBuff?: number;
  def: number;
  spd: number;
  skillId?: string;
}

export interface CardTargetStats {
  def: number;
  resolveActive?: boolean;
}

export function getBattleStartActorStats(config: {
  stats: { atk: number; def: number; spd: number };
  skillId?: string;
}): CardActorStats {
  let { atk, def, spd } = config.stats;
  switch (config.skillId) {
    case 'vanguard_strike':
      atk = Math.round(atk * 1.15);
      break;
    case 'swift_fang':
      spd = Math.round(spd * 1.15);
      break;
    case 'iron_bulwark':
      def = Math.round(def * 1.2);
      break;
    case 'balanced_doctrine':
      atk += 5;
      def += 5;
      break;
    default:
      break;
  }
  return { atk, atkBuff: 0, def, spd, skillId: config.skillId };
}

export interface CardActualRangeResult {
  hasScaling: boolean;
  baseMin: number;
  baseMax: number;
  actualMin: number;
  actualMax: number;
  baseShort: string;
  actualShort: string;
  baseLabel: string;
  actualLabel: string;
  hasSightShiftBonus: boolean;
}

export function getCardActualRange(
  card: SkillCardDef,
  actor: CardActorStats,
  target?: CardTargetStats,
): CardActualRangeResult {
  if (card.id === 'sc_cheer') {
    const label = `ATK+${CHEER_ATK_BUFF}`;
    return {
      hasScaling: false,
      baseMin: CHEER_ATK_BUFF,
      baseMax: CHEER_ATK_BUFF,
      actualMin: CHEER_ATK_BUFF,
      actualMax: CHEER_ATK_BUFF,
      baseShort: label,
      actualShort: label,
      baseLabel: label,
      actualLabel: label,
      hasSightShiftBonus: false,
    };
  }

  if (card.role === 'defender') {
    const baseMin = Math.round(card.powerMin * SHIELD_POWER_MULT);
    const baseMax = Math.round(card.powerMax * SHIELD_POWER_MULT);
    const defBonus = Math.round(actor.def * SHIELD_DEF_RATIO);
    const selfMin = Math.max(MIN_SHIELD_GAIN, baseMin + defBonus);
    const selfMax = Math.max(MIN_SHIELD_GAIN, baseMax + defBonus);
    if (card.id === 'sc_aegis') {
      const baseTeamMin = Math.round(baseMin * AEGIS_TEAM_RATIO);
      const baseTeamMax = Math.round(baseMax * AEGIS_TEAM_RATIO);
      const actualMin = Math.max(MIN_AEGIS_SHIELD, Math.round(selfMin * AEGIS_TEAM_RATIO));
      const actualMax = Math.max(MIN_AEGIS_SHIELD, Math.round(selfMax * AEGIS_TEAM_RATIO));
      return {
        hasScaling: true,
        baseMin: baseTeamMin,
        baseMax: baseTeamMax,
        actualMin,
        actualMax,
        baseShort: `${baseMin}-${baseMax}`,
        actualShort: `${actualMin}-${actualMax}`,
        baseLabel: `${baseMin}〜${baseMax}`,
        actualLabel: `${actualMin}〜${actualMax}`,
        hasSightShiftBonus: false,
      };
    }
    return {
      hasScaling: true,
      baseMin,
      baseMax,
      actualMin: selfMin,
      actualMax: selfMax,
      baseShort: `${baseMin}-${baseMax}`,
      actualShort: `${selfMin}-${selfMax}`,
      baseLabel: `${baseMin}〜${baseMax}`,
      actualLabel: `${selfMin}〜${selfMax}`,
      hasSightShiftBonus: false,
    };
  }

  if (card.role === 'supporter') {
    const baseMin = Math.round(card.powerMin * HEAL_POWER_MULT);
    const baseMax = Math.round(card.powerMax * HEAL_POWER_MULT);
    const spdBonus = Math.round(actor.spd * HEAL_SPD_RATIO);
    const rawMin = Math.max(MIN_HEAL_GAIN, baseMin + spdBonus);
    const rawMax = Math.max(MIN_HEAL_GAIN, baseMax + spdBonus);
    if (card.id === 'sc_sanctuary') {
      const actualMin = Math.round(rawMin * SANCTUARY_TEAM_RATIO);
      const actualMax = Math.round(rawMax * SANCTUARY_TEAM_RATIO);
      return {
        hasScaling: true,
        baseMin,
        baseMax,
        actualMin,
        actualMax,
        baseShort: `${baseMin}-${baseMax}`,
        actualShort: `${actualMin}-${actualMax}`,
        baseLabel: `${baseMin}〜${baseMax}`,
        actualLabel: `${actualMin}〜${actualMax}`,
        hasSightShiftBonus: false,
      };
    }
    return {
      hasScaling: true,
      baseMin,
      baseMax,
      actualMin: rawMin,
      actualMax: rawMax,
      baseShort: `${baseMin}-${baseMax}`,
      actualShort: `${rawMin}-${rawMax}`,
      baseLabel: `${baseMin}〜${baseMax}`,
      actualLabel: `${rawMin}〜${rawMax}`,
      hasSightShiftBonus: false,
    };
  }

  // Attack / Tactician
  const baseMin = card.powerMin * card.hits;
  const baseMax = card.powerMax * card.hits;
  const atkBonus = Math.round((actor.atk + (actor.atkBuff ?? 0)) * ATTACK_ATK_RATIO);
  const crimsonBonus = actor.skillId === 'crimson_surge' && card.role === 'attacker' ? 4 : 0;
  const defMitigation = target
    ? Math.round(target.def * (card.id === 'sc_thrust' ? THRUST_DEF_RATIO : ATTACK_DEF_RATIO))
    : 0;
  const resolveMult = target?.resolveActive ? 0.78 : 1;
  const actualMin = Math.max(
    MIN_ATTACK_DAMAGE,
    Math.round((baseMin + atkBonus + crimsonBonus - defMitigation) * resolveMult),
  );
  const actualMax = Math.max(
    MIN_ATTACK_DAMAGE,
    Math.round((baseMax + atkBonus + crimsonBonus - defMitigation) * resolveMult),
  );
  const hitSuffix = card.hits > 1 ? `×${card.hits}` : '';
  return {
    hasScaling: true,
    baseMin,
    baseMax,
    actualMin,
    actualMax,
    baseShort: `${card.powerMin}-${card.powerMax}${hitSuffix}`,
    actualShort: `${actualMin}-${actualMax}`,
    baseLabel: `${card.powerMin}〜${card.powerMax}${hitSuffix}`,
    actualLabel: `${actualMin}〜${actualMax}`,
    hasSightShiftBonus: actor.skillId === 'sight_shift',
  };
}

export function getCardDisplayRange(
  card: SkillCardDef,
  actor?: CardActorStats,
  target?: CardTargetStats,
): {
  shortLabel: string;
  compactLabel: string;
  baseShort: string;
  actualShort: string | null;
} {
  if (card.id === 'sc_cheer') {
    return {
      shortLabel: `ATK+${CHEER_ATK_BUFF}`,
      compactLabel: `全体ATK+${CHEER_ATK_BUFF}`,
      baseShort: `ATK+${CHEER_ATK_BUFF}`,
      actualShort: null,
    };
  }
  const actual = actor ? getCardActualRange(card, actor, target) : null;
  if (card.role === 'defender') {
    const minVal = Math.round(card.powerMin * SHIELD_POWER_MULT);
    const maxVal = Math.round(card.powerMax * SHIELD_POWER_MULT);
    const baseShort = `${minVal}-${maxVal}`;
    const actualShort = actual ? actual.actualShort : null;
    if (card.id === 'sc_aegis') {
      return {
        shortLabel: actualShort ? `${baseShort}(${actualShort})` : baseShort,
        compactLabel: actualShort
          ? `全体盾 (${baseShort})×78% [${actualShort}]`
          : `全体盾 (${baseShort})×78%`,
        baseShort,
        actualShort,
      };
    }
    return {
      shortLabel: actualShort ? `${baseShort}(${actualShort})` : baseShort,
      compactLabel: actualShort
        ? `自身盾 ${baseShort} [${actualShort}]`
        : `自身盾 ${baseShort}`,
      baseShort,
      actualShort,
    };
  }
  if (card.role === 'supporter') {
    const minVal = Math.round(card.powerMin * HEAL_POWER_MULT);
    const maxVal = Math.round(card.powerMax * HEAL_POWER_MULT);
    const baseShort = `${minVal}-${maxVal}`;
    const actualShort = actual ? actual.actualShort : null;
    if (card.id === 'sc_sanctuary') {
      return {
        shortLabel: actualShort ? `${baseShort}(${actualShort})` : baseShort,
        compactLabel: actualShort
          ? `全体回復 (${baseShort})×75% [${actualShort}]・盾${SANCTUARY_FLAT_SHIELD}`
          : `全体回復 (${baseShort})×75%・盾${SANCTUARY_FLAT_SHIELD}`,
        baseShort,
        actualShort,
      };
    }
    return {
      shortLabel: actualShort ? `${baseShort}(${actualShort})` : baseShort,
      compactLabel: actualShort
        ? `回復 ${baseShort} [${actualShort}]`
        : `回復 ${baseShort}`,
      baseShort,
      actualShort,
    };
  }
  const hitSuffix = card.hits > 1 ? `×${card.hits}` : '';
  const baseShort = `${card.powerMin}-${card.powerMax}${hitSuffix}`;
  const actualShort = actual ? actual.actualShort : null;
  return {
    shortLabel: actualShort ? `${baseShort}(${actualShort})` : baseShort,
    compactLabel: actualShort
      ? `威力 ${baseShort} [${actualShort}]`
      : `威力 ${baseShort}`,
    baseShort,
    actualShort,
  };
}
