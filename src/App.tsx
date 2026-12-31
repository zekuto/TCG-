import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CustomDeckPreset, getDefaultPresets } from './game/cards';
import {
  CharacterConfig,
  FormationPreset,
  MAX_DEPLOYED_COUNT,
  getDefaultCharacterById,
  getDefaultCharacters,
  loadCharacters,
  loadFormations,
  saveCharacters,
  saveFormations,
} from './game/characters';
import { sound } from './game/sound';
import {
  CardType,
  DeckId,
  Difficulty,
  GameScreen,
  MatchStats,
  TempoMode,
} from './game/types';
import { TitleScreen } from './components/TitleScreen';
import { HomeScreen } from './components/HomeScreen';
import { BattleModeConfig, BattleSelectScreen } from './components/BattleSelectScreen';
import { PreBattleDeployScreen } from './components/PreBattleDeployScreen';
import { CharacterBattleScreen } from './components/CharacterBattleScreen';
import { DeckEditorScreen } from './components/DeckEditorScreen';
import { CardCatalogScreen } from './components/CardCatalogScreen';
import { ExtractScreen } from './components/ExtractScreen';
import { VendingScreen } from './components/VendingScreen';
import { LoadingScreen } from './components/LoadingScreen';
import {
  DEFAULT_GACHA_CURRENCY,
  GachaCurrencyContext,
  GachaCurrencyState,
} from './components/ConsoleBottomBar';

const STATS_KEY = 'picto_duel_stats_v1';
const DECKS_KEY = 'picto_duel_decks_v1';
const SHARDS_KEY = 'picto_duel_shards_v1';
const OWNED_KEY = 'picto_duel_owned_v1';
const CURRENCY_KEY = 'picto_duel_currency_v1';

export type ShardPool = Record<CardType, number>;

function loadStats(): MatchStats {
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (!raw) return { wins: 0, losses: 0, totalTurnsPlayed: 0 };
    const parsed = JSON.parse(raw) as Partial<MatchStats>;
    return {
      wins: Number(parsed.wins) || 0,
      losses: Number(parsed.losses) || 0,
      totalTurnsPlayed: Number(parsed.totalTurnsPlayed) || 0,
    };
  } catch {
    return { wins: 0, losses: 0, totalTurnsPlayed: 0 };
  }
}

function saveStats(stats: MatchStats): void {
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
  } catch {
    // ignore storage errors
  }
}

function loadCurrency(): GachaCurrencyState {
  try {
    const raw = localStorage.getItem(CURRENCY_KEY);
    if (!raw) return DEFAULT_GACHA_CURRENCY;
    const parsed = JSON.parse(raw) as Partial<GachaCurrencyState>;
    return {
      lunacy:
        typeof parsed.lunacy === 'number' && Number.isFinite(parsed.lunacy)
          ? Math.max(0, Math.floor(parsed.lunacy))
          : DEFAULT_GACHA_CURRENCY.lunacy,
      tickets:
        typeof parsed.tickets === 'number' && Number.isFinite(parsed.tickets)
          ? Math.max(0, Math.floor(parsed.tickets))
          : DEFAULT_GACHA_CURRENCY.tickets,
    };
  } catch {
    return DEFAULT_GACHA_CURRENCY;
  }
}

function loadShards(): ShardPool {
  try {
    const raw = localStorage.getItem(SHARDS_KEY);
    if (!raw) return { monster: 120, magic: 80, mana: 60 };
    const parsed = JSON.parse(raw) as Partial<ShardPool>;
    return {
      monster: Number(parsed.monster) || 0,
      magic: Number(parsed.magic) || 0,
      mana: Number(parsed.mana) || 0,
    };
  } catch {
    return { monster: 120, magic: 80, mana: 60 };
  }
}

function loadOwnedCards(): Record<string, number> {
  return {};
}

function loadDeckPresets(): CustomDeckPreset[] {
  try {
    const raw = localStorage.getItem(DECKS_KEY);
    if (!raw) return getDefaultPresets();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length >= 2) {
      return parsed
        .filter(
          (p): p is CustomDeckPreset =>
            p &&
            typeof p.id === 'string' &&
            typeof p.name === 'string' &&
            typeof p.icon === 'string',
        )
        .map((p) => ({ ...p, cardIds: [] }));
    }
  } catch {
    // ignore storage errors
  }
  return getDefaultPresets();
}

export default function App() {
  const [screen, setScreen] = useState<GameScreen>('TITLE_MENU');
  const [loadingDurationMs, setLoadingDurationMs] = useState<number>(1500);
  const [selectedDeck, setSelectedDeck] = useState<DeckId>('balance');
  const [deckPresets] = useState<CustomDeckPreset[]>(() => loadDeckPresets());
  const [activePresetId, setActivePresetId] = useState<string>(
    () => loadDeckPresets()[0]?.id ?? 'preset_1',
  );
  const [characters, setCharacters] = useState<CharacterConfig[]>(() => loadCharacters());
  const [formations, setFormations] = useState<FormationPreset[]>(() => loadFormations());
  const [activeFormationId, setActiveFormationId] = useState<string>(
    () => loadFormations()[0]?.id ?? 'form_1',
  );
  const [homeInitialModal, setHomeInitialModal] = useState<
    null | 'catalog' | 'stats' | 'tips' | 'settings'
  >(null);
  const [catalogInitialCategory, setCatalogInitialCategory] = useState<null | 'all' | CardType>(
    null,
  );
  const [difficulty, setDifficulty] = useState<Difficulty>('normal');
  const [activeBattleMode, setActiveBattleMode] = useState<BattleModeConfig | null>(null);
  const [tempo, setTempo] = useState<TempoMode>('relaxed');
  const [muted, setMuted] = useState<boolean>(() => sound.isMuted());
  const [stats, setStats] = useState<MatchStats>(() => loadStats());
  const [shards, setShards] = useState<ShardPool>(() => loadShards());
  const [ownedCards, setOwnedCards] = useState<Record<string, number>>(() => loadOwnedCards());
  const [currency, setCurrency] = useState<GachaCurrencyState>(() => loadCurrency());

  const screenRef = useRef<GameScreen>(screen);
  screenRef.current = screen;

  const handleUpdateCurrency = useCallback((next: GachaCurrencyState) => {
    setCurrency(next);
    try {
      localStorage.setItem(CURRENCY_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }, []);

  const handleUpdateShards = useCallback((next: ShardPool) => {
    setShards(next);
    try {
      localStorage.setItem(SHARDS_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }, []);

  const handleUpdateOwnedCards = useCallback((next: Record<string, number>) => {
    setOwnedCards(next);
    try {
      localStorage.setItem(OWNED_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }, []);

  const handleUpdateCharacter = useCallback((updated: CharacterConfig) => {
    setCharacters((prev) => {
      const next = prev.map((c) => (c.id === updated.id ? updated : c));
      saveCharacters(next);
      return next;
    });
  }, []);

  const handleResetCharacter = useCallback((characterId: string) => {
    const base = getDefaultCharacterById(characterId);
    if (!base) return;
    setCharacters((prev) => {
      const next = prev.map((c) => (c.id === characterId ? base : c));
      saveCharacters(next);
      return next;
    });
  }, []);

  const handleResetAllCharacters = useCallback(() => {
    const defaults = getDefaultCharacters();
    setCharacters(defaults);
    saveCharacters(defaults);
  }, []);

  const handleUpdateFormation = useCallback((updated: FormationPreset) => {
    setFormations((prev) => {
      const next = prev.map((f) => (f.id === updated.id ? updated : f));
      saveFormations(next);
      return next;
    });
  }, []);

  const handleDuplicateFormation = useCallback((sourceId: string) => {
    setFormations((prev) => {
      const idx = prev.findIndex((f) => f.id === sourceId);
      if (idx === -1) return prev;
      const targetIdx = (idx + 1) % prev.length;
      const src = prev[idx];
      const next = prev.map((f, i) =>
        i === targetIdx
          ? {
              ...f,
              name: `${src.name.slice(0, 10)}コピー`,
              icon: src.icon,
              description: src.description,
              deployedIds: [...src.deployedIds],
            }
          : f,
      );
      saveFormations(next);
      setActiveFormationId(next[targetIdx].id);
      return next;
    });
  }, []);

  const enterHome = useCallback(
    (initialModal: null | 'catalog' | 'stats' | 'tips' | 'settings' = null) => {
      sound.select();
      setHomeInitialModal(initialModal);
      setScreen('HOME');
      screenRef.current = 'HOME';
    },
    [],
  );

  const enterHomeWithLoading = useCallback(() => {
    sound.select();
    setHomeInitialModal(null);
    setLoadingDurationMs(1500);
    setScreen('LOADING');
    screenRef.current = 'LOADING';
  }, []);

  const openBattleSelect = useCallback(() => {
    sound.select();
    setActiveBattleMode(null);
    setScreen('BATTLE_SELECT');
    screenRef.current = 'BATTLE_SELECT';
  }, []);

  const openDeckEditor = useCallback(() => {
    sound.select();
    setScreen('DECK_EDITOR');
    screenRef.current = 'DECK_EDITOR';
  }, []);

  const openCatalog = useCallback((category: null | 'all' | CardType = null) => {
    sound.select();
    setCatalogInitialCategory(category);
    setScreen('CATALOG');
    screenRef.current = 'CATALOG';
  }, []);

  const openExtract = useCallback(() => {
    sound.select();
    setScreen('EXTRACT');
    screenRef.current = 'EXTRACT';
  }, []);

  const openVending = useCallback(() => {
    sound.select();
    setScreen('VENDING');
    screenRef.current = 'VENDING';
  }, []);

  const startBattleMode = useCallback((mode: BattleModeConfig) => {
    setDifficulty(mode.difficulty);
    setActiveBattleMode(mode);
    setScreen('PRE_BATTLE');
    screenRef.current = 'PRE_BATTLE';
    sound.select();
  }, []);

  const confirmStartBattle = useCallback(() => {
    if (!activeBattleMode) return;
    setScreen('PLAYING');
    screenRef.current = 'PLAYING';
    sound.draw();
  }, [activeBattleMode]);

  const handleLoadingComplete = useCallback(() => {
    setScreen('HOME');
    screenRef.current = 'HOME';
    sound.draw();
  }, []);

  const handleToggleMute = useCallback(() => {
    setMuted(sound.toggleMute());
  }, []);

  // Keyboard shortcut to start from title screen
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.key === 'Enter' || e.key === ' ') && screen === 'TITLE_MENU') {
        const target = e.target as HTMLElement | null;
        if (target && (target.tagName === 'BUTTON' || target.tagName === 'INPUT')) return;
        e.preventDefault();
        enterHomeWithLoading();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enterHomeWithLoading, screen]);

  const activeFormation = formations.find((f) => f.id === activeFormationId) ?? formations[0];
  const activeFormationBadge = `出撃 ${activeFormation?.deployedIds.length ?? 0}/${MAX_DEPLOYED_COUNT}`;
  const activePreset = deckPresets.find((p) => p.id === activePresetId) ?? deckPresets[0];

  if (screen === 'LOADING') {
    return (
      <LoadingScreen durationMs={loadingDurationMs} onComplete={handleLoadingComplete} />
    );
  }

  if (screen === 'TITLE_MENU') {
    return (
      <TitleScreen
        selectedDeck={selectedDeck}
        onSelectDeck={(d) => {
          sound.select();
          setSelectedDeck(d);
        }}
        activeFormationName={activeFormation?.name}
        activeFormationIcon={activeFormation?.icon}
        deployedCount={activeFormation?.deployedIds.length ?? 0}
        totalCharacters={characters.length}
        difficulty={difficulty}
        onSelectDifficulty={(d) => {
          sound.select();
          setDifficulty(d);
        }}
        tempo={tempo}
        onSelectTempo={(t) => {
          sound.select();
          setTempo(t);
        }}
        stats={stats}
        muted={muted}
        onToggleMute={handleToggleMute}
        onStart={enterHomeWithLoading}
      />
    );
  }

  if (screen === 'HOME') {
    return (
      <GachaCurrencyContext.Provider value={currency}>
        <HomeScreen
          characters={characters}
          formations={formations}
          activeFormationId={activeFormationId}
          onSelectFormation={(id) => {
            setActiveFormationId(id);
            setActivePresetId(id);
          }}
          onOpenDeckEditor={openDeckEditor}
          onOpenBattleSelect={openBattleSelect}
          onOpenCatalog={openCatalog}
          onOpenExtract={openExtract}
          onOpenVending={openVending}
          initialModal={homeInitialModal}
          difficulty={difficulty}
          onSelectDifficulty={(d) => {
            sound.select();
            setDifficulty(d);
          }}
          tempo={tempo}
          onSelectTempo={(t) => {
            sound.select();
            setTempo(t);
          }}
          stats={stats}
          muted={muted}
          onToggleMute={handleToggleMute}
          onStartDuel={openBattleSelect}
          onReturnTitle={() => {
            setScreen('TITLE_MENU');
            screenRef.current = 'TITLE_MENU';
          }}
          onUiClick={() => sound.select()}
        />
      </GachaCurrencyContext.Provider>
    );
  }

  if (screen === 'PRE_BATTLE' && activeBattleMode) {
    return (
      <GachaCurrencyContext.Provider value={currency}>
        <PreBattleDeployScreen
          mode={activeBattleMode}
          characters={characters}
          formations={formations}
          activeFormationId={activeFormationId}
          onSelectFormation={(id) => {
            setActiveFormationId(id);
            setActivePresetId(id);
          }}
          onUpdateFormation={handleUpdateFormation}
          onOpenDeckEditor={() => {
            setActiveBattleMode(null);
            openDeckEditor();
          }}
          onBack={() => {
            setActiveBattleMode(null);
            setScreen('BATTLE_SELECT');
            screenRef.current = 'BATTLE_SELECT';
          }}
          onConfirmStart={confirmStartBattle}
          onUiClick={() => sound.select()}
        />
      </GachaCurrencyContext.Provider>
    );
  }

  if (screen === 'PLAYING' && activeBattleMode) {
    const deployedSquad = activeFormation
      ? activeFormation.deployedIds
          .map((id) => characters.find((c) => c.id === id))
          .filter((c): c is CharacterConfig => Boolean(c))
      : characters.slice(0, MAX_DEPLOYED_COUNT);
    const battleSquad =
      deployedSquad.length > 0 ? deployedSquad : characters.slice(0, MAX_DEPLOYED_COUNT);
    return (
      <GachaCurrencyContext.Provider value={currency}>
        <CharacterBattleScreen
          mode={activeBattleMode}
          playerCharacters={battleSquad}
          difficulty={difficulty}
          tempo={tempo}
          muted={muted}
          stats={stats}
          onSelectDifficulty={(d) => {
            sound.select();
            setDifficulty(d);
          }}
          onSelectTempo={setTempo}
          onToggleMute={handleToggleMute}
          onMatchComplete={(result, turnsPlayed) => {
            setStats((prev) => {
              const next: MatchStats = {
                wins: prev.wins + (result === 'victory' ? 1 : 0),
                losses: prev.losses + (result === 'defeat' ? 1 : 0),
                totalTurnsPlayed: prev.totalTurnsPlayed + turnsPlayed,
              };
              saveStats(next);
              return next;
            });
          }}
          onExit={() => {
            setActiveBattleMode(null);
            setScreen('BATTLE_SELECT');
            screenRef.current = 'BATTLE_SELECT';
          }}
          onOpenDeckEditor={() => {
            setActiveBattleMode(null);
            openDeckEditor();
          }}
        />
      </GachaCurrencyContext.Provider>
    );
  }

  if (screen === 'DECK_EDITOR') {
    return (
      <GachaCurrencyContext.Provider value={currency}>
        <DeckEditorScreen
          characters={characters}
          formations={formations}
          activeFormationId={activeFormationId}
          onSelectFormation={(id) => {
            setActiveFormationId(id);
            setActivePresetId(id);
          }}
          onUpdateFormation={handleUpdateFormation}
          onDuplicateFormation={handleDuplicateFormation}
          onUpdateCharacter={handleUpdateCharacter}
          onResetCharacter={handleResetCharacter}
          onResetAllCharacters={handleResetAllCharacters}
          stats={stats}
          onNavigateHome={(modal) => {
            if (modal === 'catalog') openCatalog(null);
            else if (modal === 'stats') openExtract();
            else if (modal === 'settings') openVending();
            else enterHome(modal ?? null);
          }}
          onOpenBattleSelect={openBattleSelect}
          onUiClick={() => sound.select()}
        />
      </GachaCurrencyContext.Provider>
    );
  }

  if (screen === 'CATALOG') {
    return (
      <GachaCurrencyContext.Provider value={currency}>
        <CardCatalogScreen
          activePreset={activePreset}
          activeFormationName={activeFormation?.name}
          activeFormationIcon={activeFormation?.icon}
          activeFormationBadge={activeFormationBadge}
          characters={characters}
          stats={stats}
          initialCategory={catalogInitialCategory}
          onOpenDeckEditor={openDeckEditor}
          onNavigateTab={(tab) => {
            if (tab === 'home') enterHome(null);
            else if (tab === 'deck') openDeckEditor();
            else if (tab === 'battle') openBattleSelect();
            else if (tab === 'catalog') return;
            else if (tab === 'stats') openExtract();
            else if (tab === 'settings') openVending();
          }}
          onUiClick={() => sound.select()}
        />
      </GachaCurrencyContext.Provider>
    );
  }

  if (screen === 'EXTRACT') {
    return (
      <GachaCurrencyContext.Provider value={currency}>
        <ExtractScreen
          activePreset={activePreset}
          activeFormationName={activeFormation?.name}
          activeFormationIcon={activeFormation?.icon}
          activeFormationBadge={activeFormationBadge}
          stats={stats}
          shards={shards}
          ownedCards={ownedCards}
          currency={currency}
          onUpdateCurrency={handleUpdateCurrency}
          onUpdateShards={handleUpdateShards}
          onUpdateOwnedCards={handleUpdateOwnedCards}
          onOpenDeckEditor={openDeckEditor}
          onNavigateTab={(tab) => {
            if (tab === 'home') enterHome(null);
            else if (tab === 'deck') openDeckEditor();
            else if (tab === 'battle') openBattleSelect();
            else if (tab === 'catalog') openCatalog(null);
            else if (tab === 'stats') return;
            else if (tab === 'settings') openVending();
          }}
          onUiClick={() => sound.select()}
        />
      </GachaCurrencyContext.Provider>
    );
  }

  if (screen === 'VENDING') {
    return (
      <GachaCurrencyContext.Provider value={currency}>
        <VendingScreen
          activePreset={activePreset}
          activeFormationName={activeFormation?.name}
          activeFormationIcon={activeFormation?.icon}
          activeFormationBadge={activeFormationBadge}
          stats={stats}
          shards={shards}
          ownedCards={ownedCards}
          onUpdateShards={handleUpdateShards}
          onUpdateOwnedCards={handleUpdateOwnedCards}
          onOpenDeckEditor={openDeckEditor}
          onNavigateTab={(tab) => {
            if (tab === 'home') enterHome(null);
            else if (tab === 'deck') openDeckEditor();
            else if (tab === 'battle') openBattleSelect();
            else if (tab === 'catalog') openCatalog(null);
            else if (tab === 'stats') openExtract();
            else if (tab === 'settings') return;
          }}
          onUiClick={() => sound.select()}
        />
      </GachaCurrencyContext.Provider>
    );
  }

  return (
    <GachaCurrencyContext.Provider value={currency}>
      <BattleSelectScreen
        activePreset={activePreset}
        activeFormationName={activeFormation?.name}
        activeFormationIcon={activeFormation?.icon}
        activeFormationBadge={activeFormationBadge}
        deployedCount={activeFormation?.deployedIds.length ?? 0}
        stats={stats}
        onStartMode={startBattleMode}
        onNavigateTab={(tab) => {
          if (tab === 'home') enterHome(null);
          else if (tab === 'deck') openDeckEditor();
          else if (tab === 'battle') return;
          else if (tab === 'catalog') openCatalog(null);
          else if (tab === 'stats') openExtract();
          else if (tab === 'settings') openVending();
        }}
        onUiClick={() => sound.select()}
      />
    </GachaCurrencyContext.Provider>
  );
}
