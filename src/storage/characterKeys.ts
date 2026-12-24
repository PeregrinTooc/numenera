import { FIRST_CHARACTER_ID, type CharacterId } from "./characterId";

/** The key for data kept per character: the first character has the bare `baseKey`. */
export function characterKey(baseKey: string, id: CharacterId): string {
  return id === FIRST_CHARACTER_ID ? baseKey : `${baseKey}:${id}`;
}

/** The character that `key` belongs to, or null when it is no `characterKey` of `baseKey`. */
export function characterIdOfKey(baseKey: string, key: string): CharacterId | null {
  if (key === baseKey) return FIRST_CHARACTER_ID;
  const prefix = `${baseKey}:`;
  return key.startsWith(prefix) ? key.slice(prefix.length) : null;
}

/** The characters that localStorage has a `characterKey` of `baseKey` for. */
export function localStorageCharacterIds(baseKey: string): CharacterId[] {
  return Object.keys(localStorage)
    .map((key) => characterIdOfKey(baseKey, key))
    .filter((id) => id !== null);
}
