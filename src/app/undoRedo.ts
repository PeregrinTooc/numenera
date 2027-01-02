import { announceContinuation } from "./recordEdit";
import { showVersion } from "./showVersion";
import type { AppContext } from "./appContext";

/** Undo the last unrecorded edit, or else step back to the previous version. */
async function handleUndo(ctx: AppContext): Promise<void> {
  const versionState = ctx.versionState;
  if (!versionState) return;

  const service = ctx.versionHistoryService;
  const previousState = service?.undo();
  if (service && previousState) {
    const oldVersion =
      service.getBufferLength() === 0 ? versionState.returnToContinuedVersion() : null;
    if (!oldVersion) versionState.showAsLatest(previousState);

    ctx.characterStore.replay(oldVersion ?? previousState);
    return;
  }

  if (versionState.getCurrentVersionIndex() > 0) {
    await showVersion(ctx, await versionState.navigateBackward());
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
    await showVersion(ctx, await versionState.navigateForward());
  }
}

const TEXT_INPUT = 'input:not([type="checkbox"], [type="radio"]), textarea';

/** The focus says nothing about a modal dialog: a click on its text moves it to the body. */
function staysWithBrowser(e: KeyboardEvent): boolean {
  return (
    (e.target as HTMLElement).closest(TEXT_INPUT) !== null ||
    document.querySelector('[aria-modal="true"]') !== null
  );
}

export function registerUndoRedoShortcuts(ctx: AppContext): void {
  document.addEventListener("keydown", async (e: KeyboardEvent) => {
    if (staysWithBrowser(e)) return;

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
