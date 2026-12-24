import type { CharacterId } from "@/storage/characterId";
import type { ImportResult } from "@/storage/characterFile";
import { importCharacterFromFile } from "@/storage/fileStorage";
import { ModalService } from "@/services/modalService";
import { t } from "@/i18n/index";
import { describeError } from "@/utils/describeError";
import { getOpenCharacter, type AppContext } from "./appContext";
import { syncExportButtons } from "./exportButtons";
import { exportManagerOf } from "./openCharacter";
import { loadStoredCharacter, saveEdits } from "./storedCharacters";

export interface FileActions {
  handleLoadFromFile: () => Promise<void>;
  handleExport: () => Promise<void>;
  handleQuickExport: () => Promise<void>;
  handleSaveAs: () => Promise<void>;
  handleExportStored: (id: CharacterId) => Promise<void>;
}

export const IMPORT_FEEDBACK_DELAY_MS = 100;

/**
 * Show a character from a file. Warnings and the layout prompt wait until it
 * has rendered; alert() blocks, so the prompt opens once the warning is closed.
 */
async function importCharacter(ctx: AppContext): Promise<void> {
  const result = await importCharacterFromFile(getOpenCharacter(ctx).layoutStore);
  if (!result) return;

  getOpenCharacter(ctx).history?.service.bufferChange(
    result.character,
    "versionHistory.changes.imported"
  );
  void ctx.actions.renderCharacterSheet(result.character);

  ctx.clock.setTimeout(() => {
    showImportWarnings(result.warnings);
    if (result.hasLayoutDifference) offerImportedLayout(ctx, result);
  }, IMPORT_FEEDBACK_DELAY_MS);
}

function showImportWarnings(warnings: string[]): void {
  if (warnings.length === 0) return;
  console.warn("Character import warnings:", warnings);
  alert(
    warnings.length === 1
      ? t("fileOperations.importNote", { warning: warnings[0] })
      : t("fileOperations.importAdjustments", { count: warnings.length })
  );
}

function offerImportedLayout(ctx: AppContext, result: ImportResult): void {
  ModalService.openLayoutChoiceModal({
    onKeep: () => undefined,
    onUseImported: () => ctx.currentSheet?.useLayout(result.layout, result.sectionColumns),
  });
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
    handleLoadFromFile: () =>
      runFileOp(
        () => importCharacter(ctx),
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
    console.error(logMessage, error);
    alert(t(errorKey, { reason: describeError(error) }));
  }
}
