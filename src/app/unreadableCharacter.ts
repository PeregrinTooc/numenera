import { isCompleteCharacter, isRecord } from "@/utils/typeGuards";
import { sanitizeCharacter } from "@/utils/characterSanitizer";
import { FIRST_CHARACTER_ID, type CharacterId } from "@/storage/characterId";
import type { StoredCharacterRecord } from "@/storage/ICharacterStorage";

/**
 * True when stored data cannot be shown as a character: it is not an object at
 * all (e.g. text that is not valid JSON), or not even sanitizable into a
 * complete character. Merely incomplete characters are repaired by the
 * sanitizer and are not unreadable.
 */
export function isUnreadableCharacter(raw: unknown): boolean {
  if (raw === null || raw === undefined) return false;
  if (!isRecord(raw)) return true;
  return !isCompleteCharacter(sanitizeCharacter(raw).character);
}

/** The data exactly as it was stored: text stays text, objects become JSON. */
export function serializeUnreadable(raw: unknown): string {
  return typeof raw === "string" ? raw : JSON.stringify(raw, null, 2);
}

/** Names the character by its id, as nothing better is known, unless it is the first one. */
export function unreadableFilename(id: CharacterId, date: Date): string {
  const owner = id === FIRST_CHARACTER_ID ? "" : `-${id}`;
  return `numenera-unreadable-character-${date.toISOString().slice(0, 10)}${owner}.json`;
}

/** The first character's record in front, the others by id, as storage has no fixed order. */
export function firstCharacterFirst(records: StoredCharacterRecord[]): StoredCharacterRecord[] {
  const rank = ({ id }: StoredCharacterRecord): string => (id === FIRST_CHARACTER_ID ? "" : id);
  return [...records].sort((a, b) => (rank(a) < rank(b) ? -1 : 1));
}
