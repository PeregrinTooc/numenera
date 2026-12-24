import { shownName } from "@/components/CharactersModal";
import { t } from "@/i18n/index";
import { ModalService } from "@/services/modalService";
import { layoutDiffers, type ImportResult } from "@/storage/characterFile";
import type { Character } from "@/types/character";
import { getOpenCharacter, type AppContext } from "./appContext";

export const IMPORT_FEEDBACK_DELAY_MS = 100;

/**
 * Notes and the layout prompt wait until the character has rendered; alert() blocks, so the
 * prompt opens once the note is closed.
 */
export function giveImportFeedback(
  ctx: AppContext,
  result: ImportResult,
  notSaved: Character[]
): void {
  ctx.clock.setTimeout(() => {
    showNotes(result, notSaved);
    if (notSaved.length > 0) return;
    if (layoutDiffers(getOpenCharacter(ctx).layoutStore, result)) offerImportedLayout(ctx, result);
  }, IMPORT_FEEDBACK_DELAY_MS);
}

function showNotes({ warnings, unreadableCount }: ImportResult, notSaved: Character[]): void {
  const notes: string[] = [];
  if (notSaved.length > 0) {
    const names = notSaved.map(({ name }) => shownName(name)).join(", ");
    notes.push(t("fileOperations.importNotSaved", { names }));
  }
  if (unreadableCount > 0) {
    notes.push(t("fileOperations.importEntriesLeftOut", { count: unreadableCount }));
  }
  if (warnings.length > 0) {
    console.warn("Character import warnings:", warnings);
    notes.push(
      warnings.length === 1
        ? t("fileOperations.importNote", { warning: warnings[0] })
        : t("fileOperations.importAdjustments", { count: warnings.length })
    );
  }
  if (notes.length > 0) alert(notes.join("\n\n"));
}

function offerImportedLayout(ctx: AppContext, result: ImportResult): void {
  ModalService.openLayoutChoiceModal({
    onKeep: () => undefined,
    onUseImported: () => ctx.currentSheet?.useLayout(result.layout, result.sectionColumns),
  });
}
