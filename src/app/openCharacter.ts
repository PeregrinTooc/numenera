import { NEW_CHARACTER } from "@/data/mockCharacters";
import { createCharacterId, type CharacterId } from "@/storage/characterId";
import { ExportManager } from "@/storage/exportManager";
import { rememberOpenedCharacter } from "@/storage/lastOpenedCharacter";
import { sharedLayoutStore } from "@/storage/layoutStorage";
import { saveCharacterState } from "@/storage/storageFactory";
import { reportStorageWriteFailure } from "@/storage/storageWriteFailure";
import { logger } from "@/utils/logger";
import type { Character } from "@/types/character";
import { getOpenCharacter, type AppContext, type OpenCharacter } from "./appContext";
import { openCharacterHistory } from "./characterHistory";
import { closeCompareView } from "./compareViewController";
import { hideContinuingNotice } from "./continuingNotice";
import { syncExportButtons } from "./exportButtons";
import {
  listCharacters,
  loadStoredCharacter,
  saveEdits,
  syncCharacterCount,
} from "./storedCharacters";

/** A character about to be opened. */
interface NextCharacter {
  id: CharacterId;
  character: Character;
  /** It is not stored yet. */
  isNew: boolean;
}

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
 * loaded or shown.
 */
export function openCharacter(
  ctx: AppContext,
  id: CharacterId,
  newCharacter?: Character
): Promise<void> {
  return inTurn(ctx, () =>
    replaceOpenCharacter(ctx, settleEdits, async () => ({
      id,
      character: newCharacter ?? (await loadStoredCharacter(id)),
      isNew: newCharacter !== undefined,
    }))
  );
}

/** Give up what the user did to the open character since it was last saved, and show it as stored. */
export function returnToStored(ctx: AppContext): Promise<void> {
  return inTurn(ctx, () => {
    const { id } = getOpenCharacter(ctx);
    return replaceOpenCharacter(ctx, dropEdits, async () => ({
      id,
      character: await loadStoredCharacter(id),
      isNew: false,
    }));
  });
}

/**
 * If the deleted character `id` is open, show the first of the others instead, or a blank new
 * one. Its edits are dropped: saving them would bring it back. Resolves to whether it was open.
 */
export function leaveDeletedCharacter(ctx: AppContext, id: CharacterId): Promise<boolean> {
  return inTurn(ctx, async () => {
    if (ctx.openCharacter?.id !== id) return false;

    const next = await firstCharacterExcept(id);
    await replaceOpenCharacter(ctx, dropEditsOfDeleted, () => Promise.resolve(next));
    return true;
  });
}

function inTurn<T>(ctx: AppContext, open: () => Promise<T>): Promise<T> {
  const opened = ctx.lastOpening.then(open);
  ctx.lastOpening = opened.then(
    () => undefined,
    () => undefined
  );
  return opened;
}

async function firstCharacterExcept(id: CharacterId): Promise<NextCharacter> {
  const first = (await listCharacters()).find((character) => character.id !== id);
  if (!first) return { id: createCharacterId(), character: NEW_CHARACTER, isNew: true };

  const { id: firstId, ...character } = first;
  return { id: firstId, character, isNew: false };
}

/** `finishEdits` leaves nothing of the open character waiting to be saved or recorded. */
async function replaceOpenCharacter(
  ctx: AppContext,
  finishEdits: (ctx: AppContext) => Promise<void>,
  load: () => Promise<NextCharacter>
): Promise<void> {
  let next: NextCharacter;
  let prepared: PreparedCharacter;
  do {
    await finishEdits(ctx);
    next = await load();
    prepared = await prepareCharacter(ctx, next);
    finishTyping();
    // Nothing may wait between this check and the swap: an edit made then would be lost
  } while (hasUnsettledEdits(ctx));
  await showInstead(ctx, prepared);

  if (next.isNew) {
    await saveCharacterState(next.id, next.character).catch(reportStorageWriteFailure);
  }
  void syncCharacterCount(ctx);
}

/** Save and record what the user did to the open character. Rejects when it cannot be saved. */
async function settleEdits(ctx: AppContext): Promise<void> {
  await saveEdits(ctx);
  await ctx.openCharacter?.history?.service.recordBuffer();
}

async function dropEdits(ctx: AppContext): Promise<void> {
  ctx.autoSaveService.discard();
  await ctx.openCharacter?.history?.service.discardBuffer();
}

async function dropEditsOfDeleted(ctx: AppContext): Promise<void> {
  ctx.saveIndicator.clearError();
  await dropEdits(ctx);
}

function hasUnsettledEdits(ctx: AppContext): boolean {
  const unrecorded = ctx.openCharacter?.history?.service.getBufferLength() ?? 0;
  return ctx.autoSaveService.hasUnsavedChanges() || unrecorded > 0;
}

/** Text being typed becomes an edit when its field loses the focus. */
function finishTyping(): void {
  (document.activeElement as HTMLElement | null)?.blur();
}

/** The one place that decides which layout character `id` uses. */
function exportParts(
  ctx: AppContext,
  id: CharacterId
): Pick<OpenCharacter, "layoutStore" | "exportManager"> {
  const layoutStore = sharedLayoutStore;
  return { layoutStore, exportManager: new ExportManager(id, ctx.clock, layoutStore) };
}

/** Exports character `id`, open or not, to the file that belongs to it. */
export function exportManagerOf(ctx: AppContext, id: CharacterId): ExportManager {
  const opened = getOpenCharacter(ctx);
  return (opened.id === id ? opened : exportParts(ctx, id)).exportManager;
}

async function prepareCharacter(
  ctx: AppContext,
  { id, character, isNew }: NextCharacter
): Promise<PreparedCharacter> {
  const history = await openCharacterHistory(id, character, isNew, ctx.clock).catch((error) => {
    // Continuing is fine: the character is stored elsewhere, and shows no versions to go to.
    logger.error("Failed to open the version history:", error);
    return null;
  });
  return { character, parts: { ...exportParts(ctx, id), id, history } };
}

/** Rejects when `next` cannot be shown; what was on screen before is put back then. */
async function showInstead(ctx: AppContext, next: PreparedCharacter): Promise<void> {
  const before = ctx.openCharacter && {
    character: ctx.characterStore.get(),
    parts: ctx.openCharacter,
  };
  try {
    await show(ctx, next);
  } catch (error) {
    if (before) await show(ctx, before);
    else ctx.openCharacter = null;
    throw error;
  }

  closeCompareView(ctx);
  hideContinuingNotice();
  rememberOpenedCharacter(next.parts.id);
  window.dispatchEvent(new CustomEvent("character-opened"));
  void next.parts.exportManager.whenReady().then(() => syncExportButtons(ctx));
}

async function show(ctx: AppContext, { character, parts }: PreparedCharacter): Promise<void> {
  ctx.openCharacter = parts;
  window.__versionHistoryService = parts.history?.service ?? null;

  ctx.currentSheet?.useLayoutStore(parts.layoutStore);
  await ctx.actions.renderCharacterSheet(character, true);
  await ctx.actions.updateVersionNavigator(false);
}
