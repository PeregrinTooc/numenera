import { FIRST_CHARACTER_ID, type CharacterId } from "./characterId";

/** The key for data kept per character: the first character has the bare `baseKey`. */
export function characterKey(baseKey: string, id: CharacterId): string {
  return id === FIRST_CHARACTER_ID ? baseKey : `${baseKey}:${id}`;
}
