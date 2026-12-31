export type CardType = 'monster' | 'mana' | 'magic';

export type MonsterTrait = 'haste' | 'guard' | 'draw_on_play' | 'heal_on_play' | 'mana_on_play';

export type MagicTargetType = 'none' | 'enemy_any' | 'enemy_monster' | 'ally_monster';

export type MagicEffectKind =
  | 'damage_single'
  | 'damage_all_enemies'
  | 'buff_ally'
  | 'heal_self'
  | 'draw_cards'
  | 'ramp_mana'
  | 'destroy_monster';

export type DeckId = 'balance' | 'rush';

export type Difficulty = 'normal' | 'hard';

export type TempoMode = 'relaxed' | 'slow' | 'brisk';

export type Side = 'player' | 'enemy';

export type GameScreen = 'LOADING' | 'TITLE_MENU' | 'HOME' | 'BATTLE_SELECT' | 'PRE_BATTLE' | 'DECK_EDITOR' | 'CATALOG' | 'EXTRACT' | 'VENDING' | 'MULLIGAN' | 'PLAYING' | 'PAUSED' | 'GAME_OVER' | 'DEFEAT_RESULT' | 'VICTORY_RESULT' | 'PVP_LOBBY' | 'PVP_BATTLE';

export interface CardDefinition {
  id: string;
  name: string;
  type: CardType;
  cost: number;
  pictogram: string;
  description: string;
  // Monster fields
  atk?: number;
  hp?: number;
  traits?: MonsterTrait[];
  // Mana fields
  manaGain?: number;
  manaBonusHeal?: number;
  manaBonusDraw?: boolean;
  // Magic fields
  targetType?: MagicTargetType;
  effectKind?: MagicEffectKind;
  value?: number;
  value2?: number;
}

export interface CardInstance {
  uid: string;
  def: CardDefinition;
}

export interface FieldMonster {
  uid: string;
  def: CardDefinition;
  atk: number;
  hp: number;
  maxHp: number;
  canAttack: boolean;
  justSummoned: boolean;
  traits: MonsterTrait[];
}

export interface ManaCard {
  uid: string;
  def: CardDefinition;
  tapped: boolean;
}

export interface PlayerState {
  hp: number;
  maxHp: number;
  deck: CardInstance[];
  hand: CardInstance[];
  field: FieldMonster[];
  manaZone: ManaCard[];
  graveyard: CardInstance[];
  manaPlayedThisTurn: boolean;
  cardsPlayedCount: number;
  monstersDefeatedCount: number;
}

export interface PacingBanner {
  id: number;
  actor: Side;
  kind: 'mana' | 'summon' | 'magic' | 'attack' | 'destroy' | 'draw' | 'turn' | 'heal';
  title: string;
  detail?: string;
  cardDef?: CardDefinition;
  durationMs: number;
}

export interface FloatingPop {
  id: number;
  targetKey: string; // 'player-hp' | 'enemy-hp' | monster uid
  text: string;
  tone: 'damage' | 'heal' | 'buff' | 'info';
}

export interface LogEntry {
  id: number;
  turn: number;
  actor: Side;
  text: string;
  type: CardType | 'system';
}

export interface TargetingState {
  kind: 'attack' | 'magic';
  sourceUid: string;
  cardDef: CardDefinition;
}

export interface CardLiveStatus {
  zoneLabel: string; // e.g., '自分の場', '相手の手札', '自分の捨て札'
  stateText: string; // e.g., '攻撃可能', '使用済み', 'マナ不足（残り1）'
  tone: 'ready' | 'warn' | 'muted' | 'buff' | 'neutral';
  currentAtk?: number;
  currentHp?: number;
  currentMaxHp?: number;
  extraNotes?: string[];
}

export interface InspectedCardRef {
  def: CardDefinition;
  uid?: string;
  owner?: Side;
  fromLog?: boolean;
}

export interface MatchStats {
  wins: number;
  losses: number;
  totalTurnsPlayed: number;
  exp?: number;
}

export interface LevelProgress {
  level: number;
  totalExp: number;
  currentExp: number;
  nextLevelExp: number;
}

export const MAX_PLAYER_LEVEL = 99;

export function getNextLevelExp(level: number): number {
  return 200 + (Math.max(1, level) - 1) * 40;
}

export function getInitialExpFromStats(stats: MatchStats): number {
  if (typeof stats.exp === 'number' && Number.isFinite(stats.exp) && stats.exp >= 0) {
    return Math.floor(stats.exp);
  }
  const legacyWins = Math.max(0, Math.floor(stats.wins || 0));
  const legacyLevel = Math.min(MAX_PLAYER_LEVEL, 1 + Math.floor(legacyWins / 2));
  let total = 0;
  for (let lv = 1; lv < legacyLevel; lv += 1) {
    total += getNextLevelExp(lv);
  }
  if (legacyLevel < MAX_PLAYER_LEVEL && legacyWins % 2 === 1) {
    total += Math.floor(getNextLevelExp(legacyLevel) / 2);
  }
  return total;
}

export function getLevelProgressFromExp(rawTotalExp: number): LevelProgress {
  const totalExp = Math.max(0, Math.floor(Number.isFinite(rawTotalExp) ? rawTotalExp : 0));
  let level = 1;
  let remaining = totalExp;
  while (level < MAX_PLAYER_LEVEL) {
    const need = getNextLevelExp(level);
    if (remaining < need) {
      return { level, totalExp, currentExp: remaining, nextLevelExp: need };
    }
    remaining -= need;
    level += 1;
  }
  const capNeed = getNextLevelExp(MAX_PLAYER_LEVEL);
  return { level: MAX_PLAYER_LEVEL, totalExp, currentExp: capNeed, nextLevelExp: capNeed };
}

export function getLevelProgressFromStats(stats: MatchStats): LevelProgress {
  return getLevelProgressFromExp(getInitialExpFromStats(stats));
}

export function applyExpGainToStats(
  stats: MatchStats,
  expGain: number,
): {
  nextTotalExp: number;
  before: LevelProgress;
  after: LevelProgress;
  leveledUp: boolean;
} {
  const gain = Math.max(0, Math.floor(expGain));
  const before = getLevelProgressFromStats(stats);
  const nextTotalExp = before.totalExp + gain;
  const after = getLevelProgressFromExp(nextTotalExp);
  return {
    nextTotalExp,
    before,
    after,
    leveledUp: after.level > before.level,
  };
}

export interface DeckMeta {
  id: DeckId;
  name: string;
  subtitle: string;
  summary: string;
  pictogram: string;
}

export const MAX_FIELD_SIZE = 4;
export const MAX_HAND_SIZE = 9;
export const STARTING_HP = 20;
export const STARTING_HAND_SIZE = 6;

export const TEMPO_MULTIPLIER: Record<TempoMode, number> = {
  relaxed: 1.0, // Default: calm, intentional pauses (~0.85s–1.15s)
  slow: 1.45,   // Very calm reading tempo
  brisk: 0.62,  // Slightly brisker while keeping a readable beat
};

export const TEMPO_LABEL: Record<TempoMode, string> = {
  relaxed: 'ゆったり',
  slow: 'じっくり',
  brisk: 'やや速め',
};

export const CARD_TYPE_LABEL: Record<CardType, string> = {
  monster: 'モンスター',
  mana: 'マナ',
  magic: '魔法',
};

export const TRAIT_LABEL: Record<MonsterTrait, string> = {
  haste: '速攻',
  guard: '守護',
  draw_on_play: '登場1ドロー',
  heal_on_play: '登場回復+2',
  mana_on_play: '登場マナ+1',
};
