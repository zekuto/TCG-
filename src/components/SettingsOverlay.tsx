import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  Keyboard,
  Settings,
  Ticket,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { Difficulty, MatchStats, TEMPO_LABEL, TempoMode, getLevelProgressFromStats } from '../game/types';
import { sound } from '../game/sound';

const PREFS_KEY = 'picto_duel_prefs_v1';

type SettingsView = 'menu' | 'preferences' | 'shortcuts' | 'coupon';
type PrefTab = 'basic' | 'graphics' | 'audio' | 'account' | 'other';
type QualityLevel = 'low' | 'mid' | 'high';
type LangOption = 'ko' | 'en' | 'ja';
type DisplayMode = 'window' | 'fullscreen';

interface StoredPrefs {
  language: LangOption;
  autoTooltip: boolean;
  displayMode: DisplayMode;
  resolution: string;
  textureQuality: QualityLevel;
  renderScale: QualityLevel;
  bgmVolume: number;
  bgmMuted: boolean;
  sfxMuted: boolean;
}

const DEFAULT_PREFS: StoredPrefs = {
  language: 'ja',
  autoTooltip: true,
  displayMode: 'window',
  resolution: '1920x1080',
  textureQuality: 'high',
  renderScale: 'high',
  bgmVolume: 62,
  bgmMuted: false,
  sfxMuted: false,
};

function loadPrefs(): StoredPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<StoredPrefs>;
    return {
      language: parsed.language === 'ko' || parsed.language === 'en' ? parsed.language : 'ja',
      autoTooltip: typeof parsed.autoTooltip === 'boolean' ? parsed.autoTooltip : true,
      displayMode: parsed.displayMode === 'fullscreen' ? 'fullscreen' : 'window',
      resolution: typeof parsed.resolution === 'string' ? parsed.resolution : '1920x1080',
      textureQuality:
        parsed.textureQuality === 'low' || parsed.textureQuality === 'mid'
          ? parsed.textureQuality
          : 'high',
      renderScale:
        parsed.renderScale === 'low' || parsed.renderScale === 'mid'
          ? parsed.renderScale
          : 'high',
      bgmVolume:
        typeof parsed.bgmVolume === 'number' && Number.isFinite(parsed.bgmVolume)
          ? Math.max(0, Math.min(100, Math.round(parsed.bgmVolume)))
          : 62,
      bgmMuted: Boolean(parsed.bgmMuted),
      sfxMuted: Boolean(parsed.sfxMuted),
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

function savePrefs(prefs: StoredPrefs) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage errors
  }
}

interface SettingsOverlayProps {
  mode?: 'full' | 'battle';
  initialView?: SettingsView;
  difficulty: Difficulty;
  tempo: TempoMode;
  muted: boolean;
  stats: MatchStats;
  onSelectDifficulty: (d: Difficulty) => void;
  onSelectTempo: (t: TempoMode) => void;
  onToggleMute: () => void;
  onReturnTitle: () => void;
  onClose: () => void;
  onUiClick?: () => void;
}

const FRAME_CLIP_SM =
  'polygon(1.7cqw 0%, calc(100% - 1.7cqw) 0%, 100% 1.7cqw, 100% calc(100% - 1.7cqw), calc(100% - 1.7cqw) 100%, 1.7cqw 100%, 0% calc(100% - 1.7cqw), 0% 1.7cqw)';

const PLAQUE_CLIP =
  'polygon(0.7cqw 0%, calc(100% - 0.7cqw) 0%, 100% 0.7cqw, 100% calc(100% - 0.7cqw), calc(100% - 0.7cqw) 100%, 0.7cqw 100%, 0% calc(100% - 0.7cqw), 0% 0.7cqw)';

const PAPER_BG_STYLE: React.CSSProperties = {
  backgroundColor: '#C2B49A',
  backgroundImage:
    'repeating-linear-gradient(180deg, rgba(48, 36, 24, 0.055) 0px, rgba(48, 36, 24, 0.055) 1px, transparent 1px, transparent 3px), radial-gradient(ellipse at 50% 45%, rgba(240, 230, 206, 0.45) 0%, rgba(164, 150, 124, 0.35) 75%, rgba(92, 78, 56, 0.38) 100%)',
};

const PARCHMENT_BTN_STYLE: React.CSSProperties = {
  background: 'linear-gradient(180deg, #F6ECD6 0%, #E2D3B5 62%, #C9B796 100%)',
  boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.72), 0 2px 0 rgba(48,38,26,0.55)',
};

const WatermarkEmblem: React.FC = () => (
  <svg
    viewBox="0 0 240 240"
    className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 opacity-[0.14]"
    style={{ width: '19cqw', height: '19cqw' }}
    aria-hidden="true"
  >
    <circle cx="120" cy="120" r="102" fill="none" stroke="#3D3124" strokeWidth="5" />
    <circle cx="120" cy="120" r="78" fill="none" stroke="#3D3124" strokeWidth="2.5" strokeDasharray="8 6" />
    <polygon points="120,24 140,86 206,86 152,126 172,188 120,150 68,188 88,126 34,86 100,86" fill="none" stroke="#3D3124" strokeWidth="3.5" />
    <rect x="96" y="76" width="48" height="72" rx="6" fill="none" stroke="#3D3124" strokeWidth="4" />
    <circle cx="120" cy="108" r="11" fill="none" stroke="#3D3124" strokeWidth="4" />
    <line x1="88" y1="158" x2="152" y2="158" stroke="#3D3124" strokeWidth="4" />
    <line x1="120" y1="54" x2="120" y2="76" stroke="#3D3124" strokeWidth="4" />
  </svg>
);

const ParchmentCheckbox: React.FC<{
  checked: boolean;
  label: string;
  onClick: () => void;
  mobile?: boolean;
}> = ({ checked, label, onClick, mobile }) => (
  <button
    type="button"
    onClick={onClick}
    className="inline-flex items-center gap-[0.55cqw] cursor-pointer group whitespace-nowrap shrink-0"
  >
    <span
      className={[
        'inline-flex items-center justify-center rounded-[2px] bg-[#1D1814] border border-[#0E0B09] shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)] transition-colors',
        mobile ? 'w-5 h-5' : 'w-[1.65cqw] h-[1.65cqw]',
      ].join(' ')}
    >
      {checked && (
        <Check
          className={mobile ? 'w-4 h-4 text-[#F6ECD6]' : 'w-[1.22cqw] h-[1.22cqw] text-[#F6ECD6]'}
          strokeWidth={3.5}
        />
      )}
    </span>
    <span
      className="font-bold text-[#1D1611] group-hover:text-[#000000] whitespace-nowrap"
      style={{ fontSize: mobile ? '13px' : '1.08cqw' }}
    >
      {label}
    </span>
  </button>
);

const AudioSliderRow: React.FC<{
  label: string;
  value: number;
  isMuted: boolean;
  onChange: (next: number) => void;
  onToggleMute: () => void;
  mobile?: boolean;
}> = ({ label, value, isMuted, onChange, onToggleMute, mobile }) => {
  const effective = isMuted ? 0 : value;
  return (
    <div
      className={
        mobile
          ? 'flex items-center justify-between gap-3 py-3 border-b border-[#3D3124]/45'
          : 'flex items-center gap-[1.8cqw] py-[2.8cqh] border-b border-[#3D3124]/45 last:border-b-0'
      }
    >
      <span
        className="font-bold text-[#1D1611] shrink-0 whitespace-nowrap"
        style={{
          width: mobile ? '68px' : '18%',
          fontSize: mobile ? '13px' : '1.12cqw',
        }}
      >
        {label}
      </span>

      {/* Custom black-filled range bar with circular cream thumb */}
      <div className="relative flex-1 flex items-center" style={{ height: mobile ? '24px' : '2.2cqw' }}>
        <div
          className="relative w-full rounded-[2px] border-[1.5px] border-[#261E16] bg-[#EAE0C9]"
          style={{ height: mobile ? '8px' : '0.68cqw' }}
        >
          <div
            className="h-full bg-[#1C1612] transition-all duration-75"
            style={{ width: `${effective}%` }}
          />
          <div
            className="pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 rounded-full bg-[#F5EBCE] border-[2.5px] border-[#1A1410] shadow-[0_2px_4px_rgba(0,0,0,0.45)] flex items-center justify-center"
            style={{
              left: `${effective}%`,
              width: mobile ? '18px' : '1.55cqw',
              height: mobile ? '18px' : '1.55cqw',
            }}
          >
            <span
              className="rounded-full bg-[#1A1410]"
              style={{
                width: mobile ? '5px' : '0.42cqw',
                height: mobile ? '5px' : '0.42cqw',
              }}
            />
          </div>
        </div>
        <input
          type="range"
          min={0}
          max={100}
          value={effective}
          onChange={(e) => onChange(Number(e.target.value))}
          aria-label={label}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
        />
      </div>

      {/* Circular Speaker Mute Button */}
      <button
        type="button"
        onClick={onToggleMute}
        aria-label={`${label} ミュート切替`}
        className="rounded-full border-[2px] border-[#1E1712] bg-[#EAE0C9] hover:bg-[#F7EED8] text-[#1A1410] flex items-center justify-center shrink-0 cursor-pointer transition-colors shadow-[0_2px_4px_rgba(0,0,0,0.28)]"
        style={{
          width: mobile ? '34px' : '2.85cqw',
          height: mobile ? '34px' : '2.85cqw',
        }}
      >
        {isMuted || effective === 0 ? (
          <VolumeX style={{ width: mobile ? '18px' : '1.45cqw', height: mobile ? '18px' : '1.45cqw' }} />
        ) : (
          <Volume2 style={{ width: mobile ? '18px' : '1.45cqw', height: mobile ? '18px' : '1.45cqw' }} />
        )}
      </button>
    </div>
  );
};

const PREF_TABS: Array<{ id: PrefTab; label: string }> = [
  { id: 'basic', label: '基本設定' },
  { id: 'graphics', label: 'グラフィック' },
  { id: 'audio', label: '音声' },
  { id: 'account', label: 'アカウント' },
  { id: 'other', label: 'その他' },
];

export const SettingsOverlay: React.FC<SettingsOverlayProps> = ({
  mode = 'full',
  initialView = 'menu',
  difficulty,
  tempo,
  muted,
  stats,
  onSelectDifficulty,
  onSelectTempo,
  onToggleMute,
  onReturnTitle,
  onClose,
  onUiClick,
}) => {
  const isBattle = mode === 'battle';
  const closeOnExitSubView = initialView !== 'menu';
  const initialPrefs = useMemo(() => loadPrefs(), []);
  const [view, setView] = useState<SettingsView>(initialView);
  const [prefTab, setPrefTab] = useState<PrefTab>('basic');

  // Staged preferences (committed on 確認, reverted on キャンセル)
  const [draftDiff, setDraftDiff] = useState<Difficulty>(difficulty);
  const [draftTempo, setDraftTempo] = useState<TempoMode>(tempo);
  const [draftMuted, setDraftMuted] = useState<boolean>(muted);
  const [draftMasterVol, setDraftMasterVol] = useState<number>(() =>
    Math.round(sound.getMasterVolume() * 100),
  );
  const [draftSfxVol, setDraftSfxVol] = useState<number>(() =>
    Math.round(sound.getSfxVolume() * 100),
  );
  const [draftPrefs, setDraftPrefs] = useState<StoredPrefs>(initialPrefs);

  const [couponCode, setCouponCode] = useState<string>('');
  const [inlineNotice, setInlineNotice] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (view === 'menu' || closeOnExitSubView) onClose();
        else {
          setInlineNotice(null);
          setView('menu');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [view, closeOnExitSubView, onClose]);

  const playClick = () => onUiClick?.();

  const totalMatches = stats.wins + stats.losses;
  const winRate = totalMatches > 0 ? Math.round((stats.wins / totalMatches) * 100) : 0;
  const level = getLevelProgressFromStats(stats).level;

  const openPreferences = () => {
    playClick();
    setDraftDiff(difficulty);
    setDraftTempo(tempo);
    setDraftMuted(muted);
    setDraftMasterVol(Math.round(sound.getMasterVolume() * 100));
    setDraftSfxVol(Math.round(sound.getSfxVolume() * 100));
    setDraftPrefs(loadPrefs());
    setInlineNotice(null);
    setPrefTab('basic');
    setView('preferences');
  };

  const handleCancelPrefs = () => {
    playClick();
    setInlineNotice(null);
    if (closeOnExitSubView) onClose();
    else setView('menu');
  };

  const handleConfirmPrefs = () => {
    playClick();
    if (draftDiff !== difficulty) onSelectDifficulty(draftDiff);
    if (draftTempo !== tempo) onSelectTempo(draftTempo);
    if (draftMuted !== muted) onToggleMute();
    sound.setMasterVolume(draftMasterVol / 100);
    sound.setSfxVolume(draftSfxVol / 100);
    savePrefs(draftPrefs);

    if (typeof document !== 'undefined') {
      if (draftPrefs.displayMode === 'fullscreen' && !document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      } else if (draftPrefs.displayMode === 'window' && document.fullscreenElement) {
        document.exitFullscreen?.().catch(() => {});
      }
    }

    setInlineNotice(null);
    if (closeOnExitSubView) onClose();
    else setView('menu');
  };

  const handleClearCache = () => {
    playClick();
    try {
      sessionStorage.clear();
    } catch {
      // ignore
    }
    setInlineNotice('一時キャッシュを削除しました。セーブデータと編成データは保持されています。');
  };

  const handleCouponSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    playClick();
    if (!couponCode.trim()) {
      setInlineNotice('クーポンコードを入力してください。');
      return;
    }
    setInlineNotice('現在有効なクーポンコードではありません。');
  };

  const isWide = view === 'preferences';

  const renderPrefContent = (mobile?: boolean) => {
    if (prefTab === 'basic') {
      return (
        <div className={mobile ? 'space-y-3' : 'space-y-[2.1cqh]'}>
          {/* Row 1: 言語変更 */}
          <div className="pb-[1.6cqh] border-b border-[#3D3124]/45">
            <div className={mobile ? 'flex flex-col gap-2' : 'flex items-center gap-[1.8cqw]'}>
              <span
                className="font-bold text-[#1D1611] shrink-0"
                style={{ width: mobile ? 'auto' : '25%', fontSize: mobile ? '13px' : '1.12cqw' }}
              >
                言語変更
              </span>
              <div className="flex flex-wrap items-center gap-x-[2.2cqw] gap-y-2 flex-1">
                <ParchmentCheckbox
                  mobile={mobile}
                  checked={draftPrefs.language === 'ko'}
                  label="한국어"
                  onClick={() => {
                    playClick();
                    setDraftPrefs((p) => ({ ...p, language: 'ko' }));
                  }}
                />
                <ParchmentCheckbox
                  mobile={mobile}
                  checked={draftPrefs.language === 'en'}
                  label="English"
                  onClick={() => {
                    playClick();
                    setDraftPrefs((p) => ({ ...p, language: 'en' }));
                  }}
                />
                <ParchmentCheckbox
                  mobile={mobile}
                  checked={draftPrefs.language === 'ja'}
                  label="日本語"
                  onClick={() => {
                    playClick();
                    setDraftPrefs((p) => ({ ...p, language: 'ja' }));
                  }}
                />
              </div>
            </div>
            <p
              className="text-[#3C3126] font-medium mt-[0.9cqh]"
              style={{ fontSize: mobile ? '11px' : '0.82cqw' }}
            >
              言語変更は画面再読み込み時に適用されます。
            </p>
          </div>

          {/* Row 2: 対戦の難しさ */}
          <div className={mobile ? 'flex flex-col gap-2 pb-2' : 'flex items-center gap-[1.8cqw]'}>
            <span
              className="font-bold text-[#1D1611] shrink-0"
              style={{ width: mobile ? 'auto' : '25%', fontSize: mobile ? '13px' : '1.12cqw' }}
            >
              対戦の難しさ
            </span>
            <div className="flex flex-wrap items-center gap-x-[3.4cqw] gap-y-2 flex-1">
              <ParchmentCheckbox
                mobile={mobile}
                checked={draftDiff === 'normal'}
                label="ふつう"
                onClick={() => {
                  playClick();
                  setDraftDiff('normal');
                }}
              />
              <ParchmentCheckbox
                mobile={mobile}
                checked={draftDiff === 'hard'}
                label="つよい"
                onClick={() => {
                  playClick();
                  setDraftDiff('hard');
                }}
              />
            </div>
          </div>

          {/* Row 3: 進行テンポ */}
          <div
            className={
              mobile
                ? 'flex flex-col gap-2 pb-3 border-b border-[#3D3124]/45'
                : 'flex items-center gap-[1.8cqw] pb-[1.9cqh] border-b border-[#3D3124]/45'
            }
          >
            <span
              className="font-bold text-[#1D1611] shrink-0"
              style={{ width: mobile ? 'auto' : '25%', fontSize: mobile ? '13px' : '1.12cqw' }}
            >
              進行テンポ
            </span>
            <div className="flex flex-wrap items-center gap-x-[2.4cqw] gap-y-2 flex-1">
              {(['slow', 'relaxed', 'brisk'] as TempoMode[]).map((t) => (
                <ParchmentCheckbox
                  key={t}
                  mobile={mobile}
                  checked={draftTempo === t}
                  label={TEMPO_LABEL[t]}
                  onClick={() => {
                    playClick();
                    setDraftTempo(t);
                  }}
                />
              ))}
            </div>
          </div>

          {/* Row 4: ツールチップ表示 */}
          <div className={mobile ? 'flex flex-col gap-2' : 'flex items-center gap-[1.8cqw]'}>
            <span
              className="font-bold text-[#1D1611] shrink-0"
              style={{ width: mobile ? 'auto' : '25%', fontSize: mobile ? '13px' : '1.12cqw' }}
            >
              カード詳細を表示
            </span>
            <div className="flex flex-wrap items-center gap-x-[3.4cqw] gap-y-2 flex-1">
              <ParchmentCheckbox
                mobile={mobile}
                checked={draftPrefs.autoTooltip}
                label="オン"
                onClick={() => {
                  playClick();
                  setDraftPrefs((p) => ({ ...p, autoTooltip: true }));
                }}
              />
              <ParchmentCheckbox
                mobile={mobile}
                checked={!draftPrefs.autoTooltip}
                label="オフ"
                onClick={() => {
                  playClick();
                  setDraftPrefs((p) => ({ ...p, autoTooltip: false }));
                }}
              />
            </div>
          </div>
        </div>
      );
    }

    if (prefTab === 'graphics') {
      return (
        <div className={mobile ? 'space-y-3' : 'space-y-[2.2cqh]'}>
          {/* Row 1: 解像度 */}
          <div className="pb-[2cqh] border-b border-[#3D3124]/45">
            <div className={mobile ? 'flex flex-col gap-2' : 'flex items-center gap-[1.6cqw]'}>
              <span
                className="font-bold text-[#1D1611] shrink-0"
                style={{ width: mobile ? 'auto' : '22%', fontSize: mobile ? '13px' : '1.12cqw' }}
              >
                解像度
              </span>
              <div className="flex flex-wrap items-center gap-x-[2.2cqw] gap-y-2 flex-1">
                <ParchmentCheckbox
                  mobile={mobile}
                  checked={draftPrefs.displayMode === 'window'}
                  label="ウィンドウ"
                  onClick={() => {
                    playClick();
                    setDraftPrefs((p) => ({ ...p, displayMode: 'window' }));
                  }}
                />
                <ParchmentCheckbox
                  mobile={mobile}
                  checked={draftPrefs.displayMode === 'fullscreen'}
                  label="全画面"
                  onClick={() => {
                    playClick();
                    setDraftPrefs((p) => ({ ...p, displayMode: 'fullscreen' }));
                  }}
                />
                <div className="relative ml-auto">
                  <select
                    value={draftPrefs.resolution}
                    onChange={(e) => {
                      playClick();
                      setDraftPrefs((p) => ({ ...p, resolution: e.target.value }));
                    }}
                    aria-label="解像度"
                    className="appearance-none rounded-[2px] border-[1.5px] border-[#1F1812] bg-[#EAE0C9] font-num font-black text-[#1A1410] pr-[1.8cqw] pl-[0.7cqw] py-[0.35cqh] cursor-pointer focus:outline-none"
                    style={{ fontSize: mobile ? '12px' : '0.92cqw' }}
                  >
                    <option value="1920x1080">1920x1080</option>
                    <option value="1600x900">1600x900</option>
                    <option value="1280x720">1280x720</option>
                    <option value="640x480">640x480</option>
                  </select>
                  <ChevronDown
                    className="pointer-events-none absolute right-[0.4cqw] top-1/2 -translate-y-1/2 text-[#1A1410]"
                    style={{ width: mobile ? '14px' : '0.95cqw', height: mobile ? '14px' : '0.95cqw' }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Row 2: テクスチャの品質 */}
          <div className="pb-[2cqh] border-b border-[#3D3124]/45">
            <div className={mobile ? 'flex flex-col gap-2' : 'flex items-center gap-[1.6cqw]'}>
              <span
                className="font-bold text-[#1D1611] shrink-0"
                style={{ width: mobile ? 'auto' : '28%', fontSize: mobile ? '13px' : '1.12cqw' }}
              >
                テクスチャの品質
              </span>
              <div className="flex flex-wrap items-center gap-x-[3.4cqw] gap-y-2 flex-1">
                {([
                  ['low', '低'],
                  ['mid', '中'],
                  ['high', '高'],
                ] as Array<[QualityLevel, string]>).map(([val, lbl]) => (
                  <ParchmentCheckbox
                    key={val}
                    mobile={mobile}
                    checked={draftPrefs.textureQuality === val}
                    label={lbl}
                    onClick={() => {
                      playClick();
                      setDraftPrefs((p) => ({ ...p, textureQuality: val }));
                    }}
                  />
                ))}
              </div>
            </div>
            <p
              className="text-[#3C3126] font-medium mt-[1cqh]"
              style={{ fontSize: mobile ? '11px' : '0.82cqw' }}
            >
              画質が高くなるほど、電力消費の増加や発熱を引き起こす可能性があります。
            </p>
          </div>

          {/* Row 3: レンダリングスケール */}
          <div>
            <div className={mobile ? 'flex flex-col gap-2' : 'flex items-center gap-[1.6cqw]'}>
              <span
                className="font-bold text-[#1D1611] shrink-0"
                style={{ width: mobile ? 'auto' : '28%', fontSize: mobile ? '13px' : '1.12cqw' }}
              >
                レンダリングスケール
              </span>
              <div className="flex flex-wrap items-center gap-x-[3.4cqw] gap-y-2 flex-1">
                {([
                  ['low', '低'],
                  ['mid', '中'],
                  ['high', '高'],
                ] as Array<[QualityLevel, string]>).map(([val, lbl]) => (
                  <ParchmentCheckbox
                    key={val}
                    mobile={mobile}
                    checked={draftPrefs.renderScale === val}
                    label={lbl}
                    onClick={() => {
                      playClick();
                      setDraftPrefs((p) => ({ ...p, renderScale: val }));
                    }}
                  />
                ))}
              </div>
            </div>
            <p
              className="text-[#3C3126] font-medium mt-[1cqh] leading-relaxed"
              style={{ fontSize: mobile ? '11px' : '0.8cqw' }}
            >
              PC環境では「高」、モバイル環境では「中」以下の値を推奨します。
              <br />
              レンダリングスケールの値が高くなるほど、電力消費増加および発熱現象が誘発されることがあります。
            </p>
          </div>
        </div>
      );
    }

    if (prefTab === 'audio') {
      return (
        <div>
          <AudioSliderRow
            mobile={mobile}
            label="マスター"
            value={draftMasterVol}
            isMuted={draftMuted}
            onChange={(next) => {
              setDraftMasterVol(next);
              if (next > 0 && draftMuted) setDraftMuted(false);
            }}
            onToggleMute={() => {
              playClick();
              setDraftMuted((m) => !m);
            }}
          />
          <AudioSliderRow
            mobile={mobile}
            label="BGM"
            value={draftPrefs.bgmVolume}
            isMuted={draftPrefs.bgmMuted}
            onChange={(next) => {
              setDraftPrefs((p) => ({ ...p, bgmVolume: next, bgmMuted: next === 0 }));
            }}
            onToggleMute={() => {
              playClick();
              setDraftPrefs((p) => ({ ...p, bgmMuted: !p.bgmMuted }));
            }}
          />
          <AudioSliderRow
            mobile={mobile}
            label="効果音"
            value={draftSfxVol}
            isMuted={draftPrefs.sfxMuted}
            onChange={(next) => {
              setDraftSfxVol(next);
              if (next > 0 && draftPrefs.sfxMuted) {
                setDraftPrefs((p) => ({ ...p, sfxMuted: false }));
              }
            }}
            onToggleMute={() => {
              playClick();
              setDraftPrefs((p) => ({ ...p, sfxMuted: !p.sfxMuted }));
            }}
          />
        </div>
      );
    }

    if (prefTab === 'account') {
      return (
        <div className={mobile ? 'space-y-3' : 'space-y-[1.8cqh]'}>
          <div className="rounded-[3px] border border-[#3D3124]/55 bg-[#EAE0C9]/65 px-[1.4cqw] py-[1.4cqh] flex items-center justify-between">
            <span className="font-bold text-[#3C3126]" style={{ fontSize: mobile ? '12px' : '0.96cqw' }}>
              管理番号
            </span>
            <span className="font-num font-black text-[#1A1410]" style={{ fontSize: mobile ? '14px' : '1.12cqw' }}>
              NO. PD-01
            </span>
          </div>
          <div className="rounded-[3px] border border-[#3D3124]/55 bg-[#EAE0C9]/65 px-[1.4cqw] py-[1.4cqh] flex items-center justify-between">
            <span className="font-bold text-[#3C3126]" style={{ fontSize: mobile ? '12px' : '0.96cqw' }}>
              ランク / 戦績
            </span>
            <span className="font-num font-black text-[#1A1410]" style={{ fontSize: mobile ? '14px' : '1.12cqw' }}>
              LV {String(level).padStart(3, '0')} ・ {stats.wins}勝 {stats.losses}敗（{winRate}%）
            </span>
          </div>
        </div>
      );
    }

    // other tab (matching 20261230135202_1_7405a356.jpg: 3 wide centered parchment buttons)
    return (
      <div className="flex flex-col items-center justify-center gap-[1.8cqh] py-[1cqh]">
        <button
          type="button"
          onClick={() => {
            playClick();
            setInlineNotice('利用規約：ローカルブラウザ保存のみで動作する対戦カードゲームです。');
          }}
          style={{
            ...PARCHMENT_BTN_STYLE,
            width: mobile ? '100%' : '76%',
            height: mobile ? '46px' : '7.4cqh',
            fontSize: mobile ? '14px' : '1.15cqw',
          }}
          className="rounded-[2px] border-[2px] border-[#261E16] font-black text-[#1A1410] hover:brightness-105 cursor-pointer transition-all flex items-center justify-center"
        >
          利用規約
        </button>
        <button
          type="button"
          onClick={() => {
            playClick();
            setInlineNotice('サポートサービス：対戦ルールはホーム右上のヒントからいつでも確認できます。');
          }}
          style={{
            ...PARCHMENT_BTN_STYLE,
            width: mobile ? '100%' : '76%',
            height: mobile ? '46px' : '7.4cqh',
            fontSize: mobile ? '14px' : '1.15cqw',
          }}
          className="rounded-[2px] border-[2px] border-[#261E16] font-black text-[#1A1410] hover:brightness-105 cursor-pointer transition-all flex items-center justify-center"
        >
          サポートサービス
        </button>
        <button
          type="button"
          onClick={handleClearCache}
          style={{
            ...PARCHMENT_BTN_STYLE,
            width: mobile ? '100%' : '76%',
            height: mobile ? '46px' : '7.4cqh',
            fontSize: mobile ? '14px' : '1.15cqw',
          }}
          className="rounded-[2px] border-[2px] border-[#261E16] font-black text-[#1A1410] hover:brightness-105 cursor-pointer transition-all flex items-center justify-center"
        >
          古いキャッシュを削除
        </button>

        {inlineNotice && (
          <p
            className="text-center font-bold text-[#2D2218] bg-[#F5EBCE]/75 border border-[#4A3B2B]/55 rounded-[2px] px-[1.2cqw] py-[0.8cqh]"
            style={{ width: mobile ? '100%' : '76%', fontSize: mobile ? '11px' : '0.84cqw' }}
          >
            {inlineNotice}
          </p>
        )}
      </div>
    );
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/48 cursor-pointer"
    >
      {/* Keep exact 16:9 console-stage coordinate alignment over the screen */}
      <div className="console-stage overflow-visible pointer-events-none flex items-center justify-center">
        {/* ============================================================
            DESKTOP EXACT 16:9 LAYOUT (matching all 5 reference images)
            ============================================================ */}
        <div
          onClick={(e) => e.stopPropagation()}
          className="hidden lg:block absolute inset-0 pointer-events-none cursor-default"
        >
          {/* === 3 Vertical Hanging Brass Chains & Circular Pulleys (full settings only) === */}
          {!isBattle && (
            <>
              <div className="pointer-events-none absolute top-0 border-l-[3px] border-dashed border-[#B89052]/85" style={{ left: '34.1%', height: '24%' }} />
              <div className="pointer-events-none absolute top-0 w-[0.28cqw] bg-gradient-to-b from-[#6B4E2D] via-[#CFA35C] to-[#7B5A32]" style={{ left: '50%', transform: 'translateX(-50%)', height: '14.5%' }} />
              <div className="pointer-events-none absolute top-0 border-l-[3px] border-dashed border-[#B89052]/85" style={{ left: '65.7%', height: '24%' }} />

              {/* Circular chain pulleys near top */}
              {[34.1, 50.0, 65.7].map((x) => (
                <div
                  key={`pulley-${x}`}
                  className="pointer-events-none absolute rounded-full bg-[#24180F] border-[2px] border-[#C89F5C] flex items-center justify-center shadow-[0_4px_10px_rgba(0,0,0,0.8)]"
                  style={{
                    left: `${x}%`,
                    top: '4.1%',
                    width: '1.85cqw',
                    height: '1.85cqw',
                    transform: 'translateX(-50%)',
                  }}
                >
                  <span className="w-[0.38cqw] h-[0.88cqw] bg-[#0B0805] rounded-sm" />
                </div>
              ))}

              {/* === Protruding Top Title Plaque: "設定" === */}
              <div
                className="pointer-events-auto absolute z-20 p-[0.24cqw] bg-gradient-to-b from-[#CFA35C] via-[#8F6532] to-[#4E351A] shadow-[0_8px_24px_rgba(0,0,0,0.85)]"
                style={{
                  left: '38.6%',
                  top: '13.6%',
                  width: '22.8%',
                  height: '6.5%',
                  clipPath: PLAQUE_CLIP,
                }}
              >
                <div
                  className="w-full h-full bg-gradient-to-b from-[#231D18] to-[#120E0B] flex items-center justify-center border border-[#0B0806]"
                  style={{ clipPath: PLAQUE_CLIP }}
                >
                  <span
                    className="font-black text-[#F2E6CE] tracking-[0.22em] pl-[0.22em] drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]"
                    style={{ fontSize: '1.48cqw' }}
                  >
                    設定
                  </span>
                </div>
              </div>
            </>
          )}

          {/* === Main Octagonal Bronze Frame === */}
          <div
            className="pointer-events-auto absolute z-10 shadow-[0_28px_72px_rgba(0,0,0,0.94)] transition-all duration-150"
            style={{
              left: isWide ? '12.2%' : isBattle ? '28.8%' : '26.8%',
              top: isWide && isBattle ? '20.2%' : isBattle ? '23.0%' : '22.6%',
              width: isWide ? '75.6%' : isBattle ? '42.4%' : '46.4%',
              height: isWide ? '59.6%' : isBattle ? '49.4%' : '55.8%',
              clipPath: FRAME_CLIP_SM,
              padding: isBattle && !isWide ? '1.55cqw' : '1.45cqw',
              background: 'linear-gradient(155deg, #54321D 0%, #3A2013 48%, #26140C 100%)',
            }}
          >
            {/* Outer crisp bronze edge highlight */}
            <div
              className="pointer-events-none absolute inset-[0.15cqw]"
              style={{
                clipPath: FRAME_CLIP_SM,
                border: '2px solid #9E7240',
              }}
            />
            {/* Halftone red dot pattern in frame corners matching Limbus bezel */}
            <div className="pointer-events-none absolute left-0 top-0 w-[18%] h-[28%] frame-halftone-red opacity-55" />
            <div className="pointer-events-none absolute right-0 top-0 w-[18%] h-[28%] frame-halftone-red opacity-55" />
            <div className="pointer-events-none absolute left-0 bottom-0 w-[18%] h-[32%] frame-halftone-red opacity-65" />
            <div className="pointer-events-none absolute right-0 bottom-0 w-[18%] h-[32%] frame-halftone-red opacity-65" />

            {/* Inner dark recessed border + Aged horizontal-lined Parchment panel */}
            <div
              className="relative z-10 w-full h-full rounded-[0.3cqw] border-[2.5px] border-[#1F1711] overflow-hidden shadow-[inset_0_0_2.4cqw_rgba(32,22,12,0.42)]"
              style={PAPER_BG_STYLE}
            >
              <WatermarkEmblem />

              {/* === VIEW 1: SETTINGS ROOT MENU (full 5-button OR battle 3-button exact red box) === */}
              {view === 'menu' && (
                <div
                  className={[
                    'relative z-10 w-full h-full flex flex-col items-center justify-center px-[10%]',
                    isBattle ? 'gap-[3.0cqh]' : 'gap-[2.9cqh]',
                  ].join(' ')}
                >
                  {(isBattle
                    ? [
                        {
                          label: '環境設定',
                          Icon: Settings,
                          onClick: openPreferences,
                        },
                        {
                          label: '再開',
                          Icon: ArrowLeft,
                          onClick: () => {
                            playClick();
                            onClose();
                          },
                        },
                        {
                          label: 'ステージをギブアップ',
                          Icon: X,
                          onClick: () => {
                            playClick();
                            onClose();
                            onReturnTitle();
                          },
                        },
                      ]
                    : [
                        {
                          label: 'ショートカットキー',
                          Icon: Keyboard,
                          onClick: () => {
                            playClick();
                            setInlineNotice(null);
                            setView('shortcuts');
                          },
                        },
                        {
                          label: '環境設定',
                          Icon: Settings,
                          onClick: openPreferences,
                        },
                        {
                          label: 'クーポン入力',
                          Icon: Ticket,
                          onClick: () => {
                            playClick();
                            setInlineNotice(null);
                            setView('coupon');
                          },
                        },
                        {
                          label: '戻る',
                          Icon: ArrowLeft,
                          onClick: () => {
                            playClick();
                            onClose();
                          },
                        },
                        {
                          label: 'ゲーム終了',
                          Icon: X,
                          onClick: () => {
                            playClick();
                            onClose();
                            onReturnTitle();
                          },
                        },
                      ]
                  ).map(({ label, Icon, onClick }) => (
                    <button
                      key={label}
                      type="button"
                      onClick={onClick}
                      style={{
                        ...PARCHMENT_BTN_STYLE,
                        width: isBattle ? '60%' : '62%',
                        height: isBattle ? '14.4%' : '12.6%',
                        fontSize: isBattle ? '1.14cqw' : '1.16cqw',
                      }}
                      className="rounded-[2px] border-[2px] border-[#261E16] hover:brightness-105 active:translate-y-[1px] font-black text-[#1A1410] inline-flex items-center justify-center gap-[0.65cqw] cursor-pointer transition-all whitespace-nowrap"
                    >
                      <Icon style={{ width: '1.22cqw', height: '1.22cqw' }} strokeWidth={2.6} />
                      <span>{label}</span>
                    </button>
                  ))}
                </div>
              )}

              {/* === VIEW 2: PREFERENCES TABBED PANEL (4 reference screenshots) === */}
              {view === 'preferences' && (
                <div className="relative z-10 w-full h-full">
                  {/* Left 5 Vertical Category Tabs */}
                  <div
                    className="absolute flex flex-col justify-between gap-[2.4%]"
                    style={{
                      left: '3.4%',
                      top: '8.4%',
                      width: '15.6%',
                      height: '66.4%',
                    }}
                  >
                    {PREF_TABS.map(({ id, label }) => {
                      const active = prefTab === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => {
                            playClick();
                            setInlineNotice(null);
                            setPrefTab(id);
                          }}
                          style={
                            active
                              ? {
                                  background: 'linear-gradient(180deg, #2D231A 0%, #15100C 100%)',
                                  boxShadow:
                                    '0 0 0.85cqw rgba(255, 184, 38, 0.62), inset 0 0 0.6cqw rgba(255, 200, 74, 0.2)',
                                  fontSize: '1.08cqw',
                                }
                              : {
                                  ...PARCHMENT_BTN_STYLE,
                                  fontSize: '1.08cqw',
                                }
                          }
                          className={[
                            'flex-1 w-full rounded-[2px] font-black flex items-center justify-center cursor-pointer transition-all whitespace-nowrap',
                            active
                              ? 'border-[2.5px] border-[#FFC43B] text-[#FFE28C]'
                              : 'border-[2px] border-[#261E16] text-[#1A1410] hover:brightness-105',
                          ].join(' ')}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>

                  {/* Right Scrollable Content Area */}
                  <div
                    className="absolute overflow-y-auto pr-[2.2cqw] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                    style={{
                      left: '22.4%',
                      right: '2.2%',
                      top: '9.4%',
                      bottom: '21.6%',
                    }}
                  >
                    {renderPrefContent(false)}
                  </div>

                  {/* Decorative right track scrollbar rail matching screenshots */}
                  <div
                    className="pointer-events-none absolute bg-[#241C16]/75 rounded-[1px]"
                    style={{
                      right: '2.2%',
                      top: '8.4%',
                      bottom: '22%',
                      width: '0.78cqw',
                    }}
                  >
                    <div
                      className="w-full rounded-[1px] bg-gradient-to-b from-[#F4E9D0] to-[#C8B796] border border-[#2C2118] transition-all duration-150"
                      style={{
                        height: prefTab === 'basic' ? '34%' : prefTab === 'audio' ? '24%' : '28%',
                        marginTop:
                          prefTab === 'basic'
                            ? '0%'
                            : prefTab === 'graphics'
                            ? '20%'
                            : prefTab === 'audio'
                            ? '40%'
                            : prefTab === 'account'
                            ? '65%'
                            : '10%',
                      }}
                    />
                  </div>

                  {/* Bottom Footer Action Buttons: × キャンセル / ✓ 確認 */}
                  <div
                    className="absolute grid grid-cols-2 gap-[2.2cqw]"
                    style={{
                      left: '3.4%',
                      right: '3.4%',
                      bottom: '5.8%',
                      height: '10.6%',
                    }}
                  >
                    <button
                      type="button"
                      onClick={handleCancelPrefs}
                      style={{ ...PARCHMENT_BTN_STYLE, fontSize: '1.12cqw' }}
                      className="w-full h-full rounded-[2px] border-[2px] border-[#261E16] hover:brightness-105 font-black text-[#1A1410] inline-flex items-center justify-center gap-[0.5cqw] cursor-pointer transition-all"
                    >
                      <X style={{ width: '1.2cqw', height: '1.2cqw' }} strokeWidth={3} />
                      キャンセル
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmPrefs}
                      style={{ ...PARCHMENT_BTN_STYLE, fontSize: '1.12cqw' }}
                      className="w-full h-full rounded-[2px] border-[2px] border-[#261E16] hover:brightness-105 font-black text-[#1A1410] inline-flex items-center justify-center gap-[0.5cqw] cursor-pointer transition-all"
                    >
                      <Check style={{ width: '1.25cqw', height: '1.25cqw' }} strokeWidth={3} />
                      確認
                    </button>
                  </div>
                </div>
              )}

              {/* === VIEW 3: SHORTCUTS SUB-VIEW === */}
              {view === 'shortcuts' && (
                <div className="relative z-10 w-full h-full flex flex-col justify-between px-[9%] py-[8%]">
                  <div className="space-y-[1.4cqh]">
                    <h3 className="font-black text-[#1A1410] text-center border-b border-[#3D3124]/50 pb-[1cqh]" style={{ fontSize: '1.28cqw' }}>
                      ショートカットキー
                    </h3>
                    {[
                      ['カード使用', 'ドラッグ＆ドロップ'],
                      ['詳細確認', 'タップ / 0.5秒ホバー'],
                      ['設定を閉じる', 'Esc'],
                    ].map(([k, v]) => (
                      <div
                        key={k}
                        className="flex items-center justify-between border-b border-[#3D3124]/30 py-[1cqh]"
                        style={{ fontSize: '1.02cqw' }}
                      >
                        <span className="font-bold text-[#2D231A]">{k}</span>
                        <span className="font-num font-black text-[#1A1410] bg-[#EAE0C9] border border-[#2C231B] rounded-[2px] px-[0.8cqw] py-[0.2cqh]">
                          {v}
                        </span>
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      playClick();
                      setView('menu');
                    }}
                    style={{ ...PARCHMENT_BTN_STYLE, height: '12.6%', fontSize: '1.1cqw' }}
                    className="w-[62%] mx-auto rounded-[2px] border-[2px] border-[#261E16] hover:brightness-105 font-black text-[#1A1410] inline-flex items-center justify-center gap-[0.5cqw] cursor-pointer"
                  >
                    <ArrowLeft style={{ width: '1.1cqw', height: '1.1cqw' }} />
                    戻る
                  </button>
                </div>
              )}

              {/* === VIEW 4: COUPON SUB-VIEW === */}
              {view === 'coupon' && (
                <form
                  onSubmit={handleCouponSubmit}
                  className="relative z-10 w-full h-full flex flex-col justify-between px-[12%] py-[10%]"
                >
                  <div className="space-y-[2cqh] text-center">
                    <h3 className="font-black text-[#1A1410]" style={{ fontSize: '1.28cqw' }}>
                      クーポン入力
                    </h3>
                    <input
                      type="text"
                      value={couponCode}
                      onChange={(e) => setCouponCode(e.target.value)}
                      placeholder="コードを入力してください"
                      className="w-full rounded-[2px] border-[2px] border-[#261E16] bg-[#F6ECD6] px-[1.2cqw] py-[1.2cqh] font-num font-bold text-[#1A1410] placeholder:text-[#786A54] text-center focus:outline-none"
                      style={{ fontSize: '1.1cqw' }}
                    />
                    {inlineNotice && (
                      <p className="font-bold text-[#7A2018]" style={{ fontSize: '0.9cqw' }}>
                        {inlineNotice}
                      </p>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-[1.5cqw]" style={{ height: '13%' }}>
                    <button
                      type="button"
                      onClick={() => {
                        playClick();
                        setInlineNotice(null);
                        setView('menu');
                      }}
                      style={{ ...PARCHMENT_BTN_STYLE, fontSize: '1.08cqw' }}
                      className="rounded-[2px] border-[2px] border-[#261E16] hover:brightness-105 font-black text-[#1A1410] inline-flex items-center justify-center gap-[0.4cqw] cursor-pointer"
                    >
                      <ArrowLeft style={{ width: '1.1cqw', height: '1.1cqw' }} />
                      戻る
                    </button>
                    <button
                      type="submit"
                      style={{ ...PARCHMENT_BTN_STYLE, fontSize: '1.08cqw' }}
                      className="rounded-[2px] border-[2px] border-[#261E16] hover:brightness-105 font-black text-[#1A1410] inline-flex items-center justify-center gap-[0.4cqw] cursor-pointer"
                    >
                      <Check style={{ width: '1.15cqw', height: '1.15cqw' }} />
                      確認
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>

        {/* ============================================================
            MOBILE & PORTRAIT TABLET FALLBACK (<1024px)
            ============================================================ */}
        <div
          onClick={(e) => e.stopPropagation()}
          className="lg:hidden pointer-events-auto w-[94vw] max-w-[540px] max-h-[88dvh] flex flex-col cursor-default p-safe"
        >
          {/* Title plaque (full settings only) */}
          {!isBattle && (
            <div className="mx-auto mb-1.5 px-8 py-1.5 rounded-[3px] bg-gradient-to-b from-[#231D18] to-[#120E0B] border-2 border-[#C59853] text-[#F2E6CE] font-black text-[15px] tracking-[0.2em]">
              設定
            </div>
          )}

          <div
            className="flex-1 min-h-0 rounded-[8px] border-[3px] border-[#8F6532] p-2 bg-[#3A2013] shadow-[0_18px_46px_rgba(0,0,0,0.9)] flex flex-col"
          >
            <div
              className="flex-1 min-h-0 overflow-y-auto thin-scroll rounded-[4px] border-2 border-[#1F1711] p-4"
              style={PAPER_BG_STYLE}
            >
              {view === 'menu' && (
                <div className="flex flex-col gap-2.5">
                  {(isBattle
                    ? [
                        { label: '環境設定', Icon: Settings, fn: openPreferences },
                        { label: '再開', Icon: ArrowLeft, fn: onClose },
                        {
                          label: 'ステージをギブアップ',
                          Icon: X,
                          fn: () => {
                            onClose();
                            onReturnTitle();
                          },
                        },
                      ]
                    : [
                        { label: 'ショートカットキー', Icon: Keyboard, fn: () => setView('shortcuts') },
                        { label: '環境設定', Icon: Settings, fn: openPreferences },
                        { label: 'クーポン入力', Icon: Ticket, fn: () => setView('coupon') },
                        { label: '戻る', Icon: ArrowLeft, fn: onClose },
                        {
                          label: 'ゲーム終了',
                          Icon: X,
                          fn: () => {
                            onClose();
                            onReturnTitle();
                          },
                        },
                      ]
                  ).map(({ label, Icon, fn }) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => {
                        playClick();
                        fn();
                      }}
                      style={PARCHMENT_BTN_STYLE}
                      className="h-11 rounded-[3px] border-2 border-[#261E16] font-black text-[14px] text-[#1A1410] inline-flex items-center justify-center gap-2"
                    >
                      <Icon className="w-4 h-4" />
                      {label}
                    </button>
                  ))}
                </div>
              )}

              {view === 'preferences' && (
                <div className="space-y-3">
                  <div className="flex gap-1 overflow-x-auto pb-1">
                    {PREF_TABS.map(({ id, label }) => {
                      const active = prefTab === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => {
                            playClick();
                            setInlineNotice(null);
                            setPrefTab(id);
                          }}
                          style={
                            active
                              ? { background: '#1A1410' }
                              : PARCHMENT_BTN_STYLE
                          }
                          className={[
                            'shrink-0 px-2.5 py-1.5 rounded-[2px] text-[11px] font-black whitespace-nowrap',
                            active
                              ? 'border-2 border-[#FFC43B] text-[#FFE28C]'
                              : 'border border-[#261E16] text-[#1A1410]',
                          ].join(' ')}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>

                  <div>{renderPrefContent(true)}</div>

                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#3D3124]/45">
                    <button
                      type="button"
                      onClick={handleCancelPrefs}
                      style={PARCHMENT_BTN_STYLE}
                      className="h-10 rounded-[3px] border-2 border-[#261E16] font-black text-[13px] text-[#1A1410] inline-flex items-center justify-center gap-1"
                    >
                      <X className="w-4 h-4" />
                      キャンセル
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmPrefs}
                      style={PARCHMENT_BTN_STYLE}
                      className="h-10 rounded-[3px] border-2 border-[#261E16] font-black text-[13px] text-[#1A1410] inline-flex items-center justify-center gap-1"
                    >
                      <Check className="w-4 h-4" />
                      確認
                    </button>
                  </div>
                </div>
              )}

              {view === 'shortcuts' && (
                <div className="space-y-3">
                  <div className="text-[15px] font-black text-[#1A1410] text-center">ショートカットキー</div>
                  <div className="space-y-2 text-[12px] font-bold text-[#1A1410]">
                    <div className="flex justify-between border-b border-[#3D3124]/30 pb-1">
                      <span>カード使用</span>
                      <span>ドラッグ＆ドロップ</span>
                    </div>
                    <div className="flex justify-between border-b border-[#3D3124]/30 pb-1">
                      <span>詳細確認</span>
                      <span>タップ / 0.5秒ホバー</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setView('menu')}
                    style={PARCHMENT_BTN_STYLE}
                    className="w-full h-10 rounded-[3px] border-2 border-[#261E16] font-black text-[13px] text-[#1A1410]"
                  >
                    戻る
                  </button>
                </div>
              )}

              {view === 'coupon' && (
                <form onSubmit={handleCouponSubmit} className="space-y-3">
                  <div className="text-[15px] font-black text-[#1A1410] text-center">クーポン入力</div>
                  <input
                    type="text"
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value)}
                    placeholder="コードを入力"
                    className="w-full rounded-[3px] border-2 border-[#261E16] bg-[#F6ECD6] px-3 py-2 text-[13px] font-bold text-[#1A1410]"
                  />
                  {inlineNotice && <p className="text-[11px] font-bold text-[#7A2018] text-center">{inlineNotice}</p>}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setView('menu')}
                      style={PARCHMENT_BTN_STYLE}
                      className="h-10 rounded-[3px] border-2 border-[#261E16] font-black text-[13px] text-[#1A1410]"
                    >
                      戻る
                    </button>
                    <button
                      type="submit"
                      style={PARCHMENT_BTN_STYLE}
                      className="h-10 rounded-[3px] border-2 border-[#261E16] font-black text-[13px] text-[#1A1410]"
                    >
                      確認
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
