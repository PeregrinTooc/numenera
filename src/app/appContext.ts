import type { ExportManager } from "@/storage/exportManager";
import { AutoSaveService } from "@/services/autoSaveService";
import { SaveIndicator } from "@/components/SaveIndicator";
import type { CharacterId } from "@/storage/characterId";
import type { CharacterWriter } from "@/storage/characterWriter";
import type { LayoutStore } from "@/storage/layoutStore";
import type { CharacterSheet } from "@/components/CharacterSheet";
import type { VersionNavigator } from "@/components/VersionNavigator";
import type { VersionWarningBanner } from "@/components/VersionWarningBanner";
import type { CompareView } from "@/components/CompareView";
import type { Clock } from "@/services/clock";
import type { CharacterList } from "./characterList";
import type { CharacterHistory } from "./characterHistory";
import { CharacterStore } from "./characterStore";
import { createAppClock } from "./testHooks";
import type { Character } from "@/types/character";

/**
 * Cross-module calls that would otherwise form import cycles
 * (rendering <-> version navigation). `createApp` wires the real functions in.
 */
export interface AppActions {
  renderCharacterSheet: (character: Character, skipImmediateSave?: boolean) => Promise<void>;
  updateVersionNavigator: (shouldReload?: boolean) => Promise<void>;
}

/**
 * Everything that belongs to one character. `openCharacter()` replaces it as a whole, so
 * code that waits for something must read it again before it touches the screen.
 */
export interface OpenCharacter {
  readonly id: CharacterId;
  readonly writer: CharacterWriter;
  /** `openCharacter()` alone decides which store that is. */
  readonly layoutStore: LayoutStore;
  readonly exportManager: ExportManager;
  /** Null when the browser cannot keep one: the character is usable without. */
  readonly history: CharacterHistory | null;
}

/**
 * All mutable application state, created once by `createApp` and passed to the
 * `src/app/` modules.
 */
export interface AppContext {
  /** Sheet instance, kept across re-renders to preserve its state. */
  currentSheet: CharacterSheet | null;
  /** The character on screen; auto-save persists it unless it is an old version. */
  readonly characterStore: CharacterStore;
  /** Null until boot has opened a character. */
  openCharacter: OpenCharacter | null;
  /** Settles with the latest call of `openCharacter()`; the next one waits for it. */
  lastOpening: Promise<void>;
  /** Null until there is a sheet to open it from. */
  characterList: CharacterList | null;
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

  const ctx: AppContext = {
    currentSheet: null,
    characterStore: new CharacterStore(),
    openCharacter: null,
    lastOpening: Promise.resolve(),
    characterList: null,
    versionNavigator: null,
    versionWarningBanner: null,
    compareView: null,
    clock,
    autoSaveService: new AutoSaveService(
      async () => getOpenCharacter(ctx).writer.save(latestCharacter(ctx)),
      clock
    ),
    saveIndicator: new SaveIndicator(),
    actions: { renderCharacterSheet: notWired, updateVersionNavigator: notWired },
  };
  return ctx;
}

export function getOpenCharacter(ctx: AppContext): OpenCharacter {
  if (!ctx.openCharacter) throw new Error("No character is open yet");
  return ctx.openCharacter;
}

/** The open character with every edit, also while an old version is on screen. */
export function latestCharacter(ctx: AppContext): Character {
  const state = getOpenCharacter(ctx).history?.state;
  return state?.isViewingOldVersion() ? state.getLatestCharacter() : ctx.characterStore.get();
}
