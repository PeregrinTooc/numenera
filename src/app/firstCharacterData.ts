import { FIRST_CHARACTER_ID } from "@/storage/characterId";
import type { StoredCharacterRecord } from "@/storage/ICharacterStorage";

/** What `records` hold for the first character, or null. */
export function firstCharacterData(records: StoredCharacterRecord[]): unknown {
  return records.find(({ id }) => id === FIRST_CHARACTER_ID)?.raw ?? null;
}
