import { CardDefinition, CardInstance, DeckId, DeckMeta } from './types';

// すべてのカードを削除済み
export const CARD_CATALOG: Record<string, CardDefinition> = {};

export const DECK_LIST: DeckMeta[] = [
  {
    id: 'balance',
    name: '第一編成・均衡',
    subtitle: 'バランス型',
    summary: '攻守と支援を均等に配置した基本編成。',
    pictogram: 'mon_turtle',
  },
  {
    id: 'rush',
    name: '第二編成・突破',
    subtitle: 'スピード型',
    summary: '攻撃役と機動力で押し切る攻撃編成。',
    pictogram: 'mon_hawk',
  },
];

const DECK_RECIPES: Record<DeckId, string[]> = {
  balance: [],
  rush: [],
};

let uidCounter = 1;

export function nextUid(prefix = 'c'): string {
  uidCounter += 1;
  return `${prefix}_${uidCounter}`;
}

export function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export const CUSTOM_DECK_SIZE = 0;
export const MAX_COPIES_PER_CARD = 0;

export interface CustomDeckPreset {
  id: string;
  name: string;
  icon: string;
  cardIds: string[];
}

export function getDefaultPresets(): CustomDeckPreset[] {
  return [
    { id: 'preset_1', name: '第一編成・均衡', icon: 'mon_dragon', cardIds: [] },
    { id: 'preset_2', name: '第二編成・突破', icon: 'mon_wolf', cardIds: [] },
    { id: 'preset_3', name: '第三編成・鉄壁', icon: 'mon_turtle', cardIds: [] },
    { id: 'preset_4', name: '第四編成・奇策', icon: 'mon_fox', cardIds: [] },
  ];
}

export function buildDeckFromCardIds(cardIds: string[], ownerPrefix: string): CardInstance[] {
  const validIds = cardIds.filter((id) => Boolean(CARD_CATALOG[id]));
  const cards = validIds.map((cardId) => ({
    uid: nextUid(ownerPrefix),
    def: CARD_CATALOG[cardId],
  }));
  return shuffle(cards);
}

export function getDeckCompositionFromIds(cardIds: string[]): {
  monster: number;
  mana: number;
  magic: number;
} {
  return cardIds.reduce(
    (acc, id) => {
      const def = CARD_CATALOG[id];
      if (def) acc[def.type] += 1;
      return acc;
    },
    { monster: 0, mana: 0, magic: 0 },
  );
}

export function buildDeck(deckId: DeckId, ownerPrefix: string): CardInstance[] {
  return buildDeckFromCardIds(DECK_RECIPES[deckId], ownerPrefix);
}

export function getDeckComposition(deckId: DeckId): { monster: number; mana: number; magic: number } {
  return getDeckCompositionFromIds(DECK_RECIPES[deckId]);
}
