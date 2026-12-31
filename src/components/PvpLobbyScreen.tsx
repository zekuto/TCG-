import React, { useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Globe,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  Swords,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { CHARACTER_COLOR_MAP, CharacterConfig, ROLE_META } from '../game/characters';
import { CardPictogram } from '../game/pictograms';
import { sound } from '../game/sound';
import type {
  PvpClientMessage,
  PvpClientState,
  PvpFloatEvent,
  PvpRoomSummary,
  PvpSeat,
  PvpServerMessage,
} from '../game/pvpProtocol';
import type { BattleMatchStats } from './DefeatResultScreen';
import { AccountIdContext } from './ConsoleBottomBar';
import { clearPvpResume, loadPvpResume, savePvpResume } from '../game/pvpResume';

export interface PvpBattleStartPayload {
  socket: WebSocket;
  initialState: PvpClientState;
  initialFloats?: PvpFloatEvent[];
  resumeToken?: string;
  onDetach: () => void;
}

export interface PvpBattleEndPayload {
  winnerSeat: PvpSeat;
  reason: 'ko' | 'forfeit' | 'disconnect';
  turns: number;
  myMatchStats: BattleMatchStats;
}

interface PvpLobbyScreenProps {
  squad: CharacterConfig[];
  formationName: string;
  initialError?: string | null;
  onBack: () => void;
  onMatchStarted: (payload: PvpBattleStartPayload) => void;
}

function getWsUrl(): string {
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/ws/pvp`;
}

export const PvpLobbyScreen: React.FC<PvpLobbyScreenProps> = ({
  squad,
  formationName,
  initialError,
  onBack,
  onMatchStarted,
}) => {
  const accountId = useContext(AccountIdContext);
  const [displayName, setDisplayName] = useState<string>(accountId || 'PD-01');
  const [connState, setConnState] = useState<'connecting' | 'open' | 'closed'>('connecting');
  const [rooms, setRooms] = useState<PvpRoomSummary[]>([]);
  const [joinCode, setJoinCode] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [waiting, setWaiting] = useState<{
    roomCode: string;
    isPublic: boolean;
    isQuickMatch: boolean;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(initialError ?? null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (initialError) {
      setErrorMsg(initialError);
    }
  }, [initialError]);

  const wsRef = useRef<WebSocket | null>(null);
  const handedOffRef = useRef(false);
  const unmountedRef = useRef(false);
  const reconnectAttemptRef = useRef(0);
  const reconnectTimerRef = useRef<number | null>(null);
  const handshakeTimerRef = useRef<number | null>(null);
  const onMatchStartedRef = useRef(onMatchStarted);
  onMatchStartedRef.current = onMatchStarted;

  const clearTimers = useCallback(() => {
    if (reconnectTimerRef.current !== null) {
      window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    if (handshakeTimerRef.current !== null) {
      window.clearTimeout(handshakeTimerRef.current);
      handshakeTimerRef.current = null;
    }
  }, []);

  const connect = useCallback(() => {
    if (unmountedRef.current || handedOffRef.current) return;
    clearTimers();
    const prev = wsRef.current;
    if (prev) {
      prev.onopen = null;
      prev.onmessage = null;
      prev.onerror = null;
      prev.onclose = null;
      if (prev.readyState <= WebSocket.OPEN) {
        try {
          prev.close();
        } catch {
          // ignore close errors
        }
      }
      wsRef.current = null;
    }

    setConnState('connecting');
    let ws: WebSocket;
    try {
      ws = new WebSocket(getWsUrl());
    } catch {
      setConnState('closed');
      setErrorMsg('WebSocket接続の初期化に失敗しました。');
      return;
    }
    wsRef.current = ws;

    handshakeTimerRef.current = window.setTimeout(() => {
      if (wsRef.current !== ws || ws.readyState === WebSocket.OPEN) return;
      try {
        ws.close();
      } catch {
        // ignore close errors
      }
    }, 5_000);

    ws.onopen = () => {
      if (wsRef.current !== ws || handedOffRef.current || unmountedRef.current) return;
      if (handshakeTimerRef.current !== null) {
        window.clearTimeout(handshakeTimerRef.current);
        handshakeTimerRef.current = null;
      }
      reconnectAttemptRef.current = 0;
      setConnState('open');
      try {
        const pendingResume = loadPvpResume();
        if (pendingResume) {
          ws.send(
            JSON.stringify({
              type: 'battle:resume',
              roomCode: pendingResume.roomCode,
              resumeToken: pendingResume.resumeToken,
            } satisfies PvpClientMessage),
          );
        }
        ws.send(JSON.stringify({ type: 'room:list' } satisfies PvpClientMessage));
      } catch {
        // onclose will handle reconnect
      }
    };

    ws.onmessage = (event) => {
      if (wsRef.current !== ws) return;
      let msg: PvpServerMessage;
      try {
        msg = JSON.parse(String(event.data)) as PvpServerMessage;
      } catch {
        return;
      }
      if (msg.type === 'pong') return;
      if (msg.type === 'room:list') {
        setRooms(msg.rooms);
      } else if (msg.type === 'room:waiting') {
        setErrorMsg(null);
        setWaiting({
          roomCode: msg.roomCode,
          isPublic: msg.isPublic,
          isQuickMatch: msg.isQuickMatch,
        });
      } else if (msg.type === 'room:error') {
        setErrorMsg(msg.message);
        setWaiting(null);
      } else if (msg.type === 'battle:resume_failed') {
        // Silently discard stale resume tokens when landing back in lobby
        clearPvpResume();
      } else if (msg.type === 'battle:state') {
        // Persist resume token immediately before switching screens
        if (msg.state.resumeToken) {
          savePvpResume(msg.state.roomCode, msg.state.resumeToken);
        }
        // Hand off live socket directly to PvpBattleScreen
        handedOffRef.current = true;
        clearTimers();
        ws.onopen = null;
        ws.onmessage = null;
        ws.onclose = null;
        ws.onerror = null;
        onMatchStartedRef.current({
          socket: ws,
          initialState: msg.state,
          initialFloats: msg.floats,
          resumeToken: msg.state.resumeToken,
          onDetach: () => {
            if (wsRef.current === ws) {
              wsRef.current = null;
            }
          },
        });
      }
    };

    ws.onerror = () => {
      if (wsRef.current !== ws) return;
      setErrorMsg('オンライン対戦サーバーへの接続エラーが発生しました。再接続を試みます…');
    };

    ws.onclose = () => {
      if (wsRef.current !== ws) return;
      if (handshakeTimerRef.current !== null) {
        window.clearTimeout(handshakeTimerRef.current);
        handshakeTimerRef.current = null;
      }
      if (handedOffRef.current || unmountedRef.current) return;
      setWaiting(null);
      const retryDelays = [500, 1200, 2500, 4000];
      const attempt = reconnectAttemptRef.current;
      if (attempt < retryDelays.length) {
        reconnectAttemptRef.current = attempt + 1;
        setConnState('connecting');
        reconnectTimerRef.current = window.setTimeout(() => {
          connect();
        }, retryDelays[attempt]);
      } else {
        setConnState('closed');
        setErrorMsg('オンライン対戦サーバーへ接続できませんでした。「再接続」をお試しください。');
      }
    };
  }, [clearTimers]);

  const sendMsg = useCallback(
    (msg: PvpClientMessage) => {
      const ws = wsRef.current;
      if (!ws || ws.readyState !== WebSocket.OPEN) {
        setErrorMsg('サーバーに接続されていません。再接続をお試しください。');
        return false;
      }
      try {
        ws.send(JSON.stringify(msg));
        return true;
      } catch {
        setErrorMsg('送信中に接続が切断されました。再接続を試みます…');
        reconnectAttemptRef.current = 0;
        connect();
        return false;
      }
    },
    [connect],
  );

  useEffect(() => {
    unmountedRef.current = false;
    handedOffRef.current = false;
    reconnectAttemptRef.current = 0;
    connect();
    const pingTimer = window.setInterval(() => {
      const ws = wsRef.current;
      if (!handedOffRef.current && ws && ws.readyState === WebSocket.OPEN) {
        try {
          ws.send(JSON.stringify({ type: 'ping' } satisfies PvpClientMessage));
        } catch {
          // onclose handles reconnect
        }
      }
    }, 20_000);
    return () => {
      unmountedRef.current = true;
      window.clearInterval(pingTimer);
      clearTimers();
      if (!handedOffRef.current && wsRef.current) {
        try {
          wsRef.current.onopen = null;
          wsRef.current.onmessage = null;
          wsRef.current.onerror = null;
          wsRef.current.onclose = null;
          if (wsRef.current.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({ type: 'room:leave' } satisfies PvpClientMessage));
          }
          if (wsRef.current.readyState <= WebSocket.OPEN) {
            wsRef.current.close();
          }
        } catch {
          // ignore close errors
        }
        wsRef.current = null;
      }
    };
  }, [clearTimers, connect]);

  const handleQuickMatch = () => {
    sound.select();
    setErrorMsg(null);
    sendMsg({
      type: 'room:quick_match',
      displayName: displayName.trim() || accountId || 'PLAYER',
      squad,
    });
  };

  const handleCreateRoom = () => {
    sound.select();
    setErrorMsg(null);
    sendMsg({
      type: 'room:create',
      displayName: displayName.trim() || accountId || 'PLAYER',
      squad,
      isPublic,
    });
  };

  const handleJoinRoom = (code: string) => {
    sound.select();
    const cleaned = code.trim().toUpperCase();
    if (!cleaned) {
      setErrorMsg('ルームコードを入力してください。');
      return;
    }
    setErrorMsg(null);
    sendMsg({
      type: 'room:join',
      roomCode: cleaned,
      displayName: displayName.trim() || accountId || 'PLAYER',
      squad,
    });
  };

  const handleCancelWait = () => {
    sound.select();
    sendMsg({ type: 'room:leave' });
    setWaiting(null);
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="relative h-dvh w-full overflow-hidden select-none bg-[#0D0A09] text-[#F2E9CE] flex flex-col">
      {/* Atmospheric console background */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at 50% 18%, rgba(28, 72, 92, 0.34) 0%, rgba(16, 12, 10, 0.96) 62%, #070504 100%)',
        }}
      />

      {/* Top Header */}
      <header className="relative z-10 flex items-center justify-between gap-3 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] sm:pl-[max(1.75rem,env(safe-area-inset-left))] sm:pr-[max(1.75rem,env(safe-area-inset-right))] pt-[max(0.75rem,env(safe-area-inset-top))] landscape-sm:pt-[max(0.4rem,env(safe-area-inset-top))] pb-3 landscape-sm:pb-2 border-b border-[#8C6A3E]/65 bg-gradient-to-b from-[#231912] to-[#130E0A] shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => {
              sound.select();
              onBack();
            }}
            className="min-h-[42px] landscape-sm:min-h-[34px] px-3.5 py-2 landscape-sm:py-1 rounded-[3px] border border-[#9E784B] bg-[#261B13] hover:bg-[#36261B] text-[12.5px] font-black text-[#F2E9CE] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            戻る
          </button>
          <div className="min-w-0">
            <div className="font-num text-[10px] landscape-sm:text-[9px] font-bold tracking-[0.2em] text-[#7BD4FF]">
              SECTOR 05 · ONLINE PVP
            </div>
            <h1 className="text-[18px] sm:text-[21px] landscape-sm:text-[15px] font-black tracking-wide text-[#FAF0D6] leading-tight truncate">
              オンライン対戦ロビー
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div
            className={[
              'px-2.5 py-1 rounded-[3px] border text-[11px] font-black inline-flex items-center gap-1.5',
              connState === 'open'
                ? 'border-[#3FA35C] bg-[#13291A] text-[#9EF2B6]'
                : connState === 'connecting'
                  ? 'border-[#C99A4E] bg-[#2B2012] text-[#FFE08A]'
                  : 'border-[#B83B32] bg-[#2B1210] text-[#FF9E92]',
            ].join(' ')}
          >
            {connState === 'open' ? (
              <Wifi className="w-3.5 h-3.5" />
            ) : connState === 'connecting' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <WifiOff className="w-3.5 h-3.5" />
            )}
            <span className="hidden sm:inline">
              {connState === 'open' ? '接続済み' : connState === 'connecting' ? '接続中…' : '切断'}
            </span>
          </div>
          {connState === 'closed' && (
            <button
              type="button"
              onClick={connect}
              className="px-2.5 py-1 rounded-[3px] border border-[#9E784B] bg-[#261B13] hover:bg-[#36261B] text-[11px] font-black text-[#FFE08A] cursor-pointer"
            >
              再接続
            </button>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 min-h-0 overflow-y-auto thin-scroll pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] sm:pl-[max(1.75rem,env(safe-area-inset-left))] sm:pr-[max(1.75rem,env(safe-area-inset-right))] pt-5 landscape-sm:pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] landscape-sm:pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="max-w-[1040px] mx-auto grid grid-cols-1 landscape-sm:grid-cols-[1.05fr_0.95fr] lg:grid-cols-[1.05fr_0.95fr] gap-4 landscape-sm:gap-3">
          {/* LEFT COLUMN: Profile, Squad, Quick Match & Room Creation */}
          <div className="space-y-4 landscape-sm:space-y-3">
            {errorMsg && (
              <div
                role="alert"
                className="rounded-[4px] border border-[#C9483B] bg-[#361310] px-3.5 py-2.5 text-[12.5px] font-bold text-[#FFB4AA] flex items-start justify-between gap-2"
              >
                <span>{errorMsg}</span>
                <button
                  type="button"
                  onClick={() => setErrorMsg(null)}
                  className="w-8 h-8 -m-1 flex items-center justify-center text-[#FF9E92] hover:text-white cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Player Name + Active Squad Card */}
            <section className="rounded-[4px] border-[2px] border-[#9E784B] bg-gradient-to-b from-[#211812] to-[#140F0B] p-4 space-y-3 shadow-[0_10px_28px_rgba(0,0,0,0.75)]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="flex-1 min-w-[200px] space-y-1">
                  <span className="text-[11px] font-black text-[#D9BF8E]">プレイヤー名（対戦相手に表示）</span>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    maxLength={20}
                    placeholder="プレイヤー名"
                    className="w-full min-h-[42px] px-3 py-2 rounded-[3px] border border-[#8C6A3E] bg-[#0F0B08] text-[#FAF0D6] font-num font-bold text-[14px] focus:outline-none focus:border-[#FFE08A]"
                  />
                </label>
                <div className="text-right">
                  <div className="text-[10px] font-bold text-[#B8A27C]">出撃編成</div>
                  <div className="text-[13px] font-black text-[#FFE08A]">
                    {formationName}（{squad.length}人）
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {squad.map((c) => {
                  const col = CHARACTER_COLOR_MAP[c.color];
                  const rm = ROLE_META[c.role];
                  return (
                    <div
                      key={c.id}
                      className="rounded-[3px] border bg-black/50 p-1.5 flex flex-col items-center gap-1"
                      style={{ borderColor: `${col.borderHex}99` }}
                    >
                      <div
                        className="w-9 h-9 rounded-full border flex items-center justify-center"
                        style={{ borderColor: col.borderHex, backgroundColor: `${col.softHex}44` }}
                      >
                        <CardPictogram id={c.icon} color={col.borderHex} accent="#0C1016" className="w-[68%] h-[68%]" />
                      </div>
                      <div className="text-[10px] font-black text-[#F5ECD4] truncate w-full text-center">
                        {c.name}
                      </div>
                      <div className="text-[8.5px] font-bold text-[#BFA988]">{rm.shortLabel}</div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Quick Match & Create Room Controls */}
            <section className="rounded-[4px] border-[2px] border-[#9E784B] bg-gradient-to-b from-[#211812] to-[#140F0B] p-4 space-y-3.5 shadow-[0_10px_28px_rgba(0,0,0,0.75)]">
              <button
                type="button"
                disabled={connState !== 'open' || Boolean(waiting)}
                onClick={handleQuickMatch}
                className="w-full py-3.5 rounded-[4px] border-[2px] border-[#FFE899] bg-gradient-to-b from-[#EAB731] to-[#B47A14] hover:brightness-110 disabled:opacity-55 text-[#1A1106] font-black text-[15px] tracking-wider inline-flex items-center justify-center gap-2 shadow-[0_6px_20px_rgba(234,183,49,0.35)] cursor-pointer transition-all"
              >
                <Swords className="w-5 h-5" />
                クイックマッチ（即マッチング）
              </button>

              <div className="h-[1px] bg-[#8C6A3E]/35" />

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-[12px] font-black text-[#E8CFA0]">カスタムルームを作成</div>
                <button
                  type="button"
                  onClick={() => setIsPublic((p) => !p)}
                  className={[
                    'min-h-[38px] px-3 py-1.5 rounded-[3px] border text-[11.5px] font-black inline-flex items-center gap-1.5 cursor-pointer',
                    isPublic
                      ? 'border-[#4AA8D9] bg-[#102636] text-[#8AD8FF]'
                      : 'border-[#8C6A3E] bg-[#211812] text-[#D8C29C]',
                  ].join(' ')}
                >
                  {isPublic ? <Globe className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                  {isPublic ? '公開ルーム' : '非公開（コードのみ）'}
                </button>
              </div>

              <button
                type="button"
                disabled={connState !== 'open' || Boolean(waiting)}
                onClick={handleCreateRoom}
                className="w-full min-h-[46px] py-2.5 rounded-[4px] border-[2px] border-[#4CA8D9] bg-gradient-to-b from-[#17405A] to-[#0D2536] hover:brightness-115 disabled:opacity-55 text-[#D8F2FF] font-black text-[13.5px] inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                ルームを作成する
              </button>
            </section>
          </div>

          {/* RIGHT COLUMN: Waiting State OR Join Code + Public Room List */}
          <div className="space-y-4">
            {waiting ? (
              <section className="rounded-[4px] border-[2px] border-[#59B7E8] bg-gradient-to-b from-[#112433] to-[#0B1720] p-6 text-center space-y-4 shadow-[0_12px_32px_rgba(0,0,0,0.8)]">
                <div className="inline-flex items-center justify-center w-14 h-14 rounded-full border-2 border-[#7BD4FF]/70 bg-[#0D2A3D] mx-auto">
                  <Loader2 className="w-7 h-7 text-[#7BD4FF] animate-spin" />
                </div>
                <div className="space-y-1">
                  <h2 className="text-[18px] font-black text-[#E8F7FF]">
                    {waiting.isQuickMatch ? '対戦相手を探しています…' : '相手の参加を待っています…'}
                  </h2>
                  <p className="text-[12px] text-[#A9CCE0]">
                    別のタブ・別の端末から同じルームコードで参加すると、即座に対戦が始まります。
                  </p>
                </div>

                <div className="rounded-[4px] border border-[#59B7E8]/60 bg-black/50 p-3.5 inline-flex items-center gap-3 mx-auto">
                  <div>
                    <div className="text-[9.5px] font-bold tracking-[0.2em] text-[#8AC4E3]">
                      ROOM CODE
                    </div>
                    <div className="font-num text-[28px] font-black tracking-[0.22em] text-[#FFE08A] leading-none mt-1">
                      {waiting.roomCode}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyCode(waiting.roomCode)}
                    className="px-3 py-2 rounded-[3px] border border-[#8AC4E3]/70 bg-[#15354B] hover:bg-[#1E4A68] text-[11px] font-black text-[#E0F5FF] inline-flex items-center gap-1 cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-[#8BF5A8]" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? 'コピー済' : 'コピー'}
                  </button>
                </div>

                <div>
                  <button
                    type="button"
                    onClick={handleCancelWait}
                    className="px-6 py-2 rounded-[3px] border border-[#B84A40] bg-[#361412] hover:bg-[#4B1B18] text-[#FFC0B8] font-black text-[12.5px] cursor-pointer"
                  >
                    待機をキャンセル
                  </button>
                </div>
              </section>
            ) : (
              <>
                {/* Join by Room Code */}
                <section className="rounded-[4px] border-[2px] border-[#9E784B] bg-gradient-to-b from-[#211812] to-[#140F0B] p-4 space-y-2.5 shadow-[0_10px_28px_rgba(0,0,0,0.75)]">
                  <div className="text-[12px] font-black text-[#E8CFA0]">
                    ルームコードで参加
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleJoinRoom(joinCode);
                    }}
                    className="flex gap-2"
                  >
                    <input
                      type="text"
                      value={joinCode}
                      onChange={(e) => setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))}
                      placeholder="例: AB12CD"
                      maxLength={6}
                      className="flex-1 min-h-[44px] px-3 py-2 rounded-[3px] border border-[#8C6A3E] bg-[#0F0B08] text-[#FFE08A] font-num font-black tracking-[0.2em] text-[15px] uppercase focus:outline-none focus:border-[#FFE08A]"
                    />
                    <button
                      type="submit"
                      disabled={connState !== 'open' || joinCode.trim().length < 4}
                      className="min-h-[44px] px-5 py-2 rounded-[3px] border-[2px] border-[#C9A060] bg-gradient-to-b from-[#3A2B1D] to-[#211810] hover:brightness-115 disabled:opacity-50 text-[#FAF0D6] font-black text-[13px] cursor-pointer shrink-0"
                    >
                      参加
                    </button>
                  </form>
                </section>

                {/* Live Public Rooms List */}
                <section className="rounded-[4px] border-[2px] border-[#9E784B] bg-gradient-to-b from-[#211812] to-[#140F0B] p-4 space-y-3 shadow-[0_10px_28px_rgba(0,0,0,0.75)]">
                  <div className="flex items-center justify-between">
                    <div className="inline-flex items-center gap-1.5 text-[12px] font-black text-[#E8CFA0]">
                      <Users className="w-4 h-4 text-[#7BD4FF]" />
                      待機中の公開ルーム（{rooms.length}）
                    </div>
                    <button
                      type="button"
                      disabled={connState !== 'open'}
                      onClick={() => {
                        sound.select();
                        sendMsg({ type: 'room:list' });
                      }}
                      className="px-2 py-1 rounded-[3px] border border-[#7D5E38] bg-[#261B13] hover:bg-[#36261B] text-[11px] font-bold text-[#D9BF8E] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className="w-3 h-3" />
                      更新
                    </button>
                  </div>

                  {rooms.length === 0 ? (
                    <div className="rounded-[3px] border border-dashed border-[#7D5E38]/55 bg-black/35 py-8 px-4 text-center space-y-1">
                      <div className="text-[12.5px] font-bold text-[#C8B89A]">
                        現在待機中の公開ルームはありません
                      </div>
                      <div className="text-[11px] text-[#94856B]">
                        「クイックマッチ」または「ルームを作成する」から対戦を始められます。
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-[260px] overflow-y-auto thin-scroll pr-1">
                      {rooms.map((r) => (
                        <div
                          key={r.code}
                          className="rounded-[3px] border border-[#8C6A3E]/70 bg-black/45 px-3 py-2 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-num text-[12px] font-black tracking-[0.14em] text-[#7BD4FF]">
                                {r.code}
                              </span>
                              <span className="text-[13px] font-black text-[#FAF0D6] truncate">
                                {r.hostName}
                              </span>
                            </div>
                            <div className="text-[10px] font-bold text-[#BFA988]">
                              編成 {r.hostSquadCount}人 · 待機中
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleJoinRoom(r.code)}
                            className="min-h-[40px] px-4 py-2 rounded-[3px] border border-[#FFE08A] bg-gradient-to-b from-[#C89424] to-[#8C6210] hover:brightness-110 text-[#1A1106] font-black text-[12px] cursor-pointer shrink-0"
                          >
                            参加する
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};
