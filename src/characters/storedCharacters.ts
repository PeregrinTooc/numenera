import {
  deleteCharacterUnder,
  loadRawCharacterStates,
  removeRemains,
  saveCharacterUnder,
} from "@/storage/storageFactory";
import type { Character } from "@/types/character";
import { sanitizeCharacter } from "@/utils/characterSanitizer";
import { isRecord } from "@/utils/typeGuards";
import { UserFacingError } from "@/utils/UserFacingError";
import type { ListedCharacter } from "./CharactersModal";
import { namesOf } from "./characterNames";

/** By name; those without one come last. */
function compareNames({ name: a }: ListedCharacter, { name: b }: ListedCharacter): number {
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
  await saveCharacterUnder(namesOf(id), character);
  return id;
}

/** Store `character` as the one with this id, which keeps its history, and return its id. */
export async function replaceCharacter(id: string, character: Character): Promise<string> {
  // Another tab may have deleted it; whatever is stored under its names then counts as deleted too.
  if (!(await loadRawCharacterStates()).has(id)) return addCharacter(character);
  await saveCharacterUnder(namesOf(id), character);
  return id;
}

/** The character with what other tabs have changed since it was listed. */
export async function loadLatest({ id, ...listed }: ListedCharacter): Promise<Character> {
  // Another tab may also have deleted it; then what is on screen is all there is.
  const raw = (await loadRawCharacterStates()).get(id) ?? listed;
  // Unreadable data would come out as a blank character
  if (!isRecord(raw)) throw new UserFacingError("errors.invalidData");
  return sanitizeCharacter(raw).character;
}

/** Rejects if the character is still there. */
export async function deleteCharacter({ id, name }: ListedCharacter): Promise<void> {
  const names = namesOf(id);
  await deleteCharacterUnder(names, { name });
  await removeRemains(names);
}
