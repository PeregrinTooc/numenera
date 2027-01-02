import type { Character } from "@/types/character";
import type { CharacterVersion } from "@/types/versionHistory";
import { generateETag } from "@/utils/etag";
import {
  DatabaseConnection,
  openDatabase,
  requestToPromise,
  requireDatabase,
  runRequest,
} from "./idb.js";
import { VERSION_HISTORY_DB_NAME } from "./storageConstants.js";

const DEFAULT_DB_NAME = VERSION_HISTORY_DB_NAME;
const STORE_NAME = "versions";
const DB_VERSION = 1;
const MAX_VERSIONS = 99;

/**
 * The stored versions, oldest first, in a transaction that keeps other tabs from writing.
 * It ends as soon as anything but one of its own requests is awaited.
 */
interface OpenHistory {
  store: IDBObjectStore;
  versions: CharacterVersion[];
}

/**
 * Manages version history for characters using IndexedDB
 * Stores up to 99 versions in FIFO queue, excluding portrait data
 */
export class VersionHistoryManager {
  private connection: DatabaseConnection | null = null;
  private readonly dbName: string;

  constructor(dbName: string = DEFAULT_DB_NAME) {
    this.dbName = dbName;
  }

  async init(): Promise<void> {
    this.connection = new DatabaseConnection(() =>
      openDatabase(
        this.dbName,
        DB_VERSION,
        (db) => {
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            const objectStore = db.createObjectStore(STORE_NAME, {
              keyPath: "id",
            });
            objectStore.createIndex("timestamp", "timestamp", { unique: false });
          }
        },
        () => new Error("Failed to open IndexedDB for version history")
      )
    );
    await this.connection.get();
  }

  async isAvailable(): Promise<boolean> {
    return this.connection !== null;
  }

  async saveVersion(
    character: Character,
    description: string,
    savedAt: number
  ): Promise<CharacterVersion> {
    const version = await createVersion(character, description, savedAt);
    return append(await this.openForAppending(), version);
  }

  /**
   * Save a version unless the latest one holds the same character. Tabs that start together
   * recover the same change, and only the first may record it.
   */
  async saveVersionIfChanged(
    character: Character,
    description: string,
    savedAt: number
  ): Promise<void> {
    const version = await createVersion(character, description, savedAt);
    const history = await this.openForAppending();
    if (latestOf(history.versions)?.etag !== version.etag) {
      await append(history, version);
    }
  }

  async getAllVersions(): Promise<CharacterVersion[]> {
    return readVersions(await this.openStore("readonly"));
  }

  private async openForAppending(): Promise<OpenHistory> {
    const store = await this.openStore("readwrite");
    return { store, versions: await readVersions(store) };
  }

  private async openStore(mode: IDBTransactionMode): Promise<IDBObjectStore> {
    const db = await this.requireDb();
    return db.transaction([STORE_NAME], mode).objectStore(STORE_NAME);
  }

  private requireDb(): Promise<IDBDatabase> {
    return requireDatabase(this.connection, "VersionHistoryManager not initialized");
  }

  async getVersionById(id: string): Promise<CharacterVersion | null> {
    const version = await runRequest(
      await this.requireDb(),
      STORE_NAME,
      "readonly",
      (store) => store.get(id) as IDBRequest<CharacterVersion | undefined>,
      () => new Error("Failed to get version by ID")
    );
    return version || null;
  }

  /**
   * Update an existing version's description in place. Not part of the normal
   * save/squash flow (saveVersion covers that): only the description migration
   * rewrites a stored description.
   */
  async updateVersionDescription(id: string, description: string): Promise<void> {
    const existing = await this.getVersionById(id);
    if (!existing) {
      throw new Error(`Version ${id} not found`);
    }

    await this.saveToDb({ ...existing, description });
  }

  async updateVersionMetadata(
    id: string,
    updates: Pick<CharacterVersion, "isSquashed" | "squashedCount">
  ): Promise<void> {
    const existing = await this.getVersionById(id);
    if (!existing) {
      throw new Error(`Version ${id} not found`);
    }

    await this.saveToDb({
      ...existing,
      ...(updates.isSquashed !== undefined && { isSquashed: updates.isSquashed }),
      ...(updates.squashedCount !== undefined && { squashedCount: updates.squashedCount }),
    });
  }

  async clear(): Promise<void> {
    await runRequest(
      await this.requireDb(),
      STORE_NAME,
      "readwrite",
      (store) => store.clear(),
      () => new Error("Failed to clear versions")
    );
  }

  private async saveToDb(version: CharacterVersion): Promise<void> {
    await runRequest(
      await this.requireDb(),
      STORE_NAME,
      "readwrite",
      (store) => store.put(version),
      () => new Error("Failed to save version")
    );
  }

  async close(): Promise<void> {
    await this.connection?.close();
    this.connection = null;
  }
}

/** Versions never hold the portrait: it would be stored again with each of them. */
async function createVersion(
  character: Character,
  description: string,
  timestamp: number
): Promise<CharacterVersion> {
  const { portrait: _portrait, ...characterWithoutPortrait } = character;
  const clonedCharacter = JSON.parse(JSON.stringify(characterWithoutPortrait)) as Omit<
    Character,
    "portrait"
  >;

  return {
    id: crypto.randomUUID(),
    character: clonedCharacter,
    timestamp,
    description,
    etag: await generateETag(character),
  };
}

function readVersions(store: IDBObjectStore): Promise<CharacterVersion[]> {
  return requestToPromise<CharacterVersion[]>(
    store.index("timestamp").getAll(),
    () => new Error("Failed to get all versions")
  );
}

function latestOf(versions: CharacterVersion[]): CharacterVersion | undefined {
  return versions[versions.length - 1];
}

/** Store the version as the latest and drop the oldest ones beyond the limit. */
async function append(
  { store, versions }: OpenHistory,
  version: CharacterVersion
): Promise<CharacterVersion> {
  // Versions are ordered by timestamp, so it must be unique and increasing
  const earliest = (latestOf(versions)?.timestamp ?? -Infinity) + 1;
  const appended = { ...version, timestamp: Math.max(version.timestamp, earliest) };

  const excess = Math.max(0, versions.length + 1 - MAX_VERSIONS);
  versions.slice(0, excess).forEach(({ id }) => store.delete(id));
  await requestToPromise(store.put(appended), () => new Error("Failed to save version"));
  return appended;
}
