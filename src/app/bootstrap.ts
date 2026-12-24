import { initI18n, onLanguageChanged } from "@/i18n/index";
import { askAboutUnreadableCharacters } from "./askAboutUnreadable";
import { registerAppEventListeners } from "./appEvents";
import { registerConflictDetection } from "./conflictDetection";
import { hideContinuingNotice } from "./continuingNotice";
import { openInitialCharacter } from "./initialCharacter";
import { installTestHooks, markBootComplete } from "./testHooks";
import { registerUndoRedoShortcuts } from "./undoRedo";
import type { AppContext } from "./appContext";

/**
 * Flush a pending debounced save on unload so a last-moment edit is not lost.
 * Best effort: the save is initiated synchronously, but unload cannot await it.
 * pagehide covers mobile Safari / bfcache; a second flush is a no-op.
 */
function registerUnloadFlush(ctx: AppContext): void {
  const flushAutoSaveOnUnload = (): void => {
    void ctx.autoSaveService.flush();
  };
  window.addEventListener("beforeunload", flushAutoSaveOnUnload);
  window.addEventListener("pagehide", flushAutoSaveOnUnload);
}

/** Re-render what is on screen when the language changes. */
function registerLanguageChangeRender(ctx: AppContext): void {
  onLanguageChanged(() => {
    hideContinuingNotice();
    void ctx.actions.renderCharacterSheet(ctx.characterStore.get(), true);
  });
}

/** Boot sequence, run on DOMContentLoaded. */
export async function bootstrap(ctx: AppContext): Promise<void> {
  registerUnloadFlush(ctx);

  await initI18n();
  registerLanguageChangeRender(ctx);

  // Before the first render, as the sheet can be edited from then on
  registerAppEventListeners(ctx);

  await openInitialCharacter(ctx);
  installTestHooks(ctx);
  await askAboutUnreadableCharacters(ctx);
  registerConflictDetection(ctx);
  registerUndoRedoShortcuts(ctx);
  markBootComplete();
}
