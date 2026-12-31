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
    description: '敵1体に威力4〜6×2回（計8〜12）ダメージ（ATK×28%加算・DEF×16%軽減）',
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
    description: '自身に盾5〜10＋DEF×22%付与（最低6）',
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
    description: '自身に盾8〜14＋DEF×22%付与（最低6）',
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
    description: '自身に盾11〜18＋DEF×22%付与（最低6）',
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
    description: '味方全員に盾(14〜22＋DEF×22%)×78%付与（最低5）',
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
    description: '味方全員のHPを(12〜20＋SPD×14%)×75%回復＋盾+6',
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
    description: '敵1体に威力6〜9ダメージ＋味方全員にATK+6付与（上限+18）',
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
