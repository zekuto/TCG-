import crypto from 'crypto';
import fs from 'fs';
import http from 'http';
import path from 'path';
import express from 'express';
import { WebSocket, WebSocketServer } from 'ws';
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
  THRUST_DEF_RATIO,
  type SkillCardDef,
} from './src/game/skillCards.ts';
import type { CharacterColorId, CharacterConfig, CharacterRole } from './src/game/characters.ts';
import type {
  PvpBattleLog,
  PvpClientMessage,
  PvpClientState,
  PvpFloatEvent,
  PvpHandCard,
  PvpOpponentZoneSnapshot,
  PvpOwnZoneSnapshot,
  PvpRoomSummary,
  PvpSeat,
  PvpServerMessage,
  PvpUnit,
} from './src/game/pvpProtocol.ts';
import type { BattleMatchStats, UnitMatchStat } from './src/components/DefeatResultScreen.tsx';

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const MAX_AP = 6;
const TURN_AP = 4;
const STARTING_HAND_PER_UNIT = 4;
const MAX_HAND_PER_UNIT = 7;
const DRAW_PER_TURN = 1;
const MAX_ROOMS = 200;
const TURN_DURATION_MS = 90_000;
const DISCONNECT_GRACE_MS = 20_000;
const HEARTBEAT_INTERVAL_MS = 20_000;

const VALID_ROLES = new Set<CharacterRole>(['attacker', 'defender', 'supporter', 'tactician']);
const VALID_COLORS = new Set<CharacterColorId>([
  'crimson',
  'amber',
  'emerald',
  'azure',
  'violet',
  'slate',
]);
const ALLOWED_ICONS = new Set<string>([
  'mon_wolf',
  'mon_golem',
  'mon_deer',
  'mon_owl',
  'mon_boar',
  'mon_turtle',
  'mon_sun',
  'mon_bird',
  'mon_bear',
  'mon_fox',
  'mon_dragon',
  'mon_crystal',
  'mon_slime',
]);

interface ServerZone {
  pool: SkillCardDef[];
  deck: SkillCardDef[];
  hand: PvpHandCard[];
  discard: SkillCardDef[];
}

interface PlayerSlot {
  clientId: string;
  ws: WebSocket;
  displayName: string;
  squad: CharacterConfig[];
  resumeToken: string;
  connected: boolean;
  disconnectTimer: NodeJS.Timeout | null;
}

function tokensEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a, 'utf8');
  const bb = Buffer.from(b, 'utf8');
  if (ab.length !== bb.length) return false;
  return crypto.timingSafeEqual(ab, bb);
}

function clearSlotDisconnectTimer(slot: PlayerSlot | null | undefined): void {
  if (slot?.disconnectTimer) {
    clearTimeout(slot.disconnectTimer);
    slot.disconnectTimer = null;
  }
}

interface RoomState {
  code: string;
  isPublic: boolean;
  isQuickMatch: boolean;
  createdAt: number;
  status: 'waiting' | 'playing' | 'ended';
  players: [PlayerSlot | null, PlayerSlot | null];
  turn: number;
  activeSeat: PvpSeat;
  apBySeat: [number, number];
  hasTakenTurn: [boolean, boolean];
  units: PvpUnit[];
  zones: Record<string, ServerZone>;
  logs: PvpBattleLog[];
  logSeq: number;
  floatSeq: number;
  handSeq: number;
  winnerSeat: PvpSeat | null;
  endReason?: 'ko' | 'forfeit' | 'disconnect';
  matchStats: [BattleMatchStats, BattleMatchStats] | null;
  turnTimer: NodeJS.Timeout | null;
  turnDeadlineMs: number;
}

const rooms = new Map<string, RoomState>();
const clientRoom = new Map<string, string>();
const clientSockets = new Map<string, WebSocket>();

function clamp(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function sanitizeDisplayName(raw: unknown): string {
  if (typeof raw !== 'string') return 'PLAYER';
  const cleaned = raw.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 20);
  return cleaned || 'PLAYER';
}

function sanitizeSquad(raw: unknown): CharacterConfig[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return [];
  }
  const result: CharacterConfig[] = [];
  for (let i = 0; i < Math.min(raw.length, 6); i += 1) {
    const item = raw[i] as Partial<CharacterConfig> | null;
    if (!item || typeof item !== 'object') continue;
    const role: CharacterRole =
      item.role && VALID_ROLES.has(item.role) ? item.role : 'attacker';
    const color: CharacterColorId =
      item.color && VALID_COLORS.has(item.color) ? item.color : 'crimson';
    const icon = typeof item.icon === 'string' && ALLOWED_ICONS.has(item.icon) ? item.icon : 'mon_wolf';

    // Clamp individual stats to legal customization bounds and enforce total <= 240
    let hp = clamp(Number(item.stats?.hp ?? 70), 20, 140);
    let atk = clamp(Number(item.stats?.atk ?? 55), 10, 120);
    let def = clamp(Number(item.stats?.def ?? 50), 10, 120);
    let spd = clamp(Number(item.stats?.spd ?? 55), 10, 120);
    const total = hp + atk + def + spd;
    if (total > 240) {
      const ratio = 240 / total;
      hp = Math.max(20, Math.floor(hp * ratio));
      atk = Math.max(10, Math.floor(atk * ratio));
      def = Math.max(10, Math.floor(def * ratio));
      spd = Math.max(10, Math.floor(spd * ratio));
    }

    const validCards = Array.isArray(item.skillCardIds)
      ? item.skillCardIds.filter((cid): cid is string => typeof cid === 'string' && Boolean(SKILL_CARD_MAP[cid])).slice(0, 9)
      : [];
    if (validCards.length === 0) {
      validCards.push('sc_slash', 'sc_guard', 'sc_parry');
    }

    result.push({
      id: typeof item.id === 'string' ? item.id.slice(0, 32) : `u_${i}`,
      slotNumber: clamp(Number(item.slotNumber ?? i + 1), 1, 12),
      name: sanitizeDisplayName(item.name ?? `ユニット${i + 1}`).slice(0, 14),
      title: typeof item.title === 'string' ? item.title.replace(/[\u0000-\u001F\u007F]/g, '').slice(0, 24) : '',
      role,
      icon,
      color,
      skillId: typeof item.skillId === 'string' ? item.skillId.slice(0, 32) : 'balanced_doctrine',
      skillCardIds: validCards,
      quote: '',
      stats: { hp, atk, def, spd },
    });
  }
  return result;
}

function generateRoomCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const bytes = crypto.randomBytes(6);
    let code = '';
    for (let i = 0; i < 6; i += 1) {
      code += alphabet[bytes[i] % alphabet.length];
    }
    if (!rooms.has(code)) return code;
  }
  return crypto.randomBytes(3).toString('hex').toUpperCase();
}

function shuffle<T>(arr: T[]): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(0, i + 1);
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

function randRange(min: number, max: number): number {
  if (max <= min) return min;
  return crypto.randomInt(min, max + 1);
}

function sortHandByCost(hand: PvpHandCard[]): PvpHandCard[] {
  return [...hand].sort((a, b) => {
    if (a.card.cost !== b.card.cost) return a.card.cost - b.card.cost;
    if (a.card.id !== b.card.id) return a.card.id.localeCompare(b.card.id);
    return a.uid.localeCompare(b.uid);
  });
}

function createServerUnit(config: CharacterConfig, seat: PvpSeat, idx: number): PvpUnit {
  let maxHp = Math.round(config.stats.hp * 2.0);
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
    uid: `p${seat}_${idx}_${config.id}`,
    seat,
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

function buildUnitPool(unit: PvpUnit): SkillCardDef[] {
  const cards: SkillCardDef[] = [];
  for (const id of unit.config.skillCardIds) {
    const def = SKILL_CARD_MAP[id];
    if (def) cards.push(def);
  }
  return cards.length > 0 ? cards : [SKILL_CARDS[0]];
}

function drawIntoZone(room: RoomState, zone: ServerZone, count: number): void {
  for (let i = 0; i < count; i += 1) {
    if (zone.hand.length >= MAX_HAND_PER_UNIT) break;
    if (zone.deck.length === 0) break;
    const card = zone.deck.shift();
    if (!card) break;
    room.handSeq += 1;
    zone.hand.push({ uid: `hc_${room.handSeq}`, card });
  }
  zone.hand = sortHandByCost(zone.hand);
}

function recycleEmptyDecksForUnits(
  room: RoomState,
  units: PvpUnit[],
): Array<{ unit: PvpUnit; count: number }> {
  const recycled: Array<{ unit: PvpUnit; count: number }> = [];
  for (const u of units) {
    if (u.hp <= 0) continue;
    const z = room.zones[u.uid];
    if (!z) continue;
    if (z.deck.length === 0 && z.discard.length > 0) {
      const count = z.discard.length;
      z.deck = shuffle(z.discard);
      z.discard = [];
      recycled.push({ unit: u, count });
    }
  }
  return recycled;
}

function sendJson(ws: WebSocket | null | undefined, msg: PvpServerMessage): void {
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  try {
    ws.send(JSON.stringify(msg), (err) => {
      if (err) {
        console.warn(`[PvP] WS_SEND_ERR type=${msg.type} msg=${err.message}`);
      }
    });
  } catch (err) {
    console.warn(`[PvP] WS_SEND_THROW type=${msg.type} msg=${err instanceof Error ? err.message : String(err)}`);
  }
}

function listPublicRooms(): PvpRoomSummary[] {
  const out: PvpRoomSummary[] = [];
  for (const room of rooms.values()) {
    if (
      room.status === 'waiting' &&
      room.isPublic &&
      room.players[0] &&
      room.players[0].ws.readyState === WebSocket.OPEN
    ) {
      out.push({
        code: room.code,
        hostName: room.players[0].displayName,
        hostSquadCount: room.players[0].squad.length,
        createdAt: room.createdAt,
        isPublic: room.isPublic,
      });
    }
  }
  return out.sort((a, b) => b.createdAt - a.createdAt).slice(0, 30);
}

function broadcastRoomList(): void {
  const roomsList = listPublicRooms();
  const payload = JSON.stringify({ type: 'room:list', rooms: roomsList } satisfies PvpServerMessage);
  for (const [cid, ws] of clientSockets.entries()) {
    if (!clientRoom.has(cid) && ws.readyState === WebSocket.OPEN) {
      try {
        ws.send(payload, (err) => {
          if (err) {
            console.warn(`[PvP] WS_BROADCAST_ERR client=${cid.slice(0, 8)} msg=${err.message}`);
          }
        });
      } catch {
        // ignore transient send errors
      }
    }
  }
}

function pushLog(
  room: RoomState,
  seat: PvpSeat | 'system',
  text: string,
  opts?: { cardId?: string; textBefore?: string; textAfter?: string },
): void {
  room.logSeq += 1;
  room.logs.unshift({
    id: room.logSeq,
    turn: room.turn,
    seat,
    text,
    cardId: opts?.cardId,
    textBefore: opts?.textBefore,
    textAfter: opts?.textAfter,
  });
  if (room.logs.length > 50) room.logs.length = 50;
}

function buildClientState(room: RoomState, seat: PvpSeat): PvpClientState {
  const oppSeat: PvpSeat = seat === 0 ? 1 : 0;
  const ownZones: Record<string, PvpOwnZoneSnapshot> = {};
  const opponentZones: Record<string, PvpOpponentZoneSnapshot> = {};

  for (const u of room.units) {
    const z = room.zones[u.uid];
    if (!z) continue;
    if (u.seat === seat) {
      ownZones[u.uid] = {
        deckCount: z.deck.length,
        hand: z.hand,
        discardCount: z.discard.length,
      };
    } else {
      opponentZones[u.uid] = {
        deckCount: z.deck.length,
        handCount: z.hand.length,
        discardCount: z.discard.length,
      };
    }
  }

  return {
    roomCode: room.code,
    mySeat: seat,
    myName: room.players[seat]?.displayName ?? 'PLAYER',
    opponentName: room.players[oppSeat]?.displayName ?? 'OPPONENT',
    turn: room.turn,
    activeSeat: room.activeSeat,
    apBySeat: [room.apBySeat[0], room.apBySeat[1]],
    maxAp: MAX_AP,
    units: room.units,
    ownZones,
    opponentZones,
    logs: room.logs,
    winnerSeat: room.winnerSeat,
    endReason: room.endReason,
    turnDeadlineMs: room.turnDeadlineMs,
    resumeToken: room.players[seat]?.resumeToken,
  };
}

function broadcastBattleState(
  room: RoomState,
  extras?: {
    floats?: PvpFloatEvent[];
    hitUid?: string | null;
    soundHint?: 'attack' | 'shield' | 'heal' | 'destroy' | 'turn_start' | 'victory' | 'defeat';
    soundCost?: number;
    bannerBySeat?: [string | undefined, string | undefined];
  },
): void {
  for (const seat of [0, 1] as const) {
    const slot = room.players[seat];
    if (!slot) continue;
    sendJson(slot.ws, {
      type: 'battle:state',
      state: buildClientState(room, seat),
      floats: extras?.floats,
      hitUid: extras?.hitUid,
      soundHint: extras?.soundHint,
      soundCost: extras?.soundCost,
      actionBanner: extras?.bannerBySeat?.[seat],
    });
  }
}

function clearRoomTimer(room: RoomState): void {
  if (room.turnTimer) {
    clearTimeout(room.turnTimer);
    room.turnTimer = null;
  }
}

function scheduleTurnTimer(room: RoomState): void {
  clearRoomTimer(room);
  room.turnDeadlineMs = Date.now() + TURN_DURATION_MS;
  room.turnTimer = setTimeout(() => {
    if (room.status !== 'playing') return;
    endTurn(room, room.activeSeat);
  }, TURN_DURATION_MS);
}

function snapshotStatsForSeat(room: RoomState, seat: PvpSeat): BattleMatchStats {
  const base = room.matchStats?.[seat] ?? {
    totalDamageDealt: 0,
    totalDamageTaken: 0,
    totalHealingDone: 0,
    totalShieldGranted: 0,
    cardsPlayed: 0,
    enemiesDefeated: 0,
    totalEnemies: 0,
    unitStats: [],
  };
  return {
    ...base,
    unitStats: base.unitStats.map((s) => {
      const unit = room.units.find((u) => u.uid === s.uid);
      return {
        ...s,
        hpRemaining: unit ? unit.hp : 0,
      };
    }),
  };
}

function finishBattle(
  room: RoomState,
  winnerSeat: PvpSeat,
  reason: 'ko' | 'forfeit' | 'disconnect',
): void {
  if (room.status === 'ended') return;
  room.status = 'ended';
  room.winnerSeat = winnerSeat;
  room.endReason = reason;
  clearRoomTimer(room);
  clearSlotDisconnectTimer(room.players[0]);
  clearSlotDisconnectTimer(room.players[1]);

  const winnerName = room.players[winnerSeat]?.displayName ?? 'PLAYER';
  if (reason === 'ko') {
    pushLog(room, 'system', `${winnerName} の勝利！相手部隊を全滅させました。`);
  } else if (reason === 'forfeit') {
    pushLog(room, 'system', `降参により ${winnerName} の勝利！`);
  } else {
    pushLog(room, 'system', `相手が切断したため ${winnerName} の勝利！`);
  }

  console.log(`[PvP] BATTLE_END room=${room.code} winner=${winnerSeat} reason=${reason} turns=${room.turn}`);
  broadcastBattleState(room);

  for (const seat of [0, 1] as const) {
    const slot = room.players[seat];
    if (!slot) continue;
    sendJson(slot.ws, {
      type: 'battle:ended',
      winnerSeat,
      reason,
      turns: room.turn,
      myMatchStats: snapshotStatsForSeat(room, seat),
    });
    clientRoom.delete(slot.clientId);
  }

  rooms.delete(room.code);
  broadcastRoomList();
}

function initBattleStats(units: PvpUnit[], seat: PvpSeat): BattleMatchStats {
  const oppSeat: PvpSeat = seat === 0 ? 1 : 0;
  const ownUnits = units.filter((u) => u.seat === seat);
  const oppUnits = units.filter((u) => u.seat === oppSeat);
  const unitStats: UnitMatchStat[] = ownUnits.map((u) => ({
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
  }));
  return {
    totalDamageDealt: 0,
    totalDamageTaken: 0,
    totalHealingDone: 0,
    totalShieldGranted: 0,
    cardsPlayed: 0,
    enemiesDefeated: 0,
    totalEnemies: oppUnits.length,
    unitStats,
  };
}

function startBattle(room: RoomState): void {
  const p0 = room.players[0];
  const p1 = room.players[1];
  if (!p0 || !p1) return;

  room.status = 'playing';
  room.turn = 1;
  room.activeSeat = crypto.randomInt(0, 2) as PvpSeat;
  room.units = [];
  room.zones = {};
  room.logs = [];
  room.winnerSeat = null;

  const team0 = p0.squad.map((c, i) => createServerUnit(c, 0, i));
  const team1 = p1.squad.map((c, i) => createServerUnit(c, 1, i));

  // Team passive bonuses
  const applyPassives = (team: PvpUnit[]) => {
    const calmCount = team.filter((u) => u.config.skillId === 'calm_veil').length;
    const hymnCount = team.filter((u) => u.config.skillId === 'battle_hymn').length;
    const orderCount = team.filter((u) => u.config.skillId === 'keen_order').length;
    for (const u of team) {
      u.shield += calmCount * 8;
      u.atk += hymnCount * 4;
    }
    return Math.min(MAX_AP, TURN_AP + orderCount);
  };

  const ap0 = applyPassives(team0);
  const ap1 = applyPassives(team1);
  room.apBySeat = [ap0, ap1];
  room.hasTakenTurn = [false, false];
  room.units = [...team0, ...team1];

  for (const u of room.units) {
    const pool = buildUnitPool(u);
    const zone: ServerZone = {
      pool,
      deck: shuffle(pool),
      hand: [],
      discard: [],
    };
    drawIntoZone(room, zone, STARTING_HAND_PER_UNIT);
    room.zones[u.uid] = zone;
  }

  room.matchStats = [initBattleStats(room.units, 0), initBattleStats(room.units, 1)];
  const starterName = room.players[room.activeSeat]?.displayName ?? 'PLAYER';
  pushLog(room, 'system', `オンラインPVP開始！ ${p0.displayName} vs ${p1.displayName}`);
  pushLog(room, 'system', `先攻: ${starterName}`);

  console.log(`[PvP] BATTLE_START room=${room.code} p0=${p0.displayName} p1=${p1.displayName}`);
  scheduleTurnTimer(room);
  broadcastBattleState(room, { soundHint: 'turn_start' });
  broadcastRoomList();
}

function endTurn(room: RoomState, seat: PvpSeat): void {
  if (room.status !== 'playing' || room.activeSeat !== seat) return;
  const nextSeat: PvpSeat = seat === 0 ? 1 : 0;

  // End of acting player's turn: recycle discard into deck for any alive unit whose deck is empty
  const endingUnits = room.units.filter((u) => u.seat === seat && u.hp > 0);
  const recycled = recycleEmptyDecksForUnits(room, endingUnits);
  for (const r of recycled) {
    pushLog(room, seat, `${r.unit.config.name}の捨て札${r.count}枚が山札へ循環した`);
  }
  room.hasTakenTurn[seat] = true;

  room.turn += 1;
  room.activeSeat = nextSeat;

  const nextAlive = room.units.filter((u) => u.seat === nextSeat && u.hp > 0);
  const floats: PvpFloatEvent[] = [];

  // Start of next player's turn: trigger warm_breeze passive (+6 HP per alive warm_breeze unit)
  const breezeCount = nextAlive.filter((u) => u.config.skillId === 'warm_breeze').length;
  if (breezeCount > 0) {
    const breezeHeal = breezeCount * 6;
    for (const u of nextAlive) {
      const nextHp = Math.min(u.maxHp, u.hp + breezeHeal);
      if (nextHp > u.hp) {
        room.floatSeq += 1;
        floats.push({ id: room.floatSeq, unitUid: u.uid, text: `+${nextHp - u.hp}`, tone: 'heal' });
        u.hp = nextHp;
      }
    }
    pushLog(room, nextSeat, `パッシブ「慈愛の風」で味方全体を+${breezeHeal}回復`);
  }

  // Start of next player's turn: every alive unit draws 1 card (stops if deck empty or hand >= MAX_HAND_PER_UNIT)
  for (const u of nextAlive) {
    const z = room.zones[u.uid];
    if (z) drawIntoZone(room, z, DRAW_PER_TURN);
  }

  // AP refill matches CPU battle: Math.min(MAX_AP, Math.max(TURN_AP, curr + 3)).
  // Keep initial Turn-1 AP (with keen_order bonus) for the second player's very first turn.
  if (room.hasTakenTurn[nextSeat]) {
    room.apBySeat[nextSeat] = Math.min(MAX_AP, Math.max(TURN_AP, room.apBySeat[nextSeat] + 3));
  }

  const nextName = room.players[nextSeat]?.displayName ?? 'PLAYER';
  pushLog(room, 'system', `ターン ${room.turn}: ${nextName} の手番`);
  scheduleTurnTimer(room);
  broadcastBattleState(room, { floats: floats.length > 0 ? floats : undefined, soundHint: 'turn_start' });
}

function handlePlayCard(
  room: RoomState,
  seat: PvpSeat,
  actorUid: string,
  handCardUid: string,
  targetUid: string | null,
): void {
  if (room.status !== 'playing' || room.activeSeat !== seat) return;
  const actor = room.units.find((u) => u.uid === actorUid && u.seat === seat && u.hp > 0);
  if (!actor) return;

  const zone = room.zones[actor.uid];
  if (!zone) return;
  const handIdx = zone.hand.findIndex((h) => h.uid === handCardUid);
  if (handIdx === -1) return;

  const played = zone.hand[handIdx];
  const card = played.card;
  if (room.apBySeat[seat] < card.cost) return;

  // Commit AP & discard card authoritatively
  room.apBySeat[seat] -= card.cost;
  zone.hand.splice(handIdx, 1);
  zone.discard.push(card);

  const oppSeat: PvpSeat = seat === 0 ? 1 : 0;
  const ownTeam = room.units.filter((u) => u.seat === seat);
  const oppTeam = room.units.filter((u) => u.seat === oppSeat);

  const myStats = room.matchStats?.[seat];
  const oppStats = room.matchStats?.[oppSeat];
  const actorStat = myStats?.unitStats.find((s) => s.uid === actor.uid);
  if (myStats) myStats.cardsPlayed += 1;
  if (actorStat) actorStat.cardsPlayed += 1;

  const floats: PvpFloatEvent[] = [];
  const pushFloat = (unitUid: string, text: string, tone: PvpFloatEvent['tone']) => {
    room.floatSeq += 1;
    floats.push({ id: room.floatSeq, unitUid, text, tone });
  };

  let rawPower = 0;
  for (let i = 0; i < card.hits; i += 1) rawPower += randRange(card.powerMin, card.powerMax);

  let hitUid: string | null = null;
  let soundHint: 'attack' | 'shield' | 'heal' | 'destroy' = 'attack';

  if (card.role === 'attacker' || card.role === 'tactician') {
    const target =
      (targetUid ? oppTeam.find((u) => u.uid === targetUid && u.hp > 0) : undefined) ??
      oppTeam.find((u) => u.hp > 0);
    if (!target) return;

    const atkBonus = Math.round((actor.atk + actor.atkBuff) * ATTACK_ATK_RATIO);
    const defMitigation = Math.round(
      target.def * (card.id === 'sc_thrust' ? THRUST_DEF_RATIO : ATTACK_DEF_RATIO),
    );
    const crimsonBonus = actor.config.skillId === 'crimson_surge' && card.role === 'attacker' ? 4 : 0;
    const sightBonus = actor.config.skillId === 'sight_shift' && crypto.randomInt(0, 100) < 35 ? 6 : 0;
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

    if (myStats) {
      myStats.totalDamageDealt += dmg;
      if (target.hp === 0) myStats.enemiesDefeated += 1;
    }
    if (actorStat) actorStat.damageDealt += dmg;
    if (oppStats) {
      oppStats.totalDamageTaken += dmg;
      const tStat = oppStats.unitStats.find((s) => s.uid === target.uid);
      if (tStat) tStat.damageTaken += dmg;
    }

    if (actor.atkBuff > 0) actor.atkBuff = 0;
    if (card.id === 'sc_command') {
      for (const u of ownTeam) {
        if (u.hp > 0) {
          u.atkBuff = Math.min(MAX_ATK_BUFF, u.atkBuff + COMMAND_ATK_BUFF);
          pushFloat(u.uid, `ATK+${COMMAND_ATK_BUFF}`, 'buff');
        }
      }
    }

    hitUid = target.uid;
    soundHint = target.hp === 0 ? 'destroy' : 'attack';
    pushFloat(target.uid, absorbed > 0 ? `-${dmg} (盾${absorbed})` : `-${dmg}`, 'damage');

    const baseSuffix =
      target.hp === 0 ? `→ ${target.config.name}に${dmg}（撃破！）` : `→ ${target.config.name}に${dmg}`;
    const suffix =
      card.id === 'sc_command' ? `${baseSuffix}・味方全体にATK+${COMMAND_ATK_BUFF}` : baseSuffix;
    pushLog(room, seat, `${actor.config.name}「${card.name}」${suffix}`, {
      cardId: card.id,
      textBefore: actor.config.name,
      textAfter: suffix,
    });
  } else if (card.role === 'defender') {
    const shieldGain = Math.max(
      MIN_SHIELD_GAIN,
      Math.round(rawPower * SHIELD_POWER_MULT) + Math.round(actor.def * SHIELD_DEF_RATIO),
    );
    soundHint = 'shield';
    if (card.id === 'sc_aegis') {
      const teamShield = Math.max(MIN_AEGIS_SHIELD, Math.round(shieldGain * AEGIS_TEAM_RATIO));
      let totalS = 0;
      let updatedCount = 0;
      for (const u of ownTeam) {
        if (u.hp > 0) {
          const prevShield = u.shield;
          const nextShield = Math.max(prevShield, teamShield);
          const deltaShield = nextShield - prevShield;
          u.shield = nextShield;
          totalS += deltaShield;
          if (deltaShield > 0) {
            updatedCount += 1;
            pushFloat(u.uid, `盾${nextShield}`, 'shield');
          } else {
            pushFloat(u.uid, `盾維持(${prevShield})`, 'shield');
          }
        }
      }
      if (myStats) myStats.totalShieldGranted += totalS;
      if (actorStat) actorStat.shieldGranted += totalS;
      const suffix =
        updatedCount > 0
          ? `→ 全体に盾${teamShield}（${updatedCount}人更新）`
          : `→ 全体に盾${teamShield}（既存盾維持）`;
      pushLog(room, seat, `${actor.config.name}「${card.name}」${suffix}`, {
        cardId: card.id,
        textBefore: actor.config.name,
        textAfter: suffix,
      });
    } else {
      const prevShield = actor.shield;
      const nextShield = Math.max(prevShield, shieldGain);
      const deltaShield = nextShield - prevShield;
      actor.shield = nextShield;
      if (myStats) myStats.totalShieldGranted += deltaShield;
      if (actorStat) actorStat.shieldGranted += deltaShield;
      if (deltaShield > 0) {
        pushFloat(actor.uid, `盾${nextShield}`, 'shield');
      } else {
        pushFloat(actor.uid, `盾維持(${prevShield})`, 'shield');
      }
      const suffix =
        deltaShield > 0
          ? `→ 自身の盾を${nextShield}に更新`
          : `→ 盾維持（現在${prevShield}≧${shieldGain}）`;
      pushLog(room, seat, `${actor.config.name}「${card.name}」${suffix}`, {
        cardId: card.id,
        textBefore: actor.config.name,
        textAfter: suffix,
      });
    }
  } else {
    const healGain = Math.max(
      MIN_HEAL_GAIN,
      Math.round(rawPower * HEAL_POWER_MULT) + Math.round(actor.spd * HEAL_SPD_RATIO),
    );
    soundHint = 'heal';
    if (card.id === 'sc_sanctuary') {
      const h = Math.round(healGain * SANCTUARY_TEAM_RATIO);
      let totalH = 0;
      let totalS = 0;
      for (const u of ownTeam) {
        if (u.hp > 0) {
          const actualH = Math.min(u.maxHp - u.hp, h);
          u.hp += actualH;
          const prevShield = u.shield;
          const nextShield = Math.max(prevShield, SANCTUARY_FLAT_SHIELD);
          const deltaShield = nextShield - prevShield;
          u.shield = nextShield;
          totalH += actualH;
          totalS += deltaShield;
          pushFloat(
            u.uid,
            deltaShield > 0 ? `+${h} 盾${nextShield}` : `+${h}`,
            'heal',
          );
        }
      }
      if (myStats) {
        myStats.totalHealingDone += totalH;
        myStats.totalShieldGranted += totalS;
      }
      if (actorStat) {
        actorStat.healingDone += totalH;
        actorStat.shieldGranted += totalS;
      }
      const suffix = `→ 全体を+${h}回復＆盾${SANCTUARY_FLAT_SHIELD}（上位上書き）`;
      pushLog(room, seat, `${actor.config.name}「${card.name}」${suffix}`, {
        cardId: card.id,
        textBefore: actor.config.name,
        textAfter: suffix,
      });
    } else if (card.id === 'sc_cheer') {
      for (const u of ownTeam) {
        if (u.hp > 0) {
          u.atkBuff = Math.min(MAX_ATK_BUFF, u.atkBuff + CHEER_ATK_BUFF);
          pushFloat(u.uid, `ATK+${CHEER_ATK_BUFF}`, 'buff');
        }
      }
      const suffix = `→ 全体にATK+${CHEER_ATK_BUFF}`;
      pushLog(room, seat, `${actor.config.name}「${card.name}」${suffix}`, {
        cardId: card.id,
        textBefore: actor.config.name,
        textAfter: suffix,
      });
    } else {
      const lowest = ownTeam
        .filter((u) => u.hp > 0)
        .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
      if (lowest) {
        const actualH = Math.min(lowest.maxHp - lowest.hp, healGain);
        lowest.hp += actualH;
        if (myStats) myStats.totalHealingDone += actualH;
        if (actorStat) actorStat.healingDone += actualH;
        pushFloat(lowest.uid, `+${healGain}`, 'heal');
        const suffix = `→ ${lowest.config.name}を+${healGain}回復`;
        pushLog(room, seat, `${actor.config.name}「${card.name}」${suffix}`, {
          cardId: card.id,
          textBefore: actor.config.name,
          textAfter: suffix,
        });
      }
    }
  }

  // Check victory
  const oppAlive = room.units.some((u) => u.seat === oppSeat && u.hp > 0);
  if (!oppAlive) {
    finishBattle(room, seat, 'ko');
    return;
  }

  const actorBanner = `${actor.config.name}「${card.name}」`;
  const oppBanner = `相手 ${actor.config.name}「${card.name}」`;
  const bannerBySeat: [string | undefined, string | undefined] =
    seat === 0 ? [actorBanner, oppBanner] : [oppBanner, actorBanner];
  broadcastBattleState(room, { floats, hitUid, soundHint, soundCost: card.cost, bannerBySeat });
}

function leaveCurrentRoom(clientId: string, disconnected: boolean, ws?: WebSocket): void {
  const code = clientRoom.get(clientId);
  if (!code) return;

  const room = rooms.get(code);
  if (!room) {
    clientRoom.delete(clientId);
    return;
  }

  const seat: PvpSeat | -1 =
    room.players[0]?.clientId === clientId ? 0 : room.players[1]?.clientId === clientId ? 1 : -1;
  if (seat === -1) {
    clientRoom.delete(clientId);
    return;
  }

  const slot = room.players[seat];
  if (!slot) return;
  // Ignore stale close events from a replaced socket after battle:resume
  if (ws && slot.ws !== ws) return;

  clientRoom.delete(clientId);

  if (room.status === 'playing') {
    const oppSeat: PvpSeat = seat === 0 ? 1 : 0;
    if (!disconnected) {
      finishBattle(room, oppSeat, 'forfeit');
      return;
    }

    // Give a 20s grace window so transient proxy blips / handoffs can resume cleanly
    slot.connected = false;
    clearSlotDisconnectTimer(slot);
    console.log(`[PvP] PLAYER_DISCONNECTED_GRACE room=${code} seat=${seat} graceMs=${DISCONNECT_GRACE_MS}`);
    sendJson(room.players[oppSeat]?.ws, {
      type: 'battle:opponent_status',
      connected: false,
      graceSeconds: Math.round(DISCONNECT_GRACE_MS / 1000),
    });
    slot.disconnectTimer = setTimeout(() => {
      if (room.status !== 'playing' || slot.connected) return;
      finishBattle(room, oppSeat, 'disconnect');
    }, DISCONNECT_GRACE_MS);
    return;
  }

  // Waiting room closed by host
  clearSlotDisconnectTimer(slot);
  room.players[seat] = null;
  clearRoomTimer(room);
  rooms.delete(code);
  broadcastRoomList();
}

async function main() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size, clients: clientSockets.size });
  });

  app.get('/api/pvp/rooms', (_req, res) => {
    res.json({ rooms: listPublicRooms() });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  const aliveSockets = new WeakMap<WebSocket, boolean>();

  wss.on('error', (err) => {
    console.error(`[PvP] WSS_ERROR msg=${err.message}`);
  });

  server.on('upgrade', (req, socket, head) => {
    try {
      const rawUrl = req.url ?? '/';
      const pathname = rawUrl.split('?')[0].replace(/\/+$/, '') || '/';
      if (pathname === '/ws/pvp') {
        wss.handleUpgrade(req, socket, head, (ws) => {
          wss.emit('connection', ws, req);
        });
        return;
      }
      socket.destroy();
    } catch (err) {
      console.warn(`[PvP] UPGRADE_ERROR msg=${err instanceof Error ? err.message : String(err)}`);
      try {
        socket.destroy();
      } catch {
        // ignore destroy errors
      }
    }
  });

  const heartbeat = setInterval(() => {
    for (const [cid, ws] of clientSockets.entries()) {
      if (ws.readyState !== WebSocket.OPEN) {
        continue;
      }
      const isAlive = aliveSockets.get(ws) ?? true;
      if (!isAlive) {
        console.warn(`[PvP] WS_TERMINATE_STALE client=${cid.slice(0, 8)}`);
        try {
          ws.terminate();
        } catch {
          // ignore terminate errors
        }
        continue;
      }
      aliveSockets.set(ws, false);
      try {
        ws.ping();
      } catch {
        // ignore ping errors
      }
    }
  }, HEARTBEAT_INTERVAL_MS);
  heartbeat.unref?.();

  wss.on('connection', (ws) => {
    const clientId = crypto.randomUUID();
    clientSockets.set(clientId, ws);
    aliveSockets.set(ws, true);

    ws.on('pong', () => {
      aliveSockets.set(ws, true);
    });

    ws.on('error', (err) => {
      console.warn(`[PvP] WS_ERROR client=${clientId.slice(0, 8)} msg=${err.message}`);
    });

    sendJson(ws, { type: 'connected', clientId });
    sendJson(ws, { type: 'room:list', rooms: listPublicRooms() });

    ws.on('message', (raw) => {
      let msg: PvpClientMessage;
      try {
        msg = JSON.parse(String(raw)) as PvpClientMessage;
      } catch {
        return;
      }
      if (!msg || typeof msg !== 'object' || typeof msg.type !== 'string') return;

      if (msg.type === 'ping') {
        sendJson(ws, { type: 'pong' });
        return;
      }

      if (msg.type === 'room:list') {
        sendJson(ws, { type: 'room:list', rooms: listPublicRooms() });
        return;
      }

      if (msg.type === 'room:leave') {
        leaveCurrentRoom(clientId, false, ws);
        sendJson(ws, { type: 'room:list', rooms: listPublicRooms() });
        return;
      }

      if (msg.type === 'battle:resume') {
        const code = typeof msg.roomCode === 'string' ? msg.roomCode.trim().toUpperCase() : '';
        const token = typeof msg.resumeToken === 'string' ? msg.resumeToken : '';
        const room = rooms.get(code);
        if (!room || room.status !== 'playing' || !token) {
          sendJson(ws, {
            type: 'battle:resume_failed',
            message: '対戦セッションが終了しているか、見つかりませんでした。',
          });
          return;
        }
        const seat: PvpSeat | -1 =
          room.players[0] && tokensEqual(room.players[0].resumeToken, token)
            ? 0
            : room.players[1] && tokensEqual(room.players[1].resumeToken, token)
              ? 1
              : -1;
        if (seat === -1) {
          sendJson(ws, {
            type: 'battle:resume_failed',
            message: '対戦への再接続認証に失敗しました。',
          });
          return;
        }
        const slot = room.players[seat]!;
        const oldClientId = slot.clientId;
        clearSlotDisconnectTimer(slot);
        clientRoom.delete(oldClientId);
        leaveCurrentRoom(clientId, false, ws);
        slot.clientId = clientId;
        slot.ws = ws;
        slot.connected = true;
        clientRoom.set(clientId, code);
        console.log(`[PvP] BATTLE_RESUME room=${code} seat=${seat} name=${slot.displayName}`);
        sendJson(ws, {
          type: 'battle:state',
          state: buildClientState(room, seat),
          soundHint: 'turn_start',
        });
        const oppSeat: PvpSeat = seat === 0 ? 1 : 0;
        sendJson(room.players[oppSeat]?.ws, {
          type: 'battle:opponent_status',
          connected: true,
        });
        return;
      }

      if (msg.type === 'room:create') {
        leaveCurrentRoom(clientId, false, ws);
        if (rooms.size >= MAX_ROOMS) {
          sendJson(ws, { type: 'room:error', message: '現在ルーム数が上限に達しています。しばらくしてからお試しください。' });
          return;
        }
        const squad = sanitizeSquad(msg.squad);
        if (squad.length === 0) {
          sendJson(ws, { type: 'room:error', message: '出撃編成に少なくとも1人のキャラクターが必要です。' });
          return;
        }
        const code = generateRoomCode();
        const room: RoomState = {
          code,
          isPublic: Boolean(msg.isPublic),
          isQuickMatch: false,
          createdAt: Date.now(),
          status: 'waiting',
          players: [
            {
              clientId,
              ws,
              displayName: sanitizeDisplayName(msg.displayName),
              squad,
              resumeToken: crypto.randomUUID(),
              connected: true,
              disconnectTimer: null,
            },
            null,
          ],
          turn: 1,
          activeSeat: 0,
          apBySeat: [TURN_AP, TURN_AP],
          hasTakenTurn: [false, false],
          units: [],
          zones: {},
          logs: [],
          logSeq: 0,
          floatSeq: 0,
          handSeq: 0,
          winnerSeat: null,
          matchStats: null,
          turnTimer: null,
          turnDeadlineMs: 0,
        };
        rooms.set(code, room);
        clientRoom.set(clientId, code);
        console.log(`[PvP] ROOM_CREATE room=${code} public=${room.isPublic} host=${room.players[0]?.displayName}`);
        sendJson(ws, {
          type: 'room:waiting',
          roomCode: code,
          isPublic: room.isPublic,
          isQuickMatch: false,
        });
        broadcastRoomList();
        return;
      }

      if (msg.type === 'room:quick_match') {
        leaveCurrentRoom(clientId, false, ws);
        const squad = sanitizeSquad(msg.squad);
        if (squad.length === 0) {
          sendJson(ws, { type: 'room:error', message: '出撃編成に少なくとも1人のキャラクターが必要です。' });
          return;
        }
        // Match against an existing live waiting quick-match room or public room
        let matched: RoomState | undefined;
        for (const r of rooms.values()) {
          if (
            r.status === 'waiting' &&
            (r.isQuickMatch || r.isPublic) &&
            r.players[0] &&
            r.players[0].clientId !== clientId &&
            r.players[0].ws.readyState === WebSocket.OPEN
          ) {
            matched = r;
            break;
          }
        }
        if (matched) {
          matched.players[1] = {
            clientId,
            ws,
            displayName: sanitizeDisplayName(msg.displayName),
            squad,
            resumeToken: crypto.randomUUID(),
            connected: true,
            disconnectTimer: null,
          };
          clientRoom.set(clientId, matched.code);
          startBattle(matched);
          return;
        }
        const code = generateRoomCode();
        const room: RoomState = {
          code,
          isPublic: true,
          isQuickMatch: true,
          createdAt: Date.now(),
          status: 'waiting',
          players: [
            {
              clientId,
              ws,
              displayName: sanitizeDisplayName(msg.displayName),
              squad,
              resumeToken: crypto.randomUUID(),
              connected: true,
              disconnectTimer: null,
            },
            null,
          ],
          turn: 1,
          activeSeat: 0,
          apBySeat: [TURN_AP, TURN_AP],
          hasTakenTurn: [false, false],
          units: [],
          zones: {},
          logs: [],
          logSeq: 0,
          floatSeq: 0,
          handSeq: 0,
          winnerSeat: null,
          matchStats: null,
          turnTimer: null,
          turnDeadlineMs: 0,
        };
        rooms.set(code, room);
        clientRoom.set(clientId, code);
        console.log(`[PvP] QUICK_MATCH_WAIT room=${code} host=${room.players[0]?.displayName}`);
        sendJson(ws, {
          type: 'room:waiting',
          roomCode: code,
          isPublic: true,
          isQuickMatch: true,
        });
        broadcastRoomList();
        return;
      }

      if (msg.type === 'room:join') {
        leaveCurrentRoom(clientId, false, ws);
        const code = typeof msg.roomCode === 'string' ? msg.roomCode.trim().toUpperCase() : '';
        const room = rooms.get(code);
        if (
          !room ||
          room.status !== 'waiting' ||
          !room.players[0] ||
          room.players[0].ws.readyState !== WebSocket.OPEN ||
          room.players[1]
        ) {
          sendJson(ws, { type: 'room:error', message: `ルーム「${code || '---'}」が見つからないか、既に対戦中です。` });
          return;
        }
        if (room.players[0].clientId === clientId) {
          sendJson(ws, { type: 'room:error', message: '自分が作成したルームには参加できません。' });
          return;
        }
        const squad = sanitizeSquad(msg.squad);
        if (squad.length === 0) {
          sendJson(ws, { type: 'room:error', message: '出撃編成に少なくとも1人のキャラクターが必要です。' });
          return;
        }
        room.players[1] = {
          clientId,
          ws,
          displayName: sanitizeDisplayName(msg.displayName),
          squad,
          resumeToken: crypto.randomUUID(),
          connected: true,
          disconnectTimer: null,
        };
        clientRoom.set(clientId, code);
        console.log(`[PvP] ROOM_JOIN room=${code} guest=${room.players[1].displayName}`);
        startBattle(room);
        return;
      }

      // Active match actions
      const code = clientRoom.get(clientId);
      if (!code) return;
      const room = rooms.get(code);
      if (!room || room.status !== 'playing') return;
      const seat: PvpSeat | -1 =
        room.players[0]?.clientId === clientId ? 0 : room.players[1]?.clientId === clientId ? 1 : -1;
      if (seat === -1) return;

      if (msg.type === 'battle:play_card') {
        handlePlayCard(room, seat, msg.actorUid, msg.handCardUid, msg.targetUid ?? null);
      } else if (msg.type === 'battle:end_turn') {
        endTurn(room, seat);
      } else if (msg.type === 'battle:forfeit') {
        const oppSeat: PvpSeat = seat === 0 ? 1 : 0;
        finishBattle(room, oppSeat, 'forfeit');
      }
    });

    ws.on('close', (code, reason) => {
      const rStr = reason ? reason.toString() : '';
      console.log(`[PvP] WS_CLOSE client=${clientId.slice(0, 8)} code=${code} reason=${rStr}`);
      leaveCurrentRoom(clientId, true, ws);
      if (clientSockets.get(clientId) === ws) {
        clientSockets.delete(clientId);
      }
    });
  });

  if (IS_PROD) {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'custom',
    });

    // Transform index.html first so the unused /@vite/client HMR script is omitted
    app.get('*', async (req, res, next) => {
      if (
        req.originalUrl.startsWith('/api/') ||
        req.originalUrl.startsWith('/ws/') ||
        req.path.includes('.') ||
        req.originalUrl.startsWith('/@') ||
        req.originalUrl.startsWith('/src/') ||
        req.originalUrl.startsWith('/node_modules/')
      ) {
        next();
        return;
      }
      try {
        const htmlPath = path.resolve(process.cwd(), 'index.html');
        const template = fs.readFileSync(htmlPath, 'utf-8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, template);
        const html = transformed.replace(
          /<script\s+type="module"\s+src="\/@vite\/client"><\/script>\s*/i,
          '',
        );
        res.status(200).set({ 'Content-Type': 'text/html' }).end(html);
      } catch (err) {
        next(err);
      }
    });

    app.use(vite.middlewares);
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT} (ws path /ws/pvp)`);
  });
}

main().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
