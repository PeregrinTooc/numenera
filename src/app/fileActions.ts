import { alertFailure } from "@/utils/alertFailure";
import type { AppContext } from "./appContext";

export interface FileActions {
  handleExport: () => Promise<void>;
  handleQuickExport: () => Promise<void>;
  handleSaveAs: () => Promise<void>;
}

/** Export handlers for the sheet header, acting on the character on screen. */
export function createFileActions(ctx: AppContext, app: HTMLElement): FileActions {
  const updateHeaderButtonState = (): void => {
    if (ctx.currentSheet) {
      ctx.currentSheet.setHeaderHasRememberedLocation(ctx.exportManager.hasRememberedLocation());
      ctx.currentSheet.mount(app);
    }
  };

  return {
    handleExport: () =>
      runFileOp(
        () => ctx.exportManager.export(ctx.characterStore.get()),
        "Error exporting character:",
        "fileOperations.exportFailed",
        updateHeaderButtonState
      ),

    // Handler for Quick Export (success feedback is handled by the export-success event)
    handleQuickExport: () =>
      runFileOp(
        () => ctx.exportManager.quickExport(ctx.characterStore.get()),
        "Error in quick export:",
        "fileOperations.saveFailed"
      ),

    handleSaveAs: () =>
      runFileOp(
        () => ctx.exportManager.saveAs(ctx.characterStore.get()),
        "Error in save as:",
        "fileOperations.saveFailed",
        updateHeaderButtonState
      ),
  };
}

/** Run a file operation, alerting the user with the translated `errorKey` if it fails. */
async function runFileOp(
  operation: () => Promise<unknown>,
  logMessage: string,
  errorKey: string,
  afterSuccess?: () => void
): Promise<void> {
  try {
    await operation();
    afterSuccess?.();
  } catch (error) {
    alertFailure(error, logMessage, errorKey);
  }
}
