/** Shared plumbing for the IndexedDB-backed stores. */

/**
 * Open a database. `onUpgrade` creates the object stores; `openFailure` maps the browser's
 * error to whatever the caller rejects with.
 */
export function openDatabase(
  name: string,
  version: number,
  onUpgrade: (db: IDBDatabase) => void,
  openFailure: (cause: DOMException | null) => unknown
): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(name, version);

    request.onerror = () => reject(openFailure(request.error));
    request.onsuccess = () => resolve(request.result);
    request.onupgradeneeded = () => onUpgrade(request.result);
  });
}

/** Resolve with the request's result; reject with `failure()` if it errors. */
export function requestToPromise<T>(request: IDBRequest<T>, failure: () => Error): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(failure());
  });
}

/**
 * Settle when the transaction itself finishes, not when its requests do: a write that
 * exceeds the storage quota succeeds as a request and only aborts the transaction at
 * commit. Rejects with the transaction's error (the real cause), else `fallback()`.
 */
export function transactionDone(
  transaction: IDBTransaction,
  fallback: () => Error = () => new Error("IndexedDB transaction aborted")
): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error ?? fallback());
  });
}

/**
 * A connection that is opened again on its next use after the browser has closed it,
 * as iOS does to a page in the background.
 */
export class DatabaseConnection {
  private database: Promise<IDBDatabase> | null = null;

  constructor(private readonly open: () => Promise<IDBDatabase>) {}

  get(): Promise<IDBDatabase> {
    this.database ??= this.connect();
    return this.database;
  }

  async close(): Promise<void> {
    const database = this.database;
    this.database = null;
    (await database)?.close();
  }

  private async connect(): Promise<IDBDatabase> {
    const forget = (): void => {
      this.database = null;
    };
    try {
      const database = await this.open();
      database.onclose = forget;
      return database;
    } catch (error) {
      forget();
      throw error;
    }
  }
}

/** The database behind `connection`; rejects with `notInitialized` when the store has not been opened. */
export async function requireDatabase(
  connection: DatabaseConnection | null,
  notInitialized: string
): Promise<IDBDatabase> {
  if (!connection) {
    throw new Error(notInitialized);
  }
  return connection.get();
}

/** Run one request in its own transaction and resolve with its result. */
export function runRequest<T>(
  db: IDBDatabase,
  storeName: string,
  mode: IDBTransactionMode,
  makeRequest: (store: IDBObjectStore) => IDBRequest<T>,
  failure: () => Error
): Promise<T> {
  const store = db.transaction([storeName], mode).objectStore(storeName);
  return requestToPromise(makeRequest(store), failure);
}
