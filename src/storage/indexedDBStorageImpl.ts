import type { ICharacterStorage, StoredCharacterRecord } from "./ICharacterStorage.js";
import type { CharacterId } from "./characterId.js";
import { characterIdOfKey, characterKey, localStorageCharacterIds } from "./characterKeys.js";
import { STORAGE_KEY, CHARACTER_DB_NAME } from "./storageConstants.js";
import {
  openDatabase,
  requestToPromise,
  requireDatabase,
  runRequest,
  transactionDone,
} from "./idb.js";
import type { Character } from "@/types/character";
import { logger } from "@/utils/logger";
import { isRecord } from "@/utils/typeGuards";
import type { Clock } from "@/services/clock";

const DB_NAME = CHARACTER_DB_NAME;
const STORE_NAME = "characters";
const DB_VERSION = 1;
const UNREADABLE_BACKUP_KEY = "unreadable-backup";
const AVAILABILITY_TIMEOUT_MS = 1000;

/** The character whose unreadable copy is kept under `key`, or null when `key` is a character's own. */
function backupOwner(key: string): CharacterId | null {
  return characterIdOfKey(UNREADABLE_BACKUP_KEY, key);
}

function parseLocalStorageCharacter(stored: string): unknown {
  let parsed: unknown;
  try {
    parsed = JSON.parse(stored);
  } catch (error) {
    // Adopt the unparseable text as-is instead of leaving it behind: the stale-copy
    // cleanup would delete it on a later load. The app sees a value that is no
    // character, keeps it as the unreadable backup and offers it for download.
    console.error("Failed to parse localStorage data during migration:", error);
    return stored;
  }

  if (isRecord(parsed) && "version" in parsed && "data" in parsed) {
    logger.info("Migrating from old versioned format to IndexedDB");
    return parsed.data;
  }
  return parsed;
}

export class IndexedDBStorageImpl implements ICharacterStorage {
  private db: IDBDatabase | null = null;

  /**
   * @param clock Times the wait in isAvailable() for the probe database to open
   *   before reporting IndexedDB as unusable (some browsers hang in private mode).
   */
  constructor(private readonly clock: Clock) {}

  async init(): Promise<void> {
    this.db = await openDatabase(
      DB_NAME,
      DB_VERSION,
      (db) => {
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      },
      () => new Error("Failed to open IndexedDB")
    );
  }

  async save(id: CharacterId, character: Character): Promise<void> {
    await this.putInternal(id, character);
  }

  private async putInternal(key: string, value: unknown): Promise<void> {
    const transaction = this.requireStore().transaction([STORE_NAME], "readwrite");
    const request = transaction.objectStore(STORE_NAME).put(value, key);
    const done = transactionDone(
      transaction,
      () => request.error ?? new Error("Failed to save character")
    );

    // Commit as soon as the request is queued instead of waiting for the implicit
    // auto-commit. A save issued from an unload handler otherwise commits too late:
    // the reloaded page can read the previous value and overwrite the edit.
    transaction.commit();
    return done;
  }

  async load(id: CharacterId): Promise<unknown> {
    const result = await runRequest(
      this.requireStore(),
      STORE_NAME,
      "readonly",
      (store) => store.get(id),
      () => new Error("Failed to load character")
    );
    return result || null;
  }

  async list(): Promise<StoredCharacterRecord[]> {
    const records = await this.getAllInternal();
    return records
      .filter(({ key }) => backupOwner(key) === null)
      .map(({ key, value }) => ({ id: key, raw: value }));
  }

  /** Every record of the store that holds a value, read in one transaction. */
  private async getAllInternal(): Promise<{ key: string; value: unknown }[]> {
    const store = this.requireStore().transaction([STORE_NAME], "readonly").objectStore(STORE_NAME);
    const failure = (): Error => new Error("Failed to load characters");
    const [keys, values] = await Promise.all([
      requestToPromise(store.getAllKeys(), failure),
      requestToPromise<unknown[]>(store.getAll(), failure),
    ]);
    return keys
      .map((key, index) => ({ key: String(key), value: values[index] }))
      .filter(({ value }) => value);
  }

  async saveCorruptedBackup(id: CharacterId, raw: unknown): Promise<void> {
    await this.putInternal(characterKey(UNREADABLE_BACKUP_KEY, id), raw);
  }

  async listCorruptedBackups(): Promise<StoredCharacterRecord[]> {
    const records = await this.getAllInternal();
    return records.flatMap(({ key, value }) => {
      const id = backupOwner(key);
      return id === null ? [] : [{ id, raw: value }];
    });
  }

  async clearCorruptedBackup(id: CharacterId): Promise<void> {
    await this.deleteInternal(characterKey(UNREADABLE_BACKUP_KEY, id));
  }

  async clear(id: CharacterId): Promise<void> {
    await this.deleteInternal(id);
  }

  private async deleteInternal(key: string): Promise<void> {
    const transaction = this.requireStore().transaction([STORE_NAME], "readwrite");
    const request = transaction.objectStore(STORE_NAME).delete(key);
    await transactionDone(
      transaction,
      () => request.error ?? new Error("Failed to clear character")
    );
  }

  hasObjectStore(): boolean {
    return this.requireOpen().objectStoreNames.contains(STORE_NAME);
  }

  private requireOpen(): IDBDatabase {
    return requireDatabase(this.db, "IndexedDB not initialized");
  }

  private requireStore(): IDBDatabase {
    if (!this.hasObjectStore()) {
      throw new Error(`Object store '${STORE_NAME}' not found in database`);
    }
    return this.requireOpen();
  }

  close(): void {
    if (this.db) {
      this.db.close();
      this.db = null;
    }
  }

  async isAvailable(): Promise<boolean> {
    try {
      if (!("indexedDB" in window)) {
        return false;
      }

      // (Some browsers report IndexedDB as available but it doesn't work in private mode)
      const testDB = "test-availability";
      // Awaited here, as open() itself throws where the browser denies IndexedDB
      return await new Promise((resolve) => {
        const request = indexedDB.open(testDB, 1);

        request.onsuccess = () => {
          request.result.close();
          indexedDB.deleteDatabase(testDB);
          resolve(true);
        };

        request.onerror = () => {
          resolve(false);
        };

        request.onblocked = () => {
          resolve(false);
        };

        this.clock.setTimeout(() => resolve(false), AVAILABILITY_TIMEOUT_MS);
      });
    } catch {
      return false;
    }
  }

  async migrateFromLocalStorage(): Promise<void> {
    try {
      if (!this.db || !this.db.objectStoreNames.contains(STORE_NAME)) {
        console.warn("IndexedDB not ready for migration, skipping localStorage migration");
        return;
      }

      for (const id of localStorageCharacterIds(STORAGE_KEY)) {
        await this.adoptFromLocalStorage(id);
      }
    } catch (error) {
      console.error("Failed to migrate from localStorage:", error);
      // Don't throw - we want the app to continue even if migration fails
    }
  }

  private async adoptFromLocalStorage(id: CharacterId): Promise<void> {
    const key = characterKey(STORAGE_KEY, id);
    const stored = localStorage.getItem(key);
    if (!stored) {
      return;
    }

    // Migration is one-way and one-time: adopt the localStorage copy only when
    // IndexedDB does not have this character. This runs on every page load, so
    // without the guard a stale localStorage entry is replayed over newer
    // IndexedDB data and silently reverts the user's most recent edits.
    if ((await this.load(id)) !== null) {
      localStorage.removeItem(key);
      logger.info("IndexedDB already populated; discarded stale localStorage copy");
      return;
    }

    await this.putInternal(id, parseLocalStorageCharacter(stored));
    localStorage.removeItem(key);
    logger.info("Successfully migrated character data from localStorage to IndexedDB");
  }
}
