import type { CharacterNames, DeletionMark } from "@/characters/characterNames";
import type { Character } from "@/types/character";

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
  save(character: Character): Promise<void>;

  /**
   * Save characters under their own names, which need not be those of this storage.
   * @throws Error if one of them cannot be saved; then none of them is
   */
  saveAll(characters: [CharacterNames, Character][]): Promise<void>;

  /**
   * @returns The raw stored data (untrusted, validate before use), or null if not found
   * @throws Error if load operation fails
   */
  load(): Promise<unknown>;

  /**
   * @throws Error if clear operation fails
   */
  clear(): Promise<void>;

  /**
   * Remove the character for good: `mark` stays in its place.
   * @throws Error if that fails; then the character is still there
   */
  delete(mark: DeletionMark): Promise<void>;

  /** @returns The mark of the character if it was deleted, else null */
  loadDeletionMark(): Promise<DeletionMark | null>;

  /**
   * Keep a copy of stored data the app could not read, exactly as it was stored
   * (a string for text that is not valid JSON). Only the latest copy is kept.
   */
  saveCorruptedBackup(raw: unknown): Promise<void>;

  /** @returns The kept unreadable data, or null if there is none */
  loadCorruptedBackup(): Promise<unknown>;

  /** Remove the kept unreadable data (the user downloaded or discarded it) */
  clearCorruptedBackup(): Promise<void>;

  /**
   * @returns true if storage is available and functional
   */
  isAvailable(): Promise<boolean>;
}
