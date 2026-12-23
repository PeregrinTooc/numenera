import { announceContinuation } from "./recordEdit";
import { showDisplayedVersion } from "./versionNavigation";
import type { AppContext } from "./appContext";

/** Undo the last unrecorded edit, or else step back to the previous version. */
async function handleUndo(ctx: AppContext): Promise<void> {
  const versionState = ctx.versionState;
  if (!versionState) return;

  const service = ctx.versionHistoryService;
  const previousState = service?.undo();
  if (service && previousState) {
    const undidContinuation =
      service.getBufferLength() === 0 && versionState.returnToContinuedVersion();
    if (!undidContinuation) versionState.showAsLatest(previousState);

    ctx.characterStore.replay(versionState.getDisplayedCharacter());
    return;
  }

  if (versionState.getCurrentVersionIndex() > 0) {
    await versionState.navigateBackward();
    await showDisplayedVersion(ctx);
  }
}

/** Redo the last undone edit, or else step forward to the next version. */
async function handleRedo(ctx: AppContext): Promise<void> {
  const versionState = ctx.versionState;
  if (!versionState) return;

  const service = ctx.versionHistoryService;
  const redoesFirstEdit = service?.getBufferLength() === 0;
  const redoneState = service?.redo();
  if (redoneState) {
    versionState.showAsLatest(redoneState);
    ctx.characterStore.replay(redoneState);
    if (redoesFirstEdit) announceContinuation(ctx, versionState);
    return;
  }

  if (versionState.isViewingOldVersion()) {
    await versionState.navigateForward();
    await showDisplayedVersion(ctx);
  }
}

/** Where the shortcuts stay with the browser: text being typed, and dialogs. */
const HAS_OWN_KEYBOARD_INPUT =
  'input:not([type="checkbox"], [type="radio"]), textarea, [role="dialog"]';

export function registerUndoRedoShortcuts(ctx: AppContext): void {
  document.addEventListener("keydown", async (e: KeyboardEvent) => {
    if ((e.target as HTMLElement).closest(HAS_OWN_KEYBOARD_INPUT)) return;

    if ((e.ctrlKey || e.metaKey) && e.key === "z" && !e.shiftKey) {
      e.preventDefault();
      await handleUndo(ctx);
    }

    if (
      ((e.ctrlKey || e.metaKey) && e.key === "y") ||
      ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "z")
    ) {
      e.preventDefault();
      await handleRedo(ctx);
    }
  });
}
