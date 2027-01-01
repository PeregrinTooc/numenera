import { ICharacterStorage } from "./ICharacterStorage.js";
import type { CharacterNames, DeletionMark } from "@/characters/characterNames";
import type { Character } from "@/types/character";
import { IndexedDBStorageImpl } from "./indexedDBStorageImpl.js";
import { LocalStorageImpl } from "./localStorageImpl.js";
import { VersionHistoryManager } from "./versionHistory.js";
import { deleteFileHandle } from "./fileHandleStore";
import { markIndexedDBUsed, wasIndexedDBUsed } from "./indexedDBMarker";
import { CHARACTER_DB_NAME, VERSION_HISTORY_DB_NAME } from "./storageConstants.js";
import { sanitizeCharacter } from "@/utils/characterSanitizer";
import { logger } from "@/utils/logger";
import { SystemClock } from "@/services/clock";

let storageInstance: ICharacterStorage | null = null;
let versionHistoryPromise: Promise<VersionHistoryManager> | null = null;

/** Does not wait for a tab that has the database open: it goes once that tab closes it. */
async function deleteDatabase(name: string): Promise<void> {
  return new Promise((resolve) => {
    const request = indexedDB.deleteDatabase(name);
    request.onsuccess = () => {
      logger.info(`Deleted the database ${name}`);
      resolve();
    };
    request.onerror = () => {
      console.warn(`Failed to delete the database ${name}:`, request.error);
      resolve();
    };
    request.onblocked = () => {
      console.warn(`The database ${name} is still open, so it is not deleted yet`);
      resolve();
    };
  });
}

/**
 * Init IndexedDB and verify it works with a test load. Only a database without
 * its object store is deleted and recreated, as it holds nothing. When the load
 * fails, the character may still be there, so the database stays as it is.
 */
async function openVerifiedIndexedDB(): Promise<IndexedDBStorageImpl> {
  let storage = new IndexedDBStorageImpl(new SystemClock());
  await storage.init();

  if (!(await storage.hasObjectStore())) {
    console.warn("IndexedDB has no object store, recreating it");
    await storage.close();
    await deleteDatabase(CHARACTER_DB_NAME);

    storage = new IndexedDBStorageImpl(new SystemClock());
    await storage.init();
  }

  await storage.load();
  return storage;
}

/** A ready IndexedDB storage (with localStorage data migrated in), or null when unavailable or failing. */
async function tryInitIndexedDB(): Promise<ICharacterStorage | null> {
  if (!(await new IndexedDBStorageImpl(new SystemClock()).isAvailable())) {
    return null;
  }
  try {
    const storage = await openVerifiedIndexedDB();
    await storage.migrateFromLocalStorage();
    return storage;
  } catch (error) {
    console.warn("IndexedDB initialization failed:", error);
    return null;
  }
}

/** IndexedDB holds the characters but does not work at the moment. */
class CharactersNotLoadedError extends Error {}

/**
 * Get the storage instance (singleton pattern). Rejects rather than using localStorage where
 * IndexedDB has worked before: the example character would take the place of the user's own, and
 * with it its version history.
 */
async function getStorage(): Promise<ICharacterStorage> {
  if (storageInstance) {
    return storageInstance;
  }

  const indexedDBStorage = await tryInitIndexedDB();
  if (indexedDBStorage) {
    storageInstance = indexedDBStorage;
    markIndexedDBUsed();
    logger.info("Using IndexedDB for character storage");
    return storageInstance;
  }

  if (wasIndexedDBUsed()) throw new CharactersNotLoadedError();

  storageInstance = new LocalStorageImpl();
  await storageInstance.init();
  logger.info("Using localStorage for character storage");
  return storageInstance;
}

/** False if this browser holds characters that cannot be loaded; then nothing else here works. */
export async function canLoadCharacters(): Promise<boolean> {
  try {
    await getStorage();
    return true;
  } catch (error) {
    if (error instanceof CharactersNotLoadedError) return false;
    throw error;
  }
}

export async function saveCharacterState(character: Character): Promise<void> {
  const storage = await getStorage();
  await storage.save(character);
}

/**
 * Runs the raw stored data through sanitizeCharacter so every caller gets
 * migrated data automatically — in particular, saves persisted before the
 * currentXp/totalXp split (which only have a legacy `xp` field) come back
 * with both new fields populated from it, the same way file import and
 * version-history navigation already migrate legacy data.
 */
export async function loadCharacterState(): Promise<Character | null> {
  const raw = await loadRawCharacterState();
  if (!raw) {
    return null;
  }
  return sanitizeCharacter(raw).character;
}

/**
 * Load the stored data exactly as stored (untrusted, may not be a character).
 * Used by boot to keep unreadable data instead of sanitizing it away.
 */
export async function loadRawCharacterState(): Promise<unknown> {
  const storage = await getStorage();
  return storage.load();
}

/** The stored data of every character that was not deleted, by id and exactly as stored. */
export async function loadRawCharacterStates(): Promise<Map<string, unknown>> {
  const storage = await getStorage();
  // One left behind from a time when IndexedDB did not work moves there once it is opened.
  const inLocalStorage = await LocalStorageImpl.loadAll();
  if (!(storage instanceof IndexedDBStorageImpl)) return inLocalStorage;

  const characters = new Map([...inLocalStorage, ...(await storage.loadAll())]);
  // Read last, so that a deletion in between counts
  for (const id of await storage.loadDeletedIds()) characters.delete(id);
  return characters;
}

/** Run `action` on the storage of the character with these names, which need not be the open one. */
async function withStorageOf(
  names: CharacterNames,
  action: (storage: ICharacterStorage) => Promise<void>
): Promise<void> {
  if ((await getStorage()) instanceof LocalStorageImpl) return action(new LocalStorageImpl(names));

  const storage = new IndexedDBStorageImpl(new SystemClock(), names);
  await storage.init();
  await action(storage).finally(() => storage.close());
}

/** Store characters under their names, which need not be those of the open one: all of them or none. */
export async function saveCharactersUnder(
  characters: [CharacterNames, Character][]
): Promise<void> {
  const storage = await getStorage();
  await storage.saveAll(characters);
}

/** Delete the character with these names; what else is kept for it goes with `removeRemains`. */
export async function deleteCharacterUnder(
  names: CharacterNames,
  mark: DeletionMark
): Promise<void> {
  await withStorageOf(names, (storage) => storage.delete(mark));
}

/** The mark of the open character if it was deleted, else null. */
export async function loadDeletionMark(): Promise<DeletionMark | null> {
  const storage = await getStorage();
  return storage.loadDeletionMark();
}

/** Remove whatever is still stored for a deleted character. */
export async function removeRemains(names: CharacterNames): Promise<void> {
  const inLocalStorage = new LocalStorageImpl(names);
  const removals = await Promise.allSettled([
    withStorageOf(names, (storage) => storage.clear()),
    withStorageOf(names, (storage) => storage.clearCorruptedBackup()),
    inLocalStorage.clear(),
    inLocalStorage.clearCorruptedBackup(),
    deleteFileHandle(names.exportFileHandleKey),
    deleteVersionHistory(names.versionHistoryDatabase),
  ]);
  for (const removal of removals) {
    // Continuing is fine: the character is marked as deleted, so nothing reads what is left.
    if (removal.status === "rejected") {
      console.warn("Failed to remove a part of a deleted character:", removal.reason);
    }
  }
}

async function deleteVersionHistory(database: string): Promise<void> {
  // This page would block the deletion of a history it has open itself
  if (database === VERSION_HISTORY_DB_NAME) await (await versionHistoryPromise)?.close();
  await deleteDatabase(database);
}

/** Keep a copy of unreadable stored data; a later copy replaces an earlier one. */
export async function saveCorruptedCharacterBackup(raw: unknown): Promise<void> {
  const storage = await getStorage();
  await storage.saveCorruptedBackup(raw);
}

/** @returns The kept unreadable data exactly as stored, or null if there is none */
export async function loadCorruptedCharacterBackup(): Promise<unknown> {
  const storage = await getStorage();
  return storage.loadCorruptedBackup();
}

/** Remove the kept unreadable data once the user has downloaded or discarded it. */
export async function deleteCorruptedCharacterBackup(): Promise<void> {
  const storage = await getStorage();
  await storage.clearCorruptedBackup();
}

export async function clearCharacterState(): Promise<void> {
  const storage = await getStorage();
  await storage.clear();
}

/**
 * Caches the in-flight promise rather than the instance. Publishing the
 * instance before init() resolved meant a concurrent second caller could
 * receive a manager with db === null, failing with
 * "VersionHistoryManager not initialized".
 */
export function getVersionHistory(): Promise<VersionHistoryManager> {
  if (!versionHistoryPromise) {
    versionHistoryPromise = (async () => {
      const manager = new VersionHistoryManager();
      await manager.init();
      return manager;
    })().catch((error) => {
      // Allow a retry on the next call rather than caching a permanent failure.
      versionHistoryPromise = null;
      throw error;
    });
  }
  return versionHistoryPromise;
}
