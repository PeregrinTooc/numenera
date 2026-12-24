import { FULL_CHARACTER } from "@/data/mockCharacters";
import { createCharacterId, FIRST_CHARACTER_ID, type CharacterId } from "@/storage/characterId";
import { lastOpenedCharacters } from "@/storage/lastOpenedCharacter";
import { listStoredCharacters } from "@/storage/storageFactory";
import type { AppContext } from "./appContext";
import { openCharacter } from "./openCharacter";
import { setAsideUnreadable } from "./setAsideUnreadable";
import { readableCharacters } from "./storedCharacters";

/** Open the character the app starts on, after setting aside those that cannot be read. */
export async function openInitialCharacter(ctx: AppContext): Promise<void> {
  const records = await listStoredCharacters();
  const freedIds = await setAsideUnreadable(records);

  const id = chooseCharacter(readableCharacters(records).map((character) => character.id));
  if (id !== undefined) return openCharacter(ctx, id);

  // Not in the place of a character that could not be set aside, as it would be overwritten
  const [freeId = createCharacterId()] = records.length > 0 ? freedIds : [FIRST_CHARACTER_ID];
  await openCharacter(ctx, freeId, FULL_CHARACTER);
}

/** This tab's own character, else the last one opened on this device, else the first by name. */
function chooseCharacter(idsByName: CharacterId[]): CharacterId | undefined {
  return lastOpenedCharacters().find((id) => idsByName.includes(id)) ?? idsByName[0];
}
