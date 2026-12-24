import type { ICharacterStorage, StoredCharacterRecord } from "./ICharacterStorage.js";
import { FIRST_CHARACTER_ID, type CharacterId } from "./characterId.js";
import type { Character } from "@/types/character";
import { IndexedDBStorageImpl } from "./indexedDBStorageImpl.js";
import { LocalStorageImpl } from "./localStorageImpl.js";
import { keepUnreadableCopy } from "./unreadableCopies.js";
import { VersionHistoryManager } from "./versionHistory.js";
import { CHARACTER_DB_NAME, VERSION_HISTORY_DB_NAME } from "./storageConstants.js";
import { sanitizeCharacter } from "@/utils/characterSanitizer";
import { logger } from "@/utils/logger";
import { SystemClock } from "@/services/clock";

let storageInstance: ICharacterStorage | null = null;
let indexedDBAvailable: Promise<boolean> | null = null;
const versionHistories = new Map<CharacterId, Promise<VersionHistoryManager>>();

const DB_NAME = CHARACTER_DB_NAME;

async function deleteEmptyIndexedDB(): Promise<void> {
  return new Promise((resolve) => {
    const request = indexedDB.deleteDatabase(DB_NAME);
    request.onsuccess = () => {
      logger.info("Deleted IndexedDB without object store, will recreate fresh");
      resolve();
    };
    request.onerror = () => {
      console.warn("Failed to delete IndexedDB without object store");
      resolve();
    };
    request.onblocked = () => {
      console.warn("IndexedDB deletion blocked, will use localStorage");
      resolve();
    };
  });
}

/**
 * Init IndexedDB and verify it works with a test load. Only a database without
 * its object store is deleted and recreated, as it holds nothing. When the load
 * fails for any other reason the stored characters are still there, so the
 * database stays as it is.
 */
async function openVerifiedIndexedDB(): Promise<IndexedDBStorageImpl> {
  let storage = new IndexedDBStorageImpl(new SystemClock());
  await storage.init();

  if (!storage.hasObjectStore()) {
    console.warn("IndexedDB has no object store, recreating it");
    storage.close();
    await deleteEmptyIndexedDB();

    storage = new IndexedDBStorageImpl(new SystemClock());
    await storage.init();
  }

  await storage.list();
  return storage;
}

/** Asked once per page: a browser whose IndexedDB never answers is waited for only once. */
function isIndexedDBAvailable(): Promise<boolean> {
  indexedDBAvailable ??= new IndexedDBStorageImpl(new SystemClock()).isAvailable();
  return indexedDBAvailable;
}

/** A ready IndexedDB storage (with localStorage data migrated in), or null when unavailable or failing. */
async function tryInitIndexedDB(): Promise<ICharacterStorage | null> {
  if (!(await isIndexedDBAvailable())) {
    return null;
  }
  try {
    const storage = await openVerifiedIndexedDB();
    await storage.migrateFromLocalStorage();
    return storage;
  } catch (error) {
    console.warn("IndexedDB initialization failed, falling back to localStorage:", error);
    return null;
  }
}

/**
 * Get the storage instance (singleton pattern)
 */
async function getStorage(): Promise<ICharacterStorage> {
  if (storageInstance) {
    return storageInstance;
  }

  const indexedDBStorage = await tryInitIndexedDB();
  if (indexedDBStorage) {
    storageInstance = indexedDBStorage;
    logger.info("Using IndexedDB for character storage");
    return storageInstance;
  }

  storageInstance = new LocalStorageImpl();
  await storageInstance.init();
  logger.info("Using localStorage for character storage");
  return storageInstance;
}

export async function saveCharacterState(id: CharacterId, character: Character): Promise<void> {
  const storage = await getStorage();
  await storage.save(id, character);
}

/**
 * Runs the raw stored data through sanitizeCharacter so every caller gets
 * migrated data automatically — in particular, saves persisted before the
 * currentXp/totalXp split (which only have a legacy `xp` field) come back
 * with both new fields populated from it, the same way file import and
 * version-history navigation already migrate legacy data.
 */
export async function loadCharacterState(id: CharacterId): Promise<Character | null> {
  const storage = await getStorage();
  const raw = await storage.load(id);
  if (!raw) {
    return null;
  }
  return sanitizeCharacter(raw).character;
}

/**
 * Every stored character exactly as stored (untrusted, may not be a character), in no
 * particular order. Unreadable data is left in, so that it can be kept instead of sanitized away.
 */
export async function listStoredCharacters(): Promise<StoredCharacterRecord[]> {
  const storage = await getStorage();
  return storage.list();
}

/** Keep a copy of a character's unreadable data, without replacing one that is kept already. */
export async function saveCorruptedCharacterBackup(id: CharacterId, raw: unknown): Promise<void> {
  const storage = await getStorage();
  await keepUnreadableCopy(storage, id, raw);
}

/**
 * @returns The kept unreadable data, exactly as stored. A second copy of the same character
 *   has the character's id with a number.
 */
export async function loadCorruptedCharacterBackups(): Promise<StoredCharacterRecord[]> {
  const storage = await getStorage();
  return storage.listCorruptedBackups();
}

/** Remove the kept unreadable data once the user has downloaded or discarded it. */
export async function deleteCorruptedCharacterBackup(id: CharacterId): Promise<void> {
  const storage = await getStorage();
  await storage.clearCorruptedBackup(id);
}

export async function clearCharacterState(id: CharacterId): Promise<void> {
  const storage = await getStorage();
  await storage.clear(id);
}

function versionHistoryDbName(id: CharacterId): string {
  return id === FIRST_CHARACTER_ID ? VERSION_HISTORY_DB_NAME : `${VERSION_HISTORY_DB_NAME}-${id}`;
}

async function openVersionHistory(id: CharacterId): Promise<VersionHistoryManager> {
  // Opening it would otherwise never settle where IndexedDB does not answer
  if (!(await isIndexedDBAvailable())) {
    throw new Error("IndexedDB is not available for the version history");
  }
  const manager = new VersionHistoryManager(versionHistoryDbName(id));
  await manager.init();
  return manager;
}

/**
 * Caches the in-flight promise rather than the instance. Publishing the
 * instance before init() resolved meant a concurrent second caller could
 * receive a manager with db === null, failing with
 * "VersionHistoryManager not initialized".
 */
export function getVersionHistory(id: CharacterId): Promise<VersionHistoryManager> {
  const cached = versionHistories.get(id);
  if (cached) return cached;

  const opening = openVersionHistory(id).catch((error) => {
    // Allow a retry on the next call rather than caching a permanent failure.
    versionHistories.delete(id);
    throw error;
  });
  versionHistories.set(id, opening);
  return opening;
}

/**
 * Clear the versions of character `id`. The database stays: dropping it is blocked while
 * another tab has it open.
 */
export async function deleteVersionHistory(id: CharacterId): Promise<void> {
  // Closed first: a version this page is still recording must not be written after the others are gone
  (await getVersionHistory(id)).close();
  versionHistories.delete(id);

  const versionHistory = await openVersionHistory(id);
  await versionHistory.clear();
  versionHistory.close();
}
