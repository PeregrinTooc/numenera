import type { Character } from "@/types/character";
import type { CharacterId } from "./characterId";

/** What is stored for one character: untrusted, exactly as stored. */
export interface StoredCharacterRecord {
  id: CharacterId;
  raw: unknown;
}

/**
 * All methods are async to support various storage mechanisms
 */
export interface ICharacterStorage {
  /**
   * Must be called before other methods
   * @throws Error if initialization fails
   */
  init(): Promise<void>;

  /**
   * @throws Error if save operation fails
   */
  save(id: CharacterId, character: Character): Promise<void>;

  /**
   * @returns The raw stored data (untrusted, validate before use), or null if not found
   * @throws Error if load operation fails
   */
  load(id: CharacterId): Promise<unknown>;

  /**
   * @returns Every stored character, in no particular order
   * @throws Error if load operation fails
   */
  list(): Promise<StoredCharacterRecord[]>;

  /**
   * @throws Error if clear operation fails
   */
  clear(id: CharacterId): Promise<void>;

  /**
   * Keep a copy of stored data the app could not read, exactly as it was stored
   * (a string for text that is not valid JSON). Only the latest copy per
   * character is kept.
   */
  saveCorruptedBackup(id: CharacterId, raw: unknown): Promise<void>;

  /** @returns The kept unreadable data of every character, in no particular order */
  listCorruptedBackups(): Promise<StoredCharacterRecord[]>;

  /** Remove the kept unreadable data (the user downloaded or discarded it) */
  clearCorruptedBackup(id: CharacterId): Promise<void>;

  /**
   * @returns true if storage is available and functional
   */
  isAvailable(): Promise<boolean>;
}
