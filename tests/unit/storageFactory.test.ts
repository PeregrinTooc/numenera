import { DEFAULT_START_MS } from "@/services/manualClock";
import { describe, it, expect, vi, afterEach } from "vitest";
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
import { NEW_CHARACTER } from "@/data/mockCharacters";
import { abortWriteTransactions } from "./helpers/abortingTransaction";
import { seedStoredRecord } from "./helpers/seedStoredRecord";

describe("storageFactory", () => {
  describe("loadCharacterState", () => {
    it("migrates a legacy xp-only character to currentXp/totalXp on load", async () => {
      await seedStoredRecord("current", { xp: 12 });

      const result = await loadCharacterState();

      expect(result).not.toBeNull();
      expect(result?.currentXp).toBe(12);
      expect(result?.totalXp).toBe(12);
    });

    it("returns null without sanitizing when nothing is stored", async () => {
      await clearCharacterState();

      const result = await loadCharacterState();

      expect(result).toBeNull();
    });
  });

  describe("a failed write", () => {
    afterEach(() => {
      vi.restoreAllMocks();
    });

    it("is reported as a full storage", async () => {
      await loadCharacterState();
      abortWriteTransactions(new DOMException("full", "QuotaExceededError"));
      vi.spyOn(console, "error").mockImplementation(() => {});
      const received = new Promise<CustomEvent>((resolve) => {
        window.addEventListener(STORAGE_WRITE_FAILED_EVENT, (e) => resolve(e as CustomEvent), {
          once: true,
        });
      });

      await saveCharacterState(NEW_CHARACTER).catch(reportStorageWriteFailure);

      expect((await received).detail).toEqual({ reason: "quota" });
    });
  });

  describe("getVersionHistory", () => {
    it("hands concurrent callers the same ready-to-use manager", async () => {
      const first = getVersionHistory();
      const second = getVersionHistory();

      const [managerA, managerB] = await Promise.all([first, second]);

      expect(managerA).toBe(managerB);
      const saved = await managerB.saveVersion(NEW_CHARACTER, "first save", DEFAULT_START_MS);
      const stored = await managerA.getAllVersions();
      expect(stored.map((version) => version.id)).toContain(saved.id);
    });
  });
});
