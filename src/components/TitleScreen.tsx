import React, { useState } from 'react';
import {
  Eye,
  EyeOff,
  KeyRound,
  LogIn,
  LogOut,
  Play,
  Trash2,
  UserPlus,
  UserRoundCog,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  AccountSaveData,
  AccountSummary,
  changeAccountPassword,
  deleteAccount,
  listAccountSummaries,
  loginAccount,
  logoutToGuest,
  registerAccount,
} from '../game/accounts';
import {
  DeckId,
  Difficulty,
  MatchStats,
  TEMPO_LABEL,
  TempoMode,
} from '../game/types';
import { CardPictogram } from '../game/pictograms';
import {
  PARCHMENT_BTN_STYLE,
  PARCHMENT_INSET_CLASS,
  ParchmentModalFrame,
} from './ParchmentFrame';

interface TitleScreenProps {
  selectedDeck: DeckId;
  onSelectDeck: (id: DeckId) => void;
  activeFormationName?: string;
  activeFormationIcon?: string;
  deployedCount?: number;
  totalCharacters?: number;
  difficulty: Difficulty;
  onSelectDifficulty: (d: Difficulty) => void;
  tempo: TempoMode;
  onSelectTempo: (t: TempoMode) => void;
  stats: MatchStats;
  muted: boolean;
  onToggleMute: () => void;
  activeAccount: AccountSummary | null;
  onBuildSeedSave: (inheritCurrent: boolean) => AccountSaveData;
  onAccountChanged: (summary: AccountSummary | null, loadedSave?: AccountSaveData) => void;
  onStart: () => void;
}

const BACKDROP_EMBLEMS = [
  {
    pictogram: 'mon_wolf',
    color: '#D86344',
    soft: '#3A1D1B',
    border: '#7F2E24',
    pos: 'left-[8%] top-[14%] -rotate-16 w-[132px] sm:w-[168px] h-[186px] sm:h-[234px] opacity-32',
  },
  {
    pictogram: 'mon_golem',
    color: '#7EA5B5',
    soft: '#17252B',
    border: '#3C5B68',
    pos: 'right-[10%] top-[12%] rotate-14 w-[128px] sm:w-[162px] h-[180px] sm:h-[228px] opacity-28',
  },
  {
    pictogram: 'mon_owl',
    color: '#EAB731',
    soft: '#2C2311',
    border: '#7C5D1B',
    pos: 'left-[22%] bottom-[22%] rotate-8 w-[108px] sm:w-[132px] h-[152px] sm:h-[184px] opacity-22',
  },
  {
    pictogram: 'mon_deer',
    color: '#4F9E78',
    soft: '#142B24',
    border: '#2B6851',
    pos: 'right-[22%] bottom-[20%] -rotate-10 w-[108px] sm:w-[132px] h-[152px] sm:h-[184px] opacity-22',
  },
];

export const TitleScreen: React.FC<TitleScreenProps> = ({
  activeFormationName = '第一編成・均衡',
  activeFormationIcon = 'mon_dragon',
  deployedCount = 6,
  totalCharacters = 12,
  difficulty,
  tempo,
  stats,
  muted,
  onToggleMute,
  activeAccount,
  onBuildSeedSave,
  onAccountChanged,
  onStart,
}) => {
  type AccountTab = 'status' | 'login' | 'register' | 'password' | 'delete';
  const [activePanel, setActivePanel] = useState<'account' | 'cacheCleared' | null>(null);
  const [accountTab, setAccountTab] = useState<AccountTab>('status');
  const [savedAccounts, setSavedAccounts] = useState<AccountSummary[]>([]);

  const [loginId, setLoginId] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [regId, setRegId] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regPasswordConfirm, setRegPasswordConfirm] = useState('');
  const [inheritGuest, setInheritGuest] = useState(true);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newPasswordConfirm, setNewPasswordConfirm] = useState('');
  const [deletePassword, setDeletePassword] = useState('');

  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'error' | 'success'; text: string } | null>(null);

  const openAccountModal = () => {
    setSavedAccounts(listAccountSummaries());
    setFeedback(null);
    setShowPw(false);
    setLoginPassword('');
    setRegPassword('');
    setRegPasswordConfirm('');
    setCurrentPassword('');
    setNewPassword('');
    setNewPasswordConfirm('');
    setDeletePassword('');
    setAccountTab(activeAccount ? 'status' : 'login');
    setActivePanel((p) => (p === 'account' ? null : 'account'));
  };

  const resetFormsAndFeedback = (nextTab: AccountTab) => {
    setAccountTab(nextTab);
    setFeedback(null);
    setShowPw(false);
    setLoginPassword('');
    setRegPassword('');
    setRegPasswordConfirm('');
    setCurrentPassword('');
    setNewPassword('');
    setNewPasswordConfirm('');
    setDeletePassword('');
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setFeedback(null);
    const res = await loginAccount(loginId, loginPassword);
    setBusy(false);
    if (!res.ok) {
      setFeedback({ kind: 'error', text: res.error });
      return;
    }
    onAccountChanged(res.summary, res.save);
    setSavedAccounts(listAccountSummaries());
    setLoginPassword('');
    setFeedback({ kind: 'success', text: `ID「${res.summary.displayId}」でログインしました。` });
    setAccountTab('status');
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (regPassword !== regPasswordConfirm) {
      setFeedback({ kind: 'error', text: '確認用パスワードが一致しません。' });
      return;
    }
    setBusy(true);
    setFeedback(null);
    const seed = onBuildSeedSave(inheritGuest);
    const res = await registerAccount(regId, regPassword, seed);
    setBusy(false);
    if (!res.ok) {
      setFeedback({ kind: 'error', text: res.error });
      return;
    }
    onAccountChanged(res.summary, res.save);
    setSavedAccounts(listAccountSummaries());
    setRegId('');
    setRegPassword('');
    setRegPasswordConfirm('');
    setFeedback({ kind: 'success', text: `ID「${res.summary.displayId}」を作成しログインしました。` });
    setAccountTab('status');
  };

  const handlePasswordChangeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeAccount || busy) return;
    if (newPassword !== newPasswordConfirm) {
      setFeedback({ kind: 'error', text: '新しい確認用パスワードが一致しません。' });
      return;
    }
    setBusy(true);
    setFeedback(null);
    const res = await changeAccountPassword(activeAccount.id, currentPassword, newPassword);
    setBusy(false);
    if (!res.ok) {
      setFeedback({ kind: 'error', text: res.error });
      return;
    }
    setCurrentPassword('');
    setNewPassword('');
    setNewPasswordConfirm('');
    setFeedback({ kind: 'success', text: 'パスワードを変更しました。' });
    setAccountTab('status');
  };

  const handleDeleteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeAccount || busy) return;
    const deletedName = activeAccount.displayId;
    setBusy(true);
    setFeedback(null);
    const res = await deleteAccount(activeAccount.id, deletePassword);
    setBusy(false);
    if (!res.ok) {
      setFeedback({ kind: 'error', text: res.error });
      return;
    }
    setDeletePassword('');
    onAccountChanged(null);
    setSavedAccounts(listAccountSummaries());
    setFeedback({ kind: 'success', text: `ID「${deletedName}」を削除しました。` });
    setAccountTab('login');
  };

  const handleLogout = () => {
    logoutToGuest();
    onAccountChanged(null);
    setFeedback({ kind: 'success', text: 'ゲスト状態（NO. PD-01）に切り替えました。' });
    setAccountTab('status');
  };

  const handleClearCache = () => {
    try {
      sessionStorage.clear();
    } catch {
      // Ignore storage errors in restricted contexts
    }
    setActivePanel('cacheCleared');
  };

  const handleBackdropClick = () => {
    if (activePanel) {
      setActivePanel(null);
      return;
    }
    onStart();
  };

  return (
    <div
      onClick={handleBackdropClick}
      className="relative h-dvh w-full overflow-hidden select-none cursor-pointer bg-[#120F16] flex flex-col justify-between pb-safe"
    >
      {/* Dramatic Atmospheric Full-Bleed Backdrop */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 34%, rgba(194, 65, 45, 0.34) 0%, rgba(29, 49, 47, 0.55) 36%, rgba(17, 18, 28, 0.94) 72%, rgba(8, 10, 14, 1) 100%)',
        }}
      />

      {/* Perspective Corridor Lines */}
      <svg
        className="pointer-events-none absolute inset-0 w-full h-full opacity-25"
        viewBox="0 0 1280 720"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="titleRay" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#EAB731" stopOpacity="0.22" />
            <stop offset="65%" stopColor="#C2412D" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#0D1614" stopOpacity="0" />
          </linearGradient>
        </defs>
        <polygon points="640,220 0,0 240,0" fill="url(#titleRay)" />
        <polygon points="640,220 1280,0 1040,0" fill="url(#titleRay)" />
        <line x1="0" y1="0" x2="640" y2="270" stroke="#F4F1EA" strokeOpacity="0.14" strokeWidth="1.5" />
        <line x1="1280" y1="0" x2="640" y2="270" stroke="#F4F1EA" strokeOpacity="0.14" strokeWidth="1.5" />
        <line x1="0" y1="720" x2="640" y2="270" stroke="#F4F1EA" strokeOpacity="0.12" strokeWidth="1.5" />
        <line x1="1280" y1="720" x2="640" y2="270" stroke="#F4F1EA" strokeOpacity="0.12" strokeWidth="1.5" />
        <rect
          x="456"
          y="36"
          width="368"
          height="420"
          rx="18"
          fill="none"
          stroke="#EAB731"
          strokeOpacity="0.14"
          strokeWidth="2"
        />
        <circle
          cx="640"
          cy="228"
          r="156"
          fill="none"
          stroke="#F4F1EA"
          strokeOpacity="0.08"
          strokeWidth="2"
          strokeDasharray="8 10"
        />
      </svg>

      {/* Center Giant Background Emblem Silhouette */}
      <div className="pointer-events-none absolute left-1/2 top-[28%] -translate-x-1/2 -translate-y-1/2 opacity-22">
        <div className="relative flex items-center justify-center w-[280px] h-[280px] sm:w-[340px] sm:h-[340px]">
          <div className="absolute inset-4 rounded-full border-4 border-[#EAB731]/50 bg-[#261414]/60 shadow-[0_0_90px_rgba(234,183,49,0.25)]" />
          <CardPictogram
            id={activeFormationIcon}
            color="#EAB731"
            accent="#1A1214"
            className="w-40 h-40 sm:w-48 sm:h-48 opacity-85"
          />
        </div>
      </div>

      {/* Floating Ambient Character Emblems */}
      {BACKDROP_EMBLEMS.map((item) => (
        <div
          key={item.pictogram}
          className={`pointer-events-none hidden sm:flex absolute rounded-2xl border-2 p-3 flex-col justify-between ${item.pos}`}
          style={{
            backgroundColor: item.soft,
            borderColor: item.border,
          }}
          aria-hidden="true"
        >
          <div className="w-6 h-1.5 rounded-full bg-[#F4F1EA]/25" />
          <div className="flex-1 flex items-center justify-center">
            <CardPictogram
              id={item.pictogram}
              color={item.color}
              accent={item.soft}
              className="w-16 h-16 opacity-85"
            />
          </div>
          <div className="h-2 w-12 rounded-full bg-[#F4F1EA]/15" />
        </div>
      ))}

      {/* Subtle Vignette Bottom Shadow */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-44"
        style={{
          background: 'linear-gradient(to top, rgba(6,8,12,0.92) 0%, rgba(6,8,12,0) 100%)',
        }}
      />

      {/* Top-Right Compact Mute Button */}
      <div className="relative z-20 flex items-center justify-end p-4 sm:p-6 landscape-sm:p-3 pt-[max(1rem,env(safe-area-inset-top))] sm:pt-[max(1.5rem,env(safe-area-inset-top))] landscape-sm:pt-[max(0.5rem,env(safe-area-inset-top))] pr-[max(1rem,env(safe-area-inset-right))] sm:pr-[max(1.5rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))]">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleMute();
          }}
          className="w-11 h-11 landscape-sm:w-10 landscape-sm:h-10 rounded-full bg-[#13181E]/85 hover:bg-[#1F2730] border border-[#EAB731]/35 flex items-center justify-center text-[#F2E9CE] card-shadow transition-colors cursor-pointer"
          aria-label={muted ? '音声をオンにする' : '音声をミュートにする'}
          title={muted ? '音声オン' : 'ミュート'}
        >
          {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
        </button>
      </div>

      {/* Center Hero Composition */}
      <div className="relative z-10 flex flex-col items-center justify-end landscape-sm:justify-center flex-1 pb-8 sm:pb-12 landscape-sm:pb-2">
        <div className="flex items-center justify-center gap-4 sm:gap-6 px-4 mb-4 sm:mb-6 landscape-sm:mb-3">
          <div className="relative w-[76px] h-[94px] sm:w-[104px] sm:h-[126px] landscape-sm:w-[68px] landscape-sm:h-[82px] shrink-0 drop-shadow-[0_6px_18px_rgba(0,0,0,0.85)]">
            <svg viewBox="0 0 100 120" className="w-full h-full" aria-hidden="true">
              <polygon
                points="50,6 92,30 84,88 50,114 16,88 8,30"
                fill="#180D10"
                stroke="#C93328"
                strokeWidth="4"
              />
              <polygon
                points="50,14 84,34 77,83 50,104 23,83 16,34"
                fill="#291215"
                stroke="#EAB731"
                strokeWidth="2.5"
              />
              <circle cx="50" cy="54" r="22" fill="#EAB731" fillOpacity="0.16" stroke="#EAB731" strokeWidth="3" />
              <polygon points="50,36 58,54 50,72 42,54" fill="#F0C64D" />
              <circle cx="50" cy="54" r="4" fill="#180D10" />
              <polygon points="50,18 57,30 43,30" fill="#F0C64D" />
              <polyline
                points="32,86 50,96 68,86"
                fill="none"
                stroke="#EAB731"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>

          <div className="flex flex-col items-start landscape-sm:flex-row landscape-sm:gap-3 leading-[0.86] drop-shadow-[0_5px_0_rgba(20,10,8,0.92)]">
            <span className="font-num font-black tracking-[0.04em] text-[48px] sm:text-[72px] landscape-sm:text-[52px] text-transparent bg-clip-text bg-gradient-to-b from-[#FFE680] via-[#EAB731] to-[#B7791F]">
              PICTO
            </span>
            <span className="font-num font-black tracking-[0.04em] text-[48px] sm:text-[72px] landscape-sm:text-[52px] text-transparent bg-clip-text bg-gradient-to-b from-[#FFE680] via-[#EAB731] to-[#B7791F]">
              DUEL
            </span>
          </div>
        </div>

        {/* Full-Width Horizontal Crimson Ribbon Banner */}
        <div className="w-full py-2.5 sm:py-3.5 landscape-sm:py-1.5 bg-gradient-to-r from-[#5E0A0E] via-[#8E151B] to-[#5E0A0E] border-y-2 border-[#3C0508] shadow-[0_6px_26px_rgba(0,0,0,0.65)] flex items-center justify-center px-4">
          <div className="flex items-center gap-3 sm:gap-5 text-[#F6E8C8] font-black tracking-[0.22em] sm:tracking-[0.28em] text-[13px] sm:text-[18px] landscape-sm:text-[13px] whitespace-nowrap">
            <span>ピクトデュエル</span>
            <span className="text-[#EAB731]/75 text-[10px]" aria-hidden="true">
              ◆
            </span>
            <span className="font-num">12 CHARACTERS · FORMATION</span>
          </div>
        </div>

        {/* TOUCH TO START CTA */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onStart();
          }}
          className="group mt-5 sm:mt-6 landscape-sm:mt-3 px-12 sm:px-20 py-2.5 landscape-sm:py-2 transition-transform duration-150 active:scale-[0.97] cursor-pointer"
          style={{
            background:
              'linear-gradient(90deg, rgba(138,104,54,0) 0%, rgba(138,104,54,0.58) 28%, rgba(138,104,54,0.66) 50%, rgba(138,104,54,0.58) 72%, rgba(138,104,54,0) 100%)',
          }}
        >
          <span className="inline-flex items-center gap-2.5 font-num font-black tracking-[0.18em] text-[18px] sm:text-[22px] landscape-sm:text-[17px] text-[#F9E8B2] group-hover:text-white transition-colors drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]">
            <Play className="w-4 h-4 fill-current" />
            TOUCH TO START
          </span>
        </button>

        {/* Quiet compact active formation/mode readout */}
        <div className="mt-2.5 landscape-sm:mt-1.5 text-[11px] sm:text-[12px] font-bold text-[#CFC3A6]/80 tracking-wide tabular-nums">
          {activeFormationName}（出撃 {deployedCount}/{totalCharacters}） · {difficulty === 'normal' ? 'ふつう' : 'つよい'} · {TEMPO_LABEL[tempo]}
        </div>
      </div>

      {/* Bottom Utility Bar */}
      <footer className="relative z-20 flex items-end justify-between gap-4 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] sm:pl-[max(2rem,env(safe-area-inset-left))] sm:pr-[max(2rem,env(safe-area-inset-right))] pb-4 sm:pb-6 landscape-sm:pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="flex items-center gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              openAccountModal();
            }}
            className={[
              'inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-md border-2 text-[12px] sm:text-[13px] font-black tracking-wide transition-colors cursor-pointer whitespace-nowrap shadow-[0_4px_14px_rgba(0,0,0,0.55)]',
              activePanel === 'account'
                ? 'bg-[#EAB731] text-[#1A130A] border-[#FFE680]'
                : 'bg-[#120E10]/90 text-[#F2E9CE] border-[#C9A66B]/75 hover:bg-[#231B1E]',
            ].join(' ')}
          >
            <UserRoundCog className="w-3.5 h-3.5 shrink-0" />
            <span>アカウント変更</span>
            {activeAccount && (
              <span
                className={[
                  'font-num text-[10px] font-black px-1.5 py-0.5 rounded-[3px] leading-none',
                  activePanel === 'account'
                    ? 'bg-[#1A130A]/20 text-[#1A130A]'
                    : 'bg-[#EAB731]/22 text-[#FFE08A] border border-[#EAB731]/55',
                ].join(' ')}
              >
                {activeAccount.displayId}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleClearCache();
            }}
            className={[
              'inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-md border-2 text-[12px] sm:text-[13px] font-black tracking-wide transition-colors cursor-pointer whitespace-nowrap shadow-[0_4px_14px_rgba(0,0,0,0.55)]',
              activePanel === 'cacheCleared'
                ? 'bg-[#EAB731] text-[#1A130A] border-[#FFE680]'
                : 'bg-[#120E10]/90 text-[#F2E9CE] border-[#C9A66B]/75 hover:bg-[#231B1E]',
            ].join(' ')}
          >
            <Trash2 className="w-3.5 h-3.5" />
            キャッシュを削除
          </button>
        </div>

        <div className="text-right font-num leading-tight pointer-events-none">
          <div className="text-[12px] sm:text-[13px] font-extrabold text-[#EAB731] tracking-wider">
            v.1.0.0
          </div>
          <div className="text-[10px] sm:text-[11px] font-bold text-[#9BA3A8]/80 mt-0.5 tabular-nums">
            {stats.wins > 0 || stats.losses > 0
              ? `RECORD  W${stats.wins} · L${stats.losses}`
              : 'PICTO DUEL · EDITION'}
          </div>
        </div>
      </footer>

      {activePanel && (
        <div
          onClick={(e) => {
            e.stopPropagation();
            setActivePanel(null);
          }}
          className="fixed inset-0 z-30 flex items-center justify-center bg-black/62 p-4 cursor-pointer"
        >
          <ParchmentModalFrame
            maxWidthClass="max-w-[460px]"
            onClose={() => setActivePanel(null)}
            title={activePanel === 'account' ? 'アカウント管理' : 'キャッシュを削除'}
          >
            {activePanel === 'account' ? (
              <div className="space-y-3.5 cursor-default" onClick={(e) => e.stopPropagation()}>
                {/* Tab Bar */}
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { key: 'status' as const, label: '現在の情報', Icon: UserRoundCog },
                    { key: 'login' as const, label: 'ログイン', Icon: LogIn },
                    { key: 'register' as const, label: '新規作成', Icon: UserPlus },
                  ].map(({ key, label, Icon }) => {
                    const isActive =
                      accountTab === key ||
                      (key === 'status' && (accountTab === 'password' || accountTab === 'delete'));
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => resetFormsAndFeedback(key)}
                        className={[
                          'py-2 rounded-[3px] border text-[11.5px] font-black inline-flex items-center justify-center gap-1 cursor-pointer transition-colors',
                          isActive
                            ? 'bg-[#2B2016] text-[#FFE08A] border-[#261E16]'
                            : 'bg-[#EFE4CA] text-[#4A3A28] border-[#9A8562] hover:bg-[#E7D8B7]',
                        ].join(' ')}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        {label}
                      </button>
                    );
                  })}
                </div>

                {/* Inline Status Banner */}
                {feedback && (
                  <div
                    role="alert"
                    className={[
                      'rounded-[3px] border px-3 py-2 text-[12px] font-bold leading-snug',
                      feedback.kind === 'error'
                        ? 'bg-[#FBE2DF] border-[#B43D33] text-[#7D1E16]'
                        : 'bg-[#E1F3E6] border-[#2D7F47] text-[#18522A]',
                    ].join(' ')}
                  >
                    {feedback.text}
                  </div>
                )}

                {accountTab === 'status' && (
                  <div className="space-y-3">
                    <div className={`${PARCHMENT_INSET_CLASS} p-3.5 space-y-2`}>
                      <div className="flex items-center justify-between text-[13px]">
                        <span className="font-bold text-[#3C3126]">現在のID</span>
                        <span className="font-num font-black text-[#1A1410]">
                          {activeAccount ? activeAccount.displayId : 'NO. PD-01（ゲスト）'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[13px]">
                        <span className="font-bold text-[#3C3126]">状態</span>
                        <span
                          className={[
                            'text-[11px] font-black px-2 py-0.5 rounded-[2px] border',
                            activeAccount
                              ? 'bg-[#E1F3E6] border-[#2D7F47] text-[#18522A]'
                              : 'bg-[#EFE4CA] border-[#9A8562] text-[#4A3A28]',
                          ].join(' ')}
                        >
                          {activeAccount ? 'ID管理中（パスワード保護）' : 'ゲスト利用中'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[13px]">
                        <span className="font-bold text-[#3C3126]">現在の編成</span>
                        <span className="font-black text-[#1A1410]">{activeFormationName}</span>
                      </div>
                      <div className="flex items-center justify-between text-[13px]">
                        <span className="font-bold text-[#3C3126]">出撃メンバー</span>
                        <span className="font-num font-black text-[#1A1410] tabular-nums">
                          {deployedCount} / {totalCharacters}人
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[13px]">
                        <span className="font-bold text-[#3C3126]">戦績</span>
                        <span className="font-num font-black text-[#1A1410] tabular-nums">
                          W{stats.wins} · L{stats.losses}
                        </span>
                      </div>
                    </div>

                    {activeAccount ? (
                      <div className="space-y-2">
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => resetFormsAndFeedback('password')}
                            className="py-2 rounded-[3px] border border-[#806743] bg-[#F5EBCE] hover:bg-[#EBDCB5] text-[#2B2016] text-[12px] font-black inline-flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                            パスワード変更
                          </button>
                          <button
                            type="button"
                            onClick={handleLogout}
                            className="py-2 rounded-[3px] border border-[#806743] bg-[#EFE4CA] hover:bg-[#E4D5B2] text-[#2B2016] text-[12px] font-black inline-flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <LogOut className="w-3.5 h-3.5" />
                            ログアウト
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => resetFormsAndFeedback('delete')}
                          className="w-full py-1.5 rounded-[3px] border border-[#B44C42]/70 bg-[#FBEAE7] hover:bg-[#F7D7D2] text-[#8A241C] text-[11.5px] font-black inline-flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          このアカウントを削除
                        </button>
                      </div>
                    ) : (
                      <p className="text-[11.5px] text-[#4A3A28] font-medium leading-relaxed">
                        「新規作成」でIDとパスワードを登録すると、現在の進行データを引き継いで複数アカウントで切り替えて遊べます（このブラウザに暗号化ハッシュで安全に保存されます）。
                      </p>
                    )}

                    <button
                      type="button"
                      onClick={() => setActivePanel(null)}
                      style={PARCHMENT_BTN_STYLE}
                      className="w-full py-2.5 rounded-[2px] border-[2px] border-[#261E16] hover:brightness-105 text-[#1A1410] font-black text-[13px] transition-all cursor-pointer"
                    >
                      閉じる
                    </button>
                  </div>
                )}

                {accountTab === 'login' && (
                  <form onSubmit={handleLoginSubmit} className="space-y-3">
                    {savedAccounts.length > 0 && (
                      <div className="space-y-1">
                        <div className="text-[10.5px] font-bold text-[#5A4A38]">
                          登録済みID（タップで入力）
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {savedAccounts.map((acc) => (
                            <button
                              key={acc.id}
                              type="button"
                              onClick={() => {
                                setLoginId(acc.displayId);
                                setFeedback(null);
                              }}
                              className={[
                                'px-2.5 py-1 rounded-[3px] border text-[11px] font-num font-black cursor-pointer transition-colors',
                                loginId.trim().toLowerCase() === acc.id
                                  ? 'bg-[#2B2016] text-[#FFE08A] border-[#261E16]'
                                  : 'bg-[#F3E8CB] text-[#3A2D1F] border-[#9E8762] hover:bg-[#E7D8B4]',
                              ].join(' ')}
                            >
                              {acc.displayId}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="space-y-2.5">
                      <label className="block space-y-1">
                        <span className="text-[11.5px] font-black text-[#2C2117]">アカウントID</span>
                        <input
                          type="text"
                          value={loginId}
                          onChange={(e) => setLoginId(e.target.value)}
                          placeholder="半角英数字 3〜20文字"
                          autoComplete="username"
                          maxLength={20}
                          className="w-full px-3 py-2 rounded-[3px] border border-[#8E7754] bg-[#FCF7E8] text-[#1A1410] font-num font-bold text-[13px] focus:outline-none focus:border-[#261E16]"
                        />
                      </label>

                      <label className="block space-y-1">
                        <span className="text-[11.5px] font-black text-[#2C2117]">パスワード</span>
                        <div className="relative">
                          <input
                            type={showPw ? 'text' : 'password'}
                            value={loginPassword}
                            onChange={(e) => setLoginPassword(e.target.value)}
                            placeholder="パスワードを入力"
                            autoComplete="current-password"
                            maxLength={64}
                            className="w-full pl-3 pr-9 py-2 rounded-[3px] border border-[#8E7754] bg-[#FCF7E8] text-[#1A1410] font-bold text-[13px] focus:outline-none focus:border-[#261E16]"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPw((s) => !s)}
                            aria-label={showPw ? 'パスワードを隠す' : 'パスワードを表示'}
                            className="absolute right-2 top-1/2 -translate-y-1/2 text-[#6B5A44] hover:text-[#1A1410] cursor-pointer"
                          >
                            {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </label>
                    </div>

                    <button
                      type="submit"
                      disabled={busy}
                      style={PARCHMENT_BTN_STYLE}
                      className="w-full py-2.5 rounded-[2px] border-[2px] border-[#261E16] hover:brightness-105 disabled:opacity-60 text-[#1A1410] font-black text-[13px] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <LogIn className="w-4 h-4" />
                      {busy ? '認証中…' : 'ログイン'}
                    </button>
                  </form>
                )}

                {accountTab === 'register' && (
                  <form onSubmit={handleRegisterSubmit} className="space-y-2.5">
                    <label className="block space-y-1">
                      <span className="text-[11.5px] font-black text-[#2C2117]">新規アカウントID</span>
                      <input
                        type="text"
                        value={regId}
                        onChange={(e) => setRegId(e.target.value)}
                        placeholder="半角英数字・_・-（3〜20文字）"
                        autoComplete="username"
                        maxLength={20}
                        className="w-full px-3 py-2 rounded-[3px] border border-[#8E7754] bg-[#FCF7E8] text-[#1A1410] font-num font-bold text-[13px] focus:outline-none focus:border-[#261E16]"
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="text-[11.5px] font-black text-[#2C2117]">パスワード</span>
                      <div className="relative">
                        <input
                          type={showPw ? 'text' : 'password'}
                          value={regPassword}
                          onChange={(e) => setRegPassword(e.target.value)}
                          placeholder="4文字以上"
                          autoComplete="new-password"
                          maxLength={64}
                          className="w-full pl-3 pr-9 py-2 rounded-[3px] border border-[#8E7754] bg-[#FCF7E8] text-[#1A1410] font-bold text-[13px] focus:outline-none focus:border-[#261E16]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPw((s) => !s)}
                          aria-label={showPw ? 'パスワードを隠す' : 'パスワードを表示'}
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-[#6B5A44] hover:text-[#1A1410] cursor-pointer"
                        >
                          {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </label>

                    <label className="block space-y-1">
                      <span className="text-[11.5px] font-black text-[#2C2117]">パスワード（確認）</span>
                      <input
                        type={showPw ? 'text' : 'password'}
                        value={regPasswordConfirm}
                        onChange={(e) => setRegPasswordConfirm(e.target.value)}
                        placeholder="同じパスワードを再入力"
                        autoComplete="new-password"
                        maxLength={64}
                        className="w-full px-3 py-2 rounded-[3px] border border-[#8E7754] bg-[#FCF7E8] text-[#1A1410] font-bold text-[13px] focus:outline-none focus:border-[#261E16]"
                      />
                    </label>

                    <label className="flex items-center gap-2 pt-0.5 text-[12px] font-bold text-[#3C3126] cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={inheritGuest}
                        onChange={(e) => setInheritGuest(e.target.checked)}
                        className="w-4 h-4 accent-[#8A5A1A] cursor-pointer"
                      />
                      現在の進行データ（編成・戦績・資源）を引き継ぐ
                    </label>

                    <p className="text-[10.5px] text-[#5A4A38] leading-snug">
                      ※パスワードはソルト付き暗号化ハッシュ（PBKDF2）としてこのブラウザ内のみに保存され、平文では保存されません。
                    </p>

                    <button
                      type="submit"
                      disabled={busy}
                      style={PARCHMENT_BTN_STYLE}
                      className="w-full py-2.5 rounded-[2px] border-[2px] border-[#261E16] hover:brightness-105 disabled:opacity-60 text-[#1A1410] font-black text-[13px] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <UserPlus className="w-4 h-4" />
                      {busy ? '作成中…' : 'アカウントを作成してログイン'}
                    </button>
                  </form>
                )}

                {accountTab === 'password' && activeAccount && (
                  <form onSubmit={handlePasswordChangeSubmit} className="space-y-2.5">
                    <div className="text-[12px] font-black text-[#2C2117]">
                      ID「{activeAccount.displayId}」のパスワード変更
                    </div>
                    <input
                      type={showPw ? 'text' : 'password'}
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="現在のパスワード"
                      autoComplete="current-password"
                      maxLength={64}
                      className="w-full px-3 py-2 rounded-[3px] border border-[#8E7754] bg-[#FCF7E8] text-[#1A1410] font-bold text-[13px] focus:outline-none focus:border-[#261E16]"
                    />
                    <input
                      type={showPw ? 'text' : 'password'}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="新しいパスワード（4文字以上）"
                      autoComplete="new-password"
                      maxLength={64}
                      className="w-full px-3 py-2 rounded-[3px] border border-[#8E7754] bg-[#FCF7E8] text-[#1A1410] font-bold text-[13px] focus:outline-none focus:border-[#261E16]"
                    />
                    <input
                      type={showPw ? 'text' : 'password'}
                      value={newPasswordConfirm}
                      onChange={(e) => setNewPasswordConfirm(e.target.value)}
                      placeholder="新しいパスワード（確認）"
                      autoComplete="new-password"
                      maxLength={64}
                      className="w-full px-3 py-2 rounded-[3px] border border-[#8E7754] bg-[#FCF7E8] text-[#1A1410] font-bold text-[13px] focus:outline-none focus:border-[#261E16]"
                    />
                    <label className="flex items-center gap-1.5 text-[11px] font-bold text-[#4A3A28] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={showPw}
                        onChange={(e) => setShowPw(e.target.checked)}
                        className="accent-[#8A5A1A]"
                      />
                      パスワードを表示する
                    </label>
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => resetFormsAndFeedback('status')}
                        className="py-2 rounded-[3px] border border-[#8E7754] bg-[#EFE4CA] text-[#2C2117] font-black text-[12px] cursor-pointer"
                      >
                        戻る
                      </button>
                      <button
                        type="submit"
                        disabled={busy}
                        style={PARCHMENT_BTN_STYLE}
                        className="py-2 rounded-[3px] border-[2px] border-[#261E16] text-[#1A1410] font-black text-[12px] cursor-pointer disabled:opacity-60"
                      >
                        {busy ? '変更中…' : '変更を保存'}
                      </button>
                    </div>
                  </form>
                )}

                {accountTab === 'delete' && activeAccount && (
                  <form onSubmit={handleDeleteSubmit} className="space-y-3">
                    <div className="rounded-[3px] border border-[#B43D33] bg-[#FBE2DF] p-3 text-[12px] font-bold text-[#7D1E16] leading-relaxed">
                      ID「{activeAccount.displayId}」とその専用セーブデータを削除します。この操作は取り消せません。
                    </div>
                    <label className="block space-y-1">
                      <span className="text-[11.5px] font-black text-[#2C2117]">
                        確認のためパスワードを入力
                      </span>
                      <input
                        type="password"
                        value={deletePassword}
                        onChange={(e) => setDeletePassword(e.target.value)}
                        placeholder="現在のパスワード"
                        autoComplete="current-password"
                        maxLength={64}
                        className="w-full px-3 py-2 rounded-[3px] border border-[#B44C42] bg-[#FCF7E8] text-[#1A1410] font-bold text-[13px] focus:outline-none focus:border-[#7D1E16]"
                      />
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => resetFormsAndFeedback('status')}
                        className="py-2 rounded-[3px] border border-[#8E7754] bg-[#EFE4CA] text-[#2C2117] font-black text-[12px] cursor-pointer"
                      >
                        キャンセル
                      </button>
                      <button
                        type="submit"
                        disabled={busy}
                        className="py-2 rounded-[3px] border-[2px] border-[#6E1812] bg-[#B82F25] hover:bg-[#9E261E] text-white font-black text-[12px] cursor-pointer disabled:opacity-60"
                      >
                        {busy ? '削除中…' : '削除を実行'}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-[13px] text-[#1A1410] leading-relaxed font-black">
                  一時キャッシュを削除しました。
                </p>
                <p className="text-[12px] text-[#3C3126] font-medium leading-relaxed">
                  登録アカウントおよびセーブデータ（編成・12人のキャラクター設定・戦績・LUNACY・抽出チケット）は保持されています。
                </p>
                <button
                  type="button"
                  onClick={() => setActivePanel(null)}
                  style={PARCHMENT_BTN_STYLE}
                  className="w-full py-2.5 rounded-[2px] border-[2px] border-[#261E16] hover:brightness-105 text-[#1A1410] font-black text-[13px] transition-all cursor-pointer"
                >
                  OK
                </button>
              </div>
            )}
          </ParchmentModalFrame>
        </div>
      )}
    </div>
  );
};
