import {
  loadCorruptedCharacterBackups,
  deleteCorruptedCharacterBackup,
} from "@/storage/storageFactory";
import { CrossTabChannel } from "@/services/crossTabChannel";
import { ModalService } from "@/services/modalService";
import { downloadTextFile } from "@/utils/downloadFile";
import { initI18n, onLanguageChanged } from "@/i18n/index";
import { registerAppEventListeners } from "./appEvents";
import { registerConflictDetection } from "./conflictDetection";
import { hideContinuingNotice } from "./continuingNotice";
import { registerDeletionAcrossTabs } from "./deleteCharacter";
import { openInitialCharacter } from "./initialCharacter";
import { installTestHooks, markBootComplete } from "./testHooks";
import { registerUndoRedoShortcuts } from "./undoRedo";
import { offerUnreadableBackup } from "./unreadableCharacter";
import type { AppContext } from "./appContext";

/**
 * Flush a pending debounced save on unload so a last-moment edit is not lost.
 * Best effort: the save is initiated synchronously, but unload cannot await it.
 * pagehide covers mobile Safari / bfcache; a second flush is a no-op.
 * A hidden tab saves too: phones freeze it, and another tab may export the character.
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

/** Re-render what is on screen when the language changes. */
function registerLanguageChangeRender(ctx: AppContext): void {
  onLanguageChanged(() => {
    hideContinuingNotice();
    void ctx.actions.renderCharacterSheet(ctx.characterStore.get(), true);
  });
}

/** While a kept copy of unreadable data exists, ask what to do with it on every load. */
async function offerKeptUnreadableBackup(ctx: AppContext): Promise<void> {
  await offerUnreadableBackup({
    loadBackup: async () => (await loadCorruptedCharacterBackups())[0],
    deleteBackup: deleteCorruptedCharacterBackup,
    download: (filename, content) =>
      downloadTextFile(filename, content, "application/json", ctx.clock),
    showChoice: (handlers) => ModalService.openUnreadableCharacterModal(handlers),
    now: () => new Date(ctx.clock.now()),
  });
}

/** Boot sequence, run on DOMContentLoaded. */
export async function bootstrap(ctx: AppContext): Promise<void> {
  registerUnloadFlush(ctx);

  await initI18n();
  registerLanguageChangeRender(ctx);

  // Before the first render, as the sheet can be edited from then on
  registerAppEventListeners(ctx);
  // Before the character is read, as another tab may change or delete it from then on
  const otherTabs = new CrossTabChannel();
  registerConflictDetection(ctx, otherTabs);
  registerDeletionAcrossTabs(ctx, otherTabs);

  await openInitialCharacter(ctx);
  installTestHooks(ctx);
  await offerKeptUnreadableBackup(ctx);
  registerUndoRedoShortcuts(ctx);
  markBootComplete();
}
