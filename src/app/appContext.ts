import { ExportManager } from "@/storage/exportManager";
import { AutoSaveService } from "@/services/autoSaveService";
import { SaveIndicator } from "@/components/SaveIndicator";
import { FIRST_CHARACTER_ID, type CharacterId } from "@/storage/characterId";
import { saveCharacterState } from "@/storage/storageFactory";
import { sharedLayoutStore } from "@/storage/layoutStorage";
import type { LayoutStore } from "@/storage/layoutStore";
import type { CharacterSheet } from "@/components/CharacterSheet";
import type { VersionNavigator } from "@/components/VersionNavigator";
import type { VersionWarningBanner } from "@/components/VersionWarningBanner";
import type { CompareView } from "@/components/CompareView";
import type { VersionState } from "@/services/versionState";
import type { VersionHistoryService } from "@/services/versionHistoryService";
import type { Clock } from "@/services/clock";
import { CharacterStore } from "./characterStore";
import { createAppClock } from "./testHooks";
import type { Character } from "@/types/character";

/**
 * Cross-module calls that would otherwise form import cycles
 * (rendering <-> version navigation). `main.ts` wires the real functions in.
 */
export interface AppActions {
  renderCharacterSheet: (character: Character, skipImmediateSave?: boolean) => Promise<void>;
  updateVersionNavigator: (shouldReload?: boolean) => Promise<void>;
}

/** The versions of one character, and the edits still waiting to become one. */
export interface CharacterHistory {
  readonly state: VersionState;
  readonly service: VersionHistoryService;
}

/** Everything that belongs to the open character; `createAppContext` alone decides which one that is. */
export interface OpenCharacter {
  readonly id: CharacterId;
  readonly layoutStore: LayoutStore;
  readonly exportManager: ExportManager;
  /** Null until boot has read the stored versions. */
  readonly history: CharacterHistory | null;
}

/**
 * All mutable application state, created once in `main.ts` and passed to the
 * `src/app/` modules. Extracted modules never import `main.ts`.
 */
export interface AppContext {
  /** Sheet instance, kept across re-renders to preserve its state. */
  currentSheet: CharacterSheet | null;
  /** The character on screen; auto-save persists it unless it is an old version. */
  readonly characterStore: CharacterStore;
  openCharacter: OpenCharacter;
  versionNavigator: VersionNavigator | null;
  versionWarningBanner: VersionWarningBanner | null;
  /** Comparison View overlay, opt-in via settings. */
  compareView: CompareView | null;
  /** The one source of time for the app's services. */
  readonly clock: Clock;
  readonly autoSaveService: AutoSaveService;
  readonly saveIndicator: SaveIndicator;
  actions: AppActions;
}

function notWired(): Promise<void> {
  return Promise.reject(new Error("AppContext.actions has not been wired"));
}

export function createAppContext(): AppContext {
  const clock = createAppClock();
  const openCharacter: OpenCharacter = {
    id: FIRST_CHARACTER_ID,
    layoutStore: sharedLayoutStore,
    exportManager: new ExportManager(FIRST_CHARACTER_ID, clock, sharedLayoutStore),
    history: null,
  };

  const ctx: AppContext = {
    currentSheet: null,
    characterStore: new CharacterStore(),
    openCharacter,
    versionNavigator: null,
    versionWarningBanner: null,
    compareView: null,
    clock,
    autoSaveService: new AutoSaveService(async () => {
      const { id, history } = ctx.openCharacter;
      // Storage holds the latest character, also while an old version is on screen
      const character = history?.state.isViewingOldVersion()
        ? history.state.getLatestCharacter()
        : ctx.characterStore.get();
      await saveCharacterState(id, character);
    }, clock),
    saveIndicator: new SaveIndicator(),
    actions: { renderCharacterSheet: notWired, updateVersionNavigator: notWired },
  };
  return ctx;
}

/** The version-history service tests/e2e install on window, else the one this app created. */
export function activeHistoryService(ctx: AppContext): VersionHistoryService | null | undefined {
  return window.__versionHistoryService || ctx.openCharacter.history?.service;
}
