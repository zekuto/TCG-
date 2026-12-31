import React from 'react';
import { Layers, Store, Users } from 'lucide-react';
import { CustomDeckPreset } from '../game/cards';
import { CardType, MatchStats } from '../game/types';
import { ConsoleBottomBar, ConsoleNavTab } from './ConsoleBottomBar';
import { PARCHMENT_BTN_STYLE, PARCHMENT_INSET_CLASS } from './ParchmentFrame';

interface VendingScreenProps {
  activePreset: CustomDeckPreset;
  activeFormationName?: string;
  activeFormationIcon?: string;
  activeFormationBadge?: string;
  stats: MatchStats;
  shards: Record<CardType, number>;
  ownedCards: Record<string, number>;
  onUpdateShards: (next: Record<CardType, number>) => void;
  onUpdateOwnedCards: (next: Record<string, number>) => void;
  onNavigateTab: (tab: ConsoleNavTab) => void;
  onOpenDeckEditor: () => void;
  onUiClick?: () => void;
}

export const VendingScreen: React.FC<VendingScreenProps> = ({
  activePreset,
  activeFormationName,
  activeFormationIcon,
  activeFormationBadge,
  stats,
  shards,
  onNavigateTab,
  onOpenDeckEditor,
  onUiClick,
}) => {
  const displayName = activeFormationName ?? activePreset.name;
  const displayIcon = activeFormationIcon ?? activePreset.icon;
  const displayBadge = activeFormationBadge ?? '12人';

  const handleOpenFormation = () => {
    onUiClick?.();
    onOpenDeckEditor();
  };

  return (
    <div className="relative h-dvh w-full overflow-hidden select-none bg-[#0D0A08] text-[#F2E9CE] flex items-center justify-center">
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at 50% 42%, rgba(74, 52, 26, 0.34) 0%, rgba(16, 12, 9, 0.96) 62%, #080605 100%)',
        }}
      />
      <div className="console-stage flex flex-col">
        <div className="flex-1 min-h-0 flex items-center justify-center p-4 sm:p-8 landscape-sm:p-2 pt-[max(1rem,env(safe-area-inset-top))] sm:pt-[max(2rem,env(safe-area-inset-top))] landscape-sm:pt-[max(0.5rem,env(safe-area-inset-top))] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] sm:pl-[max(2rem,env(safe-area-inset-left))] sm:pr-[max(2rem,env(safe-area-inset-right))] pb-4 landscape-sm:pb-2 lg:pb-[13%] z-10 overflow-y-auto">
          <div className="w-full max-w-[620px] rounded-[6px] border-[2px] border-[#C59853] bg-gradient-to-b from-[#2A1F16] via-[#1C140E] to-[#110C08] shadow-[0_16px_42px_rgba(0,0,0,0.85)] p-6 sm:p-8 landscape-sm:p-4 text-center space-y-5 landscape-sm:space-y-3">
            <div className="mx-auto w-16 h-16 landscape-sm:w-11 landscape-sm:h-11 rounded-full border-[2px] border-[#C59853] bg-[#241B12] flex items-center justify-center">
              <Store className="w-8 h-8 landscape-sm:w-5 landscape-sm:h-5 text-[#E6C36B]" />
            </div>
            <div className="space-y-1.5 landscape-sm:space-y-1">
              <div className="font-num text-[11px] landscape-sm:text-[10px] font-black tracking-[0.22em] text-[#E6C36B]">
                VENDING · EMPTY
              </div>
              <h1 className="text-[22px] sm:text-[26px] landscape-sm:text-[19px] font-black text-[#FAF0D6]">
                自販機（交換対象なし）
              </h1>
              <p className="text-[13px] landscape-sm:text-[11.5px] text-[#CFC0A3] font-medium leading-relaxed landscape-sm:leading-snug">
                カードがすべて削除されているため、現在交換可能なカードはありません。
                <br />
                破片データのみそのまま保持されています。
              </p>
            </div>

            <div className={`${PARCHMENT_INSET_CLASS} grid grid-cols-3 gap-2 p-3 text-center`}>
              <div>
                <div className="text-[10px] font-bold text-[#5A4A38]">モンスター破片</div>
                <div className="font-num text-[18px] font-black text-[#1A1410] tabular-nums">
                  {shards.monster}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold text-[#5A4A38]">魔法破片</div>
                <div className="font-num text-[18px] font-black text-[#1A1410] tabular-nums">
                  {shards.magic}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold text-[#5A4A38]">マナ破片</div>
                <div className="font-num text-[18px] font-black text-[#1A1410] tabular-nums">
                  {shards.mana}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleOpenFormation}
                style={PARCHMENT_BTN_STYLE}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-2.5 rounded-[3px] border-[2px] border-[#261E16] text-[#1A1410] font-black text-[13px] cursor-pointer hover:brightness-105"
              >
                <Layers className="w-4 h-4" />
                編成を開く（12人）
              </button>
              <button
                type="button"
                onClick={() => {
                  onUiClick?.();
                  onNavigateTab('home');
                }}
                className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 rounded-[3px] border-[2px] border-[#8E6939] bg-[#241A12] hover:bg-[#332418] text-[#E6CFA0] font-black text-[13px] cursor-pointer"
              >
                ホームへ戻る
              </button>
            </div>
          </div>
        </div>

        <ConsoleBottomBar
          activeTab="settings"
          activeDeckName={displayName}
          activeDeckIcon={displayIcon}
          activeDeckBadge={displayBadge}
          stats={stats}
          shortcutLabel="編成 12人"
          shortcutIcon={<Users className="w-5 h-5" />}
          onShortcutClick={handleOpenFormation}
          onActiveDeckClick={handleOpenFormation}
          onSelectTab={(tab) => {
            onUiClick?.();
            onNavigateTab(tab);
          }}
        />
      </div>
    </div>
  );
};
