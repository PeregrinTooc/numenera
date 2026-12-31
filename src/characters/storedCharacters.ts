import {
  deleteCharacterUnder,
  loadRawCharacterStates,
  removeRemains,
  saveCharactersUnder,
} from "@/storage/storageFactory";
import type { Character } from "@/types/character";
import { sanitizeCharacter } from "@/utils/characterSanitizer";
import { isRecord } from "@/utils/typeGuards";
import { UserFacingError } from "@/utils/UserFacingError";
import type { ListedCharacter } from "./CharactersModal";
import { namesOf, openCharacterId } from "./characterNames";

/** By name; those without one come last. */
function compareNames({ name: a }: Character, { name: b }: Character): number {
  if (!a.trim() !== !b.trim()) return a.trim() ? -1 : 1;
  return a.localeCompare(b);
}

export async function listCharacters(): Promise<ListedCharacter[]> {
  return Array.from(await loadRawCharacterStates(), ([id, raw]) => ({
    ...sanitizeCharacter(raw).character,
    id,
  })).sort(compareNames);
}

/** Store a new character and return its id. */
export async function addCharacter(character: Character): Promise<string> {
  const id = crypto.randomUUID();
  await saveCharactersUnder([[namesOf(id), character]]);
  return id;
}

/** A character to store as a new one, or as the one with the id `replaces`, which keeps its history. */
export interface CharacterToStore {
  character: Character;
  replaces?: string;
}

/** Store all of them or, if that fails, none. Resolves to their ids, in the same order. */
export async function storeCharacters(toStore: CharacterToStore[]): Promise<string[]> {
  // Another tab may have deleted one; whatever is stored under its names then counts as deleted too.
  const existing = await loadRawCharacterStates();
  const ids = toStore.map(({ replaces }) =>
    replaces !== undefined && existing.has(replaces) ? replaces : crypto.randomUUID()
  );
  await saveCharactersUnder(toStore.map(({ character }, i) => [namesOf(ids[i]), character]));
  return ids;
}

/** The character with what other tabs have changed since it was listed. */
export async function loadLatest({ id, ...listed }: ListedCharacter): Promise<Character> {
  // Another tab may also have deleted it; then what is on screen is all there is.
  const raw = (await loadRawCharacterStates()).get(id) ?? listed;
  // Unreadable data would come out as a blank character
  if (!isRecord(raw)) throw new UserFacingError("errors.invalidData");
  return sanitizeCharacter(raw).character;
}

/**
 * All characters by name, the open one in the state given and the others as they are stored now.
 * Those with unreadable data are left out, as they would come out as blank characters.
 */
export async function loadAllLatest(
  openCharacter: Character
): Promise<{ characters: Character[]; unreadableCount: number }> {
  const all = (await loadRawCharacterStates()).set(openCharacterId, openCharacter);
  const readable = [...all.values()].filter(isRecord);
  return {
    characters: readable.map((raw) => sanitizeCharacter(raw).character).sort(compareNames),
    unreadableCount: all.size - readable.length,
  };
}

/** Rejects if the character is still there. */
export async function deleteCharacter({ id, name }: ListedCharacter): Promise<void> {
  const names = namesOf(id);
  await deleteCharacterUnder(names, { name });
  await removeRemains(names);
}
