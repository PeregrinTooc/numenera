import { Characters } from "@/characters/Characters";
import { ExportManager } from "@/storage/exportManager";
import { AutoSaveService } from "@/services/autoSaveService";
import { SaveIndicator } from "@/components/SaveIndicator";
import { saveCharacterState } from "@/storage/storageFactory";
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

/**
 * All mutable application state, created once in `main.ts` and passed to the
 * `src/app/` modules. Extracted modules never import `main.ts`.
 */
export interface AppContext {
  /** Sheet instance, kept across re-renders to preserve its state. */
  currentSheet: CharacterSheet | null;
  /** The character on screen; auto-save persists it unless it is an old version. */
  readonly characterStore: CharacterStore;
  versionState: VersionState | null;
  versionHistoryService: VersionHistoryService | null;
  versionNavigator: VersionNavigator | null;
  versionWarningBanner: VersionWarningBanner | null;
  /** Comparison View overlay, opt-in via settings. */
  compareView: CompareView | null;
  readonly exportManager: ExportManager;
  /** The one source of time for the app's services. */
  readonly clock: Clock;
  readonly autoSaveService: AutoSaveService;
  readonly saveIndicator: SaveIndicator;
  actions: AppActions;
}

function notWired(): Promise<void> {
  return Promise.reject(new Error("AppContext.actions has not been wired"));
}

/** The character on screen, or its latest state while an old version is there. */
export function latestCharacter({ versionState, characterStore }: AppContext): Character {
  return versionState?.isViewingOldVersion()
    ? versionState.getLatestCharacter()
    : characterStore.get();
}

async function saveLatestCharacter(ctx: AppContext): Promise<void> {
  await saveCharacterState(latestCharacter(ctx));
}

/**
 * Store the open character and record its waiting changes in the history, for whoever is about to
 * leave or replace it.
 */
async function settleOpenCharacter(ctx: AppContext): Promise<void> {
  // A save that still waited would run on unload, over what is stored after this one.
  await ctx.autoSaveService.flush();
  await saveLatestCharacter(ctx);
  await activeHistoryService(ctx)?.recordBuffer();
}

export function createAppContext(): AppContext {
  const clock = createAppClock();

  const ctx: AppContext = {
    currentSheet: null,
    characterStore: new CharacterStore(),
    versionState: null,
    versionHistoryService: null,
    versionNavigator: null,
    versionWarningBanner: null,
    compareView: null,
    exportManager: new ExportManager(clock),
    clock,
    autoSaveService: new AutoSaveService(() => saveLatestCharacter(ctx), clock),
    saveIndicator: new SaveIndicator(),
    actions: { renderCharacterSheet: notWired, updateVersionNavigator: notWired },
  };
  // From here on it answers the window event that asks for the list
  new Characters(
    () => settleOpenCharacter(ctx),
    (character) => ctx.exportManager.downloadFile(character),
    () => latestCharacter(ctx),
    (characters) => ctx.exportManager.downloadAll(characters)
  );
  return ctx;
}

/** The version-history service tests/e2e install on window, else the one this app created. */
export function activeHistoryService(ctx: AppContext): VersionHistoryService | null | undefined {
  return window.__versionHistoryService || ctx.versionHistoryService;
}
