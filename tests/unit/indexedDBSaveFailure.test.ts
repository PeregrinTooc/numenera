import { describe, it, expect, afterEach, vi } from "vitest";
import { ManualClock } from "@/services/manualClock";
import { FIRST_CHARACTER_ID } from "@/storage/characterId";
import { IndexedDBStorageImpl } from "@/storage/indexedDBStorageImpl";
import { createTestCharacter } from "../factories/character";
import { abortWriteTransactions } from "./helpers/abortingTransaction";

describe("IndexedDBStorageImpl write failure", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("rejects a save with the transaction's QuotaExceededError when the write is aborted for size", async () => {
    const storage = new IndexedDBStorageImpl(new ManualClock());
    await storage.init();
    abortWriteTransactions(new DOMException("quota", "QuotaExceededError"));

    await expect(storage.save(FIRST_CHARACTER_ID, createTestCharacter({}))).rejects.toMatchObject({
      name: "QuotaExceededError",
    });
  });
  it("rejects a removal whose transaction aborts after the request has succeeded", async () => {
    const storage = new IndexedDBStorageImpl(new ManualClock());
    await storage.init();
    await storage.save(FIRST_CHARACTER_ID, createTestCharacter({ name: "Kael" }));
    const realDelete = IDBObjectStore.prototype.delete;
    vi.spyOn(IDBObjectStore.prototype, "delete").mockImplementation(function (
      this: IDBObjectStore,
      key
    ) {
      const request = realDelete.call(this, key);
      request.addEventListener("success", () => this.transaction.abort());
      return request;
    });

    await expect(storage.clear(FIRST_CHARACTER_ID)).rejects.toThrow();

    expect(await storage.load(FIRST_CHARACTER_ID)).toMatchObject({ name: "Kael" });
  });
});
