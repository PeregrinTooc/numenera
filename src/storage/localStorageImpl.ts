// Wraps browser localStorage with async interface for consistency

import { ICharacterStorage } from "./ICharacterStorage.js";
import {
  characterNames,
  idOfLocalStorageItem,
  namesOf,
  type CharacterNames,
} from "@/characters/characterNames";
import { logger } from "@/utils/logger";
import { isRecord } from "@/utils/typeGuards";
import type { Character } from "@/types/character";

/** True for the legacy `{ schemaVersion, character }` wrapper format. */
function isVersionedWrapper(data: unknown): data is { character: unknown } {
  return isRecord(data) && data.schemaVersion !== undefined && data.character !== undefined;
}

export class LocalStorageImpl implements ICharacterStorage {
  constructor(private readonly names: CharacterNames = characterNames) {}

  /** The raw stored data of every character kept in localStorage, by id. */
  static async loadAll(): Promise<Map<string, unknown>> {
    const characters = new Map<string, unknown>();
    try {
      for (const key of Object.keys(localStorage)) {
        const id = idOfLocalStorageItem(key);
        if (id !== null) characters.set(id, await new LocalStorageImpl(namesOf(id)).load());
      }
    } catch (error) {
      // Continuing is fine: where the browser blocks localStorage, no character is kept there.
      console.warn("Failed to read the characters in localStorage:", error);
    }
    return characters;
  }

  async init(): Promise<void> {}

  async save(character: Character): Promise<void> {
    try {
      this.saveInternal(character);
    } catch (error) {
      console.error("Failed to save character state:", error);
      throw error;
    }
  }

  private saveInternal(character: unknown): void {
    const serialized = JSON.stringify(character);
    localStorage.setItem(this.names.localStorageKey, serialized);
  }

  async load(): Promise<unknown> {
    try {
      const stored = localStorage.getItem(this.names.localStorageKey);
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
        this.saveInternal(character);
        return character;
      }

      return data;
    } catch (error) {
      console.error("Failed to load character state:", error);
      // Leave the stored data alone: it may still be the user's only copy.
      return null;
    }
  }

  async saveCorruptedBackup(raw: unknown): Promise<void> {
    localStorage.setItem(
      this.names.unreadableBackupLocalStorageKey,
      typeof raw === "string" ? raw : JSON.stringify(raw)
    );
  }

  async loadCorruptedBackup(): Promise<unknown> {
    return localStorage.getItem(this.names.unreadableBackupLocalStorageKey);
  }

  async clearCorruptedBackup(): Promise<void> {
    localStorage.removeItem(this.names.unreadableBackupLocalStorageKey);
  }

  async clear(): Promise<void> {
    try {
      localStorage.removeItem(this.names.localStorageKey);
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
