import {
  saveCharacterState,
  loadCharacterState,
  clearCharacterState,
  getVersionHistory,
  loadCorruptedCharacterBackups,
} from "@/storage/storageFactory";
import { getOpenCharacter, type AppContext } from "./appContext";
import type { Character } from "@/types/character";
import type { CharacterId } from "@/storage/characterId";
import type { CharacterVersion } from "@/types/versionHistory";
import type { VersionHistoryService } from "@/services/versionHistoryService";
import { SystemClock, type Clock } from "@/services/clock";
import { ManualClock } from "@/services/manualClock";
import type { AutoSaveService } from "@/services/autoSaveService";

declare global {
  interface Window {
    __testStorage?: {
      saveCharacterState: (character: Character) => Promise<void>;
      loadCharacterState: () => Promise<Character | null>;
      clearCharacterState: () => Promise<void>;
      loadCorruptedCharacterBackup: () => Promise<unknown>;
    };
    __testVersionHistory?: {
      createVersions: (versions: { character: Character; description: string }[]) => Promise<void>;
      getAllVersions: () => Promise<CharacterVersion[]>;
      clearVersions: () => Promise<void>;
    };
    __versionHistoryService?: VersionHistoryService | null;
    /** E2E flag, set before boot: run the app on a clock that moves only when advanced. */
    __useManualClock?: boolean;
    /** The app's clock when `__useManualClock` is set; E2E drivers advance it. */
    __manualClock?: ManualClock;
    __autoSaveService?: AutoSaveService;
    /** Set once boot has finished, keyboard shortcuts included; E2E waits for it. */
    __bootComplete?: boolean;
  }
}

/** The clock the app runs on: a manual one under E2E (exposed for drivers), else the system's. */
export function createAppClock(): Clock {
  if (!window.__useManualClock) return new SystemClock();
  const clock = new ManualClock();
  window.__manualClock = clock;
  return clock;
}

export function markBootComplete(): void {
  window.__bootComplete = true;
}

/**
 * Expose storage, version-history and auto-save APIs for E2E tests (dev and production).
 * They act on the open character, so there has to be one.
 */
export function installTestHooks(ctx: AppContext): void {
  const openId = (): CharacterId => getOpenCharacter(ctx).id;

  window.__testStorage = {
    saveCharacterState: (character) => saveCharacterState(openId(), character),
    loadCharacterState: () => loadCharacterState(openId()),
    loadCorruptedCharacterBackup: async () =>
      (await loadCorruptedCharacterBackups()).find(({ id }) => id === openId())?.raw ?? null,
    clearCharacterState: async () => {
      localStorage.clear();
      // Through the real adapter, so whichever backend is active (IndexedDB or
      // the localStorage fallback) is the one cleared.
      await clearCharacterState(openId());
    },
  };

  window.__testVersionHistory = {
    createVersions: async (versions) => {
      const versionHistory = await getVersionHistory(openId());
      for (const { character, description } of versions) {
        await versionHistory.saveVersion(character, description, ctx.clock.now());
      }
      await ctx.actions.updateVersionNavigator(true);
    },
    getAllVersions: async () => {
      const versionHistory = await getVersionHistory(openId());
      return await versionHistory.getAllVersions();
    },
    clearVersions: async () => {
      const versionHistory = await getVersionHistory(openId());
      await versionHistory.clear();

      await ctx.actions.updateVersionNavigator(true);
    },
  };

  window.__autoSaveService = ctx.autoSaveService;
}
