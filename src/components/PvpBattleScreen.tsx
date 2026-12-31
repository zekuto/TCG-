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
  CharacterRole,
  ROLE_META,
  SKILL_MAP,
} from '../game/characters';
import { CardPictogram } from '../game/pictograms';
import {
  SKILL_CARD_MAP,
  SkillCardDef,
  SkillCardRarity,
  type CardActorStats,
  type CardTargetStats,
  getCardDisplayRange,
} from '../game/skillCards';
import { sound } from '../game/sound';
import type { Difficulty, MatchStats, TempoMode } from '../game/types';
import type {
  PvpClientMessage,
  PvpClientState,
  PvpFloatEvent,
  PvpHandCard,
  PvpServerMessage,
  PvpUnit,
} from '../game/pvpProtocol';
import type { PvpBattleEndPayload, PvpBattleStartPayload } from './PvpLobbyScreen';
import { PARCHMENT_BTN_STYLE, PARCHMENT_INSET_CLASS, ParchmentModalFrame } from './ParchmentFrame';
import { SettingsOverlay } from './SettingsOverlay';
import { DefeatEmblemOverlay } from './DefeatEmblemOverlay';
import { VictoryEmblemOverlay } from './VictoryEmblemOverlay';
import { SkillCardDetailPopover, useCardDetailPreview } from './SkillCardDetailPopover';
import { clearPvpResume, savePvpResume } from '../game/pvpResume';

interface PvpBattleScreenProps {
  session: PvpBattleStartPayload;
  difficulty: Difficulty;
  tempo: TempoMode;
  muted: boolean;
  stats: MatchStats;
  onSelectDifficulty: (d: Difficulty) => void;
  onSelectTempo: (t: TempoMode) => void;
  onToggleMute: () => void;
  onBattleComplete: (payload: PvpBattleEndPayload, state: PvpClientState) => void;
  onAbortToLobby: (reason?: string) => void;
}

interface CardDragState {
  handCard: PvpHandCard;
  actorUid: string;
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
  active: boolean;
  hoverUnitUid: string | null;
  hoverZone: 'ally' | 'enemy' | null;
}

const RECONNECT_DELAYS_MS = [350, 700, 1200, 2000, 3000, 4000];
const MAX_HAND_PER_UNIT = 7;
const DRAG_THRESHOLD_PX = 8;

function getPvpWsUrl(): string {
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/ws/pvp`;
}

const ALLY_AOE_CARD_IDS = new Set(['sc_aegis', 'sc_sanctuary', 'sc_cheer']);

function getCardTargetMode(
  card: SkillCardDef,
): 'enemy_single' | 'ally_aoe' | 'ally_lowest' | 'self' {
  if (card.role === 'attacker' || card.role === 'tactician') return 'enemy_single';
  if (ALLY_AOE_CARD_IDS.has(card.id)) return 'ally_aoe';
  if (card.role === 'defender') return 'self';
  return 'ally_lowest';
}

function getLowestHpRatioUnit(units: PvpUnit[]): PvpUnit | undefined {
  return units
    .filter((u) => u.hp > 0)
    .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
}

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

export const PvpBattleScreen: React.FC<PvpBattleScreenProps> = ({
  session,
  difficulty,
  tempo,
  muted,
  stats,
  onSelectDifficulty,
  onSelectTempo,
  onToggleMute,
  onBattleComplete,
  onAbortToLobby,
}) => {
  const [state, setState] = useState<PvpClientState>(session.initialState);
  const [selectedActorUid, setSelectedActorUid] = useState<string>(() => {
    const first = session.initialState.units.find(
      (u) => u.seat === session.initialState.mySeat && u.hp > 0,
    );
    return first?.uid ?? '';
  });
  const [floats, setFloats] = useState<PvpFloatEvent[]>(session.initialFloats ?? []);
  const [hitUid, setHitUid] = useState<string | null>(null);
  const [actionBanner, setActionBanner] = useState<string | null>(null);
  const [showLog, setShowLog] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [confirmRetire, setConfirmRetire] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [endedPayload, setEndedPayload] = useState<PvpBattleEndPayload | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(90);
  const [connStatus, setConnStatus] = useState<'open' | 'reconnecting'>('open');
  const [opponentStatus, setOpponentStatus] = useState<{ connected: boolean; graceSeconds: number }>({
    connected: true,
    graceSeconds: 20,
  });
  const [dragState, setDragState] = useState<CardDragState | null>(null);
  const [hoveredHandUid, setHoveredHandUid] = useState<string | null>(null);

  const isMenuOpen = showMenu || showSettings;
  const cardDetail = useCardDetailPreview();
  const { hideDetail: hideCardDetail, showPinned: showCardDetailPinned } = cardDetail;

  const stateRef = useRef<PvpClientState>(state);
  stateRef.current = state;
  const socketRef = useRef<WebSocket>(session.socket);
  const resumeTokenRef = useRef<string | undefined>(
    session.resumeToken ?? session.initialState.resumeToken,
  );
  const endedRef = useRef(false);
  const unmountedRef = useRef(false);
  const reconnectAttemptRef = useRef(0);
  const reconnectTimerRef = useRef<number | null>(null);
  const handshakeTimerRef = useRef<number | null>(null);
  const bannerTimerRef = useRef<number | null>(null);
  const triggerReconnectRef = useRef<((closeCode?: number, immediate?: boolean) => void) | null>(null);
  const onAbortToLobbyRef = useRef(onAbortToLobby);
  onAbortToLobbyRef.current = onAbortToLobby;
  const onBattleCompleteRef = useRef(onBattleComplete);
  onBattleCompleteRef.current = onBattleComplete;

  const dragRef = useRef<CardDragState | null>(null);
  const dragSourceElRef = useRef<HTMLElement | null>(null);
  const dragAffordWarnedRef = useRef(false);

  const myUnits = useMemo(
    () => state.units.filter((u) => u.seat === state.mySeat),
    [state.units, state.mySeat],
  );
  const oppUnits = useMemo(
    () => state.units.filter((u) => u.seat !== state.mySeat),
    [state.units, state.mySeat],
  );

  const isMyTurn = state.activeSeat === state.mySeat && !endedPayload && connStatus === 'open';
  const myAp = state.apBySeat[state.mySeat] ?? 0;
  const oppAp = state.apBySeat[state.mySeat === 0 ? 1 : 0] ?? 0;

  const myUnitsRef = useRef<PvpUnit[]>(myUnits);
  const oppUnitsRef = useRef<PvpUnit[]>(oppUnits);
  const myApRef = useRef<number>(myAp);
  const isMyTurnRef = useRef<boolean>(isMyTurn);
  const isMenuOpenRef = useRef<boolean>(isMenuOpen);
  myUnitsRef.current = myUnits;
  oppUnitsRef.current = oppUnits;
  myApRef.current = myAp;
  isMyTurnRef.current = isMyTurn;
  isMenuOpenRef.current = isMenuOpen;

  const flashBanner = useCallback((text: string) => {
    setActionBanner(text);
    if (bannerTimerRef.current !== null) window.clearTimeout(bannerTimerRef.current);
    bannerTimerRef.current = window.setTimeout(() => setActionBanner(null), 1300);
  }, []);

  const sendMsg = useCallback((msg: PvpClientMessage) => {
    const ws = socketRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) {
      if (!endedRef.current && !unmountedRef.current) {
        triggerReconnectRef.current?.(undefined, true);
      }
      return;
    }
    try {
      ws.send(JSON.stringify(msg));
    } catch {
      if (!endedRef.current && !unmountedRef.current) {
        triggerReconnectRef.current?.(undefined, true);
      }
    }
  }, []);

  useEffect(() => {
    unmountedRef.current = false;
    endedRef.current = false;
    reconnectAttemptRef.current = 0;
    resumeTokenRef.current = session.resumeToken ?? session.initialState.resumeToken;
    if (resumeTokenRef.current) {
      savePvpResume(session.initialState.roomCode, resumeTokenRef.current);
    }

    const clearReconnectTimers = () => {
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      if (handshakeTimerRef.current !== null) {
        window.clearTimeout(handshakeTimerRef.current);
        handshakeTimerRef.current = null;
      }
    };

    const abortMatch = (reason: string) => {
      clearReconnectTimers();
      clearPvpResume();
      onAbortToLobbyRef.current(reason);
    };

    const scheduleReconnect = (closeCode?: number, immediate = false) => {
      if (unmountedRef.current || endedRef.current) return;
      const token = resumeTokenRef.current;
      if (immediate) {
        reconnectAttemptRef.current = 0;
      }
      const attempt = reconnectAttemptRef.current;
      if (!token || attempt >= RECONNECT_DELAYS_MS.length) {
        const codeText =
          typeof closeCode === 'number' && closeCode > 0 ? `（コード: ${closeCode}）` : '';
        abortMatch(`対戦サーバーとの接続が切断されました${codeText}。`);
        return;
      }
      setConnStatus('reconnecting');
      const delay = immediate ? 0 : RECONNECT_DELAYS_MS[attempt];
      reconnectAttemptRef.current = attempt + 1;
      clearReconnectTimers();
      reconnectTimerRef.current = window.setTimeout(() => {
        if (unmountedRef.current || endedRef.current) return;
        const prev = socketRef.current;
        if (prev && prev.readyState <= WebSocket.OPEN) {
          prev.onopen = null;
          prev.onmessage = null;
          prev.onerror = null;
          prev.onclose = null;
          try {
            prev.close();
          } catch {
            // ignore close errors
          }
        }
        let freshWs: WebSocket;
        try {
          freshWs = new WebSocket(getPvpWsUrl());
        } catch {
          scheduleReconnect(closeCode);
          return;
        }
        socketRef.current = freshWs;
        attachSocketHandlers(freshWs, true);
        handshakeTimerRef.current = window.setTimeout(() => {
          if (socketRef.current !== freshWs || freshWs.readyState === WebSocket.OPEN) return;
          try {
            freshWs.close();
          } catch {
            // ignore close errors
          }
        }, 5_000);
      }, delay);
    };
    triggerReconnectRef.current = scheduleReconnect;

    const attachSocketHandlers = (ws: WebSocket, isResume: boolean) => {
      if (isResume) {
        ws.onopen = () => {
          if (socketRef.current !== ws || unmountedRef.current || endedRef.current) return;
          if (handshakeTimerRef.current !== null) {
            window.clearTimeout(handshakeTimerRef.current);
            handshakeTimerRef.current = null;
          }
          const token = resumeTokenRef.current;
          if (!token) {
            abortMatch('再接続トークンが見つからないためロビーへ戻りました。');
            return;
          }
          try {
            ws.send(
              JSON.stringify({
                type: 'battle:resume',
                roomCode: stateRef.current.roomCode,
                resumeToken: token,
              } satisfies PvpClientMessage),
            );
          } catch {
            scheduleReconnect();
          }
        };
      }

      ws.onmessage = (event) => {
        if (socketRef.current !== ws) return;
        let msg: PvpServerMessage;
        try {
          msg = JSON.parse(String(event.data)) as PvpServerMessage;
        } catch {
          return;
        }

        if (msg.type === 'pong') return;

        if (msg.type === 'battle:state') {
          reconnectAttemptRef.current = 0;
          clearReconnectTimers();
          setConnStatus('open');
          if (msg.state.resumeToken) {
            resumeTokenRef.current = msg.state.resumeToken;
            savePvpResume(msg.state.roomCode, msg.state.resumeToken);
          }
          setState(msg.state);
          if (msg.actionBanner) {
            flashBanner(msg.actionBanner);
          }
          if (msg.hitUid) {
            setHitUid(msg.hitUid);
            window.setTimeout(
              () => setHitUid((curr) => (curr === msg.hitUid ? null : curr)),
              260,
            );
          }
          if (msg.floats && msg.floats.length > 0) {
            const incoming = msg.floats;
            setFloats((prev) => [...prev, ...incoming]);
            const ids = new Set(incoming.map((f) => f.id));
            window.setTimeout(() => {
              setFloats((prev) => prev.filter((f) => !ids.has(f.id)));
            }, 900);
          }
          if (msg.soundHint === 'attack') sound.attack((msg.soundCost ?? 1) + 1);
          else if (msg.soundHint === 'shield') sound.mana();
          else if (msg.soundHint === 'heal') sound.heal();
          else if (msg.soundHint === 'destroy') {
            sound.attack((msg.soundCost ?? 1) + 1);
            window.setTimeout(() => sound.destroy(), 140);
          } else if (msg.soundHint === 'turn_start') {
            sound.turnStart(msg.state.activeSeat === msg.state.mySeat);
          }
        } else if (msg.type === 'battle:opponent_status') {
          setOpponentStatus({
            connected: msg.connected,
            graceSeconds: msg.graceSeconds ?? 20,
          });
        } else if (msg.type === 'battle:resume_failed') {
          if (!endedRef.current) {
            abortMatch(msg.message);
          }
        } else if (msg.type === 'battle:ended') {
          endedRef.current = true;
          clearReconnectTimers();
          clearPvpResume();
          dragRef.current = null;
          setDragState(null);
          setConnStatus('open');
          const won = msg.winnerSeat === stateRef.current.mySeat;
          if (won) sound.victory();
          else sound.defeat();
          setEndedPayload(msg);
        }
      };

      ws.onerror = () => {
        // onclose will follow and trigger reconnect if needed
      };

      ws.onclose = (ev) => {
        if (socketRef.current !== ws) return;
        if (handshakeTimerRef.current !== null) {
          window.clearTimeout(handshakeTimerRef.current);
          handshakeTimerRef.current = null;
        }
        if (!endedRef.current && !unmountedRef.current) {
          scheduleReconnect(ev.code);
        }
      };
    };

    const initialWs = session.socket;
    socketRef.current = initialWs;
    attachSocketHandlers(initialWs, false);

    if (initialWs.readyState === WebSocket.CLOSED || initialWs.readyState === WebSocket.CLOSING) {
      scheduleReconnect();
    }

    const pingTimer = window.setInterval(() => {
      const ws = socketRef.current;
      if (ws && ws.readyState === WebSocket.OPEN && !endedRef.current) {
        try {
          ws.send(JSON.stringify({ type: 'ping' } satisfies PvpClientMessage));
        } catch {
          scheduleReconnect(undefined, true);
        }
      }
    }, 20_000);

    return () => {
      unmountedRef.current = true;
      triggerReconnectRef.current = null;
      window.clearInterval(pingTimer);
      clearReconnectTimers();
      if (bannerTimerRef.current !== null) {
        window.clearTimeout(bannerTimerRef.current);
        bannerTimerRef.current = null;
      }
      session.onDetach();
      const ws = socketRef.current;
      try {
        ws.onopen = null;
        ws.onmessage = null;
        ws.onerror = null;
        ws.onclose = null;
        if (ws.readyState <= WebSocket.OPEN) {
          ws.close();
        }
      } catch {
        // ignore close errors
      }
    };
  }, [session, flashBanner]);

  // Keep selected ally valid if defeated
  useEffect(() => {
    const aliveMine = myUnits.filter((u) => u.hp > 0);
    if (aliveMine.length > 0 && !aliveMine.some((u) => u.uid === selectedActorUid)) {
      setSelectedActorUid(aliveMine[0].uid);
    }
  }, [myUnits, selectedActorUid]);

  // Cancel any active drag when turn changes, menu opens, or connection drops
  useEffect(() => {
    if (!isMyTurn || isMenuOpen) {
      dragRef.current = null;
      setDragState(null);
      dragAffordWarnedRef.current = false;
    }
  }, [isMyTurn, isMenuOpen]);

  // Turn timer display
  useEffect(() => {
    const tick = () => {
      const deadline = stateRef.current.turnDeadlineMs ?? Date.now() + 90_000;
      setSecondsLeft(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
    };
    tick();
    const id = window.setInterval(tick, 500);
    return () => window.clearInterval(id);
  }, [state.turnDeadlineMs]);

  const playCardFromActor = useCallback(
    (actorUid: string, handCard: PvpHandCard, targetUid: string | null) => {
      if (!isMyTurnRef.current || isMenuOpenRef.current) return;
      if (handCard.card.cost > myApRef.current) {
        flashBanner(`行動力不足（必要 ${handCard.card.cost} / 残り ${myApRef.current}）`);
        return;
      }
      const actor = myUnitsRef.current.find((u) => u.uid === actorUid && u.hp > 0);
      if (!actor) return;
      sound.select();
      sendMsg({
        type: 'battle:play_card',
        actorUid,
        handCardUid: handCard.uid,
        targetUid,
      });
    },
    [flashBanner, sendMsg],
  );

  // Global pointer listeners matching CharacterBattleScreen.tsx drag-and-drop card play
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
        if (curr.handCard.card.cost > myApRef.current) {
          if (!dragAffordWarnedRef.current) {
            dragAffordWarnedRef.current = true;
            flashBanner(
              `行動力不足（必要 ${curr.handCard.card.cost} / 残り ${myApRef.current}）`,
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
        if (
          targetMode === 'enemy_single' &&
          oppUnitsRef.current.some((u) => u.uid === unitUid && u.hp > 0)
        ) {
          validUnitUid = unitUid;
        } else if (targetMode === 'self' && unitUid === curr.actorUid) {
          validUnitUid = unitUid;
        } else if (
          (targetMode === 'ally_lowest' || targetMode === 'ally_aoe') &&
          myUnitsRef.current.some((u) => u.uid === unitUid && u.hp > 0)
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
        const actorUnit = myUnitsRef.current.find((u) => u.uid === curr.actorUid);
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
      } else if (curr.hoverZone === 'ally' || curr.hoverUnitUid) {
        playCardFromActor(curr.actorUid, curr.handCard, null);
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

  const handleEndTurn = () => {
    if (!isMyTurn || isMenuOpen) return;
    sound.select();
    dragRef.current = null;
    setDragState(null);
    sendMsg({ type: 'battle:end_turn' });
  };

  const activeActor = useMemo(
    () => myUnits.find((u) => u.uid === selectedActorUid && u.hp > 0) ?? null,
    [myUnits, selectedActorUid],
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

  const activeZone = activeActor ? state.ownZones[activeActor.uid] : undefined;
  const activeHand = activeZone?.hand ?? [];
  const activeDeckCount = activeZone?.deckCount ?? 0;
  const activeDiscardCount = activeZone?.discardCount ?? 0;

  const enemyStats = useMemo(() => {
    let deck = 0;
    let hand = 0;
    let discard = 0;
    for (const u of oppUnits) {
      const z = state.opponentZones[u.uid];
      if (!z) continue;
      if (u.hp > 0) {
        deck += z.deckCount;
        hand += z.handCount;
      }
      discard += z.discardCount;
    }
    return { deck, hand, discard };
  }, [oppUnits, state.opponentZones]);

  const playerTotalHp = myUnits.reduce((s, u) => s + u.hp, 0);
  const playerTotalMaxHp = Math.max(1, myUnits.reduce((s, u) => s + u.maxHp, 0));
  const enemyTotalHp = oppUnits.reduce((s, u) => s + u.hp, 0);
  const enemyTotalMaxHp = Math.max(1, oppUnits.reduce((s, u) => s + u.maxHp, 0));

  const isDraggingActive = dragState?.active === true;
  const dragTargetMode = dragState?.active ? getCardTargetMode(dragState.handCard.card) : null;
  const lowestAllyUid = useMemo(() => getLowestHpRatioUnit(myUnits)?.uid ?? null, [myUnits]);
  const slotCount = Math.max(5, myUnits.length, oppUnits.length);

  // Renders each character inside its tabletop field slot (exact match to CharacterBattleScreen)
  const renderFieldSlot = (unit: PvpUnit | undefined, idx: number, side: 'player' | 'enemy') => {
    if (!unit || unit.hp <= 0) {
      return (
        <div
          key={`slot_${side}_${idx}`}
          className="flex-1 sm:flex-none min-w-0 h-full max-h-[168px] sm:max-h-none sm:aspect-[3/4.05] landscape-sm:aspect-[3/3.2] max-w-[148px] rounded-[8px] sm:rounded-[12px] border border-dashed border-[#6D7356]/55 bg-[#0C1412]/35 flex flex-col items-center justify-center text-[#5A6A63]"
        >
          {unit ? <span className="text-[9px] sm:text-[10px] font-bold opacity-65 text-center px-0.5">戦闘不能</span> : null}
        </div>
      );
    }

    const col = CHARACTER_COLOR_MAP[unit.config.color];
    const glow = ROLE_GLOW[unit.config.role];
    const roleMeta = ROLE_META[unit.config.role];
    const isSelectedActor = isMyTurn && side === 'player' && unit.uid === selectedActorUid;
    const isHit = hitUid === unit.uid;
    const hpPct = Math.max(0, Math.min(100, Math.round((unit.hp / Math.max(1, unit.maxHp)) * 100)));
    const unitFloats = floats.filter((f) => f.unitUid === unit.uid);

    const ownZone = side === 'player' ? state.ownZones[unit.uid] : undefined;
    const oppZone = side === 'enemy' ? state.opponentZones[unit.uid] : undefined;
    const unitHandCount = side === 'player' ? ownZone?.hand.length ?? 0 : oppZone?.handCount ?? 0;
    const unitDeckCount = side === 'player' ? ownZone?.deckCount ?? 0 : oppZone?.deckCount ?? 0;
    const unitDiscardCount =
      side === 'player' ? ownZone?.discardCount ?? 0 : oppZone?.discardCount ?? 0;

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
            ? 'linear-gradient(160deg, rgba(23, 58, 61, 0.72) 0%, #0D1219 65%, #070A0F 100%)'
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

        {/* Circular dark emblem artwork window */}
        <div className="flex-1 min-h-0 my-[3px] flex items-center justify-center relative overflow-hidden">
          <div
            className="w-[74%] aspect-square rounded-full border flex items-center justify-center bg-black/45"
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

  const turnStatusPhase: 'player' | 'enemy' | 'victory' | 'defeat' = endedPayload
    ? endedPayload.winnerSeat === state.mySeat
      ? 'victory'
      : 'defeat'
    : state.activeSeat === state.mySeat
    ? 'player'
    : 'enemy';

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
          <div className="flex items-center gap-2 px-3 landscape-sm:px-2.5 py-1.5 landscape-sm:py-1 rounded-[10px] border border-[#8E744C]/80 bg-[#1B1813]/88 shadow mt-1 sm:mt-4 landscape-sm:mt-0 min-w-0">
            <div className="w-7 h-7 landscape-sm:w-6 landscape-sm:h-6 rounded-[6px] bg-[#4A1C18] border border-[#B85848]/70 flex items-center justify-center shrink-0">
              <CardPictogram
                id={oppUnits[0]?.config.icon ?? 'mon_dragon'}
                color="#F2CFC6"
                accent="#4A1C18"
                className="w-5 h-5 landscape-sm:w-4 landscape-sm:h-4"
              />
            </div>
            <div className="leading-tight landscape-sm:flex landscape-sm:items-center landscape-sm:gap-2 min-w-0">
              <div className="flex items-center gap-1.5 text-[10px] font-bold text-[#D9CEB8] whitespace-nowrap">
                <span className="truncate max-w-[110px]">{state.opponentName}</span>
                <span className="font-num text-[9px] font-black px-1 py-0.5 rounded-[2px] border border-[#59B7E8]/60 bg-[#0E2838] text-[#8AD8FF]">
                  {state.roomCode}
                </span>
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
            相手AP {oppAp}/{state.maxAp} · 手札計 {enemyStats.hand}
          </span>
        </div>

        {/* Compact landscape opponent resource summary */}
        <div className="hidden landscape-sm:flex items-center gap-2 font-num text-[10px] font-bold text-[#DCD5C4] tabular-nums">
          <span>相手AP {oppAp}/{state.maxAp}</span>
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

      {/* Slim Reconnect / Opponent Disconnect Banner (only visible when needed) */}
      {(connStatus === 'reconnecting' || !opponentStatus.connected) && (
        <div
          role="status"
          className="relative z-20 mx-3 sm:mx-8 mt-0.5 px-3 py-1 rounded-[6px] flex items-center justify-center flex-wrap gap-2 text-[11px] font-black border border-[#C99A4E]/70 bg-[#2E200E]/92 text-[#FFE08A] shrink-0 shadow"
        >
          <span>
            {connStatus === 'reconnecting'
              ? '対戦サーバーへ再接続しています…'
              : `対戦相手の接続が不安定です（最大${opponentStatus.graceSeconds}秒待機中）`}
          </span>
          {connStatus === 'reconnecting' && (
            <>
              <button
                type="button"
                onClick={() => triggerReconnectRef.current?.(undefined, true)}
                className="px-2 py-0.5 rounded-[3px] border border-[#FFE08A]/80 bg-[#4A3416] hover:bg-[#5E421C] text-[10px] font-black text-[#FFF2C2] cursor-pointer"
              >
                今すぐ再接続
              </button>
              <button
                type="button"
                onClick={() => {
                  clearPvpResume();
                  onAbortToLobbyRef.current('再接続を中断してロビーへ戻りました。');
                }}
                className="px-2 py-0.5 rounded-[3px] border border-[#B0443A] bg-[#361412] hover:bg-[#4A1C18] text-[10px] font-black text-[#FFB8AE] cursor-pointer"
              >
                ロビーへ戻る
              </button>
            </>
          )}
        </div>
      )}

      {/* ===== CENTER TABLETOP ARENA (Enemy Slots / Divider + Turn Pill / Ally Slots) ===== */}
      <main className="flex-1 min-h-0 flex flex-col justify-center gap-2 sm:gap-3.5 landscape-sm:gap-1 pl-[max(0.5rem,env(safe-area-inset-left))] pr-[max(0.5rem,env(safe-area-inset-right))] sm:pl-[max(2rem,env(safe-area-inset-left))] sm:pr-[max(2rem,env(safe-area-inset-right))] py-1 landscape-sm:py-0.5">
        {/* Enemy Slots */}
        <div
          data-drop-zone="enemy"
          className={[
            'flex-1 min-h-[108px] landscape-sm:min-h-[76px] max-h-[210px] flex items-center justify-center gap-1 sm:gap-2.5 md:gap-4 landscape-sm:gap-2.5 rounded-[12px] sm:rounded-[16px] transition-colors px-1 sm:px-2 py-1 landscape-sm:py-0.5',
            isDraggingActive && dragTargetMode === 'enemy_single'
              ? 'bg-[#C2412D]/10 ring-1 ring-dashed ring-[#F6C85F]/55'
              : '',
          ].join(' ')}
        >
          {Array.from({ length: slotCount }).map((_, i) => renderFieldSlot(oppUnits[i], i, 'enemy'))}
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
              'relative z-10 shrink-0 px-2.5 sm:px-3 py-1 landscape-sm:py-0.5 rounded-full border-[1.5px] font-black text-[10px] sm:text-[11px] tracking-wide whitespace-nowrap shadow tabular-nums',
              turnStatusPhase === 'player'
                ? 'border-[#C9A86A] bg-[#1F1C14]/95 text-[#FFE08A]'
                : turnStatusPhase === 'enemy'
                ? 'border-[#E0685A] bg-[#2D1412]/95 text-[#FFC4BC]'
                : 'border-[#FFE08A] bg-[#2D220E]/95 text-[#FFF2C4]',
            ].join(' ')}
          >
            {turnStatusPhase === 'player'
              ? `あなた · T${state.turn} · ${secondsLeft}s`
              : turnStatusPhase === 'enemy'
              ? `相手 · T${state.turn} · ${secondsLeft}s`
              : turnStatusPhase === 'victory'
              ? `勝利 · T${state.turn}`
              : `敗北 · T${state.turn}`}
          </div>
        </div>

        {/* Ally Slots */}
        <div
          data-drop-zone="ally"
          className={[
            'relative flex-1 min-h-[108px] landscape-sm:min-h-[76px] max-h-[210px] flex items-center justify-center gap-1 sm:gap-2.5 md:gap-4 landscape-sm:gap-2.5 rounded-[12px] sm:rounded-[16px] transition-colors px-1 sm:px-2 py-1 landscape-sm:py-0.5',
            isDraggingActive &&
            (dragTargetMode === 'ally_aoe' ||
              dragTargetMode === 'ally_lowest' ||
              dragTargetMode === 'self')
              ? dragState?.hoverZone === 'ally'
                ? 'bg-[#2CC4B0]/18 ring-2 ring-dashed ring-[#5CEBD7]'
                : 'bg-[#2CC4B0]/10 ring-1 ring-dashed ring-[#6EE7B7]/55'
              : '',
          ].join(' ')}
        >
          {Array.from({ length: slotCount }).map((_, i) => renderFieldSlot(myUnits[i], i, 'player'))}
          {isDraggingActive && dragTargetMode === 'ally_aoe' && dragState?.hoverZone === 'ally' && (
            <div className="pointer-events-none absolute -top-3 left-1/2 -translate-x-1/2 z-20 px-3 py-0.5 rounded-full bg-[#1D6F72] border border-[#7CF0E6] text-[10px] font-black text-[#F4F1EA] shadow whitespace-nowrap">
              ドロップで味方全体に発動
            </div>
          )}
        </div>
      </main>

      {/* ===== LOWER ACTION STRIP ===== */}
      <div className="border-t border-[#6F7356]/40 pl-[max(0.625rem,env(safe-area-inset-left))] pr-[max(0.625rem,env(safe-area-inset-right))] sm:pl-[max(1.5rem,env(safe-area-inset-left))] sm:pr-[max(1.5rem,env(safe-area-inset-right))] pt-2 landscape-sm:pt-1 pb-1 landscape-sm:pb-0.5 flex items-center justify-between gap-2 shrink-0">
        {/* Left: Selected character & passive name */}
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
              {myAp}
              <span className="text-[12px] text-[#9FA9A3]">/{state.maxAp}</span>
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
            {activeActor ? `${activeActor.config.name}: ` : ''}山札 {activeDeckCount} · 捨て札{' '}
            {activeDiscardCount}
          </span>
          <button
            type="button"
            disabled={!isMyTurn || isMenuOpen}
            onClick={handleEndTurn}
            className="inline-flex items-center gap-1.5 min-h-[42px] landscape-sm:min-h-[34px] px-3.5 sm:px-5 landscape-sm:px-3.5 py-2 landscape-sm:py-1 rounded-[8px] border border-[#D4B172] bg-[#F4F1EA] hover:bg-white disabled:opacity-45 text-[#1A2124] font-black text-[12px] sm:text-[13px] landscape-sm:text-[11px] shadow cursor-pointer whitespace-nowrap transition-colors"
          >
            <span>
              {connStatus === 'reconnecting'
                ? '再接続中…'
                : state.activeSeat !== state.mySeat
                ? '相手行動中…'
                : 'ターン終了'}
            </span>
            {isMyTurn && <ArrowRight className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* ===== BOTTOM HAND ZONE (Discard / Fan Hand / Deck) ===== */}
      <footer className="relative z-20 pl-[max(0.5rem,env(safe-area-inset-left))] pr-[max(0.5rem,env(safe-area-inset-right))] sm:pl-[max(1.5rem,env(safe-area-inset-left))] sm:pr-[max(1.5rem,env(safe-area-inset-right))] pt-1.5 landscape-sm:pt-0.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] sm:pb-[max(0.875rem,env(safe-area-inset-bottom))] landscape-sm:pb-[max(0.25rem,env(safe-area-inset-bottom))] flex items-end justify-between gap-2 sm:gap-4 shrink-0 h-[146px] sm:h-[176px] landscape-sm:h-[88px] overflow-visible">
        {/* Far-Left: Selected Character Discard Pile */}
        <div className="hidden sm:flex landscape-sm:hidden flex-col items-center shrink-0">
          <div className="w-[68px] h-[94px] rounded-[9px] border border-dashed border-[#6D7356]/75 bg-[#0F1714]/45 flex flex-col items-center justify-center text-[#CFC8B6]">
            <span className="text-[10px] font-bold opacity-80">捨て札</span>
            <span className="font-num text-[18px] font-black leading-tight">
              {activeDiscardCount}
            </span>
          </div>
          <span className="text-[10px] font-bold text-[#DCD5C4] mt-1 tabular-nums">
            捨て札 {activeDiscardCount}
          </span>
        </div>

        {/* Center: Gentle Fan-Shaped Hand of Dark Glowing Skill Cards */}
        <div className="flex-1 min-w-0 h-full flex flex-col items-center justify-end gap-1 landscape-sm:gap-0 overflow-visible">
          <div className="landscape-sm:hidden text-[10px] font-bold text-[#C9C2B0]/90 leading-none truncate max-w-full px-1">
            {activeActor ? (
              <>
                <span className="sm:hidden">{activeActor.config.name}（{activeHand.length}/{MAX_HAND_PER_UNIT}）· ドラッグ使用 / タップ詳細</span>
                <span className="hidden sm:inline">{activeActor.config.name}の手札（{activeHand.length}/{MAX_HAND_PER_UNIT} · コスト順） · ドラッグで使用 / タップ・0.5秒ホバーで詳細</span>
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
                const affordable = isMyTurn && card.cost <= myAp && !isMenuOpen;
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

                const borderColor = isHovered ? '#7CF0E6' : affordable ? meta.border : '#5A554B';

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
                        if (!isMyTurn) {
                          // Still allow tap-to-inspect during opponent's turn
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
                      {/* Top Cost / Rarity / Tag Bar */}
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
      {isDraggingActive &&
        dragState &&
        (() => {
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
                          ? oppUnits.find((u) => u.uid === dragState.hoverUnitUid)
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

      {/* ===== Collapsible Battle Log Drawer (matches CharacterBattleScreen) ===== */}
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
            {state.logs.map((item) => {
              const logCard = item.cardId ? SKILL_CARD_MAP[item.cardId] : undefined;
              const sideType =
                item.seat === 'system'
                  ? 'system'
                  : item.seat === state.mySeat
                  ? 'player'
                  : 'enemy';
              return (
                <div
                  key={item.id}
                  className={[
                    'px-2 py-1.5 rounded-[4px] border-l-2 bg-[#0E1613]/85',
                    sideType === 'player'
                      ? 'border-[#52DFCE] text-[#E6FBF8]'
                      : sideType === 'enemy'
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
                          sourceKey: `pvp_log_${item.id}`,
                          stopPropagation: true,
                        })}
                        className={[
                          'inline underline decoration-[1.5px] underline-offset-[3px] font-black cursor-pointer hover:text-white transition-colors',
                          sideType === 'enemy'
                            ? 'text-[#FFC0B5] decoration-[#FFC0B5]'
                            : 'text-[#FFE08A] decoration-[#FFE08A]',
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

      {/* ===== Pause / Menu Modal (matches CharacterBattleScreen) ===== */}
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
                    このオンライン対戦を終了し、敗北として記録されます。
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
                      setShowMenu(false);
                      setConfirmRetire(false);
                      sendMsg({ type: 'battle:forfeit' });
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

      {/* ===== Victory / Defeat Emblem Sequences matching single-player flow ===== */}
      {endedPayload && endedPayload.winnerSeat === state.mySeat && (
        <VictoryEmblemOverlay
          onComplete={() => onBattleCompleteRef.current(endedPayload, stateRef.current)}
        />
      )}
      {endedPayload && endedPayload.winnerSeat !== state.mySeat && (
        <DefeatEmblemOverlay
          onComplete={() => onBattleCompleteRef.current(endedPayload, stateRef.current)}
        />
      )}
    </div>
  );
};
