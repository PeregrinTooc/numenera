import type { Character } from "@/types/character";
import type { CharacterCollectionKey } from "./CollectionBehavior";

/**
 * Read a collection from the character by key.
 *
 * The caller chooses the item type T; it is the caller's responsibility that it matches the
 * collection named by `key` (the component that owns the key also owns the item type).
 */
export function readCollection<T>(character: Character, key: CharacterCollectionKey): T[] {
  const items: unknown[] = character[key];
  return items as T[];
}

/** A copy of the character with the collection replaced. */
export function withCollection<T>(
  character: Character,
  key: CharacterCollectionKey,
  items: T[]
): Character {
  return { ...character, [key]: items };
}
