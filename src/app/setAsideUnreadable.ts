import type { StoredCharacterRecord } from "@/storage/ICharacterStorage";
import type { CharacterId } from "@/storage/characterId";
import { clearCharacterState, saveCorruptedCharacterBackup } from "@/storage/storageFactory";
import { reportStorageWriteFailure } from "@/storage/storageWriteFailure";
import { logger } from "@/utils/logger";
import { firstCharacterFirst, isUnreadableCharacter } from "./unreadableCharacter";

/**
 * Move every unreadable character among `records` to a copy of its own, out of the characters.
 * One that cannot be moved stays where it is, for the next load to try again.
 *
 * @returns The ids that no longer hold a character, the first character's in front
 */
export async function setAsideUnreadable(records: StoredCharacterRecord[]): Promise<CharacterId[]> {
  const freed: CharacterId[] = [];
  for (const record of firstCharacterFirst(records)) {
    if (isUnreadableCharacter(record.raw) && (await setAside(record))) freed.push(record.id);
  }
  return freed;
}

async function setAside({ id, raw }: StoredCharacterRecord): Promise<boolean> {
  logger.warn("Stored character data is unreadable, setting it aside", { id, raw });
  try {
    await saveCorruptedCharacterBackup(id, raw);
    // Only now: until the copy is safe, this may be the user's only one
    await clearCharacterState(id);
    return true;
  } catch (error) {
    reportStorageWriteFailure(error);
    return false;
  }
}
