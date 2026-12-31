import { characterNames } from "@/characters/characterNames";
import { openDatabase, requestToPromise, transactionDone } from "./idb";
import { FILE_HANDLES_DB_NAME } from "./storageConstants";

/** Key under which the last export file handle is stored (IndexedDB, and legacy localStorage). */
export const HANDLE_STORAGE_KEY = characterNames.exportFileHandleKey;

const HANDLES_STORE_NAME = "handles";

function openHandleDB(): Promise<IDBDatabase> {
  return openDatabase(
    FILE_HANDLES_DB_NAME,
    1,
    (db) => {
      if (!db.objectStoreNames.contains(HANDLES_STORE_NAME)) {
        db.createObjectStore(HANDLES_STORE_NAME);
      }
    },
    (cause) => cause
  );
}

/**
 * Persist the export file handle in IndexedDB (handles can't live in localStorage).
 * Failures are logged and swallowed.
 */
export async function persistFileHandle(handle: FileSystemFileHandle): Promise<void> {
  try {
    const db = await openHandleDB();
    const tx = db.transaction(HANDLES_STORE_NAME, "readwrite");
    const store = tx.objectStore(HANDLES_STORE_NAME);
    store.put(handle, HANDLE_STORAGE_KEY);
    await transactionDone(tx);
  } catch (error) {
    // Continuing is fine: the handle is only a cache - Quick Export asks for the location again.
    console.warn("Failed to persist file handle:", error);
  }
}

/** Remove the export file handle persisted under `key`. Rejects if IndexedDB fails. */
export async function deleteFileHandle(key: string = HANDLE_STORAGE_KEY): Promise<void> {
  const db = await openHandleDB();
  const tx = db.transaction(HANDLES_STORE_NAME, "readwrite");
  const store = tx.objectStore(HANDLES_STORE_NAME);
  store.delete(key);
  await transactionDone(tx);
}

/**
 * Load the persisted export file handle, if one exists and write permission is still granted.
 * Returns undefined otherwise (errors are logged and swallowed).
 */
export async function loadPersistedFileHandle(): Promise<FileSystemFileHandle | undefined> {
  try {
    const db = await openHandleDB();
    const tx = db.transaction(HANDLES_STORE_NAME, "readonly");
    const store = tx.objectStore(HANDLES_STORE_NAME);
    const request = store.get(HANDLE_STORAGE_KEY);

    const handle = await requestToPromise<FileSystemFileHandle | undefined>(request, () => {
      return new Error("Failed to read file handle");
    }).catch(() => undefined);

    if (!handle) return undefined;

    if (typeof handle.queryPermission === "function") {
      const permission = await handle.queryPermission({ mode: "readwrite" });
      return permission === "granted" ? handle : undefined;
    }
    // In test/mock environments, assume we have permission
    return handle;
  } catch (error) {
    // Ignore errors - just means no persisted handle
    console.warn("Failed to load persisted file handle:", error);
    return undefined;
  }
}
