import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Heart,
  Layers,
  Menu,
  ScrollText,
  Shield,
  Sparkles,
  Swords,
  X,
} from 'lucide-react';
import {
  CHARACTER_COLOR_MAP,
  CharacterConfig,
  CharacterRole,
  ROLE_META,
  SKILL_MAP,
  getDefaultCharacters,
} from '../game/characters';
import {
  AEGIS_TEAM_RATIO,
  ATTACK_ATK_RATIO,
  ATTACK_DEF_RATIO,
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
  SKILL_CARDS,
  SKILL_CARD_MAP,
  SkillCardDef,
  SkillCardRarity,
  THRUST_DEF_RATIO,
  type CardActorStats,
  type CardTargetStats,
  getCardDisplayRange,
} from '../game/skillCards';
import { CardPictogram } from '../game/pictograms';
import { sound } from '../game/sound';
import { PARCHMENT_BTN_STYLE, PARCHMENT_INSET_CLASS, ParchmentModalFrame } from './ParchmentFrame';
import { SettingsOverlay } from './SettingsOverlay';
import { SkillCardDetailPopover, useCardDetailPreview } from './SkillCardDetailPopover';
import { DefeatEmblemOverlay } from './DefeatEmblemOverlay';
import { VictoryEmblemOverlay } from './VictoryEmblemOverlay';
import type { BattleMatchStats } from './DefeatResultScreen';
import type { Difficulty, MatchStats, TempoMode } from '../game/types';
import type { BattleModeConfig } from './BattleSelectScreen';

interface BattleUnit {
  uid: string;
  side: 'player' | 'enemy';
  config: CharacterConfig;
  maxHp: number;
  hp: number;
  atk: number;
  def: number;
  spd: number;
  shield: number;
  atkBuff: number;
}

interface HandCard {
  uid: string;
  card: SkillCardDef;
}

interface UnitCardZone {
  pool: SkillCardDef[];
  deck: SkillCardDef[];
  hand: HandCard[];
  discard: SkillCardDef[];
}

interface FloatingText {
  id: number;
  unitUid: string;
  text: string;
  tone: 'damage' | 'heal' | 'shield' | 'buff';
}

interface BattleLogItem {
  id: number;
  turn: number;
  side: 'player' | 'enemy' | 'system';
  text: string;
  cardId?: string;
  textBefore?: string;
  textAfter?: string;
}

interface CardDragState {
  handCard: HandCard;
  actorUid: string;
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
  active: boolean; // true once moved beyond DRAG_THRESHOLD_PX
  hoverUnitUid: string | null;
  hoverZone: 'ally' | 'enemy' | null;
}

interface CharacterBattleScreenProps {
  mode: BattleModeConfig;
  playerCharacters: CharacterConfig[];
  difficulty: Difficulty;
  tempo: TempoMode;
  muted: boolean;
  stats: MatchStats;
  onSelectDifficulty: (d: Difficulty) => void;
  onSelectTempo: (t: TempoMode) => void;
  onToggleMute: () => void;
  onMatchComplete: (result: 'victory' | 'defeat', turns: number) => void;
  onExit: () => void;
  onVictoryToHome?: (meta: {
    turns: number;
    matchStats: BattleMatchStats;
  }) => void;
  onDefeatToHome?: (meta: {
    turns: number;
    isRetire: boolean;
    matchStats: BattleMatchStats;
  }) => void;
  onOpenDeckEditor: () => void;
}

const MAX_AP = 6;
const TURN_AP = 4;
const STARTING_HAND_PER_UNIT = 4;
const MAX_HAND_PER_UNIT = 7; // 手札上限は8枚未満
const DRAW_PER_TURN = 1;
const DRAG_THRESHOLD_PX = 8;

const ALLY_AOE_CARD_IDS = new Set(['sc_aegis', 'sc_sanctuary', 'sc_cheer']);

function getCardTargetMode(
  card: SkillCardDef,
): 'enemy_single' | 'ally_aoe' | 'ally_lowest' | 'self' {
  if (card.role === 'attacker' || card.role === 'tactician') return 'enemy_single';
  if (ALLY_AOE_CARD_IDS.has(card.id)) return 'ally_aoe';
  if (card.role === 'defender') return 'self';
  return 'ally_lowest';
}

function getLowestHpRatioUnit(units: BattleUnit[]): BattleUnit | undefined {
  return units
    .filter((u) => u.hp > 0)
    .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
}

// Matches CharacterCustomizeScreen dark glowing card palette
const RARITY_COLOR: Record<SkillCardRarity, string> = {
  N: '#C8BFA8',
  R: '#72C2F0',
  SR: '#FFE07A',
};

const ROLE_GLOW: Record<
  CharacterRole | 'any',
  { border: string; bg: string; text: string; short: string; typeLabel: string }
> = {
  attacker: {
    border: '#D94D43',
    bg: 'rgba(130, 32, 26, 0.45)',
    text: '#FF9E92',
    short: '攻',
    typeLabel: '攻撃',
  },
  defender: {
    border: '#3E8EC4',
    bg: 'rgba(24, 72, 112, 0.45)',
    text: '#93D4FF',
    short: '防',
    typeLabel: '防御',
  },
  supporter: {
    border: '#54C268',
    bg: 'rgba(26, 98, 48, 0.45)',
    text: '#A2F5AE',
    short: '支',
    typeLabel: '支援',
  },
  tactician: {
    border: '#9D5CD9',
    bg: 'rgba(72, 34, 118, 0.45)',
    text: '#DFB6FF',
    short: '戦',
    typeLabel: '戦術',
  },
  any: {
    border: '#C9A86A',
    bg: 'rgba(92, 68, 32, 0.45)',
    text: '#FFE09E',
    short: '汎',
    typeLabel: '汎用',
  },
};

function shuffle<T>(arr: T[]): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function randRange(min: number, max: number): number {
  return min + Math.floor(Math.random() * (max - min + 1));
}

function buildEnemySquad(mode: BattleModeConfig): CharacterConfig[] {
  const defaults = getDefaultCharacters();
  const byId = new Map(defaults.map((c) => [c.id, c]));

  const pickIds =
    mode.id === 'practice'
      ? ['char_02', 'char_03', 'char_06', 'char_09', 'char_12']
      : mode.id === 'rush'
      ? ['char_01', 'char_05', 'char_08', 'char_10', 'char_11']
      : mode.id === 'strong'
      ? ['char_02', 'char_04', 'char_05', 'char_07', 'char_11']
      : mode.id === 'dragon'
      ? ['char_11', 'char_01', 'char_04', 'char_06', 'char_07']
      : ['char_01', 'char_02', 'char_03', 'char_04', 'char_08'];

  const scale =
    mode.id === 'practice'
      ? 0.72
      : mode.id === 'standard'
      ? 0.9
      : mode.id === 'rush'
      ? 0.95
      : mode.id === 'strong'
      ? 1.08
      : 1.2;

  return pickIds
    .map((id) => byId.get(id))
    .filter((c): c is CharacterConfig => Boolean(c))
    .map((c, idx) => ({
      ...c,
      id: `enemy_${mode.id}_${idx}`,
      skillCardIds: [...c.skillCardIds],
      stats: {
        hp: Math.round(c.stats.hp * scale),
        atk: Math.round(c.stats.atk * scale),
        def: Math.round(c.stats.def * scale),
        spd: Math.round(c.stats.spd * scale),
      },
    }));
}

function createUnit(config: CharacterConfig, side: 'player' | 'enemy', idx: number): BattleUnit {
  const hpMult = 2.0;
  let maxHp = Math.round(config.stats.hp * hpMult);
  let atk = config.stats.atk;
  let def = config.stats.def;
  let spd = config.stats.spd;
  let shield = 0;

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
    case 'bastion_guard':
      shield += 14;
      break;
    case 'balanced_doctrine':
      maxHp += 14;
      atk += 5;
      def += 5;
      break;
    case 'calm_veil':
      shield += 10;
      break;
    default:
      break;
  }

  return {
    uid: `${side}_${idx}_${config.id}`,
    side,
    config,
    maxHp,
    hp: maxHp,
    atk,
    def,
    spd,
    shield,
    atkBuff: 0,
  };
}

let handUidCounter = 1;

function buildUnitPool(unit: BattleUnit): SkillCardDef[] {
  const ids = unit.config.skillCardIds;
  const cards: SkillCardDef[] = [];
  if (ids.length === 0) {
    cards.push(SKILL_CARD_MAP.sc_slash ?? SKILL_CARDS[0]);
    cards.push(SKILL_CARD_MAP.sc_guard ?? SKILL_CARDS[4]);
  } else {
    for (const id of ids) {
      const def = SKILL_CARD_MAP[id];
      if (def) cards.push(def);
    }
  }
  return cards.length > 0 ? cards : [SKILL_CARDS[0]];
}

function sortHandByCost(hand: HandCard[]): HandCard[] {
  return [...hand].sort((a, b) => {
    if (a.card.cost !== b.card.cost) return a.card.cost - b.card.cost;
    if (a.card.id !== b.card.id) return a.card.id.localeCompare(b.card.id);
    return a.uid.localeCompare(b.uid);
  });
}

function drawIntoZone(zone: UnitCardZone, count: number): UnitCardZone {
  const nextDeck = [...zone.deck];
  const nextHand = [...zone.hand];
  for (let i = 0; i < count; i += 1) {
    if (nextHand.length >= MAX_HAND_PER_UNIT) break;
    if (nextDeck.length === 0) break;
    const drawn = nextDeck.shift();
    if (drawn) {
      handUidCounter += 1;
      nextHand.push({ uid: `hc_${handUidCounter}`, card: drawn });
    }
  }
  return { ...zone, deck: nextDeck, hand: sortHandByCost(nextHand) };
}

function createInitialUnitZone(unit: BattleUnit): UnitCardZone {
  const pool = buildUnitPool(unit);
  const emptyZone: UnitCardZone = {
    pool,
    deck: shuffle(pool),
    hand: [],
    discard: [],
  };
  return drawIntoZone(emptyZone, STARTING_HAND_PER_UNIT);
}

function recycleEmptyDecksForUnits(
  zones: Record<string, UnitCardZone>,
  units: BattleUnit[],
): {
  nextZones: Record<string, UnitCardZone>;
  recycled: Array<{ unit: BattleUnit; count: number }>;
} {
  const nextZones: Record<string, UnitCardZone> = { ...zones };
  const recycled: Array<{ unit: BattleUnit; count: number }> = [];
  for (const u of units) {
    if (u.hp <= 0) continue;
    const z = nextZones[u.uid];
    if (!z) continue;
    if (z.deck.length === 0 && z.discard.length > 0) {
      const count = z.discard.length;
      nextZones[u.uid] = {
        ...z,
        deck: shuffle(z.discard),
        discard: [],
      };
      recycled.push({ unit: u, count });
    }
  }
  return { nextZones, recycled };
}

function drawForUnits(
  zones: Record<string, UnitCardZone>,
  units: BattleUnit[],
  count: number,
): Record<string, UnitCardZone> {
  const next: Record<string, UnitCardZone> = { ...zones };
  for (const u of units) {
    if (u.hp <= 0) continue;
    const z = next[u.uid];
    if (z) next[u.uid] = drawIntoZone(z, count);
  }
  return next;
}

export const CharacterBattleScreen: React.FC<CharacterBattleScreenProps> = ({
  mode,
  playerCharacters,
  difficulty,
  tempo,
  muted,
  stats,
  onSelectDifficulty,
  onSelectTempo,
  onToggleMute,
  onMatchComplete,
  onExit,
  onVictoryToHome,
  onDefeatToHome,
  onOpenDeckEditor,
}) => {
  const [matchKey] = useState(0);
  const [turn, setTurn] = useState(1);
  const [phase, setPhase] = useState<'player' | 'enemy' | 'victory' | 'defeat'>('player');
  const [showVictorySeq, setShowVictorySeq] = useState(false);
  const [showDefeatSeq, setShowDefeatSeq] = useState(false);
  const retiredRef = useRef(false);
  const matchStatsRef = useRef<BattleMatchStats>({
    totalDamageDealt: 0,
    totalDamageTaken: 0,
    totalHealingDone: 0,
    totalShieldGranted: 0,
    cardsPlayed: 0,
    enemiesDefeated: 0,
    totalEnemies: 0,
    unitStats: [],
  });
  const [ap, setAp] = useState(TURN_AP);
  const [enemyApDisplay, setEnemyApDisplay] = useState(0);
  const [allies, setAllies] = useState<BattleUnit[]>([]);
  const [enemies, setEnemies] = useState<BattleUnit[]>([]);
  const [unitZones, setUnitZones] = useState<Record<string, UnitCardZone>>({});
  const [selectedActorUid, setSelectedActorUid] = useState<string>('');
  const [floats, setFloats] = useState<FloatingText[]>([]);
  const [logs, setLogs] = useState<BattleLogItem[]>([]);
  const [showLog, setShowLog] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [confirmRetire, setConfirmRetire] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [hitUid, setHitUid] = useState<string | null>(null);
  const [actionBanner, setActionBanner] = useState<string | null>(null);
  const [dragState, setDragState] = useState<CardDragState | null>(null);
  const [hoveredHandUid, setHoveredHandUid] = useState<string | null>(null);

  const isMenuOpen = showMenu || showSettings;
  const cardDetail = useCardDetailPreview();
  const { hideDetail: hideCardDetail, showPinned: showCardDetailPinned } = cardDetail;

  const floatIdRef = useRef(1);
  const logIdRef = useRef(1);
  const resultRecordedRef = useRef(false);
  const aiTimerRef = useRef<number | null>(null);
  const bannerTimerRef = useRef<number | null>(null);
  const dragRef = useRef<CardDragState | null>(null);
  const dragSourceElRef = useRef<HTMLElement | null>(null);
  const dragAffordWarnedRef = useRef(false);

  const alliesRef = useRef<BattleUnit[]>(allies);
  const enemiesRef = useRef<BattleUnit[]>(enemies);
  const unitZonesRef = useRef<Record<string, UnitCardZone>>(unitZones);
  const turnRef = useRef<number>(turn);
  const phaseRef = useRef(phase);
  const apRef = useRef(ap);
  const isMenuOpenRef = useRef(isMenuOpen);

  useEffect(() => { alliesRef.current = allies; }, [allies]);
  useEffect(() => { enemiesRef.current = enemies; }, [enemies]);
  useEffect(() => { unitZonesRef.current = unitZones; }, [unitZones]);
  useEffect(() => { turnRef.current = turn; }, [turn]);
  useEffect(() => { phaseRef.current = phase; }, [phase]);
  useEffect(() => { apRef.current = ap; }, [ap]);
  useEffect(() => { isMenuOpenRef.current = isMenuOpen; }, [isMenuOpen]);

  const clearTimers = useCallback(() => {
    if (aiTimerRef.current !== null) {
      window.clearTimeout(aiTimerRef.current);
      aiTimerRef.current = null;
    }
    if (bannerTimerRef.current !== null) {
      window.clearTimeout(bannerTimerRef.current);
      bannerTimerRef.current = null;
    }
  }, []);

  const flashBanner = useCallback((text: string) => {
    setActionBanner(text);
    if (bannerTimerRef.current !== null) window.clearTimeout(bannerTimerRef.current);
    bannerTimerRef.current = window.setTimeout(() => setActionBanner(null), 1300);
  }, []);

  const pushLog = useCallback(
    (
      side: 'player' | 'enemy' | 'system',
      text: string,
      opts?: { turn?: number; cardId?: string; textBefore?: string; textAfter?: string },
    ) => {
      logIdRef.current += 1;
      const id = logIdRef.current;
      setLogs((prev) => [
        {
          id,
          turn: opts?.turn ?? turnRef.current,
          side,
          text,
          cardId: opts?.cardId,
          textBefore: opts?.textBefore,
          textAfter: opts?.textAfter,
        },
        ...prev.slice(0, 39),
      ]);
    },
    [],
  );

  const spawnFloat = useCallback(
    (unitUid: string, text: string, tone: FloatingText['tone']) => {
      floatIdRef.current += 1;
      const id = floatIdRef.current;
      setFloats((prev) => [...prev, { id, unitUid, text, tone }]);
      window.setTimeout(() => {
        setFloats((prev) => prev.filter((f) => f.id !== id));
      }, 900);
    },
    [],
  );

  // Initialize or restart battle with per-character decks & hands
  useEffect(() => {
    clearTimers();
    resultRecordedRef.current = false;
    dragRef.current = null;
    setDragState(null);

    const initialAllies = playerCharacters.map((c, i) => createUnit(c, 'player', i));
    const allyCalmVeilCount = initialAllies.filter((u) => u.config.skillId === 'calm_veil').length;
    const allyHymnCount = initialAllies.filter((u) => u.config.skillId === 'battle_hymn').length;
    const allyOrderCount = initialAllies.filter((u) => u.config.skillId === 'keen_order').length;
    const boostedAllies = initialAllies.map((u) => ({
      ...u,
      shield: u.shield + allyCalmVeilCount * 8,
      atk: u.atk + allyHymnCount * 4,
    }));

    const enemyConfigs = buildEnemySquad(mode);
    const initialEnemies = enemyConfigs.map((c, i) => createUnit(c, 'enemy', i));
    const enemyCalmVeilCount = initialEnemies.filter((u) => u.config.skillId === 'calm_veil').length;
    const enemyHymnCount = initialEnemies.filter((u) => u.config.skillId === 'battle_hymn').length;
    const boostedEnemies = initialEnemies.map((u) => ({
      ...u,
      shield: u.shield + enemyCalmVeilCount * 8,
      atk: u.atk + enemyHymnCount * 4,
    }));

    const initialZones: Record<string, UnitCardZone> = {};
    for (const u of boostedAllies) {
      initialZones[u.uid] = createInitialUnitZone(u);
    }
    for (const u of boostedEnemies) {
      initialZones[u.uid] = createInitialUnitZone(u);
    }

    const startAp = Math.min(MAX_AP, TURN_AP + allyOrderCount);

    alliesRef.current = boostedAllies;
    enemiesRef.current = boostedEnemies;
    unitZonesRef.current = initialZones;
    retiredRef.current = false;
    matchStatsRef.current = {
      totalDamageDealt: 0,
      totalDamageTaken: 0,
      totalHealingDone: 0,
      totalShieldGranted: 0,
      cardsPlayed: 0,
      enemiesDefeated: 0,
      totalEnemies: boostedEnemies.length,
      unitStats: boostedAllies.map((u) => ({
        uid: u.uid,
        name: u.config.name,
        role: u.config.role,
        icon: u.config.icon,
        color: u.config.color,
        damageDealt: 0,
        damageTaken: 0,
        healingDone: 0,
        shieldGranted: 0,
        cardsPlayed: 0,
        hpRemaining: u.hp,
        maxHp: u.maxHp,
      })),
    };

    setAllies(boostedAllies);
    setEnemies(boostedEnemies);
    setUnitZones(initialZones);
    setTurn(1);
    setPhase('player');
    setAp(startAp);
    setEnemyApDisplay(0);
    setSelectedActorUid(boostedAllies[0]?.uid ?? '');
    setFloats([]);
    setShowMenu(false);
    setConfirmRetire(false);
    setShowSettings(false);
    setLogs([
      {
        id: 1,
        turn: 1,
        side: 'system',
        text: `${mode.name} 開始！（味方${boostedAllies.length}人 vs 敵${initialEnemies.length}人）`,
      },
    ]);
    sound.turnStart(true);

    return clearTimers;
  }, [matchKey, mode, playerCharacters, clearTimers]);

  // Keep selected ally valid if defeated
  useEffect(() => {
    const aliveAllies = allies.filter((u) => u.hp > 0);
    if (aliveAllies.length > 0 && !aliveAllies.some((u) => u.uid === selectedActorUid)) {
      setSelectedActorUid(aliveAllies[0].uid);
    }
  }, [allies, selectedActorUid]);

  const finishMatch = useCallback(
    (result: 'victory' | 'defeat', finalTurn: number) => {
      if (resultRecordedRef.current) return;
      resultRecordedRef.current = true;
      clearTimers();
      dragRef.current = null;
      setDragState(null);
      setPhase(result);
      pushLog(
        'system',
        result === 'victory' ? '相手部隊をすべて撃破しました！' : '味方部隊が全員倒れました…',
        { turn: finalTurn },
      );
      if (result === 'victory') {
        sound.victory();
        setShowVictorySeq(true);
      } else {
        sound.defeat();
        setShowDefeatSeq(true);
      }
      onMatchComplete(result, finalTurn);
    },
    [clearTimers, onMatchComplete, pushLog],
  );

  const resolveSkillCard = useCallback(
    (
      side: 'player' | 'enemy',
      actor: BattleUnit,
      card: SkillCardDef,
      targetUid: string | null,
      currentAllies: BattleUnit[],
      currentEnemies: BattleUnit[],
    ): { nextAllies: BattleUnit[]; nextEnemies: BattleUnit[] } => {
      const nextAllies = currentAllies.map((u) => ({ ...u }));
      const nextEnemies = currentEnemies.map((u) => ({ ...u }));
      const ownTeam = side === 'player' ? nextAllies : nextEnemies;
      const oppTeam = side === 'player' ? nextEnemies : nextAllies;

      const actorRef = ownTeam.find((u) => u.uid === actor.uid);
      const ms = matchStatsRef.current;
      const actorStat = side === 'player' ? ms.unitStats.find((s) => s.uid === actor.uid) : undefined;
      if (side === 'player') {
        ms.cardsPlayed += 1;
        if (actorStat) actorStat.cardsPlayed += 1;
      }
      const rollBase = () => {
        let sum = 0;
        for (let i = 0; i < card.hits; i += 1) sum += randRange(card.powerMin, card.powerMax);
        return sum;
      };
      const rawPower = rollBase();

      if (card.role === 'attacker' || card.role === 'tactician') {
        const target =
          (targetUid ? oppTeam.find((u) => u.uid === targetUid && u.hp > 0) : undefined) ??
          oppTeam.find((u) => u.hp > 0);
        if (!target) return { nextAllies, nextEnemies };

        const atkBonus = Math.round((actor.atk + actor.atkBuff) * ATTACK_ATK_RATIO);
        const defMitigation = Math.round(
          target.def * (card.id === 'sc_thrust' ? THRUST_DEF_RATIO : ATTACK_DEF_RATIO),
        );
        const crimsonBonus = actor.config.skillId === 'crimson_surge' && card.role === 'attacker' ? 4 : 0;
        const sightBonus = actor.config.skillId === 'sight_shift' && Math.random() < 0.35 ? 6 : 0;
        const resolveMult =
          target.config.skillId === 'stone_resolve' && target.hp <= target.maxHp * 0.5 ? 0.78 : 1;

        const dmg = Math.max(
          MIN_ATTACK_DAMAGE,
          Math.round((rawPower + atkBonus + crimsonBonus + sightBonus - defMitigation) * resolveMult),
        );

        const absorbed = Math.min(target.shield, dmg);
        const hpLoss = dmg - absorbed;
        target.shield = Math.max(0, target.shield - absorbed);
        target.hp = Math.max(0, target.hp - hpLoss);

        if (side === 'player') {
          ms.totalDamageDealt += dmg;
          if (actorStat) actorStat.damageDealt += dmg;
          if (target.hp === 0) ms.enemiesDefeated += 1;
        } else {
          ms.totalDamageTaken += dmg;
          const tStat = ms.unitStats.find((s) => s.uid === target.uid);
          if (tStat) tStat.damageTaken += dmg;
        }

        if (actorRef && actorRef.atkBuff > 0) actorRef.atkBuff = 0;
        if (card.id === 'sc_command' && actorRef) {
          ownTeam.forEach((u) => {
            if (u.hp > 0) {
              u.atkBuff = Math.min(MAX_ATK_BUFF, u.atkBuff + COMMAND_ATK_BUFF);
              spawnFloat(u.uid, `ATK+${COMMAND_ATK_BUFF}`, 'buff');
            }
          });
        }

        setHitUid(target.uid);
        window.setTimeout(() => setHitUid((curr) => (curr === target.uid ? null : curr)), 260);
        spawnFloat(target.uid, absorbed > 0 ? `-${dmg} (盾${absorbed})` : `-${dmg}`, 'damage');
        sound.attack(card.cost + 1);

        const baseSuffix =
          target.hp === 0
            ? `→ ${target.config.name}に${dmg}（撃破！）`
            : `→ ${target.config.name}に${dmg}`;
        const suffix =
          card.id === 'sc_command'
            ? `${baseSuffix}・味方全体にATK+${COMMAND_ATK_BUFF}`
            : baseSuffix;
        if (target.hp === 0) {
          window.setTimeout(() => sound.destroy(), 140);
        }
        pushLog(side, `${actor.config.name}「${card.name}」${suffix}`, {
          cardId: card.id,
          textBefore: actor.config.name,
          textAfter: suffix,
        });
      } else if (card.role === 'defender') {
        const shieldGain = Math.max(
          MIN_SHIELD_GAIN,
          Math.round(rawPower * SHIELD_POWER_MULT) + Math.round(actor.def * SHIELD_DEF_RATIO),
        );
        if (card.id === 'sc_aegis') {
          const teamShield = Math.max(MIN_AEGIS_SHIELD, Math.round(shieldGain * AEGIS_TEAM_RATIO));
          let totalS = 0;
          let updatedCount = 0;
          ownTeam.forEach((u) => {
            if (u.hp > 0) {
              const prevShield = u.shield;
              const nextShield = Math.max(prevShield, teamShield);
              const deltaShield = nextShield - prevShield;
              u.shield = nextShield;
              totalS += deltaShield;
              if (deltaShield > 0) {
                updatedCount += 1;
                spawnFloat(u.uid, `盾${nextShield}`, 'shield');
              } else {
                spawnFloat(u.uid, `盾維持(${prevShield})`, 'shield');
              }
            }
          });
          if (side === 'player') {
            ms.totalShieldGranted += totalS;
            if (actorStat) actorStat.shieldGranted += totalS;
          }
          const suffix =
            updatedCount > 0
              ? `→ 全体に盾${teamShield}（${updatedCount}人更新）`
              : `→ 全体に盾${teamShield}（既存盾維持）`;
          pushLog(side, `${actor.config.name}「${card.name}」${suffix}`, {
            cardId: card.id,
            textBefore: actor.config.name,
            textAfter: suffix,
          });
        } else if (actorRef) {
          // sc_guard / sc_parry / sc_iron_wall strictly target self
          const prevShield = actorRef.shield;
          const nextShield = Math.max(prevShield, shieldGain);
          const deltaShield = nextShield - prevShield;
          actorRef.shield = nextShield;
          if (side === 'player') {
            ms.totalShieldGranted += deltaShield;
            if (actorStat) actorStat.shieldGranted += deltaShield;
          }
          if (deltaShield > 0) {
            spawnFloat(actorRef.uid, `盾${nextShield}`, 'shield');
          } else {
            spawnFloat(actorRef.uid, `盾維持(${prevShield})`, 'shield');
          }
          const suffix =
            deltaShield > 0
              ? `→ 自身の盾を${nextShield}に更新`
              : `→ 盾維持（現在${prevShield}≧${shieldGain}）`;
          pushLog(side, `${actor.config.name}「${card.name}」${suffix}`, {
            cardId: card.id,
            textBefore: actor.config.name,
            textAfter: suffix,
          });
        }
        sound.mana();
      } else {
        const healGain = Math.max(
          MIN_HEAL_GAIN,
          Math.round(rawPower * HEAL_POWER_MULT) + Math.round(actor.spd * HEAL_SPD_RATIO),
        );
        if (card.id === 'sc_sanctuary') {
          const h = Math.round(healGain * SANCTUARY_TEAM_RATIO);
          let totalH = 0;
          let totalS = 0;
          ownTeam.forEach((u) => {
            if (u.hp > 0) {
              const actualH = Math.min(u.maxHp - u.hp, h);
              u.hp += actualH;
              const prevShield = u.shield;
              const nextShield = Math.max(prevShield, SANCTUARY_FLAT_SHIELD);
              const deltaShield = nextShield - prevShield;
              u.shield = nextShield;
              totalH += actualH;
              totalS += deltaShield;
              spawnFloat(
                u.uid,
                deltaShield > 0 ? `+${h} 盾${nextShield}` : `+${h}`,
                'heal',
              );
            }
          });
          if (side === 'player') {
            ms.totalHealingDone += totalH;
            ms.totalShieldGranted += totalS;
            if (actorStat) {
              actorStat.healingDone += totalH;
              actorStat.shieldGranted += totalS;
            }
          }
          const suffix = `→ 全体を+${h}回復＆盾${SANCTUARY_FLAT_SHIELD}（上位上書き）`;
          pushLog(side, `${actor.config.name}「${card.name}」${suffix}`, {
            cardId: card.id,
            textBefore: actor.config.name,
            textAfter: suffix,
          });
        } else if (card.id === 'sc_cheer') {
          ownTeam.forEach((u) => {
            if (u.hp > 0) {
              u.atkBuff = Math.min(MAX_ATK_BUFF, u.atkBuff + CHEER_ATK_BUFF);
              spawnFloat(u.uid, `ATK+${CHEER_ATK_BUFF}`, 'buff');
            }
          });
          const suffix = `→ 全体にATK+${CHEER_ATK_BUFF}`;
          pushLog(side, `${actor.config.name}「${card.name}」${suffix}`, {
            cardId: card.id,
            textBefore: actor.config.name,
            textAfter: suffix,
          });
        } else {
          // sc_breath / sc_mend strictly heal the alive ally with the lowest HP ratio
          const target = getLowestHpRatioUnit(ownTeam);
          if (target) {
            const actualH = Math.min(target.maxHp - target.hp, healGain);
            target.hp += actualH;
            if (side === 'player') {
              ms.totalHealingDone += actualH;
              if (actorStat) actorStat.healingDone += actualH;
            }
            spawnFloat(target.uid, `+${healGain}`, 'heal');
            const suffix = `→ ${target.config.name}を+${healGain}回復`;
            pushLog(side, `${actor.config.name}「${card.name}」${suffix}`, {
              cardId: card.id,
              textBefore: actor.config.name,
              textAfter: suffix,
            });
          }
        }
        sound.heal();
      }

      return { nextAllies, nextEnemies };
    },
    [pushLog, spawnFloat],
  );

  const playCardFromActor = useCallback(
    (actorUid: string, handCard: HandCard, targetUid: string | null) => {
      if (phaseRef.current !== 'player' || isMenuOpenRef.current) return;
      if (handCard.card.cost > apRef.current) {
        flashBanner(`行動力不足（必要 ${handCard.card.cost} / 残り ${apRef.current}）`);
        return;
      }
      const currentAllies = alliesRef.current;
      const currentEnemies = enemiesRef.current;
      const actor = currentAllies.find((u) => u.uid === actorUid && u.hp > 0);
      if (!actor) return;

      const actorZone = unitZonesRef.current[actor.uid];
      if (!actorZone || !actorZone.hand.some((h) => h.uid === handCard.uid)) return;

      const { nextAllies, nextEnemies } = resolveSkillCard(
        'player',
        actor,
        handCard.card,
        targetUid,
        currentAllies,
        currentEnemies,
      );

      const nextZones: Record<string, UnitCardZone> = {
        ...unitZonesRef.current,
        [actor.uid]: {
          ...actorZone,
          hand: actorZone.hand.filter((h) => h.uid !== handCard.uid),
          discard: [...actorZone.discard, handCard.card],
        },
      };

      alliesRef.current = nextAllies;
      enemiesRef.current = nextEnemies;
      unitZonesRef.current = nextZones;

      setAllies(nextAllies);
      setEnemies(nextEnemies);
      setUnitZones(nextZones);
      setAp((curr) => Math.max(0, curr - handCard.card.cost));
      flashBanner(`${actor.config.name}「${handCard.card.name}」`);

      if (nextEnemies.every((u) => u.hp <= 0)) {
        finishMatch('victory', turnRef.current);
      }
    },
    [finishMatch, flashBanner, resolveSkillCard],
  );

  // Global pointer listeners for silky smooth drag-and-drop card play (works on desktop mouse + touch)
  const hasDragSession = dragState !== null;
  useEffect(() => {
    if (!hasDragSession) return;

    const hitTestDrop = (clientX: number, clientY: number) => {
      const elements = document.elementsFromPoint(clientX, clientY);
      let unitUid: string | null = null;
      let zone: 'ally' | 'enemy' | null = null;
      for (const el of elements) {
        if (!unitUid) {
          const uEl = (el as HTMLElement).closest?.('[data-drop-unit-uid]') as HTMLElement | null;
          if (uEl) {
            unitUid = uEl.getAttribute('data-drop-unit-uid');
          }
        }
        if (!zone) {
          const zEl = (el as HTMLElement).closest?.('[data-drop-zone]') as HTMLElement | null;
          if (zEl) {
            const zVal = zEl.getAttribute('data-drop-zone');
            if (zVal === 'ally' || zVal === 'enemy') zone = zVal;
          }
        }
      }
      return { unitUid, zone };
    };

    const onMove = (e: PointerEvent) => {
      const curr = dragRef.current;
      if (!curr) return;

      const dist = Math.hypot(e.clientX - curr.startX, e.clientY - curr.startY);
      let becameActive = curr.active;

      if (!becameActive && dist >= DRAG_THRESHOLD_PX) {
        // Check AP before entering drag mode
        if (curr.handCard.card.cost > apRef.current) {
          if (!dragAffordWarnedRef.current) {
            dragAffordWarnedRef.current = true;
            flashBanner(
              `行動力不足（必要 ${curr.handCard.card.cost} / 残り ${apRef.current}）`,
            );
          }
          dragRef.current = null;
          setDragState(null);
          return;
        }
        becameActive = true;
        hideCardDetail();
      }

      if (!becameActive) return;

      e.preventDefault();
      const { unitUid, zone } = hitTestDrop(e.clientX, e.clientY);
      const targetMode = getCardTargetMode(curr.handCard.card);

      let validUnitUid: string | null = null;
      if (unitUid) {
        if (targetMode === 'enemy_single' && enemiesRef.current.some((u) => u.uid === unitUid && u.hp > 0)) {
          validUnitUid = unitUid;
        } else if (targetMode === 'self' && unitUid === curr.actorUid) {
          validUnitUid = unitUid;
        } else if (
          (targetMode === 'ally_lowest' || targetMode === 'ally_aoe') &&
          alliesRef.current.some((u) => u.uid === unitUid && u.hp > 0)
        ) {
          validUnitUid = unitUid;
        }
      }

      const next: CardDragState = {
        ...curr,
        currentX: e.clientX,
        currentY: e.clientY,
        active: true,
        hoverUnitUid: validUnitUid,
        hoverZone: zone,
      };
      dragRef.current = next;
      setDragState(next);
    };

    const onUp = () => {
      const curr = dragRef.current;
      dragRef.current = null;
      setDragState(null);
      dragAffordWarnedRef.current = false;

      if (!curr) return;

      // Tap (minimal movement) -> toggle card detail popover!
      if (!curr.active) {
        const actorUnit = alliesRef.current.find((u) => u.uid === curr.actorUid);
        const actorStats: CardActorStats | undefined = actorUnit
          ? {
              atk: actorUnit.atk,
              atkBuff: actorUnit.atkBuff,
              def: actorUnit.def,
              spd: actorUnit.spd,
              skillId: actorUnit.config.skillId,
            }
          : undefined;
        showCardDetailPinned(
          curr.handCard.card,
          dragSourceElRef.current,
          curr.handCard.uid,
          actorStats,
        );
        return;
      }

      const targetMode = getCardTargetMode(curr.handCard.card);
      if (targetMode === 'enemy_single') {
        if (curr.hoverUnitUid) {
          playCardFromActor(curr.actorUid, curr.handCard, curr.hoverUnitUid);
        }
      } else {
        // ally_aoe, ally_lowest, self: drop on valid ally/self or anywhere in ally zone
        if (curr.hoverZone === 'ally' || curr.hoverUnitUid) {
          playCardFromActor(curr.actorUid, curr.handCard, null);
        }
      }
    };

    const onCancel = () => {
      dragRef.current = null;
      setDragState(null);
      dragAffordWarnedRef.current = false;
    };

    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
    };
  }, [hasDragSession, hideCardDetail, showCardDetailPinned, flashBanner, playCardFromActor]);

  const startEnemyTurn = useCallback(() => {
    clearTimers();
    dragRef.current = null;
    setDragState(null);
    setPhase('enemy');
    sound.turnStart(false);

    // End of player turn: recycle discard into deck for any alive ally whose deck is empty
    const allyRecycle = recycleEmptyDecksForUnits(unitZonesRef.current, alliesRef.current);
    for (const r of allyRecycle.recycled) {
      pushLog('player', `${r.unit.config.name}の捨て札${r.count}枚が山札へ循環した`, {
        turn: turnRef.current,
      });
    }

    // Start of enemy turn: trigger enemy warm_breeze passive & draw 1 card
    const enemyBreezeCount = enemiesRef.current.filter(
      (u) => u.hp > 0 && u.config.skillId === 'warm_breeze',
    ).length;
    if (enemyBreezeCount > 0) {
      const breezeHeal = enemyBreezeCount * 6;
      const healedEnemies = enemiesRef.current.map((u) => {
        if (u.hp <= 0) return u;
        const nextHp = Math.min(u.maxHp, u.hp + breezeHeal);
        if (nextHp > u.hp) spawnFloat(u.uid, `+${nextHp - u.hp}`, 'heal');
        return { ...u, hp: nextHp };
      });
      enemiesRef.current = healedEnemies;
      setEnemies(healedEnemies);
      pushLog('enemy', `パッシブ「慈愛の風」で敵全体を+${breezeHeal}回復`, {
        turn: turnRef.current,
      });
    }

    // Start of enemy turn: every alive enemy draws 1 card (stops if deck empty or hand >= MAX_HAND_PER_UNIT)
    let workingZones = drawForUnits(allyRecycle.nextZones, enemiesRef.current, DRAW_PER_TURN);
    unitZonesRef.current = workingZones;
    setUnitZones(workingZones);

    const enemyBaseAp = mode.difficulty === 'hard' ? 4 : 3;
    const enemyOrderCount =
      turnRef.current === 1
        ? enemiesRef.current.filter((u) => u.config.skillId === 'keen_order').length
        : 0;
    let enemyAp = Math.min(MAX_AP, enemyBaseAp + enemyOrderCount);
    setEnemyApDisplay(enemyAp);
    let stepsTaken = 0;

    const runStep = () => {
      if (phaseRef.current !== 'enemy') return;
      const aliveEnemies = enemiesRef.current.filter((u) => u.hp > 0);
      const aliveAllies = alliesRef.current.filter((u) => u.hp > 0);
      if (aliveAllies.length === 0) {
        finishMatch('defeat', turnRef.current);
        return;
      }
      if (aliveEnemies.length === 0) {
        finishMatch('victory', turnRef.current);
        return;
      }

      // Collect all playable (actor, handCard) pairs from each enemy's OWN hand
      const options: Array<{ actor: BattleUnit; handCard: HandCard }> = [];
      for (const eUnit of aliveEnemies) {
        const z = workingZones[eUnit.uid];
        if (!z) continue;
        for (const hc of z.hand) {
          if (hc.card.cost <= enemyAp) options.push({ actor: eUnit, handCard: hc });
        }
      }

      if (options.length === 0 || stepsTaken >= 4) {
        const nextTurn = turnRef.current + 1;
        const allyBreezeCount = alliesRef.current.filter(
          (u) => u.hp > 0 && u.config.skillId === 'warm_breeze',
        ).length;
        if (allyBreezeCount > 0) {
          const breezeHeal = allyBreezeCount * 6;
          const healedAllies = alliesRef.current.map((u) => {
            if (u.hp <= 0) return u;
            const nextHp = Math.min(u.maxHp, u.hp + breezeHeal);
            if (nextHp > u.hp) spawnFloat(u.uid, `+${nextHp - u.hp}`, 'heal');
            return { ...u, hp: nextHp };
          });
          alliesRef.current = healedAllies;
          setAllies(healedAllies);
          pushLog('system', `パッシブ「慈愛の風」で味方全体を+${breezeHeal}回復`, {
            turn: nextTurn,
          });
        }

        // End of enemy turn: recycle discard into deck for any alive enemy whose deck is empty
        const enemyRecycle = recycleEmptyDecksForUnits(unitZonesRef.current, enemiesRef.current);
        for (const r of enemyRecycle.recycled) {
          pushLog('enemy', `${r.unit.config.name}の捨て札${r.count}枚が山札へ循環した`, {
            turn: turnRef.current,
          });
        }

        // Start of player turn: every alive ally draws 1 card (stops if deck empty or hand >= MAX_HAND_PER_UNIT)
        const nextZones = drawForUnits(enemyRecycle.nextZones, alliesRef.current, DRAW_PER_TURN);
        unitZonesRef.current = nextZones;
        setUnitZones(nextZones);

        setTurn(nextTurn);
        setAp((curr) => Math.min(MAX_AP, Math.max(TURN_AP, curr + 3)));
        setEnemyApDisplay(0);
        setPhase('player');
        sound.turnStart(true);
        return;
      }

      stepsTaken += 1;
      const injuredEnemy = aliveEnemies.some((u) => u.hp < u.maxHp * 0.6);
      const chosenOption =
        mode.difficulty === 'hard'
          ? [...options].sort((a, b) => {
              const scoreA =
                a.handCard.card.powerMax +
                (a.handCard.card.role === 'supporter' && injuredEnemy ? 12 : 0);
              const scoreB =
                b.handCard.card.powerMax +
                (b.handCard.card.role === 'supporter' && injuredEnemy ? 12 : 0);
              return scoreB - scoreA;
            })[0]
          : options[Math.floor(Math.random() * options.length)];

      const { actor, handCard: chosen } = chosenOption;
      const target =
        mode.difficulty === 'hard'
          ? [...aliveAllies].sort((a, b) => a.hp - b.hp)[0]
          : aliveAllies[Math.floor(Math.random() * aliveAllies.length)];

      const res = resolveSkillCard(
        'enemy',
        actor,
        chosen.card,
        target.uid,
        alliesRef.current,
        enemiesRef.current,
      );

      const actorZone = workingZones[actor.uid];
      workingZones = {
        ...workingZones,
        [actor.uid]: {
          ...actorZone,
          hand: actorZone.hand.filter((h) => h.uid !== chosen.uid),
          discard: [...actorZone.discard, chosen.card],
        },
      };

      alliesRef.current = res.nextAllies;
      enemiesRef.current = res.nextEnemies;
      unitZonesRef.current = workingZones;
      enemyAp -= chosen.card.cost;

      setAllies(res.nextAllies);
      setEnemies(res.nextEnemies);
      setUnitZones(workingZones);
      setEnemyApDisplay(enemyAp);
      flashBanner(`相手 ${actor.config.name}「${chosen.card.name}」`);

      if (res.nextAllies.every((u) => u.hp <= 0)) {
        finishMatch('defeat', turnRef.current);
        return;
      }
      if (res.nextEnemies.every((u) => u.hp <= 0)) {
        finishMatch('victory', turnRef.current);
        return;
      }

      aiTimerRef.current = window.setTimeout(runStep, 680);
    };

    aiTimerRef.current = window.setTimeout(runStep, 600);
  }, [clearTimers, finishMatch, flashBanner, mode.difficulty, pushLog, resolveSkillCard, spawnFloat]);

  const handleEndTurn = () => {
    if (phase !== 'player' || isMenuOpen) return;
    sound.select();
    startEnemyTurn();
  };

  const activeActor = useMemo(
    () => allies.find((u) => u.uid === selectedActorUid && u.hp > 0) ?? null,
    [allies, selectedActorUid],
  );

  const activeActorStats = useMemo<CardActorStats | undefined>(
    () =>
      activeActor
        ? {
            atk: activeActor.atk,
            atkBuff: activeActor.atkBuff,
            def: activeActor.def,
            spd: activeActor.spd,
            skillId: activeActor.config.skillId,
          }
        : undefined,
    [activeActor],
  );

  const activeZone = activeActor ? unitZones[activeActor.uid] : undefined;
  const activeHand = activeZone?.hand ?? [];
  const activeDeckCount = activeZone?.deck.length ?? 0;
  const activeDiscardCount = activeZone?.discard.length ?? 0;

  const enemyStats = useMemo(() => {
    let deck = 0;
    let hand = 0;
    let discard = 0;
    for (const u of enemies) {
      const z = unitZones[u.uid];
      if (!z) continue;
      if (u.hp > 0) {
        deck += z.deck.length;
        hand += z.hand.length;
      }
      discard += z.discard.length;
    }
    return { deck, hand, discard };
  }, [enemies, unitZones]);

  const playerTotalHp = allies.reduce((s, u) => s + u.hp, 0);
  const playerTotalMaxHp = Math.max(1, allies.reduce((s, u) => s + u.maxHp, 0));
  const enemyTotalHp = enemies.reduce((s, u) => s + u.hp, 0);
  const enemyTotalMaxHp = Math.max(1, enemies.reduce((s, u) => s + u.maxHp, 0));

  const isDraggingActive = dragState?.active === true;
  const dragTargetMode = dragState?.active ? getCardTargetMode(dragState.handCard.card) : null;
  const lowestAllyUid = useMemo(() => getLowestHpRatioUnit(allies)?.uid ?? null, [allies]);
  const enemyTurnApCap = useMemo(() => {
    const base = mode.difficulty === 'hard' ? 4 : 3;
    const order = turn === 1 ? enemies.filter((u) => u.config.skillId === 'keen_order').length : 0;
    return Math.min(MAX_AP, base + order);
  }, [mode.difficulty, turn, enemies]);

  // Renders each character inside its tabletop field slot
  const renderFieldSlot = (unit: BattleUnit | undefined, idx: number, side: 'player' | 'enemy') => {
    if (!unit || unit.hp <= 0) {
      return (
        <div
          key={`slot_${side}_${idx}`}
          className="flex-1 sm:flex-none min-w-0 h-full max-h-[168px] sm:max-h-none sm:aspect-[3/4.05] landscape-sm:aspect-[3/3.2] max-w-[148px] rounded-[8px] sm:rounded-[12px] border border-dashed border-[#6D7356]/55 bg-[#0C1412]/35 flex flex-col items-center justify-center text-[#5A6A63]"
        >
          {unit ? (
            <span className="text-[9px] sm:text-[10px] font-bold opacity-65 text-center px-0.5">戦闘不能</span>
          ) : null}
        </div>
      );
    }

    const col = CHARACTER_COLOR_MAP[unit.config.color];
    const glow = ROLE_GLOW[unit.config.role];
    const roleMeta = ROLE_META[unit.config.role];
    const isSelectedActor = phase === 'player' && side === 'player' && unit.uid === selectedActorUid;
    const isHit = hitUid === unit.uid;
    const hpPct = Math.max(0, Math.min(100, Math.round((unit.hp / unit.maxHp) * 100)));
    const unitFloats = floats.filter((f) => f.unitUid === unit.uid);
    const unitZone = unitZones[unit.uid];
    const unitHandCount = unitZone?.hand.length ?? 0;
    const unitDeckCount = unitZone?.deck.length ?? 0;
    const unitDiscardCount = unitZone?.discard.length ?? 0;

    // Dynamic drag-and-drop drop highlighting
    const isValidDropTarget =
      isDraggingActive &&
      ((dragTargetMode === 'enemy_single' && side === 'enemy') ||
        (dragTargetMode === 'self' && side === 'player' && unit.uid === dragState?.actorUid) ||
        (dragTargetMode === 'ally_lowest' && side === 'player' && unit.uid === lowestAllyUid) ||
        (dragTargetMode === 'ally_aoe' && side === 'player'));
    const isHoveredDropTarget =
      isValidDropTarget &&
      (dragTargetMode === 'ally_aoe' || dragTargetMode === 'ally_lowest' || dragTargetMode === 'self'
        ? dragState?.hoverZone === 'ally' || dragState?.hoverUnitUid === unit.uid
        : dragState?.hoverUnitUid === unit.uid);

    const frameBorderColor = isHoveredDropTarget
      ? side === 'enemy'
        ? '#FF6B5A'
        : '#6CE0D4'
      : isSelectedActor
      ? '#6CE0D4'
      : glow.border;

    return (
      <button
        key={unit.uid}
        type="button"
        data-drop-unit-uid={unit.uid}
        onClick={() => {
          if (side === 'player') {
            sound.select();
            setSelectedActorUid(unit.uid);
          }
        }}
        className={[
          'relative flex-1 sm:flex-none min-w-0 h-full max-h-[168px] sm:max-h-none sm:aspect-[3/4.05] landscape-sm:aspect-[3/3.2] max-w-[148px] rounded-[4px] border-[2px] p-[3px] sm:p-[5px] landscape-sm:p-[3px] flex flex-col justify-between text-left transition-all overflow-hidden',
          side === 'player' ? 'cursor-pointer' : 'cursor-default',
          isHoveredDropTarget
            ? side === 'enemy'
              ? 'ring-[3px] ring-[#FF6B5A] scale-[1.06] -translate-y-1 z-20'
              : 'ring-[3px] ring-[#6CE0D4] scale-[1.05] -translate-y-1 z-20'
            : isValidDropTarget
            ? side === 'enemy'
              ? 'ring-[2px] ring-[#FFE08A]'
              : 'ring-[2px] ring-[#7CF0E6]'
            : isSelectedActor
            ? 'ring-[2px] ring-[#6CE0D4] -translate-y-1.5'
            : side === 'player'
            ? 'hover:-translate-y-0.5 hover:brightness-110'
            : '',
          isHit ? 'scale-[0.95] brightness-125' : '',
        ].join(' ')}
        style={{
          borderColor: frameBorderColor,
          background: isSelectedActor
            ? `linear-gradient(160deg, rgba(23, 58, 61, 0.72) 0%, #0D1219 65%, #070A0F 100%)`
            : `linear-gradient(160deg, ${glow.bg} 0%, #0D1219 65%, #070A0F 100%)`,
          boxShadow: isHoveredDropTarget
            ? side === 'enemy'
              ? '0 0 22px rgba(255,107,90,0.65), inset 0 0 12px rgba(0,0,0,0.75)'
              : '0 0 22px rgba(108,224,212,0.65), inset 0 0 12px rgba(0,0,0,0.75)'
            : isSelectedActor
            ? '0 0 18px rgba(108,224,212,0.55), inset 0 0 12px rgba(108,224,212,0.18)'
            : `0 0 10px ${glow.border}40, inset 0 0 12px rgba(0,0,0,0.78)`,
        }}
        title={`${unit.config.name}（${SKILL_MAP[unit.config.skillId]?.name ?? ''}）· 手札 ${unitHandCount} / 山札 ${unitDeckCount} / 捨て札 ${unitDiscardCount}`}
      >
        {/* Top role pill, hand count badge & shield/buff */}
        <div className="flex items-center justify-between gap-0.5 leading-none min-w-0">
          <div className="flex items-center gap-0.5 min-w-0">
            <span
              className="text-[8px] sm:text-[9px] font-black px-1 sm:px-1.5 py-0.5 rounded-[2px] bg-black/80 border truncate"
              style={{ color: glow.text, borderColor: `${glow.border}AA` }}
            >
              {roleMeta.shortLabel}
            </span>
            <span
              className={[
                'hidden sm:inline-flex items-center gap-0.5 text-[9px] font-num font-black px-1 py-0.5 rounded-[2px] border tabular-nums',
                isSelectedActor
                  ? 'bg-[#173A3D] border-[#6CE0D4] text-[#E6FFFC]'
                  : 'bg-black/75 border-white/15 text-[#E8DFCE]',
              ].join(' ')}
              title={`手札 ${unitHandCount}枚`}
            >
              <Layers className="w-2 h-2" />
              {unitHandCount}
            </span>
          </div>
          <div className="flex items-center gap-0.5 font-num text-[9px] font-black">
            {unit.shield > 0 && (
              <span className="px-1 py-0.5 rounded-[2px] bg-[#16344A]/90 border border-[#72C2F0]/65 text-[#93D4FF]">
                盾{unit.shield}
              </span>
            )}
            {unit.atkBuff > 0 && (
              <span className="px-1 py-0.5 rounded-[2px] bg-[#453112]/90 border border-[#FFE07A]/65 text-[#FFE8A6]">
                +{unit.atkBuff}
              </span>
            )}
          </div>
        </div>

        {/* Circular dark emblem artwork window (matches CharacterCustomizeScreen) */}
        <div className="flex-1 min-h-0 my-[3px] landscape-sm:my-[1px] flex items-center justify-center relative overflow-hidden">
          <div
            className="w-[74%] landscape-sm:w-[58%] aspect-square rounded-full border flex items-center justify-center bg-black/45"
            style={{
              backgroundColor: `${col.softHex}26`,
              borderColor: isSelectedActor ? '#6CE0D4' : `${glow.border}99`,
              boxShadow: `inset 0 0 12px ${col.borderHex}44`,
            }}
          >
            <CardPictogram
              id={unit.config.icon}
              color={isSelectedActor ? '#F5FFF9' : col.borderHex}
              accent="#0D1117"
              className="w-[74%] h-[74%]"
            />
          </div>
          {isHoveredDropTarget && (
            <span
              className={[
                'absolute bottom-0.5 px-1.5 py-0.5 rounded-[2px] text-[8.5px] font-black leading-none shadow whitespace-nowrap border',
                side === 'enemy'
                  ? 'bg-[#82201A]/95 border-[#FF9E92] text-[#FFF4F0]'
                  : 'bg-[#173A3D]/95 border-[#6CE0D4] text-[#F4FFFD]',
              ].join(' ')}
            >
              {dragTargetMode === 'enemy_single'
                ? 'ドロップで攻撃'
                : dragTargetMode === 'ally_aoe'
                ? '全体に発動'
                : dragTargetMode === 'self'
                ? '自身に盾を付与'
                : '最低HPを回復'}
            </span>
          )}
          {!isHoveredDropTarget && isSelectedActor && (
            <span className="absolute bottom-0.5 px-1.5 py-0.5 rounded-[2px] text-[8px] font-black leading-none shadow bg-[#173A3D]/95 border border-[#6CE0D4]/80 text-[#E6FFFC]">
              選択中
            </span>
          )}
        </div>

        {/* Character Name & ATK/HP footer */}
        <div
          className={[
            'pt-[3px] border-t space-y-[3px]',
            isSelectedActor ? 'border-[#FFE88A]/80' : 'border-white/10',
          ].join(' ')}
        >
          <div
            className={[
              'text-[9px] sm:text-[11px] font-black truncate leading-none text-center drop-shadow-[0_1px_2px_rgba(0,0,0,1)]',
              isSelectedActor ? 'text-[#FFE88A]' : 'text-[#FFF5DD]',
            ].join(' ')}
          >
            {unit.config.name}
          </div>
          <div className="flex items-center justify-between font-num text-[8px] sm:text-[9px] font-black leading-none gap-0.5">
            <span className="inline-flex items-center gap-0.5 text-[#FF9E92] shrink-0">
              <Swords className="w-2 h-2 sm:w-2.5 sm:h-2.5" />
              {unit.atk + unit.atkBuff}
            </span>
            <span className="inline-flex items-center gap-0.5 text-[#F4EFE4] tabular-nums truncate">
              <Heart className="w-2 h-2 sm:w-2.5 sm:h-2.5 text-[#FF7868] shrink-0" />
              <span className="sm:hidden">{unit.hp}</span>
              <span className="hidden sm:inline">{unit.hp}/{unit.maxHp}</span>
            </span>
          </div>
          <div className="h-[5px] rounded-full bg-black/75 border border-white/10 overflow-hidden">
            <div
              className="h-full transition-all duration-200"
              style={{
                width: `${hpPct}%`,
                backgroundColor: side === 'player' ? '#54C268' : '#D94D43',
              }}
            />
          </div>
        </div>

        {/* Floating Damage/Heal/Shield Pop */}
        {unitFloats.map((fl) => (
          <div
            key={fl.id}
            className={[
              'pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 text-center font-num font-black text-[15px] drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)] animate-bounce z-20',
              fl.tone === 'damage'
                ? 'text-[#FF7868]'
                : fl.tone === 'heal'
                ? 'text-[#3DE07D]'
                : fl.tone === 'shield'
                ? 'text-[#66D8F0]'
                : 'text-[#FFD56B]',
            ].join(' ')}
          >
            {fl.text}
          </div>
        ))}
      </button>
    );
  };

  return (
    <div className="fixed inset-0 z-50 table-surface text-[#F4F1EA] flex flex-col overflow-hidden select-none">
      {/* ===== TOP BAR ===== */}
      <header className="pl-[max(0.625rem,env(safe-area-inset-left))] pr-[max(0.625rem,env(safe-area-inset-right))] sm:pl-[max(1.5rem,env(safe-area-inset-left))] sm:pr-[max(1.5rem,env(safe-area-inset-right))] pt-[max(0.625rem,env(safe-area-inset-top))] sm:pt-[max(0.75rem,env(safe-area-inset-top))] landscape-sm:pt-[max(0.25rem,env(safe-area-inset-top))] pb-1 landscape-sm:pb-0.5 flex items-start landscape-sm:items-center justify-between gap-2 shrink-0">
        {/* Far-Left: Menu button + Enemy Deck Stack + Enemy HP Pill */}
        <div className="flex items-start landscape-sm:items-center gap-2 sm:gap-3.5 min-w-0">
          <button
            type="button"
            onClick={() => {
              sound.select();
              setConfirmRetire(false);
              setShowMenu(true);
            }}
            className="w-11 h-11 landscape-sm:w-9 landscape-sm:h-9 rounded-[8px] border-[1.5px] border-[#C9A86A] bg-[#161A16]/90 hover:bg-[#232922] text-[#F2D7A0] flex items-center justify-center cursor-pointer shrink-0 shadow"
            title="メニュー"
            aria-label="メニュー"
          >
            <Menu className="w-5 h-5 landscape-sm:w-4 landscape-sm:h-4" />
          </button>

          {/* Enemy deck stack */}
          <div className="hidden sm:flex landscape-sm:hidden flex-col items-center shrink-0">
            <span className="text-[10px] font-bold text-[#DCD5C4] mb-1 whitespace-nowrap">
              相手山札計 {enemyStats.deck}
            </span>
            <div className="relative w-[56px] h-[74px] rounded-[7px] border-[1.5px] border-[#B85848] bg-gradient-to-b from-[#4B1A16] to-[#2B0E0C] flex items-center justify-center shadow-[3px_3px_0_rgba(32,12,10,0.9)]">
              <div className="w-5 h-5 rotate-45 border border-[#D89A8A]/75 flex items-center justify-center">
                <div className="w-2 h-2 bg-[#D89A8A]/55" />
              </div>
            </div>
          </div>

          {/* Enemy status pill */}
          <div className="flex items-center gap-2 px-3 landscape-sm:px-2.5 py-1.5 landscape-sm:py-1 rounded-[10px] border border-[#8E744C]/80 bg-[#1B1813]/88 shadow mt-1 sm:mt-4 landscape-sm:mt-0">
            <div className="w-7 h-7 landscape-sm:w-6 landscape-sm:h-6 rounded-[6px] bg-[#4A1C18] border border-[#B85848]/70 flex items-center justify-center shrink-0">
              <CardPictogram
                id={mode.icon}
                color="#F2CFC6"
                accent="#4A1C18"
                className="w-5 h-5 landscape-sm:w-4 landscape-sm:h-4"
              />
            </div>
            <div className="leading-tight landscape-sm:flex landscape-sm:items-center landscape-sm:gap-2">
              <div className="text-[10px] font-bold text-[#D9CEB8] whitespace-nowrap">
                {mode.name}
              </div>
              <div className="font-num text-[14px] sm:text-[16px] landscape-sm:text-[13px] font-black text-white flex items-center gap-1 tabular-nums">
                <Heart className="w-3.5 h-3.5 text-[#E85D4A] fill-[#E85D4A]" />
                {enemyTotalHp}
                <span className="text-[11px] text-[#B8AE9A]">/{enemyTotalMaxHp}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Top-Center: Enemy Hand Backs + Enemy AP */}
        <div className="hidden md:flex landscape-sm:hidden flex-col items-center shrink-0 pt-1">
          <div className="flex items-center justify-center h-[52px]">
            {Array.from({ length: Math.min(enemyStats.hand, 6) }).map((_, i) => (
              <div
                key={i}
                className="w-[36px] h-[50px] -mx-2 rounded-[5px] border border-[#B88652] bg-gradient-to-b from-[#3E2416] to-[#23140D] flex items-center justify-center shadow"
              >
                <div className="w-3.5 h-3.5 rotate-45 border border-[#D4A672]/70" />
              </div>
            ))}
          </div>
          <span className="font-num text-[11px] font-bold text-[#DCD5C4] mt-1 tabular-nums">
            相手AP {enemyApDisplay}/{enemyTurnApCap} · 手札計 {enemyStats.hand}
          </span>
        </div>

        {/* Compact landscape enemy resource summary */}
        <div className="hidden landscape-sm:flex items-center gap-2 font-num text-[10px] font-bold text-[#DCD5C4] tabular-nums">
          <span>相手AP {enemyApDisplay}/{enemyTurnApCap}</span>
          <span className="opacity-50">·</span>
          <span>手札 {enemyStats.hand}</span>
          <span className="opacity-50">·</span>
          <span>山札 {enemyStats.deck}</span>
          <span className="opacity-50">·</span>
          <span>捨 {enemyStats.discard}</span>
        </div>

        {/* Far-Right: Enemy Discard Pile + Battle Log Button */}
        <div className="flex items-start landscape-sm:items-center gap-2.5 sm:gap-3.5 shrink-0">
          <div className="hidden sm:flex landscape-sm:hidden flex-col items-center shrink-0">
            <span className="text-[10px] font-bold text-[#DCD5C4] mb-1 whitespace-nowrap">
              相手捨て札 {enemyStats.discard}
            </span>
            <div className="w-[56px] h-[74px] rounded-[7px] border border-dashed border-[#6D7356]/70 bg-[#0F1714]/45 flex flex-col items-center justify-center text-[#CFC8B6]">
              <span className="font-num text-[13px] font-black">{enemyStats.discard}</span>
              <span className="text-[9px] opacity-75">捨て札</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              sound.select();
              setShowLog((v) => !v);
            }}
            className="w-11 h-11 landscape-sm:w-9 landscape-sm:h-9 rounded-[8px] border-[1.5px] border-[#C9A86A] bg-[#161A16]/90 hover:bg-[#232922] text-[#F2D7A0] flex items-center justify-center cursor-pointer shrink-0 shadow"
            title="バトルログ"
            aria-label="バトルログ"
          >
            <ScrollText className="w-5 h-5 landscape-sm:w-4 landscape-sm:h-4" />
          </button>
        </div>
      </header>

      {/* ===== CENTER TABLETOP ARENA (5 Enemy Slots / Divider + Turn Pill / 5 Ally Slots) ===== */}
      <main className="flex-1 min-h-0 flex flex-col justify-center gap-2 sm:gap-3.5 landscape-sm:gap-1 pl-[max(0.5rem,env(safe-area-inset-left))] pr-[max(0.5rem,env(safe-area-inset-right))] sm:pl-[max(2rem,env(safe-area-inset-left))] sm:pr-[max(2rem,env(safe-area-inset-right))] py-1 landscape-sm:py-0.5">
        {/* Enemy 5 Slots */}
        <div
          data-drop-zone="enemy"
          className={[
            'flex-1 min-h-[108px] landscape-sm:min-h-[76px] max-h-[210px] flex items-center justify-center gap-1 sm:gap-2.5 md:gap-4 landscape-sm:gap-2.5 rounded-[12px] sm:rounded-[16px] transition-colors px-1 sm:px-2 py-1 landscape-sm:py-0.5',
            isDraggingActive && dragTargetMode === 'enemy_single'
              ? 'bg-[#C2412D]/10 ring-1 ring-dashed ring-[#F6C85F]/55'
              : '',
          ].join(' ')}
        >
          {Array.from({ length: 5 }).map((_, i) => renderFieldSlot(enemies[i], i, 'enemy'))}
        </div>

        {/* Center Horizontal Divider + Non-overlapping Banner & Turn Pill */}
        <div className="relative min-h-[26px] landscape-sm:min-h-[20px] shrink-0 flex items-center justify-between gap-2">
          <div className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 h-[1px] bg-[#6F7356]/45" />
          <div className="relative z-10 min-w-0 flex-1 flex items-center justify-start sm:justify-center">
            {isDraggingActive ? (
              <div className="px-2.5 py-0.5 rounded-full border border-[#52DFCE] bg-[#0D2120]/95 text-[10px] sm:text-[11px] font-black text-[#A8FBF0] truncate max-w-full shadow">
                {dragTargetMode === 'enemy_single'
                  ? '相手のカードにドロップ'
                  : dragTargetMode === 'ally_aoe'
                  ? '味方エリアで全体発動'
                  : dragTargetMode === 'self'
                  ? '味方エリアで自身に盾'
                  : '味方エリアで最低HP回復'}
              </div>
            ) : (
              actionBanner && (
                <div className="px-2.5 py-0.5 rounded-full border border-[#C9A86A]/75 bg-[#121916]/92 text-[10px] sm:text-[11px] font-black text-[#FFE8A6] truncate max-w-full shadow">
                  {actionBanner}
                </div>
              )
            )}
          </div>
          <div
            className={[
              'relative z-10 shrink-0 px-2.5 sm:px-3 py-1 landscape-sm:py-0.5 rounded-full border-[1.5px] font-black text-[10px] sm:text-[11px] tracking-wide whitespace-nowrap shadow',
              phase === 'player'
                ? 'border-[#C9A86A] bg-[#1F1C14]/95 text-[#FFE08A]'
                : phase === 'enemy'
                ? 'border-[#E0685A] bg-[#2D1412]/95 text-[#FFC4BC]'
                : 'border-[#FFE08A] bg-[#2D220E]/95 text-[#FFF2C4]',
            ].join(' ')}
          >
            {phase === 'player'
              ? `あなた · T${turn}`
              : phase === 'enemy'
              ? `相手 · T${turn}`
              : phase === 'victory'
              ? `勝利 · T${turn}`
              : `敗北 · T${turn}`}
          </div>
        </div>

        {/* Ally 5 Slots */}
        <div
          data-drop-zone="ally"
          className={[
            'relative flex-1 min-h-[108px] landscape-sm:min-h-[76px] max-h-[210px] flex items-center justify-center gap-1 sm:gap-2.5 md:gap-4 landscape-sm:gap-2.5 rounded-[12px] sm:rounded-[16px] transition-colors px-1 sm:px-2 py-1 landscape-sm:py-0.5',
            isDraggingActive &&
            (dragTargetMode === 'ally_aoe' || dragTargetMode === 'ally_lowest' || dragTargetMode === 'self')
              ? dragState?.hoverZone === 'ally'
                ? 'bg-[#2CC4B0]/18 ring-2 ring-dashed ring-[#5CEBD7]'
                : 'bg-[#2CC4B0]/10 ring-1 ring-dashed ring-[#6EE7B7]/55'
              : '',
          ].join(' ')}
        >
          {Array.from({ length: 5 }).map((_, i) => renderFieldSlot(allies[i], i, 'player'))}
          {isDraggingActive && dragTargetMode === 'ally_aoe' && dragState?.hoverZone === 'ally' && (
            <div className="pointer-events-none absolute -top-3 left-1/2 -translate-x-1/2 z-20 px-3 py-0.5 rounded-full bg-[#1D6F72] border border-[#7CF0E6] text-[10px] font-black text-[#F4F1EA] shadow whitespace-nowrap">
              ドロップで味方全体に発動
            </div>
          )}
        </div>
      </main>

      {/* ===== LOWER ACTION STRIP ===== */}
      <div className="border-t border-[#6F7356]/40 pl-[max(0.625rem,env(safe-area-inset-left))] pr-[max(0.625rem,env(safe-area-inset-right))] sm:pl-[max(1.5rem,env(safe-area-inset-left))] sm:pr-[max(1.5rem,env(safe-area-inset-right))] pt-2 landscape-sm:pt-1 pb-1 landscape-sm:pb-0.5 flex items-center justify-between gap-2 shrink-0">
        {/* Left: Selected character & hand hint */}
        <div className="hidden lg:flex items-center gap-2 min-w-[240px] text-[11px] font-bold text-[#CFC8B6] truncate">
          <Sparkles className="w-3.5 h-3.5 text-[#E0BA74] shrink-0" />
          <span className="truncate">
            {activeActor
              ? `${activeActor.config.name}の手札（${SKILL_MAP[activeActor.config.skillId]?.name ?? ''}）`
              : 'キャラクターを選択'}
          </span>
        </div>

        {/* Center AP + Player HP Pill */}
        <div className="flex items-center gap-2.5 sm:gap-4 mx-auto">
          <div className="flex items-center gap-1.5 leading-tight">
            <span className="text-[10px] font-bold text-[#CFC8B6]">AP</span>
            <span className="font-num text-[18px] sm:text-[20px] landscape-sm:text-[16px] font-black text-white tabular-nums">
              {ap}
              <span className="text-[12px] text-[#9FA9A3]">/{MAX_AP}</span>
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 landscape-sm:py-0.5 rounded-[10px] border border-[#C9A86A]/85 bg-[#1B1813]/90 shadow">
            <div className="w-6 h-6 sm:w-7 sm:h-7 landscape-sm:w-5 landscape-sm:h-5 rounded-[6px] bg-[#2C2418] border border-[#C9A86A]/65 flex items-center justify-center shrink-0">
              <CardPictogram
                id={activeActor?.config.icon ?? 'mon_wolf'}
                color="#FFE08A"
                accent="#2C2418"
                className="w-4 h-4 sm:w-5 sm:h-5 landscape-sm:w-3.5 landscape-sm:h-3.5"
              />
            </div>
            <div className="font-num text-[14px] sm:text-[17px] landscape-sm:text-[13px] font-black text-white flex items-center gap-1 tabular-nums">
              <Heart className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#E0B04E] fill-[#E0B04E]" />
              {playerTotalHp}
              <span className="hidden sm:inline text-[11px] text-[#B8AE9A]">/{playerTotalMaxHp}</span>
            </div>
          </div>
        </div>

        {/* Right: Selected Unit Deck/Discard count + End Turn button */}
        <div className="flex items-center gap-2.5 sm:gap-3.5 justify-end min-w-0 lg:min-w-[260px]">
          <span className="hidden sm:inline font-num text-[11px] landscape-sm:text-[10px] font-bold text-[#DCD5C4] whitespace-nowrap tabular-nums">
            {activeActor ? `${activeActor.config.name}: ` : ''}山札 {activeDeckCount} · 捨て札 {activeDiscardCount}
          </span>
          <button
            type="button"
            disabled={phase !== 'player' || isMenuOpen}
            onClick={handleEndTurn}
            className="inline-flex items-center gap-1.5 min-h-[42px] landscape-sm:min-h-[34px] px-3.5 sm:px-5 landscape-sm:px-3.5 py-2 landscape-sm:py-1 rounded-[8px] border border-[#D4B172] bg-[#F4F1EA] hover:bg-white disabled:opacity-45 text-[#1A2124] font-black text-[12px] sm:text-[13px] landscape-sm:text-[11px] shadow cursor-pointer whitespace-nowrap transition-colors"
          >
            <span>{phase === 'enemy' ? '相手行動中…' : 'ターン終了'}</span>
            {phase === 'player' && <ArrowRight className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* ===== BOTTOM HAND ZONE (Selected Character's Own Discard / Fan Hand / Deck) ===== */}
      <footer className="relative z-20 pl-[max(0.5rem,env(safe-area-inset-left))] pr-[max(0.5rem,env(safe-area-inset-right))] sm:pl-[max(1.5rem,env(safe-area-inset-left))] sm:pr-[max(1.5rem,env(safe-area-inset-right))] pt-1.5 landscape-sm:pt-0.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] sm:pb-[max(0.875rem,env(safe-area-inset-bottom))] landscape-sm:pb-[max(0.25rem,env(safe-area-inset-bottom))] flex items-end justify-between gap-2 sm:gap-4 shrink-0 h-[146px] sm:h-[176px] landscape-sm:h-[88px] overflow-visible">
        {/* Far-Left: Selected Character Discard Pile */}
        <div className="hidden sm:flex landscape-sm:hidden flex-col items-center shrink-0">
          <div className="w-[68px] h-[94px] rounded-[9px] border border-dashed border-[#6D7356]/75 bg-[#0F1714]/45 flex flex-col items-center justify-center text-[#CFC8B6]">
            <span className="text-[10px] font-bold opacity-80">捨て札</span>
            <span className="font-num text-[18px] font-black leading-tight">{activeDiscardCount}</span>
          </div>
          <span className="text-[10px] font-bold text-[#DCD5C4] mt-1 tabular-nums">
            捨て札 {activeDiscardCount}
          </span>
        </div>

        {/* Center: Selected Character's Gentle Fan-Shaped Hand of Parchment Skill Cards */}
        <div className="flex-1 min-w-0 h-full flex flex-col items-center justify-end gap-1 landscape-sm:gap-0 overflow-visible">
          <div className="landscape-sm:hidden text-[10px] font-bold text-[#C9C2B0]/90 leading-none truncate max-w-full px-1">
            {activeActor ? (
              <>
                <span className="sm:hidden">{activeActor.config.name}（{activeHand.length}/{MAX_HAND_PER_UNIT}）· ドラッグ使用 / タップ詳細</span>
                <span className="hidden sm:inline">{activeActor.config.name}の手札（{activeHand.length}/${MAX_HAND_PER_UNIT} · コスト順） · ドラッグで使用 / タップ・0.5秒ホバーで詳細</span>
              </>
            ) : (
              '味方キャラクターを選択してください'
            )}
          </div>
          <div className="w-full flex-1 min-h-0 flex items-end justify-center overflow-visible pb-1 landscape-sm:pb-0.5 px-1">
            {activeHand.length === 0 ? (
              <div className="h-[104px] sm:h-[112px] landscape-sm:h-[68px] flex items-center justify-center px-4 sm:px-6 rounded-[10px] border border-dashed border-[#6D7356]/60 bg-[#0F1714]/35 text-[11px] sm:text-[12px] font-bold text-[#CFC8B6] text-center">
                {activeActor
                  ? `${activeActor.config.name}の手札がありません。別の味方を選ぶか「ターン終了」で引きます。`
                  : '手札がありません。'}
              </div>
            ) : (
              activeHand.map((hc, idx) => {
                const { card } = hc;
                const meta = ROLE_GLOW[card.role];
                const affordable = phase === 'player' && card.cost <= ap && !isMenuOpen;
                const isBeingDragged = dragState?.active && dragState.handCard.uid === hc.uid;
                const isInspected = cardDetail.preview?.sourceKey === hc.uid;
                const isHovered = hoveredHandUid === hc.uid || isInspected;

                const count = activeHand.length;
                const offset = idx - (count - 1) / 2;
                const anglePerCard = count <= 1 ? 0 : Math.min(4.0, 20 / (count - 1));
                const rotateDeg = offset * anglePerCard;
                const arcY = offset * offset * (count >= 6 ? 2.2 : 3.0);

                const overlapClass =
                  idx === 0
                    ? ''
                    : count >= 7
                    ? '-ml-9 sm:-ml-6'
                    : count === 6
                    ? '-ml-8 sm:-ml-5'
                    : count === 5
                    ? '-ml-6 sm:-ml-3'
                    : count === 4
                    ? '-ml-3 sm:-ml-1'
                    : 'ml-1 sm:ml-2.5';

                const wrapperTransform = `translateY(${arcY}px) rotate(${rotateDeg}deg)`;
                const cardTransform = isBeingDragged
                  ? 'scale(0.95)'
                  : isHovered
                  ? `translateY(${-18 - arcY}px) rotate(${-rotateDeg}deg) scale(1.07)`
                  : 'translateY(0px) rotate(0deg) scale(1)';

                const borderColor = isHovered
                  ? '#7CF0E6'
                  : affordable
                  ? meta.border
                  : '#5A554B';

                return (
                  <div
                    key={hc.uid}
                    style={{
                      transform: wrapperTransform,
                      transformOrigin: '50% 100%',
                      zIndex: isHovered ? 40 : 10 + idx,
                    }}
                    className={['relative shrink-0 overflow-visible', overlapClass].join(' ')}
                    onMouseEnter={(e) => {
                      if (dragRef.current?.active) return;
                      setHoveredHandUid(hc.uid);
                      const targetBtn = e.currentTarget.querySelector('button') as HTMLElement | null;
                      cardDetail.startHoverTimer(
                        card,
                        targetBtn ?? e.currentTarget,
                        hc.uid,
                        activeActorStats,
                      );
                    }}
                    onMouseLeave={() => {
                      setHoveredHandUid((curr) => (curr === hc.uid ? null : curr));
                      cardDetail.cancelTimer();
                      if (cardDetail.preview?.mode === 'hover') cardDetail.hideDetail();
                    }}
                  >
                    <button
                      type="button"
                      data-card-detail-trigger="true"
                      style={{
                        touchAction: 'none',
                        transform: cardTransform,
                        transformOrigin: '50% 100%',
                        borderColor,
                        background: `linear-gradient(160deg, ${meta.bg} 0%, #0D1219 65%, #070A0F 100%)`,
                        boxShadow: isHovered
                          ? '0 10px 24px rgba(0,0,0,0.75), 0 0 18px rgba(108,224,212,0.68), inset 0 0 12px rgba(108,224,212,0.22)'
                          : affordable
                          ? `0 6px 14px rgba(0,0,0,0.62), 0 0 12px ${meta.border}55, inset 0 0 12px rgba(0,0,0,0.75)`
                          : '0 4px 10px rgba(0,0,0,0.55), inset 0 0 12px rgba(0,0,0,0.8)',
                      }}
                      onPointerDown={(e) => {
                        if (e.button !== 0 && e.pointerType === 'mouse') return;
                        if (!activeActor || isMenuOpen) return;
                        cardDetail.cancelTimer();
                        dragSourceElRef.current = e.currentTarget;
                        dragAffordWarnedRef.current = false;
                        if (phase !== 'player') {
                          // Still allow tap-to-inspect during enemy turn
                          cardDetail.showPinned(
                            card,
                            e.currentTarget,
                            hc.uid,
                            activeActorStats,
                          );
                          return;
                        }
                        const nextDrag: CardDragState = {
                          handCard: hc,
                          actorUid: activeActor.uid,
                          startX: e.clientX,
                          startY: e.clientY,
                          currentX: e.clientX,
                          currentY: e.clientY,
                          active: false,
                          hoverUnitUid: null,
                          hoverZone: null,
                        };
                        dragRef.current = nextDrag;
                        setDragState(nextDrag);
                      }}
                      aria-disabled={!affordable}
                      className={[
                        'group w-[78px] sm:w-[106px] md:w-[112px] landscape-sm:w-[96px] h-[110px] sm:h-[128px] landscape-sm:h-[78px] shrink-0 rounded-[4px] border-[2px] p-[4px] sm:p-[5px] landscape-sm:p-[3px] flex flex-col justify-between text-left transition-all duration-150 ease-out overflow-hidden select-none',
                        isBeingDragged ? 'opacity-30' : '',
                        affordable
                          ? 'hover:brightness-115 cursor-grab active:cursor-grabbing'
                          : 'opacity-55 cursor-pointer',
                      ].join(' ')}
                    >
                      {/* Top Cost / Rarity / Tag Bar (matches CharacterCustomizeScreen) */}
                      <div className="flex items-center justify-between gap-1 leading-none">
                        <span
                          className="font-num text-[10px] font-black px-1.5 py-[2px] rounded-[2px] bg-black/80 border"
                          style={{ color: '#FFE8A6', borderColor: `${meta.border}AA` }}
                        >
                          {card.cost}
                        </span>
                        <div className="flex items-center gap-1 min-w-0">
                          <span
                            className="font-num text-[9px] font-black shrink-0"
                            style={{ color: RARITY_COLOR[card.rarity] }}
                          >
                            {card.rarity}
                          </span>
                          <span className="hidden sm:inline text-[8.5px] font-bold text-[#F5E8CE] truncate">
                            {card.tag}
                          </span>
                        </div>
                      </div>

                      {/* Center Circular Emblem Window */}
                      <div className="flex-1 min-h-0 flex items-center justify-center pointer-events-none">
                        <div
                          className="w-[42px] h-[42px] sm:w-[46px] sm:h-[46px] landscape-sm:w-[24px] landscape-sm:h-[24px] rounded-full border flex items-center justify-center bg-black/45 group-hover:scale-105 transition-transform"
                          style={{ borderColor: `${meta.border}99` }}
                        >
                          <CardPictogram
                            id={card.icon}
                            color={meta.text}
                            accent="#0D1117"
                            className="w-[70%] h-[70%]"
                          />
                        </div>
                      </div>

                      {/* Title & Short Value Footer */}
                      <div className="border-t border-white/10 pt-[3px] landscape-sm:pt-[1px] text-center space-y-[2px] landscape-sm:space-y-0 pointer-events-none">
                        <div className="text-[9.5px] sm:text-[10.5px] landscape-sm:text-[9px] font-black text-[#FFF5DD] truncate leading-tight drop-shadow-[0_1px_2px_rgba(0,0,0,1)]">
                          {card.name}
                        </div>
                        <div className="flex items-center justify-center gap-0.5 font-num text-[8.5px] sm:text-[9px] landscape-sm:text-[8px] font-black text-[#FFE08A] leading-none tabular-nums">
                          {card.role === 'defender' ? (
                            <Shield className="w-2.5 h-2.5 shrink-0" style={{ color: meta.text }} />
                          ) : card.role === 'supporter' && card.id !== 'sc_cheer' ? (
                            <Heart className="w-2.5 h-2.5 shrink-0" style={{ color: meta.text }} />
                          ) : (
                            <Swords className="w-2.5 h-2.5 shrink-0" style={{ color: meta.text }} />
                          )}
                          <span className="truncate">
                            {(() => {
                              const disp = getCardDisplayRange(card, activeActorStats);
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
                          </span>
                        </div>
                      </div>
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Far-Right: Selected Character Deck Pile */}
        <div className="hidden sm:flex landscape-sm:hidden flex-col items-center shrink-0">
          <div className="relative w-[68px] h-[94px] rounded-[9px] border-[2px] border-[#C9A86A] bg-gradient-to-b from-[#3A281A] to-[#1E140C] flex flex-col items-center justify-center gap-1 shadow-[4px_4px_0_rgba(20,14,10,0.92)]">
            <div className="w-7 h-7 rotate-45 border border-[#C9A86A]/85 flex items-center justify-center">
              <div className="w-2.5 h-2.5 bg-[#C9A86A]/70" />
            </div>
            <span className="font-num text-[14px] font-black text-[#F4F1EA] mt-1 tabular-nums">
              {activeDeckCount}
            </span>
          </div>
          <span className="text-[10px] font-bold text-[#DCD5C4] mt-1 tabular-nums">
            山札 {activeDeckCount}
          </span>
        </div>
      </footer>

      {/* ===== Active Drag Floating Card & Targeting Arrow Overlay ===== */}
      {isDraggingActive && dragState && (() => {
        const card = dragState.handCard.card;
        const meta = ROLE_GLOW[card.role];
        const hasValidTarget =
          dragTargetMode === 'enemy_single'
            ? Boolean(dragState.hoverUnitUid)
            : dragTargetMode === 'ally_aoe'
            ? dragState.hoverZone === 'ally' || Boolean(dragState.hoverUnitUid)
            : Boolean(dragState.hoverUnitUid) || dragState.hoverZone === 'ally';
        const arrowColor =
          dragTargetMode === 'enemy_single'
            ? hasValidTarget
              ? '#FF7868'
              : '#F6C85F'
            : hasValidTarget
            ? '#5CEBD7'
            : '#9ADBC8';
        return (
          <div className="pointer-events-none fixed inset-0 z-[80]">
            {/* Curved SVG Targeting Line */}
            <svg className="absolute inset-0 w-full h-full">
              <defs>
                <marker
                  id="picto-drag-arrow"
                  markerWidth="10"
                  markerHeight="10"
                  refX="6"
                  refY="3.5"
                  orient="auto"
                >
                  <polygon points="0 0, 7 3.5, 0 7" fill={arrowColor} />
                </marker>
              </defs>
              <path
                d={`M ${dragState.startX} ${dragState.startY} Q ${
                  (dragState.startX + dragState.currentX) / 2
                } ${Math.min(dragState.startY, dragState.currentY) - 60} ${
                  dragState.currentX
                } ${dragState.currentY}`}
                fill="none"
                stroke={arrowColor}
                strokeWidth="3.5"
                strokeDasharray="8 6"
                strokeLinecap="round"
                markerEnd="url(#picto-drag-arrow)"
                opacity="0.92"
              />
            </svg>

            {/* Floating Mini Card Preview following pointer (matches CharacterCustomizeScreen) */}
            <div
              className="absolute w-[108px] h-[128px] rounded-[4px] border-[2px] p-[5px] flex flex-col justify-between overflow-hidden"
              style={{
                left: dragState.currentX - 54,
                top: dragState.currentY - 138,
                borderColor: arrowColor,
                background: `linear-gradient(160deg, ${meta.bg} 0%, #0D1219 65%, #070A0F 100%)`,
                boxShadow: `0 18px 36px rgba(0,0,0,0.78), 0 0 18px ${arrowColor}88, inset 0 0 12px rgba(0,0,0,0.75)`,
                transform: 'rotate(-4deg) scale(1.04)',
              }}
            >
              <div className="flex items-center justify-between gap-1 leading-none">
                <span
                  className="font-num text-[10px] font-black px-1.5 py-[2px] rounded-[2px] bg-black/80 border"
                  style={{ color: '#FFE8A6', borderColor: `${meta.border}AA` }}
                >
                  {card.cost}
                </span>
                <div className="flex items-center gap-1 min-w-0">
                  <span
                    className="font-num text-[9px] font-black shrink-0"
                    style={{ color: RARITY_COLOR[card.rarity] }}
                  >
                    {card.rarity}
                  </span>
                  <span className="text-[8.5px] font-bold text-[#F5E8CE] truncate">
                    {card.tag}
                  </span>
                </div>
              </div>
              <div className="flex-1 min-h-0 flex items-center justify-center">
                <div
                  className="w-[46px] h-[46px] rounded-full border flex items-center justify-center bg-black/45"
                  style={{ borderColor: `${meta.border}99` }}
                >
                  <CardPictogram
                    id={card.icon}
                    color={meta.text}
                    accent="#0D1117"
                    className="w-[70%] h-[70%]"
                  />
                </div>
              </div>
              <div className="border-t border-white/10 pt-[3px] text-center space-y-[2px]">
                <div className="text-[10.5px] font-black text-[#FFF5DD] truncate leading-tight drop-shadow-[0_1px_2px_rgba(0,0,0,1)]">
                  {card.name}
                </div>
                <div className="font-num text-[9px] font-black text-[#FFE08A] leading-none tabular-nums">
                  {(() => {
                    const hoveredEnemy =
                      dragTargetMode === 'enemy_single' && dragState.hoverUnitUid
                        ? enemies.find((u) => u.uid === dragState.hoverUnitUid)
                        : undefined;
                    const dragTargetStats: CardTargetStats | undefined = hoveredEnemy
                      ? {
                          def: hoveredEnemy.def,
                          resolveActive:
                            hoveredEnemy.config.skillId === 'stone_resolve' &&
                            hoveredEnemy.hp <= hoveredEnemy.maxHp * 0.5,
                        }
                      : undefined;
                    const disp = getCardDisplayRange(card, activeActorStats, dragTargetStats);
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
              </div>
            </div>
          </div>
        );
      })()}

      {/* ===== Collapsible Battle Log Drawer (underlined inspectable card names!) ===== */}
      {showLog && (
        <div className="fixed right-4 top-[62px] bottom-[184px] w-[290px] z-30 rounded-[8px] border-[1.5px] border-[#C9A86A] bg-[#141E1A]/96 shadow-[0_14px_34px_rgba(0,0,0,0.75)] flex flex-col">
          <div className="px-3 py-2 border-b border-[#6F7356]/40 flex items-center justify-between">
            <div>
              <div className="text-[12px] font-black text-[#FFE08A]">対戦ログ</div>
              <div className="text-[9px] font-bold text-[#9EB0A6]">
                下線のカード名はタップ／0.5秒ホバーで詳細
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowLog(false)}
              className="text-[#DCD5C4] hover:text-white cursor-pointer"
              aria-label="閉じる"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5 text-[11px] leading-snug">
            {logs.map((item) => {
              const logCard = item.cardId ? SKILL_CARD_MAP[item.cardId] : undefined;
              return (
                <div
                  key={item.id}
                  className={[
                    'px-2 py-1.5 rounded-[4px] border-l-2 bg-[#0E1613]/85',
                    item.side === 'player'
                      ? 'border-[#52DFCE] text-[#E6FBF8]'
                      : item.side === 'enemy'
                      ? 'border-[#E0685A] text-[#FFE0DC]'
                      : 'border-[#E0BA74] text-[#F9EBC4]',
                  ].join(' ')}
                >
                  <span className="font-num text-[9px] text-[#9EB0A6] mr-1.5">T{item.turn}</span>
                  {logCard ? (
                    <>
                      <span>{item.textBefore ?? ''}「</span>
                      <button
                        type="button"
                        {...cardDetail.getBindProps(logCard, {
                          sourceKey: `log_${item.id}`,
                          stopPropagation: true,
                        })}
                        className={[
                          'inline underline decoration-[1.5px] underline-offset-[3px] font-black cursor-pointer hover:text-white transition-colors',
                          item.side === 'enemy' ? 'text-[#FFC0B5] decoration-[#FFC0B5]' : 'text-[#FFE08A] decoration-[#FFE08A]',
                        ].join(' ')}
                      >
                        {logCard.name}
                      </button>
                      <span>」{item.textAfter ?? ''}</span>
                    </>
                  ) : (
                    item.text
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ===== Pause / Menu Modal ===== */}
      {showMenu && !showSettings && (
        <div
          onClick={() => {
            setShowMenu(false);
            setConfirmRetire(false);
          }}
          className="fixed inset-0 z-50 bg-black/62 flex items-center justify-center p-4"
        >
          <ParchmentModalFrame
            maxWidthClass="max-w-[360px]"
            onClose={() => {
              setShowMenu(false);
              setConfirmRetire(false);
            }}
            title={confirmRetire ? 'リタイア確認' : '対戦メニュー'}
          >
            {!confirmRetire ? (
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => {
                    sound.select();
                    setShowMenu(false);
                    setConfirmRetire(false);
                  }}
                  style={PARCHMENT_BTN_STYLE}
                  className="w-full py-2.5 rounded-[4px] border-[2px] border-[#261E16] text-[#1A1410] font-black text-[13px] cursor-pointer"
                >
                  対戦を続ける
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sound.select();
                    setShowMenu(false);
                    setConfirmRetire(false);
                    setShowSettings(true);
                  }}
                  className="w-full py-2.5 rounded-[4px] border border-[#8E6939] bg-[#F4EAD2] hover:bg-[#EFE1BE] text-[#3A2814] font-black text-[13px] cursor-pointer"
                >
                  設定
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sound.select();
                    setConfirmRetire(true);
                  }}
                  className="w-full py-2.5 rounded-[4px] border border-[#8D2818]/60 bg-[#F4DFDA] hover:bg-[#EED0C8] text-[#7D2114] font-black text-[13px] cursor-pointer"
                >
                  リタイア
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className={`${PARCHMENT_INSET_CLASS} px-3.5 py-4 text-center space-y-1.5`}>
                  <p className="text-[14px] font-black text-[#1A1410]">
                    本当にリタイアしますか？
                  </p>
                  <p className="text-[11px] font-medium text-[#4A3B2B]">
                    敗北として記録され、ホーム画面へ戻ります。
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      sound.select();
                      setConfirmRetire(false);
                    }}
                    style={PARCHMENT_BTN_STYLE}
                    className="py-2.5 rounded-[4px] border-[2px] border-[#261E16] text-[#1A1410] font-black text-[13px] cursor-pointer"
                  >
                    キャンセル
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      sound.select();
                      clearTimers();
                      setShowMenu(false);
                      setConfirmRetire(false);
                      if (!resultRecordedRef.current) {
                        resultRecordedRef.current = true;
                        sound.defeat();
                        onMatchComplete('defeat', turnRef.current);
                      }
                      retiredRef.current = true;
                      setShowDefeatSeq(true);
                    }}
                    className="py-2.5 rounded-[4px] border border-[#8D2818] bg-[#C2412D] hover:bg-[#AA3624] text-[#FFF4F0] font-black text-[13px] cursor-pointer"
                  >
                    リタイアする
                  </button>
                </div>
              </div>
            )}
          </ParchmentModalFrame>
        </div>
      )}

      {/* ===== Settings Overlay ===== */}
      {showSettings && (
        <SettingsOverlay
          mode="battle"
          initialView="preferences"
          difficulty={difficulty}
          tempo={tempo}
          muted={muted}
          stats={stats}
          onSelectDifficulty={onSelectDifficulty}
          onSelectTempo={onSelectTempo}
          onToggleMute={onToggleMute}
          onReturnTitle={() => {
            setShowSettings(false);
            setShowMenu(true);
            setConfirmRetire(true);
          }}
          onClose={() => {
            setShowSettings(false);
            setShowMenu(true);
          }}
          onUiClick={() => sound.select()}
        />
      )}

      {/* ===== Card Detail Tap / 0.5s Hover Popover ===== */}
      <SkillCardDetailPopover preview={cardDetail.preview} onClose={cardDetail.hideDetail} />

      {/* ===== Victory Cinematic Emblem Overlay -> Blackout -> Loading -> Victory Result ===== */}
      {showVictorySeq && (
        <VictoryEmblemOverlay
          onComplete={() => {
            if (onVictoryToHome) {
              const snapshotStats: BattleMatchStats = {
                ...matchStatsRef.current,
                unitStats: matchStatsRef.current.unitStats.map((s) => {
                  const unit = alliesRef.current.find((u) => u.uid === s.uid);
                  return {
                    ...s,
                    hpRemaining: unit ? unit.hp : 0,
                  };
                }),
              };
              onVictoryToHome({
                turns: turnRef.current,
                matchStats: snapshotStats,
              });
            } else {
              onExit();
            }
          }}
        />
      )}

      {/* ===== Defeat / Retire Cinematic Emblem Overlay -> Blackout -> Loading -> Defeat Result ===== */}
      {showDefeatSeq && (
        <DefeatEmblemOverlay
          onComplete={() => {
            if (onDefeatToHome) {
              const snapshotStats: BattleMatchStats = {
                ...matchStatsRef.current,
                unitStats: matchStatsRef.current.unitStats.map((s) => {
                  const unit = alliesRef.current.find((u) => u.uid === s.uid);
                  return {
                    ...s,
                    hpRemaining: unit ? unit.hp : 0,
                  };
                }),
              };
              onDefeatToHome({
                turns: turnRef.current,
                isRetire: retiredRef.current,
                matchStats: snapshotStats,
              });
            } else {
              onExit();
            }
          }}
        />
      )}
    </div>
  );
};
