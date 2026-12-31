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
  applyExpGainToStats,
  getInitialExpFromStats,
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
import { DefeatResultInfo, DefeatResultScreen } from './components/DefeatResultScreen';
import { VictoryResultInfo, VictoryResultScreen } from './components/VictoryResultScreen';
import {
  PvpBattleEndPayload,
  PvpBattleStartPayload,
  PvpLobbyScreen,
} from './components/PvpLobbyScreen';
import { PvpBattleScreen } from './components/PvpBattleScreen';
import type { PvpClientState } from './game/pvpProtocol';
import {
  AccountSaveData,
  AccountSummary,
  getAccountSave,
  getActiveAccountSummary,
  saveAccountData,
} from './game/accounts';
import {
  AccountIdContext,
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
    if (!raw) return { wins: 0, losses: 0, totalTurnsPlayed: 0, exp: 0 };
    const parsed = JSON.parse(raw) as Partial<MatchStats>;
    const base: MatchStats = {
      wins: Number(parsed.wins) || 0,
      losses: Number(parsed.losses) || 0,
      totalTurnsPlayed: Number(parsed.totalTurnsPlayed) || 0,
      exp:
        typeof parsed.exp === 'number' && Number.isFinite(parsed.exp) && parsed.exp >= 0
          ? Math.floor(parsed.exp)
          : undefined,
    };
    return { ...base, exp: getInitialExpFromStats(base) };
  } catch {
    return { wins: 0, losses: 0, totalTurnsPlayed: 0, exp: 0 };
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
  const [activeAccount, setActiveAccount] = useState<AccountSummary | null>(() =>
    getActiveAccountSummary(),
  );
  const activeAccountIdRef = useRef<string | null>(activeAccount?.id ?? null);
  activeAccountIdRef.current = activeAccount?.id ?? null;

  const initialAccountSave = useRef<AccountSaveData | null>(
    activeAccount ? getAccountSave(activeAccount.id) : null,
  ).current;

  const [screen, setScreen] = useState<GameScreen>('TITLE_MENU');
  const [loadingDurationMs, setLoadingDurationMs] = useState<number>(1500);
  const [battleFadeInActive, setBattleFadeInActive] = useState<boolean>(false);
  const [defeatInfo, setDefeatInfo] = useState<DefeatResultInfo | null>(null);
  const [victoryInfo, setVictoryInfo] = useState<VictoryResultInfo | null>(null);
  const [pvpSession, setPvpSession] = useState<PvpBattleStartPayload | null>(null);
  const [pvpLobbyError, setPvpLobbyError] = useState<string | null>(null);
  const loadingTargetRef = useRef<'HOME' | 'PLAYING' | 'DEFEAT_RESULT' | 'VICTORY_RESULT'>('HOME');
  const [selectedDeck, setSelectedDeck] = useState<DeckId>('balance');
  const [deckPresets, setDeckPresets] = useState<CustomDeckPreset[]>(
    () => initialAccountSave?.deckPresets ?? loadDeckPresets(),
  );
  const [activePresetId, setActivePresetId] = useState<string>(
    () => initialAccountSave?.activeFormationId ?? loadDeckPresets()[0]?.id ?? 'preset_1',
  );
  const [characters, setCharacters] = useState<CharacterConfig[]>(
    () => initialAccountSave?.characters ?? loadCharacters(),
  );
  const [formations, setFormations] = useState<FormationPreset[]>(
    () => initialAccountSave?.formations ?? loadFormations(),
  );
  const [activeFormationId, setActiveFormationId] = useState<string>(
    () => initialAccountSave?.activeFormationId ?? loadFormations()[0]?.id ?? 'form_1',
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
  const [stats, setStats] = useState<MatchStats>(() => initialAccountSave?.stats ?? loadStats());
  const [shards, setShards] = useState<ShardPool>(() => initialAccountSave?.shards ?? loadShards());
  const [ownedCards, setOwnedCards] = useState<Record<string, number>>(
    () => initialAccountSave?.ownedCards ?? loadOwnedCards(),
  );
  const [currency, setCurrency] = useState<GachaCurrencyState>(
    () => initialAccountSave?.currency ?? loadCurrency(),
  );

  const screenRef = useRef<GameScreen>(screen);
  screenRef.current = screen;

  const buildSeedSave = useCallback(
    (inheritCurrent: boolean): AccountSaveData => {
      if (inheritCurrent) {
        return {
          stats,
          currency,
          shards,
          characters,
          formations,
          activeFormationId,
          ownedCards,
          deckPresets,
        };
      }
      const defaultFormations = loadFormations();
      return {
        stats: { wins: 0, losses: 0, totalTurnsPlayed: 0, exp: 0 },
        currency: { ...DEFAULT_GACHA_CURRENCY },
        shards: { monster: 120, magic: 80, mana: 60 },
        characters: getDefaultCharacters(),
        formations: defaultFormations,
        activeFormationId: defaultFormations[0]?.id ?? 'form_1',
        ownedCards: {},
        deckPresets: getDefaultPresets(),
      };
    },
    [activeFormationId, characters, currency, deckPresets, formations, ownedCards, shards, stats],
  );

  const handleAccountChanged = useCallback(
    (summary: AccountSummary | null, loadedSave?: AccountSaveData) => {
      setActiveAccount(summary);
      activeAccountIdRef.current = summary?.id ?? null;

      if (summary && loadedSave) {
        const rawStats = loadedSave.stats ?? { wins: 0, losses: 0, totalTurnsPlayed: 0, exp: 0 };
        setStats({ ...rawStats, exp: getInitialExpFromStats(rawStats) });
        setCurrency(loadedSave.currency ?? DEFAULT_GACHA_CURRENCY);
        setShards(loadedSave.shards ?? { monster: 120, magic: 80, mana: 60 });
        setCharacters(loadedSave.characters ?? getDefaultCharacters());
        setFormations(loadedSave.formations ?? loadFormations());
        const nextFormId = loadedSave.activeFormationId ?? loadedSave.formations?.[0]?.id ?? 'form_1';
        setActiveFormationId(nextFormId);
        setActivePresetId(nextFormId);
        setOwnedCards(loadedSave.ownedCards ?? {});
        setDeckPresets(loadedSave.deckPresets ?? getDefaultPresets());
      } else {
        // Switching back to guest (PD-01) legacy localStorage slot
        setStats(loadStats());
        setCurrency(loadCurrency());
        setShards(loadShards());
        setCharacters(loadCharacters());
        const guestForms = loadFormations();
        setFormations(guestForms);
        setActiveFormationId(guestForms[0]?.id ?? 'form_1');
        setActivePresetId(guestForms[0]?.id ?? 'preset_1');
        setOwnedCards(loadOwnedCards());
        setDeckPresets(loadDeckPresets());
      }
      sound.select();
    },
    [],
  );

  const persistActiveFormation = useCallback((id: string) => {
    setActiveFormationId(id);
    setActivePresetId(id);
    const accId = activeAccountIdRef.current;
    if (accId) saveAccountData(accId, { activeFormationId: id });
  }, []);

  const handleUpdateCurrency = useCallback((next: GachaCurrencyState) => {
    setCurrency(next);
    const accId = activeAccountIdRef.current;
    if (accId) {
      saveAccountData(accId, { currency: next });
      return;
    }
    try {
      localStorage.setItem(CURRENCY_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }, []);

  const handleUpdateShards = useCallback((next: ShardPool) => {
    setShards(next);
    const accId = activeAccountIdRef.current;
    if (accId) {
      saveAccountData(accId, { shards: next });
      return;
    }
    try {
      localStorage.setItem(SHARDS_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }, []);

  const handleUpdateOwnedCards = useCallback((next: Record<string, number>) => {
    setOwnedCards(next);
    const accId = activeAccountIdRef.current;
    if (accId) {
      saveAccountData(accId, { ownedCards: next });
      return;
    }
    try {
      localStorage.setItem(OWNED_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }, []);

  const handleUpdateCharacter = useCallback((updated: CharacterConfig) => {
    setCharacters((prev) => {
      const next = prev.map((c) => (c.id === updated.id ? updated : c));
      const accId = activeAccountIdRef.current;
      if (accId) saveAccountData(accId, { characters: next });
      else saveCharacters(next);
      return next;
    });
  }, []);

  const handleResetCharacter = useCallback((characterId: string) => {
    const base = getDefaultCharacterById(characterId);
    if (!base) return;
    setCharacters((prev) => {
      const next = prev.map((c) => (c.id === characterId ? base : c));
      const accId = activeAccountIdRef.current;
      if (accId) saveAccountData(accId, { characters: next });
      else saveCharacters(next);
      return next;
    });
  }, []);

  const handleResetAllCharacters = useCallback(() => {
    const defaults = getDefaultCharacters();
    setCharacters(defaults);
    const accId = activeAccountIdRef.current;
    if (accId) saveAccountData(accId, { characters: defaults });
    else saveCharacters(defaults);
  }, []);

  const handleUpdateFormation = useCallback((updated: FormationPreset) => {
    setFormations((prev) => {
      const next = prev.map((f) => (f.id === updated.id ? updated : f));
      const accId = activeAccountIdRef.current;
      if (accId) saveAccountData(accId, { formations: next });
      else saveFormations(next);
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
      const nextId = next[targetIdx].id;
      const accId = activeAccountIdRef.current;
      if (accId) saveAccountData(accId, { formations: next, activeFormationId: nextId });
      else saveFormations(next);
      setActiveFormationId(nextId);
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
    loadingTargetRef.current = 'HOME';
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
    if (mode.id !== 'online_pvp') {
      setDifficulty(mode.difficulty);
    }
    setActiveBattleMode(mode);
    setPvpLobbyError(null);
    setScreen('PRE_BATTLE');
    screenRef.current = 'PRE_BATTLE';
    sound.select();
  }, []);

  const confirmStartBattle = useCallback(() => {
    if (!activeBattleMode) return;
    if (activeBattleMode.id === 'online_pvp') {
      setPvpLobbyError(null);
      setScreen('PVP_LOBBY');
      screenRef.current = 'PVP_LOBBY';
      sound.select();
      return;
    }
    loadingTargetRef.current = 'PLAYING';
    setLoadingDurationMs(1500);
    setScreen('LOADING');
    screenRef.current = 'LOADING';
    sound.select();
  }, [activeBattleMode]);

  const handleLoadingComplete = useCallback(() => {
    const target = loadingTargetRef.current;
    if (target === 'PLAYING') {
      setBattleFadeInActive(true);
    }
    setScreen(target);
    screenRef.current = target;
    sound.draw();
  }, []);

  // Ensure the fade-from-black curtain clears even when reduced motion skips animations
  useEffect(() => {
    if (!battleFadeInActive) return;
    const t = window.setTimeout(() => setBattleFadeInActive(false), 1350);
    return () => window.clearTimeout(t);
  }, [battleFadeInActive]);

  const handleToggleMute = useCallback(() => {
    setMuted(sound.toggleMute());
  }, []);

  const handleSelectDifficulty = useCallback((d: Difficulty) => {
    sound.select();
    setDifficulty(d);
  }, []);

  const activeBattleModeRef = useRef<BattleModeConfig | null>(activeBattleMode);
  activeBattleModeRef.current = activeBattleMode;

  const handlePvpBack = useCallback(() => {
    setPvpLobbyError(null);
    if (activeBattleModeRef.current?.id === 'online_pvp') {
      setScreen('PRE_BATTLE');
      screenRef.current = 'PRE_BATTLE';
      return;
    }
    setScreen('BATTLE_SELECT');
    screenRef.current = 'BATTLE_SELECT';
  }, []);

  const handlePvpMatchStarted = useCallback((payload: PvpBattleStartPayload) => {
    setPvpLobbyError(null);
    setPvpSession(payload);
    setBattleFadeInActive(true);
    setScreen('PVP_BATTLE');
    screenRef.current = 'PVP_BATTLE';
    sound.draw();
  }, []);

  const handlePvpAbortToLobby = useCallback((reason?: string) => {
    setPvpSession(null);
    setBattleFadeInActive(false);
    setPvpLobbyError(reason ?? null);
    setScreen('PVP_LOBBY');
    screenRef.current = 'PVP_LOBBY';
  }, []);

  const statsRef = useRef(stats);
  statsRef.current = stats;
  const shardsRef = useRef(shards);
  shardsRef.current = shards;
  const charactersRef = useRef(characters);
  charactersRef.current = characters;
  const formationsRef = useRef(formations);
  formationsRef.current = formations;
  const activeFormationIdRef = useRef(activeFormationId);
  activeFormationIdRef.current = activeFormationId;

  const handlePvpComplete = useCallback(
    (end: PvpBattleEndPayload, finalState: PvpClientState) => {
      const won = end.winnerSeat === finalState.mySeat;
      const expGain = won ? 110 : 0;
      const expResult = applyExpGainToStats(statsRef.current, expGain);

      setStats((prev) => {
        const next: MatchStats = {
          wins: prev.wins + (won ? 1 : 0),
          losses: prev.losses + (won ? 0 : 1),
          totalTurnsPlayed: prev.totalTurnsPlayed + end.turns,
          exp: won ? applyExpGainToStats(prev, expGain).nextTotalExp : getInitialExpFromStats(prev),
        };
        const accId = activeAccountIdRef.current;
        if (accId) saveAccountData(accId, { stats: next });
        else saveStats(next);
        return next;
      });

      const myFirstUnit = finalState.units.find((u) => u.seat === finalState.mySeat);
      const featured = myFirstUnit?.config ?? charactersRef.current[0];
      const currentFormation =
        formationsRef.current.find((f) => f.id === activeFormationIdRef.current) ??
        formationsRef.current[0];
      setPvpSession(null);
      setActiveBattleMode(null);
      setBattleFadeInActive(false);
      setHomeInitialModal(null);

      if (won) {
        const monsterShard = 15;
        const magicShard = 10;
        const manaShard = 4;
        const curShards = shardsRef.current;
        const nextShards = {
          monster: curShards.monster + monsterShard,
          magic: curShards.magic + magicShard,
          mana: curShards.mana + manaShard,
        };
        handleUpdateShards(nextShards);
        setVictoryInfo({
          modeName: `オンラインPVP（vs ${finalState.opponentName}）`,
          turns: end.turns,
          formationName: currentFormation?.name ?? '編成 #1',
          squadCount: finalState.units.filter((u) => u.seat === finalState.mySeat).length,
          featuredCharacter: featured,
          level: expResult.after.level,
          leveledUp: expResult.leveledUp,
          expGain,
          prevCurrentExp: expResult.before.currentExp,
          prevNextLevelExp: expResult.before.nextLevelExp,
          currentExp: expResult.after.currentExp,
          nextLevelExp: expResult.after.nextLevelExp,
          rewards: { monsterShard, magicShard, manaShard },
          rewardTotals: nextShards,
          matchStats: end.myMatchStats,
        });
        loadingTargetRef.current = 'VICTORY_RESULT';
      } else {
        setDefeatInfo({
          modeName: `オンラインPVP（vs ${finalState.opponentName}）`,
          turns: end.turns,
          formationName: currentFormation?.name ?? '編成 #1',
          squadCount: finalState.units.filter((u) => u.seat === finalState.mySeat).length,
          featuredCharacter: featured,
          isRetire: end.reason === 'forfeit',
          matchStats: end.myMatchStats,
        });
        loadingTargetRef.current = 'DEFEAT_RESULT';
      }
      setLoadingDurationMs(1500);
      setScreen('LOADING');
      screenRef.current = 'LOADING';
    },
    [handleUpdateShards],
  );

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
      <LoadingScreen
        durationMs={loadingDurationMs}
        fadeOutToBlack={loadingTargetRef.current === 'PLAYING'}
        onComplete={handleLoadingComplete}
      />
    );
  }

  if (screen === 'DEFEAT_RESULT' && defeatInfo) {
    return (
      <DefeatResultScreen
        info={defeatInfo}
        onConfirm={() => {
          setDefeatInfo(null);
          enterHome(null);
        }}
      />
    );
  }

  if (screen === 'VICTORY_RESULT' && victoryInfo) {
    return (
      <VictoryResultScreen
        info={victoryInfo}
        onConfirm={() => {
          setVictoryInfo(null);
          enterHome(null);
        }}
      />
    );
  }

  const accountDisplayLabel = activeAccount?.displayId ?? 'PD-01';

  if (screen === 'PVP_LOBBY') {
    const deployedSquad = activeFormation
      ? activeFormation.deployedIds
          .map((id) => characters.find((c) => c.id === id))
          .filter((c): c is CharacterConfig => Boolean(c))
      : characters.slice(0, MAX_DEPLOYED_COUNT);
    const pvpSquad =
      deployedSquad.length > 0 ? deployedSquad : characters.slice(0, MAX_DEPLOYED_COUNT);
    return (
      <AccountIdContext.Provider value={accountDisplayLabel}>
        <GachaCurrencyContext.Provider value={currency}>
          <PvpLobbyScreen
            squad={pvpSquad}
            formationName={activeFormation?.name ?? '編成 #1'}
            initialError={pvpLobbyError}
            onBack={handlePvpBack}
            onMatchStarted={handlePvpMatchStarted}
          />
        </GachaCurrencyContext.Provider>
      </AccountIdContext.Provider>
    );
  }

  if (screen === 'PVP_BATTLE' && pvpSession) {
    return (
      <AccountIdContext.Provider value={accountDisplayLabel}>
        <GachaCurrencyContext.Provider value={currency}>
          <PvpBattleScreen
            session={pvpSession}
            difficulty={difficulty}
            tempo={tempo}
            muted={muted}
            stats={stats}
            onSelectDifficulty={handleSelectDifficulty}
            onSelectTempo={setTempo}
            onToggleMute={handleToggleMute}
            onBattleComplete={handlePvpComplete}
            onAbortToLobby={handlePvpAbortToLobby}
          />
          {battleFadeInActive && (
            <div
              aria-hidden="true"
              onAnimationEnd={() => setBattleFadeInActive(false)}
              className="pointer-events-none fixed inset-0 z-[120] bg-black anim-fade-from-black"
            />
          )}
        </GachaCurrencyContext.Provider>
      </AccountIdContext.Provider>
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
        activeAccount={activeAccount}
        onBuildSeedSave={buildSeedSave}
        onAccountChanged={handleAccountChanged}
        onStart={enterHomeWithLoading}
      />
    );
  }

  if (screen === 'HOME') {
    return (
      <AccountIdContext.Provider value={accountDisplayLabel}>
      <GachaCurrencyContext.Provider value={currency}>
        <HomeScreen
          characters={characters}
          formations={formations}
          activeFormationId={activeFormationId}
          onSelectFormation={persistActiveFormation}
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
      </AccountIdContext.Provider>
    );
  }

  if (screen === 'PRE_BATTLE' && activeBattleMode) {
    return (
      <AccountIdContext.Provider value={accountDisplayLabel}>
      <GachaCurrencyContext.Provider value={currency}>
        <PreBattleDeployScreen
          mode={activeBattleMode}
          characters={characters}
          formations={formations}
          activeFormationId={activeFormationId}
          onSelectFormation={persistActiveFormation}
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
      </AccountIdContext.Provider>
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
                exp: getInitialExpFromStats(prev),
              };
              const accId = activeAccountIdRef.current;
              if (accId) saveAccountData(accId, { stats: next });
              else saveStats(next);
              return next;
            });
          }}
          onExit={() => {
            setBattleFadeInActive(false);
            setActiveBattleMode(null);
            setScreen('BATTLE_SELECT');
            screenRef.current = 'BATTLE_SELECT';
          }}
          onVictoryToHome={({ turns, matchStats }) => {
            const isHard = activeBattleMode.difficulty === 'hard';
            const expGain = isHard ? 120 : 90;
            const expResult = applyExpGainToStats(statsRef.current, expGain);
            setStats((prev) => {
              const next: MatchStats = {
                ...prev,
                exp: applyExpGainToStats(prev, expGain).nextTotalExp,
              };
              const accId = activeAccountIdRef.current;
              if (accId) saveAccountData(accId, { stats: next });
              else saveStats(next);
              return next;
            });

            const monsterShard = isHard ? 16 : 12;
            const magicShard = isHard ? 12 : 9;
            const manaShard = isHard ? 5 : 3;
            const nextShards = {
              monster: shardsRef.current.monster + monsterShard,
              magic: shardsRef.current.magic + magicShard,
              mana: shardsRef.current.mana + manaShard,
            };
            handleUpdateShards(nextShards);

            setVictoryInfo({
              modeName: activeBattleMode.name,
              turns,
              formationName: activeFormation?.name ?? '編成 #1',
              squadCount: battleSquad.length,
              featuredCharacter: battleSquad[0] ?? characters[0],
              level: expResult.after.level,
              leveledUp: expResult.leveledUp,
              expGain,
              prevCurrentExp: expResult.before.currentExp,
              prevNextLevelExp: expResult.before.nextLevelExp,
              currentExp: expResult.after.currentExp,
              nextLevelExp: expResult.after.nextLevelExp,
              rewards: { monsterShard, magicShard, manaShard },
              rewardTotals: nextShards,
              matchStats,
            });
            setBattleFadeInActive(false);
            setActiveBattleMode(null);
            setHomeInitialModal(null);
            loadingTargetRef.current = 'VICTORY_RESULT';
            setLoadingDurationMs(1500);
            setScreen('LOADING');
            screenRef.current = 'LOADING';
          }}
          onDefeatToHome={({ turns, isRetire, matchStats }) => {
            setDefeatInfo({
              modeName: activeBattleMode.name,
              turns,
              formationName: activeFormation?.name ?? '編成 #1',
              squadCount: battleSquad.length,
              featuredCharacter: battleSquad[0] ?? characters[0],
              isRetire,
              matchStats,
            });
            setBattleFadeInActive(false);
            setActiveBattleMode(null);
            setHomeInitialModal(null);
            loadingTargetRef.current = 'DEFEAT_RESULT';
            setLoadingDurationMs(1500);
            setScreen('LOADING');
            screenRef.current = 'LOADING';
          }}
          onOpenDeckEditor={() => {
            setBattleFadeInActive(false);
            setActiveBattleMode(null);
            openDeckEditor();
          }}
        />
        {battleFadeInActive && (
          <div
            aria-hidden="true"
            onAnimationEnd={() => setBattleFadeInActive(false)}
            className="pointer-events-none fixed inset-0 z-[120] bg-black anim-fade-from-black"
          />
        )}
      </GachaCurrencyContext.Provider>
    );
  }

  if (screen === 'DECK_EDITOR') {
    return (
      <AccountIdContext.Provider value={accountDisplayLabel}>
      <GachaCurrencyContext.Provider value={currency}>
        <DeckEditorScreen
          characters={characters}
          formations={formations}
          activeFormationId={activeFormationId}
          onSelectFormation={persistActiveFormation}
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
      </AccountIdContext.Provider>
    );
  }

  if (screen === 'CATALOG') {
    return (
      <AccountIdContext.Provider value={accountDisplayLabel}>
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
      </AccountIdContext.Provider>
    );
  }

  if (screen === 'EXTRACT') {
    return (
      <AccountIdContext.Provider value={accountDisplayLabel}>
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
      </AccountIdContext.Provider>
    );
  }

  if (screen === 'VENDING') {
    return (
      <AccountIdContext.Provider value={accountDisplayLabel}>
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
      </AccountIdContext.Provider>
    );
  }

  return (
    <AccountIdContext.Provider value={accountDisplayLabel}>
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
    </AccountIdContext.Provider>
  );
}
