import { CrossTabChannel } from "@/services/crossTabChannel";
import { initI18n, onLanguageChanged } from "@/i18n/index";
import { askAboutUnreadableCharacters } from "./askAboutUnreadable";
import { registerAppEventListeners } from "./appEvents";
import { registerConflictDetection } from "./conflictDetection";
import { hideContinuingNotice } from "./continuingNotice";
import { registerDeletionAcrossTabs } from "./deleteCharacter";
import { openInitialCharacter } from "./initialCharacter";
import { installTestHooks, markBootComplete } from "./testHooks";
import { registerUndoRedoShortcuts } from "./undoRedo";
import type { AppContext } from "./appContext";

/**
 * Save at once, not after the pause that follows an edit, whenever the user may be about to leave
 * the page, so that a last-moment edit is not lost. Best effort: the save is initiated
 * synchronously, but unload cannot await it. pagehide covers mobile Safari and the back/forward
 * cache. A tab that is hidden, or whose window loses the focus, saves too: phones freeze the one,
 * and the character may be exported or deleted next to the other. A field gives up the text being
 * typed before the window gets its blur event.
 */
function registerSaveOnLeaving(ctx: AppContext): void {
  const saveNow = (): void => {
    void ctx.autoSaveService.flush();
  };
  window.addEventListener("beforeunload", saveNow);
  window.addEventListener("pagehide", saveNow);
  window.addEventListener("blur", saveNow);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") saveNow();
  });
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
  registerSaveOnLeaving(ctx);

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
  await askAboutUnreadableCharacters(ctx);
  registerUndoRedoShortcuts(ctx);
  markBootComplete();
}
