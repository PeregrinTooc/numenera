import { createCharacterId, type CharacterId } from "@/storage/characterId";
import { importCharactersFromFile } from "@/storage/fileStorage";
import { saveCharacterState } from "@/storage/storageFactory";
import { ModalService } from "@/services/modalService";
import type { Character } from "@/types/character";
import { logger } from "@/utils/logger";
import { getOpenCharacter, type AppContext } from "./appContext";
import { giveImportFeedback } from "./importFeedback";
import { openCharacter, returnToStored } from "./openCharacter";
import { listCharacters, saveEdits, syncCharacterCount } from "./storedCharacters";

interface PlannedImport {
  character: Character;
  id: CharacterId;
  /** False when it replaces what character `id` holds. */
  isNew: boolean;
}

/**
 * Bring in the characters of a file the user picks and open the first. Resolves to false
 * when the user cancels; nothing is written before the last question is answered.
 */
export async function importCharacters(ctx: AppContext): Promise<boolean> {
  const result = await importCharactersFromFile();
  if (!result) return false;

  const plan = await planImport(ctx, result.characters);
  if (!plan) return false;

  const notSaved = await saveImports(ctx, plan);
  if (notSaved.length === 0) {
    await showFirst(ctx, plan);
  } else {
    void syncCharacterCount(ctx);
  }

  giveImportFeedback(ctx, result, notSaved);
  return true;
}

/** Decide for each character whether it is added, asking about names that exist; null on cancel. */
async function planImport(
  ctx: AppContext,
  characters: Character[]
): Promise<PlannedImport[] | null> {
  await saveEdits(ctx);
  let replaceable = await listCharacters();
  const plan: PlannedImport[] = [];

  for (const character of characters) {
    const existing = replaceable.filter(({ name }) => isSameName(name, character.name));
    const answer =
      existing.length > 0
        ? await ModalService.askHowToImport(character, existing)
        : { replaces: null };
    if (!answer) return null;

    // Two characters of the file must not replace the same one
    replaceable = replaceable.filter(({ id }) => id !== answer.replaces);
    const isNew = answer.replaces === null;
    plan.push({ character, id: answer.replaces ?? createCharacterId(), isNew });
  }
  return addWhereDeleted(plan);
}

/** Add what was to replace a character that another tab has deleted while the user was asked. */
async function addWhereDeleted(plan: PlannedImport[]): Promise<PlannedImport[]> {
  const storedIds = (await listCharacters()).map(({ id }) => id);
  return plan.map((planned) =>
    planned.isNew || storedIds.includes(planned.id)
      ? planned
      : { ...planned, id: createCharacterId(), isNew: true }
  );
}

/** False without a name: such characters have nothing in common. */
function isSameName(one: string, other: string): boolean {
  const name = one.trim().toLowerCase();
  return name !== "" && name === other.trim().toLowerCase();
}

/** Resolves to the characters that could not be saved. */
async function saveImports(ctx: AppContext, plan: PlannedImport[]): Promise<Character[]> {
  const added = plan.filter(({ isNew }) => isNew);
  // Each one is opened, so the first of the file comes last and stays open
  const replaced = plan.filter(({ isNew }) => !isNew).reverse();
  const notSaved: Character[] = [];

  for (const planned of [...added, ...replaced]) {
    const { id, character, isNew } = planned;
    try {
      await (isNew ? saveCharacterState(id, character) : replaceCharacter(ctx, id, character));
    } catch (error) {
      logger.error("Failed to save an imported character:", error);
      notSaved.push(character);
    }
  }
  return notSaved;
}

/**
 * Continue character `id` with `imported`, or leave it as it is stored when that cannot be saved.
 * It is opened anew even when it is the open one: that records its waiting edits, so that they
 * stay in the history, and leaves an old version.
 */
async function replaceCharacter(
  ctx: AppContext,
  id: CharacterId,
  imported: Character
): Promise<void> {
  await openCharacter(ctx, id);
  try {
    await saveInPlaceOfOpen(ctx, imported);
  } catch (error) {
    await returnToStored(ctx);
    throw error;
  }
}

async function saveInPlaceOfOpen(ctx: AppContext, imported: Character): Promise<void> {
  const service = getOpenCharacter(ctx).history?.service;
  service?.setInitialState(ctx.characterStore.get());
  service?.bufferChange(imported, "versionHistory.changes.imported");
  await ctx.actions.renderCharacterSheet(imported, true);
  ctx.autoSaveService.requestSave();
  await saveEdits(ctx);
}

/** Opening a replaced character anew would record the import before the user can undo it. */
async function showFirst(ctx: AppContext, [first]: PlannedImport[]): Promise<void> {
  if (first.isNew) await openCharacter(ctx, first.id);
}
