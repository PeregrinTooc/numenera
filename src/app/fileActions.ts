import type { CharacterId } from "@/storage/characterId";
import { t } from "@/i18n/index";
import { describeError } from "@/utils/describeError";
import { getOpenCharacter, type AppContext } from "./appContext";
import { exportAllCharacters } from "./exportAllCharacters";
import { syncExportButtons } from "./exportButtons";
import { importCharacters } from "./importCharacters";
import { exportManagerOf } from "./openCharacter";
import { loadStoredCharacter, saveEdits } from "./storedCharacters";

export interface FileActions {
  /** Resolves to true when it has brought in a file, not when it was cancelled or has failed. */
  handleImport: () => Promise<boolean | undefined>;
  handleExport: () => Promise<void>;
  handleQuickExport: () => Promise<void>;
  handleSaveAs: () => Promise<void>;
  handleExportStored: (id: CharacterId) => Promise<void>;
  handleExportAll: () => Promise<void>;
}

/** Export character `id` as it is stored, which may be newer than what this tab holds. */
async function exportStoredCharacter(ctx: AppContext, id: CharacterId): Promise<void> {
  await saveEdits(ctx);
  const character = await loadStoredCharacter(id);
  await exportManagerOf(ctx, id).export(character);
}

/** Import / export handlers; without an id they act on the character on screen. */
export function createFileActions(ctx: AppContext): FileActions {
  return {
    handleImport: () =>
      runFileOp(
        () => importCharacters(ctx),
        "Error importing character:",
        "fileOperations.importFailed"
      ),

    handleExport: () =>
      runFileOp(
        () => getOpenCharacter(ctx).exportManager.export(ctx.characterStore.get()),
        "Error exporting character:",
        "fileOperations.exportFailed",
        () => syncExportButtons(ctx)
      ),

    // Handler for Quick Export (success feedback is handled by the export-success event)
    handleQuickExport: () =>
      runFileOp(
        () => getOpenCharacter(ctx).exportManager.quickExport(ctx.characterStore.get()),
        "Error in quick export:",
        "fileOperations.saveFailed"
      ),

    handleSaveAs: () =>
      runFileOp(
        () => getOpenCharacter(ctx).exportManager.saveAs(ctx.characterStore.get()),
        "Error in save as:",
        "fileOperations.saveFailed",
        () => syncExportButtons(ctx)
      ),

    handleExportAll: () =>
      runFileOp(
        () => exportAllCharacters(ctx),
        "Error exporting all characters:",
        "fileOperations.exportAllFailed"
      ),

    handleExportStored: (id) =>
      runFileOp(
        () => exportStoredCharacter(ctx, id),
        "Error exporting character:",
        "fileOperations.exportFailed",
        () => syncExportButtons(ctx)
      ),
  };
}

/** Run a file operation, alerting the user with the translated `errorKey` if it fails. */
async function runFileOp<T>(
  operation: () => Promise<T>,
  logMessage: string,
  errorKey: string,
  afterSuccess?: () => void
): Promise<T | undefined> {
  try {
    const result = await operation();
    afterSuccess?.();
    return result;
  } catch (error) {
    console.error(logMessage, error);
    alert(t(errorKey, { reason: describeError(error) }));
  }
}
