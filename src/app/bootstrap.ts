import {
  canLoadCharacters,
  loadCharacterState,
  loadRawCharacterState,
  saveCharacterState,
  saveCorruptedCharacterBackup,
  loadCorruptedCharacterBackup,
  deleteCorruptedCharacterBackup,
  getVersionHistory,
} from "@/storage/storageFactory";
import { ModalService } from "@/services/modalService";
import { downloadTextFile } from "@/utils/downloadFile";
import { logger } from "@/utils/logger";
import { reportStorageWriteFailure } from "@/storage/storageWriteFailure";
import { sanitizeCharacter } from "@/utils/characterSanitizer";
import {
  isUnreadableCharacter,
  keepUnreadableCharacter,
  offerUnreadableBackup,
} from "./unreadableCharacter";
import { tellNotLoaded } from "@/characters/charactersNotLoaded";
import { leaveOnceDeleted, tellOfDeletion } from "@/characters/deletedOpenCharacter";
import { showListAfterImport } from "@/characters/importCharacter";
import { VersionState } from "@/services/versionState";
import { VersionHistoryService } from "@/services/versionHistoryService";
import { FULL_CHARACTER } from "@/data/mockCharacters";
import { initI18n, onLanguageChanged } from "@/i18n/index";
import { migrateLegacyVersionDescriptions } from "@/services/versionDescriptionMigration";
import { reconcileVersionHistory } from "@/services/versionHistoryReconciliation";
import { registerAppEventListeners } from "./appEvents";
import { initConflictDetection } from "./conflictDetection";
import { installTestHooks, markBootComplete } from "./testHooks";
import { registerUndoRedoShortcuts } from "./undoRedo";
import { activeHistoryService, type AppContext } from "./appContext";
import type { Character } from "@/types/character";

/**
 * Flush a pending debounced save on unload so a last-moment edit is not lost.
 * Best effort: the save is initiated synchronously, but unload cannot await it.
 * pagehide covers mobile Safari / bfcache; a second flush is a no-op.
 * A hidden page flushes too, so that another tab finds the latest state in storage.
 * Registered before conflict detection, whose message on pagehide lets other tabs read this save.
 */
function registerUnloadFlush(ctx: AppContext): void {
  const flushAutoSaveOnUnload = (): void => {
    void ctx.autoSaveService.flush();
  };
  window.addEventListener("beforeunload", flushAutoSaveOnUnload);
  window.addEventListener("pagehide", flushAutoSaveOnUnload);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flushAutoSaveOnUnload();
  });
}

/**
 * Reload a page that comes out of the back/forward cache: no message from another tab reached it
 * there, so its state can be out of date. Its waiting edits go into the history first: another tab
 * may have stored its own state over them, and then they would be nowhere else.
 */
function registerReloadFromPageCache(ctx: AppContext): void {
  window.addEventListener("pageshow", async ({ persisted }) => {
    if (!persisted) return;
    await activeHistoryService(ctx)?.recordBuffer();
    window.location.reload();
  });
}

/** Re-render the sheet from storage (or the default character) when the language changes. */
function registerLanguageChangeRender(ctx: AppContext): void {
  onLanguageChanged(async () => {
    const storedCharacter = await loadCharacterState();
    if (storedCharacter) {
      void ctx.actions.renderCharacterSheet(storedCharacter);
    } else {
      void ctx.actions.renderCharacterSheet(FULL_CHARACTER);
    }
  });
}

/**
 * Priority: stored character > default. `stored` is null when the default takes over.
 * Unreadable data is copied to a backup before the default character takes over;
 * it is never deleted here.
 */
async function loadInitialCharacter(): Promise<{ character: Character; stored: Character | null }> {
  const rawStored = await loadRawCharacterState();

  let stored: Character | null = null;
  if (isUnreadableCharacter(rawStored)) {
    await keepUnreadableCharacter(rawStored, {
      saveBackup: saveCorruptedCharacterBackup,
      persistDefault: () => saveCharacterState(FULL_CHARACTER),
      warn: (message, detail) => logger.warn(message, detail),
      reportFailure: reportStorageWriteFailure,
    });
  } else if (rawStored) {
    stored = sanitizeCharacter(rawStored).character;
  }
  return { character: stored ?? FULL_CHARACTER, stored };
}

/** While a kept copy of unreadable data exists, ask what to do with it on every load. */
async function offerKeptUnreadableBackup(ctx: AppContext): Promise<void> {
  await offerUnreadableBackup({
    loadBackup: loadCorruptedCharacterBackup,
    deleteBackup: deleteCorruptedCharacterBackup,
    download: (filename, content) =>
      downloadTextFile(filename, content, "application/json", ctx.clock),
    showChoice: (handlers) => ModalService.openUnreadableCharacterModal(handlers),
    now: () => new Date(ctx.clock.now()),
  });
}

/**
 * Migrate and reconcile stored versions, create the VersionHistoryService and
 * Version 1 if needed, then initialise VersionState and the navigator.
 */
async function initVersionHistory(
  ctx: AppContext,
  initialCharacter: Character,
  stored: Character | null
): Promise<void> {
  const versionHistory = await getVersionHistory();
  const versions = await versionHistory.getAllVersions();

  // Must complete before VersionState is constructed below, so it sees the
  // migrated descriptions on this same load.
  await migrateLegacyVersionDescriptions(versionHistory, versions);

  // Recover a squash lost to the last unload. Only a stored character counts:
  // the default character was never edited, so it has nothing to recover.
  if (initialCharacter === stored) {
    await reconcileVersionHistory(versionHistory, initialCharacter, ctx.clock);
  }

  const historyService = new VersionHistoryService(versionHistory, ctx.clock);
  ctx.versionHistoryService = historyService;
  window.__versionHistoryService = historyService;

  if (versions.length === 0) {
    await versionHistory.saveVersionIfChanged(
      initialCharacter,
      "versionHistory.changes.initialState",
      ctx.clock.now()
    );
  }

  ctx.versionState = new VersionState(initialCharacter, versionHistory, historyService, ctx.clock);
  await ctx.versionState.init();

  await ctx.actions.updateVersionNavigator(true);
}

/** Boot sequence, run on DOMContentLoaded. */
export async function bootstrap(ctx: AppContext): Promise<void> {
  installTestHooks(ctx);
  if (!(await canLoadCharacters())) {
    await initI18n();
    tellNotLoaded();
    return;
  }
  registerUnloadFlush(ctx);
  registerReloadFromPageCache(ctx);
  if (await leaveOnceDeleted()) return;

  await initI18n();
  tellOfDeletion();
  registerLanguageChangeRender(ctx);

  const { character: initialCharacter, stored } = await loadInitialCharacter();

  // Register the app-level event listeners once, before the first render
  registerAppEventListeners(ctx);

  await ctx.actions.renderCharacterSheet(initialCharacter);
  await offerKeptUnreadableBackup(ctx);
  showListAfterImport();
  await initVersionHistory(ctx, initialCharacter, stored);
  await initConflictDetection(ctx, initialCharacter);
  registerUndoRedoShortcuts(ctx);
  markBootComplete();
}
