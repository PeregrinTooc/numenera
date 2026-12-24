import { CHARACTER_DB_NAME } from "@/storage/storageConstants";

/** Writes `value` into the character store under `key`, exactly as an older app version left it. */
export function seedStoredRecord(key: string, value: unknown): Promise<void> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(CHARACTER_DB_NAME, 1);
    open.onupgradeneeded = () => open.result.createObjectStore("characters");
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const transaction = db.transaction("characters", "readwrite");
      transaction.objectStore("characters").put(value, key);
      transaction.oncomplete = () => {
        db.close();
        resolve();
      };
      transaction.onerror = () => reject(transaction.error);
    };
  });
}
