// Wraps browser localStorage with async interface for consistency

import type { ICharacterStorage, StoredCharacterRecord } from "./ICharacterStorage.js";
import type { CharacterId } from "./characterId.js";
import { characterKey, localStorageCharacterIds } from "./characterKeys.js";
import { STORAGE_KEY, UNREADABLE_BACKUP_STORAGE_KEY } from "./storageConstants.js";
import { logger } from "@/utils/logger";
import { isRecord } from "@/utils/typeGuards";
import type { Character } from "@/types/character";

/** True for the legacy `{ schemaVersion, character }` wrapper format. */
function isVersionedWrapper(data: unknown): data is { character: unknown } {
  return isRecord(data) && data.schemaVersion !== undefined && data.character !== undefined;
}

export class LocalStorageImpl implements ICharacterStorage {
  async init(): Promise<void> {}

  async save(id: CharacterId, character: Character): Promise<void> {
    try {
      this.saveInternal(id, character);
    } catch (error) {
      console.error("Failed to save character state:", error);
      throw error;
    }
  }

  private saveInternal(id: CharacterId, character: unknown): void {
    const serialized = JSON.stringify(character);
    localStorage.setItem(characterKey(STORAGE_KEY, id), serialized);
  }

  async load(id: CharacterId): Promise<unknown> {
    try {
      const stored = localStorage.getItem(characterKey(STORAGE_KEY, id));
      if (!stored) {
        return null;
      }

      let data: unknown;
      try {
        data = JSON.parse(stored);
      } catch (error) {
        // Hand the text back untouched so the app can keep it as a backup; never delete it.
        console.error("Stored character is not valid JSON:", error);
        return stored;
      }

      if (isVersionedWrapper(data)) {
        logger.info("Migrating from old versioned format to new raw format");
        const character = data.character;
        this.saveInternal(id, character);
        return character;
      }

      return data;
    } catch (error) {
      console.error("Failed to load character state:", error);
      // Leave the stored data alone: it may still be the user's only copy.
      return null;
    }
  }

  async list(): Promise<StoredCharacterRecord[]> {
    try {
      const records = await Promise.all(
        localStorageCharacterIds(STORAGE_KEY).map(async (id) => ({ id, raw: await this.load(id) }))
      );
      return records.filter(({ raw }) => raw);
    } catch (error) {
      // Continuing is fine, as in load(): the app starts without a stored character.
      console.error("Failed to list stored characters:", error);
      return [];
    }
  }

  async saveCorruptedBackup(id: CharacterId, raw: unknown): Promise<void> {
    localStorage.setItem(
      characterKey(UNREADABLE_BACKUP_STORAGE_KEY, id),
      typeof raw === "string" ? raw : JSON.stringify(raw)
    );
  }

  async listCorruptedBackups(): Promise<StoredCharacterRecord[]> {
    return localStorageCharacterIds(UNREADABLE_BACKUP_STORAGE_KEY).map((id) => ({
      id,
      raw: localStorage.getItem(characterKey(UNREADABLE_BACKUP_STORAGE_KEY, id)),
    }));
  }

  async clearCorruptedBackup(id: CharacterId): Promise<void> {
    localStorage.removeItem(characterKey(UNREADABLE_BACKUP_STORAGE_KEY, id));
  }

  async clear(id: CharacterId): Promise<void> {
    try {
      localStorage.removeItem(characterKey(STORAGE_KEY, id));
    } catch (error) {
      // Continuing is fine: the stored character stays intact, and the next load falls back to the same data or the default.
      console.error("Failed to clear character state:", error);
    }
  }

  async isAvailable(): Promise<boolean> {
    try {
      const testKey = "__storage_test__";
      localStorage.setItem(testKey, "test");
      localStorage.removeItem(testKey);
      return true;
    } catch {
      // localStorage may be disabled in private browsing or blocked by settings
      return false;
    }
  }
}
