import type { ListedCharacter } from "@/components/CharactersModal";
import type { StoredCharacterRecord } from "@/storage/ICharacterStorage";
import type { CharacterId } from "@/storage/characterId";
import { listStoredCharacters, loadCharacterState } from "@/storage/storageFactory";
import type { Character } from "@/types/character";
import { sanitizeCharacter } from "@/utils/characterSanitizer";
import { logger } from "@/utils/logger";
import { UserFacingError } from "@/utils/UserFacingError";
import { sortByName } from "@/utils/sortByName";
import { getOpenCharacter, latestCharacter, type AppContext } from "./appContext";
import { isUnreadableCharacter } from "./unreadableCharacter";

/** The characters that can be shown among `records`, in the order they are listed in. */
export function readableCharacters(records: StoredCharacterRecord[]): ListedCharacter[] {
  return sortByName(
    records
      .filter(({ raw }) => !isUnreadableCharacter(raw))
      .map(({ id, raw }) => ({ ...sanitizeCharacter(raw).character, id }))
  );
}

export async function listCharacters(): Promise<ListedCharacter[]> {
  return readableCharacters(await listStoredCharacters());
}

/** Rejects when character `id` is not stored, such as after another tab has deleted it. */
export async function loadStoredCharacter(id: CharacterId): Promise<Character> {
  const character = await loadCharacterState(id);
  if (!character) throw new Error(`Character ${id} is not stored`);
  return character;
}

/** Rejects when the edits of the open character cannot be saved. */
export async function saveEdits(ctx: AppContext): Promise<void> {
  if (!(await ctx.autoSaveService.flush())) {
    throw new UserFacingError("errors.openCharacterNotSaved");
  }
}

/**
 * Character `id` to export: as it is stored, which may be newer than what this tab holds, or
 * as this tab holds it when it is the open one and cannot be saved.
 */
export async function characterToExport(ctx: AppContext, id: CharacterId): Promise<Character> {
  const unsaved = id === getOpenCharacter(ctx).id && (await unsavedOpenCharacter(ctx));
  return unsaved || (await loadStoredCharacter(id));
}

/** Every character as `characterToExport` gives it, in the order they are listed in. */
export async function charactersToExport(ctx: AppContext): Promise<ListedCharacter[]> {
  const { id: openId } = getOpenCharacter(ctx);
  const unsaved = await unsavedOpenCharacter(ctx);
  const stored = await listCharacters();
  if (!unsaved) return stored;

  return sortByName([...stored.filter(({ id }) => id !== openId), { ...unsaved, id: openId }]);
}

/** Saves the edits of the open character. Resolves to null, or to the character if that fails. */
async function unsavedOpenCharacter(ctx: AppContext): Promise<Character | null> {
  const open = latestCharacter(ctx);
  return (await ctx.autoSaveService.flush()) ? null : open;
}

/** Show in the header how many characters there are. */
export async function syncCharacterCount(ctx: AppContext): Promise<void> {
  try {
    const { length } = await listCharacters();
    ctx.currentSheet?.setHeaderCharacterCount(length);
  } catch (error) {
    // Continuing is fine: the number is only a hint, and the list itself reads the storage again.
    logger.error("Failed to count the characters:", error);
  }
}
