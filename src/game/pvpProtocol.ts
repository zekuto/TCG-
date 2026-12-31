import type { CharacterConfig } from './characters';
import type { SkillCardDef } from './skillCards';
import type { BattleMatchStats } from '../components/DefeatResultScreen';

export type PvpSeat = 0 | 1;

export interface PvpRoomSummary {
  code: string;
  hostName: string;
  hostSquadCount: number;
  createdAt: number;
  isPublic: boolean;
}

export interface PvpUnit {
  uid: string;
  seat: PvpSeat;
  config: CharacterConfig;
  maxHp: number;
  hp: number;
  atk: number;
  def: number;
  spd: number;
  shield: number;
  atkBuff: number;
}

export interface PvpHandCard {
  uid: string;
  card: SkillCardDef;
}

export interface PvpOwnZoneSnapshot {
  deckCount: number;
  hand: PvpHandCard[];
  discardCount: number;
}

export interface PvpOpponentZoneSnapshot {
  deckCount: number;
  handCount: number;
  discardCount: number;
}

export interface PvpBattleLog {
  id: number;
  turn: number;
  seat: PvpSeat | 'system';
  text: string;
  cardId?: string;
  textBefore?: string;
  textAfter?: string;
}

export interface PvpFloatEvent {
  id: number;
  unitUid: string;
  text: string;
  tone: 'damage' | 'heal' | 'shield' | 'buff';
}

export interface PvpClientState {
  roomCode: string;
  mySeat: PvpSeat;
  myName: string;
  opponentName: string;
  turn: number;
  activeSeat: PvpSeat;
  apBySeat: [number, number];
  maxAp: number;
  units: PvpUnit[];
  ownZones: Record<string, PvpOwnZoneSnapshot>;
  opponentZones: Record<string, PvpOpponentZoneSnapshot>;
  logs: PvpBattleLog[];
  winnerSeat: PvpSeat | null;
  endReason?: 'ko' | 'forfeit' | 'disconnect';
  turnDeadlineMs?: number;
  resumeToken?: string;
}

export type PvpClientMessage =
  | { type: 'room:list' }
  | {
      type: 'room:create';
      displayName: string;
      squad: CharacterConfig[];
      isPublic: boolean;
    }
  | {
      type: 'room:join';
      roomCode: string;
      displayName: string;
      squad: CharacterConfig[];
    }
  | {
      type: 'room:quick_match';
      displayName: string;
      squad: CharacterConfig[];
    }
  | { type: 'room:leave' }
  | {
      type: 'battle:play_card';
      actorUid: string;
      handCardUid: string;
      targetUid: string | null;
    }
  | { type: 'battle:end_turn' }
  | { type: 'battle:forfeit' }
  | { type: 'battle:resume'; roomCode: string; resumeToken: string }
  | { type: 'ping' };

export type PvpServerMessage =
  | { type: 'connected'; clientId: string }
  | { type: 'room:list'; rooms: PvpRoomSummary[] }
  | { type: 'room:waiting'; roomCode: string; isPublic: boolean; isQuickMatch: boolean }
  | { type: 'room:error'; message: string }
  | {
      type: 'battle:state';
      state: PvpClientState;
      floats?: PvpFloatEvent[];
      hitUid?: string | null;
      soundHint?: 'attack' | 'shield' | 'heal' | 'destroy' | 'turn_start' | 'victory' | 'defeat';
      soundCost?: number;
      actionBanner?: string;
    }
  | {
      type: 'battle:ended';
      winnerSeat: PvpSeat;
      reason: 'ko' | 'forfeit' | 'disconnect';
      turns: number;
      myMatchStats: BattleMatchStats;
    }
  | { type: 'battle:resume_failed'; message: string }
  | { type: 'battle:opponent_status'; connected: boolean; graceSeconds?: number }
  | { type: 'pong' }
  | { type: 'room:closed'; reason: string };
