// Wraps browser localStorage with async interface for consistency

import { ICharacterStorage } from "./ICharacterStorage.js";
import {
  characterNames,
  deletionMarkNamesOf,
  idOfLocalStorageItem,
  namesOf,
  type CharacterNames,
  type DeletionMark,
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

  /** The raw stored data of every character kept in localStorage and not deleted there, by id. */
  static async loadAll(): Promise<Map<string, unknown>> {
    const characters = new Map<string, unknown>();
    try {
      for (const key of Object.keys(localStorage)) {
        const id = idOfLocalStorageItem(key);
        if (id === null) continue;
        const storage = new LocalStorageImpl(namesOf(id));
        if (!(await storage.loadDeletionMark())) characters.set(id, await storage.load());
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

  async saveAll(characters: [CharacterNames, Character][]): Promise<void> {
    const before = characters.map(([{ localStorageKey: key }]) => ({
      key,
      stored: localStorage.getItem(key),
    }));
    try {
      for (const [names, character] of characters) {
        new LocalStorageImpl(names).saveInternal(character);
      }
    } catch (error) {
      // With all of them removed first, what was there is sure to fit again
      for (const { key } of before) localStorage.removeItem(key);
      for (const { key, stored } of before) {
        if (stored !== null) localStorage.setItem(key, stored);
      }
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

  async delete(mark: DeletionMark): Promise<void> {
    localStorage.setItem(deletionMarkNamesOf(this.names).localStorageKey, JSON.stringify(mark));
    localStorage.removeItem(this.names.localStorageKey);
  }

  async loadDeletionMark(): Promise<DeletionMark | null> {
    try {
      const mark = localStorage.getItem(deletionMarkNamesOf(this.names).localStorageKey);
      return mark === null ? null : (JSON.parse(mark) as DeletionMark);
    } catch (error) {
      // Continuing is fine: where the browser blocks localStorage, nothing was deleted from it.
      console.warn("Failed to read whether the character was deleted:", error);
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
