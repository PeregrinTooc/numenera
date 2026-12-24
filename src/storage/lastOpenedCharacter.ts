import type { CharacterId } from "./characterId";
import { OPENED_CHARACTER_STORAGE_KEY } from "./storageConstants";

/** Remember that `id` was opened: in this tab, and as the last one on this device. */
export function rememberOpenedCharacter(id: CharacterId): void {
  try {
    sessionStorage.setItem(OPENED_CHARACTER_STORAGE_KEY, id);
    localStorage.setItem(OPENED_CHARACTER_STORAGE_KEY, id);
  } catch (error) {
    // Continuing is fine: the app opens on another character, and all are in the list.
    console.error("Failed to remember the opened character:", error);
  }
}

/** The characters to open the app on, best first: this tab's own, then the last on this device. */
export function lastOpenedCharacters(): CharacterId[] {
  try {
    return [
      sessionStorage.getItem(OPENED_CHARACTER_STORAGE_KEY),
      localStorage.getItem(OPENED_CHARACTER_STORAGE_KEY),
    ].filter((id) => id !== null);
  } catch (error) {
    console.error("Failed to read the last opened character:", error);
    return [];
  }
}

export function forgetOpenedCharacter(id: CharacterId): void {
  try {
    for (const storage of [sessionStorage, localStorage]) {
      if (storage.getItem(OPENED_CHARACTER_STORAGE_KEY) === id) {
        storage.removeItem(OPENED_CHARACTER_STORAGE_KEY);
      }
    }
  } catch (error) {
    // Continuing is fine: an id that is no longer stored is passed over.
    console.error("Failed to forget the opened character:", error);
  }
}
