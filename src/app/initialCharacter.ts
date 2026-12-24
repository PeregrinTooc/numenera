import { FULL_CHARACTER } from "@/data/mockCharacters";
import { createCharacterId, FIRST_CHARACTER_ID, type CharacterId } from "@/storage/characterId";
import { lastOpenedCharacters } from "@/storage/lastOpenedCharacter";
import { listStoredCharacters } from "@/storage/storageFactory";
import { logger } from "@/utils/logger";
import type { AppContext } from "./appContext";
import { openCharacter } from "./openCharacter";
import { setAsideUnreadable } from "./setAsideUnreadable";
import { readableCharacters } from "./storedCharacters";

/**
 * Open the character the app starts on, after setting aside those that cannot be read.
 * `failedIds` are characters that were tried already; they stay in the list.
 */
export async function openInitialCharacter(
  ctx: AppContext,
  failedIds: CharacterId[] = []
): Promise<void> {
  const records = await listStoredCharacters();
  const freedIds = await setAsideUnreadable(records);

  const idsByName = readableCharacters(records).map((character) => character.id);
  const id = chooseCharacter(idsByName.filter((stored) => !failedIds.includes(stored)));
  if (id !== undefined) {
    return openCharacter(ctx, id).catch((error) => {
      logger.error("Failed to open the character to start on, choosing another one:", error);
      // From storage again, as another tab may have deleted the character
      return openInitialCharacter(ctx, [...failedIds, id]);
    });
  }

  // Not in the place of a character that could not be set aside, as it would be overwritten
  const [freeId = createCharacterId()] = records.length > 0 ? freedIds : [FIRST_CHARACTER_ID];
  await openCharacter(ctx, freeId, FULL_CHARACTER);
}

/** This tab's own character, else the last one opened on this device, else the first by name. */
function chooseCharacter(idsByName: CharacterId[]): CharacterId | undefined {
  return lastOpenedCharacters().find((id) => idsByName.includes(id)) ?? idsByName[0];
}
