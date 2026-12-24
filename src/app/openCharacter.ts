import type { CharacterId } from "@/storage/characterId";
import { ExportManager } from "@/storage/exportManager";
import { rememberOpenedCharacter } from "@/storage/lastOpenedCharacter";
import { sharedLayoutStore } from "@/storage/layoutStorage";
import { loadCharacterState, saveCharacterState } from "@/storage/storageFactory";
import { reportStorageWriteFailure } from "@/storage/storageWriteFailure";
import { logger } from "@/utils/logger";
import type { Character } from "@/types/character";
import type { AppContext, OpenCharacter } from "./appContext";
import { openCharacterHistory } from "./characterHistory";
import { closeCompareView } from "./compareViewController";
import { hideContinuingNotice } from "./continuingNotice";
import { syncExportButtons } from "./exportButtons";

interface PreparedCharacter {
  character: Character;
  parts: OpenCharacter;
}

/**
 * Show the stored character `id` in place of the open one, whose edits are saved and
 * recorded first. `newCharacter` is given for a character that is not stored yet.
 *
 * Calls run one after the other, so the last one decides what is on screen. Rejects, and
 * leaves the open character where it is, when its edits cannot be saved or `id` cannot be
 * loaded.
 */
export function openCharacter(
  ctx: AppContext,
  id: CharacterId,
  newCharacter?: Character
): Promise<void> {
  const opened = ctx.lastOpening.then(() => replaceOpenCharacter(ctx, id, newCharacter));
  ctx.lastOpening = opened.catch(() => undefined);
  return opened;
}

async function replaceOpenCharacter(
  ctx: AppContext,
  id: CharacterId,
  newCharacter?: Character
): Promise<void> {
  let next: PreparedCharacter;
  do {
    await settleEdits(ctx);
    next = await prepareCharacter(ctx, id, newCharacter);
    finishTyping();
    // Nothing may wait between this check and the swap: an edit made then would be lost
  } while (hasUnsettledEdits(ctx));
  await showInstead(ctx, next);

  if (newCharacter) {
    await saveCharacterState(id, newCharacter).catch(reportStorageWriteFailure);
  }
}

/** Save and record what the user did to the open character. Rejects when it cannot be saved. */
async function settleEdits(ctx: AppContext): Promise<void> {
  if (!(await ctx.autoSaveService.flush())) {
    throw new Error("The open character could not be saved");
  }
  await ctx.openCharacter?.history?.service.recordBuffer();
}

function hasUnsettledEdits(ctx: AppContext): boolean {
  const unrecorded = ctx.openCharacter?.history?.service.getBufferLength() ?? 0;
  return ctx.autoSaveService.hasUnsavedChanges() || unrecorded > 0;
}

/** Text being typed becomes an edit when its field loses the focus. */
function finishTyping(): void {
  (document.activeElement as HTMLElement | null)?.blur();
}

async function prepareCharacter(
  ctx: AppContext,
  id: CharacterId,
  newCharacter?: Character
): Promise<PreparedCharacter> {
  const character = newCharacter ?? (await loadCharacterState(id));
  if (!character) throw new Error(`Character ${id} is not stored`);

  const layoutStore = sharedLayoutStore;
  const exportManager = new ExportManager(id, ctx.clock, layoutStore);
  const history = await openCharacterHistory(id, character, !!newCharacter, ctx.clock).catch(
    (error) => {
      // Continuing is fine: the character is stored elsewhere, and shows no versions to go to.
      logger.error("Failed to open the version history:", error);
      return null;
    }
  );
  return { character, parts: { id, layoutStore, exportManager, history } };
}

async function showInstead(
  ctx: AppContext,
  { character, parts }: PreparedCharacter
): Promise<void> {
  closeCompareView(ctx);
  hideContinuingNotice();

  ctx.openCharacter = parts;
  window.__versionHistoryService = parts.history?.service ?? null;
  rememberOpenedCharacter(parts.id);

  ctx.currentSheet?.useLayoutStore(parts.layoutStore);
  await ctx.actions.renderCharacterSheet(character, true);
  await ctx.actions.updateVersionNavigator(false);
  void parts.exportManager.whenReady().then(() => syncExportButtons(ctx));
}
