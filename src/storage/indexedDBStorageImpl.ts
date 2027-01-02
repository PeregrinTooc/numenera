import type { ICharacterStorage } from "./ICharacterStorage.js";
import { CHARACTER_DB_NAME } from "./storageConstants.js";
import {
  DatabaseConnection,
  openDatabase,
  requestToPromise,
  requireDatabase,
  runRequest,
  transactionDone,
} from "./idb.js";
import {
  characterNames,
  deletionMarkNamesOf,
  idOfDeletionMark,
  idOfRecord,
  type CharacterNames,
  type DeletionMark,
} from "@/characters/characterNames";
import type { Character } from "@/types/character";
import { logger } from "@/utils/logger";
import type { Clock } from "@/services/clock";

const DB_NAME = CHARACTER_DB_NAME;
const STORE_NAME = "characters";
const DB_VERSION = 1;
const AVAILABILITY_TIMEOUT_MS = 1000;

export class IndexedDBStorageImpl implements ICharacterStorage {
  private connection: DatabaseConnection | null = null;

  /**
   * @param clock Times the wait in isAvailable() for the probe database to open
   *   before reporting IndexedDB as unusable (some browsers hang in private mode).
   */
  constructor(
    private readonly clock: Clock,
    private readonly names: CharacterNames = characterNames
  ) {}

  async init(): Promise<void> {
    this.connection = new DatabaseConnection(() =>
      openDatabase(
        DB_NAME,
        DB_VERSION,
        (db) => {
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME);
          }
        },
        () => new Error("Failed to open IndexedDB")
      )
    );
    await this.connection.get();
  }

  async save(character: Character): Promise<void> {
    await this.saveInternal(character);
  }

  async saveAll(characters: [CharacterNames, Character][]): Promise<void> {
    await this.putAll(characters.map(([{ recordKey }, character]) => [recordKey, character]));
  }

  private async saveInternal(character: unknown): Promise<void> {
    return this.putInternal(this.names.recordKey, character);
  }

  private async putInternal(key: string, value: unknown): Promise<void> {
    return this.putAll([[key, value]]);
  }

  private async putAll(records: [key: string, value: unknown][]): Promise<void> {
    const transaction = (await this.requireStore()).transaction([STORE_NAME], "readwrite");
    const store = transaction.objectStore(STORE_NAME);
    const requests = records.map(([key, value]) => store.put(value, key));
    const done = transactionDone(
      transaction,
      () => requests.find(({ error }) => error)?.error ?? new Error("Failed to save character")
    );

    // Commit as soon as the requests are queued instead of waiting for the implicit
    // auto-commit. A save issued from an unload handler otherwise commits too late:
    // the reloaded page can read the previous value and overwrite the edit.
    transaction.commit();
    return done;
  }

  async load(): Promise<unknown> {
    return this.loadInternal();
  }

  private async loadInternal(): Promise<unknown> {
    return this.getInternal(this.names.recordKey);
  }

  private async getInternal(key: string): Promise<unknown> {
    const result = await runRequest(
      await this.requireStore(),
      STORE_NAME,
      "readonly",
      (store) => store.get(key),
      () => new Error("Failed to load character")
    );
    return result || null;
  }

  /** The raw stored data of every character, by id, also of one saved after it was deleted. */
  async loadAll(): Promise<Map<string, unknown>> {
    const store = (await this.requireStore())
      .transaction([STORE_NAME], "readonly")
      .objectStore(STORE_NAME);
    const failure = (): Error => new Error("Failed to load the characters");
    const [keys, values] = await Promise.all([
      requestToPromise(store.getAllKeys(), failure),
      requestToPromise<unknown[]>(store.getAll(), failure),
    ]);

    const characters = new Map<string, unknown>();
    keys.forEach((key, position) => {
      const id = idOfRecord(String(key));
      if (id !== null) characters.set(id, values[position]);
    });
    return characters;
  }

  async delete(mark: DeletionMark): Promise<void> {
    const transaction = (await this.requireStore()).transaction([STORE_NAME], "readwrite");
    const store = transaction.objectStore(STORE_NAME);
    store.delete(this.names.recordKey);
    store.put(mark, deletionMarkNamesOf(this.names).recordKey);
    await transactionDone(transaction);
  }

  async loadDeletionMark(): Promise<DeletionMark | null> {
    const mark = await this.getInternal(deletionMarkNamesOf(this.names).recordKey);
    return mark as DeletionMark | null;
  }

  async loadDeletedIds(): Promise<string[]> {
    const keys = await runRequest(
      await this.requireStore(),
      STORE_NAME,
      "readonly",
      (store) => store.getAllKeys(),
      () => new Error("Failed to load the deletion marks")
    );
    return keys.map((key) => idOfDeletionMark(String(key))).filter((id) => id !== null);
  }

  async saveCorruptedBackup(raw: unknown): Promise<void> {
    await this.putInternal(this.names.unreadableBackupRecordKey, raw);
  }

  async loadCorruptedBackup(): Promise<unknown> {
    return (await this.getInternal(this.names.unreadableBackupRecordKey)) ?? null;
  }

  async clearCorruptedBackup(): Promise<void> {
    await this.deleteInternal(this.names.unreadableBackupRecordKey);
  }

  async clear(): Promise<void> {
    await this.deleteInternal(this.names.recordKey);
  }

  private async deleteInternal(key: string): Promise<void> {
    await runRequest(
      await this.requireStore(),
      STORE_NAME,
      "readwrite",
      (store) => store.delete(key),
      () => new Error("Failed to clear character")
    );
  }

  async hasObjectStore(): Promise<boolean> {
    return (await this.requireOpen()).objectStoreNames.contains(STORE_NAME);
  }

  private requireOpen(): Promise<IDBDatabase> {
    return requireDatabase(this.connection, "IndexedDB not initialized");
  }

  private async requireStore(): Promise<IDBDatabase> {
    const db = await this.requireOpen();
    if (!db.objectStoreNames.contains(STORE_NAME)) {
      throw new Error(`Object store '${STORE_NAME}' not found in database`);
    }
    return db;
  }

  async close(): Promise<void> {
    await this.connection?.close();
    this.connection = null;
  }

  async isAvailable(): Promise<boolean> {
    try {
      if (!("indexedDB" in window)) {
        return false;
      }

      // (Some browsers report IndexedDB as available but it doesn't work in private mode)
      const testDB = "test-availability";
      // Awaited for the catch below: some browsers refuse by throwing from open()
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
      if (!(await this.hasObjectStore())) {
        console.warn("IndexedDB not ready for migration, skipping localStorage migration");
        return;
      }

      const stored = localStorage.getItem(this.names.localStorageKey);
      const mark = localStorage.getItem(deletionMarkNamesOf(this.names).localStorageKey);
      if (!stored || mark !== null) {
        return;
      }

      // Migration is one-way and one-time: adopt the localStorage copy only when
      // IndexedDB is genuinely empty. This runs on every page load, so without
      // the guard a stale localStorage entry is replayed over newer IndexedDB
      // data and silently reverts the user's most recent edits.
      const existing = await this.loadInternal();
      if (existing !== null) {
        localStorage.removeItem(this.names.localStorageKey);
        logger.info("IndexedDB already populated; discarded stale localStorage copy");
        return;
      }

      let character;
      try {
        const parsed = JSON.parse(stored);

        if (parsed && typeof parsed === "object" && "version" in parsed && "data" in parsed) {
          logger.info("Migrating from old versioned format to IndexedDB");
          character = parsed.data;
        } else {
          character = parsed;
        }
      } catch (error) {
        // Adopt the unparseable text as-is instead of leaving it behind: the stale-copy
        // cleanup above would delete it on a later load. The app sees a value that is no
        // character, keeps it as the unreadable backup and offers it for download.
        console.error("Failed to parse localStorage data during migration:", error);
        character = stored;
      }

      await this.saveInternal(character);

      localStorage.removeItem(this.names.localStorageKey);
      logger.info("Successfully migrated character data from localStorage to IndexedDB");
    } catch (error) {
      console.error("Failed to migrate from localStorage:", error);
      // Don't throw - we want the app to continue even if migration fails
    }
  }
}
