export const CHARACTER_STORE = { database: "numenera-character-db", store: "characters" };
export const FILE_HANDLE_STORE = { database: "FileHandles", store: "handles" };

/**
 * Writes `value` under `key`, exactly as an app version already in use left it. The names are
 * spelled out here on purpose: a renamed constant must fail the tests, as it would lose data.
 */
export function seedStoredRecord(
  { database, store }: typeof CHARACTER_STORE,
  key: string,
  value: unknown
): Promise<void> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(database, 1);
    open.onupgradeneeded = () => open.result.createObjectStore(store);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const transaction = db.transaction(store, "readwrite");
      transaction.objectStore(store).put(value, key);
      transaction.oncomplete = () => {
        db.close();
        resolve();
      };
      transaction.onerror = () => reject(transaction.error);
    };
  });
}
