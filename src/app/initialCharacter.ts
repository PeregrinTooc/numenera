import { FULL_CHARACTER } from "@/data/mockCharacters";
import { FIRST_CHARACTER_ID, type CharacterId } from "@/storage/characterId";
import type { StoredCharacterRecord } from "@/storage/ICharacterStorage";
import { lastOpenedCharacters } from "@/storage/lastOpenedCharacter";
import {
  listStoredCharacters,
  saveCharacterState,
  saveCorruptedCharacterBackup,
} from "@/storage/storageFactory";
import { reportStorageWriteFailure } from "@/storage/storageWriteFailure";
import { sanitizeCharacter } from "@/utils/characterSanitizer";
import { logger } from "@/utils/logger";
import { sortByName } from "@/utils/sortByName";
import type { AppContext } from "./appContext";
import { openCharacter } from "./openCharacter";
import { isUnreadableCharacter, keepUnreadableCharacter } from "./unreadableCharacter";

/**
 * Open the character the app starts on. When none can be read the example character takes
 * the place of the unreadable one, which is copied to a backup first and never deleted here.
 */
export async function openInitialCharacter(ctx: AppContext): Promise<void> {
  const records = await listStoredCharacters();
  const id = chooseCharacter(records.filter(({ raw }) => !isUnreadableCharacter(raw)));
  if (id !== undefined) return openCharacter(ctx, id);

  const [unreadable] = records;
  if (unreadable) await keepUnreadable(unreadable);
  await openCharacter(ctx, unreadable?.id ?? FIRST_CHARACTER_ID, FULL_CHARACTER);
}

/** This tab's own character, else the last one opened on this device, else the first by name. */
function chooseCharacter(records: StoredCharacterRecord[]): CharacterId | undefined {
  const lastOpened = lastOpenedCharacters().find((id) => records.some((r) => r.id === id));
  if (lastOpened !== undefined) return lastOpened;

  const named = records.map(({ id, raw }) => ({ id, name: sanitizeCharacter(raw).character.name }));
  return sortByName(named)[0]?.id;
}

async function keepUnreadable({ id, raw }: StoredCharacterRecord): Promise<void> {
  await keepUnreadableCharacter(raw, {
    saveBackup: (unreadable) => saveCorruptedCharacterBackup(id, unreadable),
    persistDefault: () => saveCharacterState(id, FULL_CHARACTER),
    warn: (message, detail) => logger.warn(message, detail),
    reportFailure: reportStorageWriteFailure,
  });
}
