import React from 'react';
import { BookOpen, Layers, Users } from 'lucide-react';
import { CustomDeckPreset } from '../game/cards';
import { CardType, MatchStats } from '../game/types';
import { ConsoleBottomBar, ConsoleNavTab } from './ConsoleBottomBar';
import { PARCHMENT_BTN_STYLE, PARCHMENT_INSET_CLASS } from './ParchmentFrame';

interface CardCatalogScreenProps {
  activePreset: CustomDeckPreset;
  activeFormationName?: string;
  activeFormationIcon?: string;
  activeFormationBadge?: string;
  stats: MatchStats;
  initialCategory?: null | 'all' | CardType;
  onNavigateTab: (tab: ConsoleNavTab) => void;
  onOpenDeckEditor: () => void;
  onUiClick?: () => void;
}

export const CardCatalogScreen: React.FC<CardCatalogScreenProps> = ({
  activePreset,
  activeFormationName,
  activeFormationIcon,
  activeFormationBadge,
  stats,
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

  const renderBody = () => (
    <div className="flex-1 min-h-0 flex items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-[620px] rounded-[6px] border-[2px] border-[#C59853] bg-gradient-to-b from-[#2A1F16] via-[#1C140E] to-[#110C08] shadow-[0_16px_42px_rgba(0,0,0,0.85)] p-6 sm:p-8 text-center space-y-5">
        <div className="mx-auto w-16 h-16 rounded-full border-[2px] border-[#C59853] bg-[#14282C] flex items-center justify-center">
          <BookOpen className="w-8 h-8 text-[#84D3CF]" />
        </div>
        <div className="space-y-1.5">
          <div className="font-num text-[11px] font-black tracking-[0.22em] text-[#84D3CF]">
            CARD ARCHIVE · 0 ITEMS
          </div>
          <h1 className="text-[22px] sm:text-[26px] font-black text-[#FAF0D6]">
            図鑑（カード 0種）
          </h1>
          <p className="text-[13px] text-[#CFC0A3] font-medium leading-relaxed">
            すべてのカードデータは削除されました。
            <br />
            基本12人のキャラクターは「編成」画面からカスタマイズ・管理できます。
          </p>
        </div>

        <div className={`${PARCHMENT_INSET_CLASS} grid grid-cols-3 gap-2 p-3 text-center`}>
          <div>
            <div className="text-[10px] font-bold text-[#5A4A38]">モンスター</div>
            <div className="font-num text-[18px] font-black text-[#1A1410] tabular-nums">0</div>
          </div>
          <div>
            <div className="text-[10px] font-bold text-[#5A4A38]">魔法</div>
            <div className="font-num text-[18px] font-black text-[#1A1410] tabular-nums">0</div>
          </div>
          <div>
            <div className="text-[10px] font-bold text-[#5A4A38]">マナ</div>
            <div className="font-num text-[18px] font-black text-[#1A1410] tabular-nums">0</div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={handleOpenFormation}
            style={PARCHMENT_BTN_STYLE}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-[3px] border-[2px] border-[#261E16] text-[#1A1410] font-black text-[13px] cursor-pointer hover:brightness-105"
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
            className="px-5 py-2.5 rounded-[3px] border-[2px] border-[#8E6939] bg-[#241A12] hover:bg-[#332418] text-[#E6CFA0] font-black text-[13px] cursor-pointer"
          >
            ホームへ戻る
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="relative h-screen w-screen overflow-hidden select-none bg-[#0D0A08] text-[#F2E9CE] flex items-center justify-center">
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at 50% 42%, rgba(28, 56, 62, 0.35) 0%, rgba(16, 13, 10, 0.96) 62%, #080605 100%)',
        }}
      />
      <div className="console-stage flex flex-col">
        <div className="flex-1 min-h-0 flex flex-col pb-0 md:pb-[13%] z-10">
          {renderBody()}
        </div>

        <ConsoleBottomBar
          activeTab="catalog"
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
