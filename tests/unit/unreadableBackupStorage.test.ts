import { describe, it, expect, vi, beforeEach } from "vitest";
import { LocalStorageImpl } from "@/storage/localStorageImpl";
import { FIRST_CHARACTER_ID } from "@/storage/characterId";
import { STORAGE_KEY } from "@/storage/storageConstants";
import { setupIndexedDBStorage } from "./helpers/indexedDBStorageFixture";

describe("IndexedDBStorageImpl unreadable backup", () => {
  const ctx = setupIndexedDBStorage();

  it("lists nothing when no backup exists", async () => {
    expect(await ctx.storage.listCorruptedBackups()).toEqual([]);
  });

  it("keeps the raw value exactly as given", async () => {
    const raw = { stats: 5, weird: [1, 2] };

    await ctx.storage.saveCorruptedBackup(FIRST_CHARACTER_ID, raw);

    expect(await ctx.storage.listCorruptedBackups()).toEqual([{ id: FIRST_CHARACTER_ID, raw }]);
  });

  it("keeps only the latest backup", async () => {
    await ctx.storage.saveCorruptedBackup(FIRST_CHARACTER_ID, "first");
    await ctx.storage.saveCorruptedBackup(FIRST_CHARACTER_ID, "second");

    expect(await ctx.storage.listCorruptedBackups()).toEqual([
      { id: FIRST_CHARACTER_ID, raw: "second" },
    ]);
  });

  it("removes the backup without touching the stored character", async () => {
    await ctx.storage.saveCorruptedBackup(FIRST_CHARACTER_ID, "raw");
    await ctx.storage.save(FIRST_CHARACTER_ID, { name: "Kept" } as never);

    await ctx.storage.clearCorruptedBackup(FIRST_CHARACTER_ID);

    expect(await ctx.storage.listCorruptedBackups()).toEqual([]);
    expect(await ctx.storage.load(FIRST_CHARACTER_ID)).toEqual({ name: "Kept" });
  });

  it("keeps the backup when the character is cleared", async () => {
    await ctx.storage.saveCorruptedBackup(FIRST_CHARACTER_ID, "raw");

    await ctx.storage.clear(FIRST_CHARACTER_ID);

    expect(await ctx.storage.listCorruptedBackups()).toEqual([
      { id: FIRST_CHARACTER_ID, raw: "raw" },
    ]);
  });
});

describe("LocalStorageImpl unreadable data", () => {
  const storage = new LocalStorageImpl();

  beforeEach(() => {
    localStorage.clear();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("returns invalid JSON text unchanged and does not delete it", async () => {
    localStorage.setItem(STORAGE_KEY, "{not json");

    const loaded = await storage.load(FIRST_CHARACTER_ID);

    expect(loaded).toBe("{not json");
    expect(localStorage.getItem(STORAGE_KEY)).toBe("{not json");
  });

  it("keeps the raw text as backup, latest wins, and can remove it", async () => {
    expect(await storage.listCorruptedBackups()).toEqual([]);

    await storage.saveCorruptedBackup(FIRST_CHARACTER_ID, "{first");
    await storage.saveCorruptedBackup(FIRST_CHARACTER_ID, "{second");
    expect(await storage.listCorruptedBackups()).toEqual([
      { id: FIRST_CHARACTER_ID, raw: "{second" },
    ]);

    await storage.clearCorruptedBackup(FIRST_CHARACTER_ID);
    expect(await storage.listCorruptedBackups()).toEqual([]);
  });

  it("stores a non-string value as JSON", async () => {
    await storage.saveCorruptedBackup(FIRST_CHARACTER_ID, { a: 1 });

    expect(await storage.listCorruptedBackups()).toEqual([
      { id: FIRST_CHARACTER_ID, raw: '{"a":1}' },
    ]);
  });

  it("finds no character, rather than failing, when the browser blocks localStorage", async () => {
    const blocked = vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
      throw new DOMException("denied", "SecurityError");
    });

    const listed = await storage.list();
    blocked.mockRestore();

    expect(listed).toEqual([]);
  });
});
