import React, { createContext, useContext } from 'react';
import { BookOpen, Home, Layers, Sparkles, Store, Swords, Ticket } from 'lucide-react';
import { CardPictogram } from '../game/pictograms';
import { MatchStats, getLevelProgressFromStats } from '../game/types';

export type ConsoleNavTab = 'home' | 'deck' | 'battle' | 'catalog' | 'stats' | 'settings';

export interface GachaCurrencyState {
  lunacy: number;
  tickets: number;
}

export const DEFAULT_GACHA_CURRENCY: GachaCurrencyState = {
  lunacy: 1300,
  tickets: 10,
};

export const GachaCurrencyContext = createContext<GachaCurrencyState>(DEFAULT_GACHA_CURRENCY);
export const AccountIdContext = createContext<string>('PD-01');

interface ConsoleBottomBarProps {
  activeTab: ConsoleNavTab;
  activeDeckName: string;
  activeDeckIcon: string;
  activeDeckBadge?: string;
  stats: MatchStats;
  lunacy?: number;
  tickets?: number;
  shortcutLabel: string;
  shortcutIcon: React.ReactNode;
  onShortcutClick: () => void;
  onActiveDeckClick?: () => void;
  onSelectTab: (tab: ConsoleNavTab) => void;
}

const LunacyEmblem: React.FC<{ className?: string }> = ({ className }) => (
  <svg
    viewBox="0 0 32 32"
    fill="none"
    aria-hidden="true"
    className={className}
  >
    <path
      d="M16 4C12.2 4 9.5 6.8 9.5 10.2C9.5 12.1 10.4 13.7 11.7 14.8C9.2 15.1 7 17 7 19.6C7 22.8 10 25 13.4 24.4C14.3 25.8 15.1 27.2 16 28.5C16.9 27.2 17.7 25.8 18.6 24.4C22 25 25 22.8 25 19.6C25 17 22.8 15.1 20.3 14.8C21.6 13.7 22.5 12.1 22.5 10.2C22.5 6.8 19.8 4 16 4Z"
      fill="#C92A2A"
      stroke="#FF8787"
      strokeWidth="1.2"
    />
    <path
      d="M16 8.5C14.1 8.5 12.8 9.9 12.8 11.7C12.8 13.5 14.2 14.8 16 14.8C17.8 14.8 19.2 13.5 19.2 11.7C19.2 9.9 17.9 8.5 16 8.5Z"
      fill="#FF5C52"
    />
    <circle cx="16" cy="11.6" r="1.8" fill="#FFE3E3" />
    <path
      d="M16 16.5V27"
      stroke="#78C268"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
    <path
      d="M16 22.2C14.3 21.8 12.8 22.6 12.2 24C13.9 24.3 15.3 23.6 16 22.2Z"
      fill="#5EB34C"
    />
  </svg>
);

const DOCK_ITEMS: Array<{
  key: ConsoleNavTab;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  { key: 'home', label: 'ホーム', Icon: Home },
  { key: 'deck', label: '編成', Icon: Layers },
  { key: 'battle', label: '対戦', Icon: Swords },
  { key: 'catalog', label: '図鑑', Icon: BookOpen },
  { key: 'stats', label: '抽出', Icon: Sparkles },
  { key: 'settings', label: '自販機', Icon: Store },
];

const PLAQUE_CLIP =
  'polygon(0% 18%, 1.2% 0%, 98.8% 0%, 100% 18%, 100% 82%, 98.8% 100%, 1.2% 100%, 0% 82%)';

export const ConsoleBottomBar: React.FC<ConsoleBottomBarProps> = ({
  activeTab,
  activeDeckName,
  activeDeckIcon,
  activeDeckBadge,
  stats,
  lunacy,
  tickets,
  shortcutLabel,
  shortcutIcon,
  onShortcutClick,
  onActiveDeckClick,
  onSelectTab,
}) => {
  const currency = useContext(GachaCurrencyContext);
  const accountDisplayId = useContext(AccountIdContext);
  const displayLunacy = lunacy ?? currency.lunacy;
  const displayTickets = tickets ?? currency.tickets;

  const totalMatches = stats.wins + stats.losses;
  const winRate = totalMatches > 0 ? Math.round((stats.wins / totalMatches) * 100) : 0;
  const level = getLevelProgressFromStats(stats).level;

  return (
    <>
      {/* ===== Desktop / Wide Landscape 16:9 Stage (>= 1024px) ===== */}
      <footer className="hidden lg:block pointer-events-none absolute inset-0 z-30">
        {/* Bottom-Left Chamfered Status Plaque (x:1.45% w:53.1% y:87.4% h:10.7%) */}
        <div
          className="pointer-events-auto absolute p-[2px] bg-gradient-to-b from-[#D2A663] via-[#8F6532] to-[#5E3E1C] shadow-[0_8px_24px_rgba(0,0,0,0.88)]"
          style={{
            left: '1.45%',
            bottom: '1.9%',
            width: '53.1%',
            height: '10.6%',
            clipPath: PLAQUE_CLIP,
          }}
        >
          <div
            className="w-full h-full bg-gradient-to-b from-[#2A1F17] via-[#1C140F] to-[#110C08] flex items-stretch gap-[0.9cqw] px-[1.2cqw] py-[0.6cqh]"
            style={{ clipPath: PLAQUE_CLIP }}
          >
            {/* Zone 1: NO. + LV */}
            <div className="w-[14.5%] shrink-0 flex flex-col justify-center leading-none">
              <span className="font-num font-bold text-[#C7AB76] tracking-[0.08em] text-[0.66cqw] truncate">
                NO. {accountDisplayId}
              </span>
              <div className="flex items-baseline gap-[0.3cqw] mt-[0.4cqh]">
                <span className="font-num font-bold text-[#D9C79E] text-[0.9cqw]">LV</span>
                <span className="font-num font-black text-[#F8EED3] leading-none tracking-tight text-[2.9cqw] tabular-nums">
                  {String(level).padStart(3, '0')}
                </span>
              </div>
            </div>

            {/* Zone 2: Active Deck Mini Banner */}
            <button
              type="button"
              onClick={onActiveDeckClick ?? (() => onSelectTab('deck'))}
              title="編成を開く"
              className="w-[21%] shrink-0 my-[0.5cqh] rounded-[2px] border border-[#9E7541] bg-gradient-to-r from-[#0F2424] via-[#1A3535] to-[#241612] hover:border-[#FFD86B] transition-colors cursor-pointer flex items-center gap-[0.6cqw] px-[0.65cqw] overflow-hidden relative"
            >
              <div className="h-[74%] aspect-square rounded-[2px] bg-[#1D120D] border border-[#B88C4B]/70 flex items-center justify-center shrink-0">
                <CardPictogram
                  id={activeDeckIcon}
                  color="#F2C85B"
                  accent="#1D120D"
                  className="w-[78%] h-[78%]"
                />
              </div>
              <div className="text-left min-w-0 leading-tight">
                <div className="font-num font-bold text-[#A5D9D5] text-[0.62cqw] tracking-wider truncate">
                  {activeDeckBadge ?? 'ACTIVE'}
                </div>
                <div className="font-black text-[#FAF0D6] text-[0.92cqw] truncate">
                  {activeDeckName}
                </div>
              </div>
            </button>

            {/* Zone 3: Gacha Ticket Count + Progress Bar */}
            <div className="w-[29%] shrink-0 flex flex-col justify-center gap-[0.7cqh]">
              <div className="h-[3.3cqh] rounded-[2px] bg-[#0B0806] border border-[#7D5E37] flex items-center justify-between px-[0.6cqw]">
                <span className="inline-flex items-center gap-[0.38cqw] text-[0.68cqw] font-black text-[#E6C36B] tracking-wide whitespace-nowrap">
                  <Ticket className="w-[1.08cqw] h-[1.08cqw] text-[#FFD460] shrink-0" />
                  抽出チケット
                </span>
                <span className="text-[1.2cqw] font-num font-black text-white tabular-nums leading-none">
                  {displayTickets}
                </span>
              </div>
              <div className="h-[2.9cqh] rounded-[2px] bg-[#0A0806] border border-[#75532E] relative overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#2D9B3D] via-[#41C74E] to-[#7AE65C] transition-all duration-300"
                  style={{ width: `${Math.max(winRate > 0 ? 4 : 0, winRate)}%` }}
                />
                <span className="absolute inset-0 flex items-center justify-center font-num font-black text-white text-[0.82cqw] tabular-nums drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
                  {totalMatches > 0 ? `${stats.wins} / ${totalMatches}` : '0 / 0'}
                </span>
              </div>
            </div>

            {/* Zone 4: LUNACY Gacha Resource Slot */}
            <div className="w-[17%] shrink-0 flex items-center justify-center gap-[0.38cqw] min-w-0">
              <LunacyEmblem className="w-[2.35cqw] h-[2.35cqw] shrink-0 drop-shadow-[0_0_8px_rgba(255,73,61,0.45)]" />
              <div className="leading-none text-left min-w-0">
                <div className="text-[0.62cqw] font-num font-black text-[#E05248] tracking-[0.1em] whitespace-nowrap">
                  LUNACY
                </div>
                <div className="text-[1.72cqw] font-num font-black text-[#FF493D] tabular-nums leading-tight whitespace-nowrap drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
                  {displayLunacy}
                </div>
              </div>
            </div>

            {/* Zone 5: Shortcut Icon Button (matches インベントリ slot) */}
            <button
              type="button"
              onClick={onShortcutClick}
              className="flex-1 min-w-0 rounded-[2px] hover:bg-[#322116]/85 border border-transparent hover:border-[#8A6A3E]/70 text-[#CFAF75] hover:text-[#FFE08A] transition-colors cursor-pointer flex flex-col items-center justify-center gap-[0.45cqh]"
            >
              <span className="scale-[1.15]">{shortcutIcon}</span>
              <span className="text-[0.72cqw] font-black leading-none whitespace-nowrap">
                {shortcutLabel}
              </span>
            </button>
          </div>
        </div>

        {/* Bottom-Right Crimson 6-Tab Navigation Dock (x:64% w:34.5% y:85.3% h:12.8%) */}
        <nav
          aria-label="メインナビゲーション"
          className="pointer-events-auto absolute flex items-stretch justify-between gap-[0.42cqw] px-[0.65cqw] py-[0.8cqh] bg-gradient-to-b from-[#5E1613] via-[#3F0E0C] to-[#260807] border-[2px] border-[#C59853] rounded-[3px] shadow-[0_8px_24px_rgba(0,0,0,0.88),inset_0_1px_0_rgba(255,216,130,0.22)]"
          style={{
            right: '1.5%',
            bottom: '1.9%',
            width: '34.5%',
            height: '12.8%',
          }}
        >
          {/* Decorative bronze rail rivets along bottom border */}
          <div className="pointer-events-none absolute -bottom-[3px] left-[8%] right-[8%] h-[3px] bg-gradient-to-r from-[#5E3E1C] via-[#E5BE70] to-[#5E3E1C] opacity-70" />

          {DOCK_ITEMS.map(({ key, label, Icon }) => {
            const active = activeTab === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => onSelectTab(key)}
                className={[
                  'flex-1 min-w-0 h-full rounded-[3px] border-[2px] flex flex-col items-center justify-center gap-[0.7cqh] transition-all cursor-pointer',
                  active
                    ? 'bg-gradient-to-b from-[#AE2215] via-[#7A150D] to-[#4A0C08] border-[#FFE074] text-[#FFE894] shadow-[0_0_14px_rgba(255,204,70,0.58),inset_0_1px_0_rgba(255,235,175,0.45)]'
                    : 'bg-[#1D120D]/92 hover:bg-[#332016] border-[#7E5B35] text-[#C2A068] hover:text-[#FFE08A]',
                ].join(' ')}
              >
                <Icon className={active ? 'w-[2.05cqw] h-[2.05cqw]' : 'w-[1.85cqw] h-[1.85cqw]'} />
                <span className="text-[0.82cqw] font-black tracking-wide leading-none whitespace-nowrap">
                  {label}
                </span>
              </button>
            );
          })}
        </nav>
      </footer>

      {/* ===== Mobile & Portrait Tablet Stacked Footer (< 1024px) ===== */}
      <footer className="lg:hidden relative z-30 w-full pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] md:pl-[max(1.5rem,env(safe-area-inset-left))] md:pr-[max(1.5rem,env(safe-area-inset-right))] pt-1.5 landscape-sm:pt-1 pb-[max(0.625rem,env(safe-area-inset-bottom))] landscape-sm:pb-[max(0.375rem,env(safe-area-inset-bottom))] shrink-0 flex flex-col landscape-sm:flex-row landscape-sm:items-stretch gap-2 landscape-sm:gap-2">
        <div className="flex items-center justify-between gap-2 md:gap-4 landscape-sm:gap-2.5 px-3 md:px-4 landscape-sm:px-2.5 py-1.5 md:py-2 landscape-sm:py-1 rounded-[4px] bg-gradient-to-b from-[#231B15] to-[#130E0A] border border-[#B38849] landscape-sm:shrink-0">
          <div className="flex items-baseline gap-1 shrink-0">
            <span className="text-[9px] md:text-[11px] font-num font-bold text-[#D9C79E]">LV</span>
            <span className="text-[20px] md:text-[24px] landscape-sm:text-[18px] font-num font-black text-[#F7EBCB] leading-none tabular-nums">
              {String(level).padStart(2, '0')}
            </span>
          </div>
          <div className="hidden sm:flex landscape-sm:hidden items-center gap-2 px-2.5 py-1 rounded-[3px] border border-[#7D5E37]/70 bg-[#142323]/80 min-w-0 max-w-[180px]">
            <CardPictogram id={activeDeckIcon} color="#F2C85B" accent="#142323" className="w-5 h-5 shrink-0" />
            <span className="text-[11px] font-black text-[#FAF0D6] truncate">{activeDeckName}</span>
          </div>
          <div className="flex items-center gap-1.5 px-2 md:px-3 landscape-sm:px-2 py-1 landscape-sm:py-0.5 rounded-[2px] bg-[#0B0806] border border-[#7D5E37] shrink-0">
            <Ticket className="w-3.5 h-3.5 md:w-4 md:h-4 text-[#FFD460] shrink-0" />
            <span className="text-[12px] md:text-[14px] landscape-sm:text-[11px] font-num font-black text-white tabular-nums leading-none">
              {displayTickets}
            </span>
          </div>
          <div className="flex items-center gap-1 md:gap-1.5 shrink-0">
            <LunacyEmblem className="w-4 h-4 md:w-5 md:h-5 landscape-sm:w-4 landscape-sm:h-4 shrink-0" />
            <div className="leading-none">
              <div className="text-[7px] md:text-[8.5px] landscape-sm:hidden font-num font-black text-[#E05248] tracking-wider">LUNACY</div>
              <div className="text-[13px] md:text-[15px] landscape-sm:text-[12px] font-num font-black text-[#FF493D] tabular-nums leading-none">
                {displayLunacy}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onShortcutClick}
            className="text-[10px] md:text-[12px] landscape-sm:text-[10px] font-black text-[#FFE08A] whitespace-nowrap px-2.5 md:px-3.5 landscape-sm:px-2 min-h-[34px] md:min-h-[38px] landscape-sm:min-h-[32px] rounded bg-[#2B1D14] border border-[#8A6A3E] hover:border-[#FFE08A] cursor-pointer ml-auto landscape-sm:ml-0 shrink-0"
          >
            {shortcutLabel}
          </button>
        </div>

        <nav
          aria-label="メインナビゲーション"
          className="flex items-stretch justify-between gap-1 md:gap-2 landscape-sm:gap-1 landscape-sm:flex-1 landscape-sm:min-w-0 px-1.5 md:px-2.5 landscape-sm:px-1.5 py-1.5 landscape-sm:py-1 rounded-[4px] bg-gradient-to-b from-[#4E1311] to-[#230807] border border-[#B38849]"
        >
          {DOCK_ITEMS.map(({ key, label, Icon }) => {
            const active = activeTab === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => onSelectTab(key)}
                className={[
                  'flex-1 min-w-0 h-[46px] md:h-[54px] landscape-sm:h-[40px] rounded-[3px] border flex flex-col landscape-sm:flex-row items-center justify-center gap-0.5 md:gap-1 landscape-sm:gap-1.5 cursor-pointer transition-colors px-1',
                  active
                    ? 'bg-gradient-to-b from-[#9E2116] to-[#520F0A] border-[#FFD86B] text-[#FFE48F]'
                    : 'bg-[#1D120C]/90 border-[#7D5B34] text-[#B89862] active:bg-[#2F1D14]',
                ].join(' ')}
              >
                <Icon className="w-[18px] h-[18px] md:w-5 md:h-5 landscape-sm:w-4 landscape-sm:h-4 shrink-0" />
                <span className="text-[9.5px] md:text-[11px] landscape-sm:text-[10.5px] font-black leading-none whitespace-nowrap">
                  {label}
                </span>
              </button>
            );
          })}
        </nav>
      </footer>
    </>
  );
};
