import { DEFAULT_START_MS } from "@/services/manualClock";
import { describe, it, expect, vi, afterEach } from "vitest";
import { FIRST_CHARACTER_ID } from "@/storage/characterId";
import {
  clearCharacterState,
  getVersionHistory,
  loadCharacterState,
  saveCharacterState,
} from "@/storage/storageFactory";
import {
  reportStorageWriteFailure,
  STORAGE_WRITE_FAILED_EVENT,
} from "@/storage/storageWriteFailure";
import { CHARACTER_DB_NAME } from "@/storage/storageConstants";
import { NEW_CHARACTER } from "@/data/mockCharacters";
import { abortWriteTransactions } from "./helpers/abortingTransaction";

/** Writes `value` as the stored character, exactly as an older app version left it. */
function seedStoredCharacter(value: unknown): Promise<void> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(CHARACTER_DB_NAME, 1);
    open.onupgradeneeded = () => open.result.createObjectStore("characters");
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const transaction = db.transaction("characters", "readwrite");
      transaction.objectStore("characters").put(value, "current");
      transaction.oncomplete = () => {
        db.close();
        resolve();
      };
      transaction.onerror = () => reject(transaction.error);
    };
  });
}

describe("storageFactory", () => {
  describe("loadCharacterState", () => {
    it("migrates a legacy xp-only character to currentXp/totalXp on load", async () => {
      await seedStoredCharacter({ xp: 12 });

      const result = await loadCharacterState(FIRST_CHARACTER_ID);

      expect(result).not.toBeNull();
      expect(result?.currentXp).toBe(12);
      expect(result?.totalXp).toBe(12);
    });

    it("returns null without sanitizing when nothing is stored", async () => {
      await clearCharacterState(FIRST_CHARACTER_ID);

      const result = await loadCharacterState(FIRST_CHARACTER_ID);

      expect(result).toBeNull();
    });
  });

  describe("a failed write", () => {
    afterEach(() => {
      vi.restoreAllMocks();
    });

    it("is reported as a full storage", async () => {
      await loadCharacterState(FIRST_CHARACTER_ID);
      abortWriteTransactions(new DOMException("full", "QuotaExceededError"));
      vi.spyOn(console, "error").mockImplementation(() => {});
      const received = new Promise<CustomEvent>((resolve) => {
        window.addEventListener(STORAGE_WRITE_FAILED_EVENT, (e) => resolve(e as CustomEvent), {
          once: true,
        });
      });

      await saveCharacterState(FIRST_CHARACTER_ID, NEW_CHARACTER).catch(reportStorageWriteFailure);

      expect((await received).detail).toEqual({ reason: "quota" });
    });
  });

  describe("getVersionHistory", () => {
    it("hands concurrent callers the same ready-to-use manager", async () => {
      const first = getVersionHistory(FIRST_CHARACTER_ID);
      const second = getVersionHistory(FIRST_CHARACTER_ID);

      const [managerA, managerB] = await Promise.all([first, second]);

      expect(managerA).toBe(managerB);
      const saved = await managerB.saveVersion(NEW_CHARACTER, "first save", DEFAULT_START_MS);
      const stored = await managerA.getAllVersions();
      expect(stored.map((version) => version.id)).toContain(saved.id);
    });
  });
});
