import { describe, it, expect, vi } from "vitest";
import { FIRST_CHARACTER_ID } from "@/storage/characterId";
import { ExportManager } from "@/storage/exportManager";
import {
  mockCharacter,
  setupExportTest,
  setupDownloadTest,
  setupExportManager,
} from "./helpers/exportManagerFixture";
import { sharedLayoutStore } from "@/storage/layoutStorage";

describe("ExportManager", () => {
  const ctx = setupExportManager();

  describe("clearRememberedLocation()", () => {
    it("should clear stored file handle", async () => {
      setupExportTest();

      await ctx.exportManager.export(mockCharacter);
      expect(ctx.exportManager.hasRememberedLocation()).toBe(true);

      ctx.exportManager.clearRememberedLocation();

      expect(ctx.exportManager.hasRememberedLocation()).toBe(false);
    });

    it("should dispatch handle-updated event", () => {
      const eventSpy = vi.fn();
      window.addEventListener("export-handle-updated", eventSpy);

      ctx.exportManager.clearRememberedLocation();

      expect(eventSpy).toHaveBeenCalled();
    });

    it("should remove the persisted handle from IndexedDB, not just localStorage", async () => {
      setupExportTest();

      await ctx.exportManager.export(mockCharacter);
      expect(await ctx.hasPersistedHandle()).toBe(true);

      ctx.exportManager.clearRememberedLocation();

      await vi.waitFor(async () => expect(await ctx.hasPersistedHandle()).toBe(false));

      // A fresh manager reloading from IndexedDB should no longer see it.
      const reloaded = new ExportManager(FIRST_CHARACTER_ID, ctx.clock, sharedLayoutStore);
      await reloaded.whenReady();
      expect(reloaded.hasRememberedLocation()).toBe(false);
    });
  });

  it("remembers one location per character", async () => {
    setupExportTest();
    await ctx.exportManager.export(mockCharacter);

    const sameCharacter = new ExportManager(FIRST_CHARACTER_ID, ctx.clock, sharedLayoutStore);
    const otherCharacter = new ExportManager("other", ctx.clock, sharedLayoutStore);
    await Promise.all([sameCharacter.whenReady(), otherCharacter.whenReady()]);

    expect(sameCharacter.hasRememberedLocation()).toBe(true);
    expect(otherCharacter.hasRememberedLocation()).toBe(false);
  });

  describe("Filename Generation", () => {
    it("should generate filename from character name", async () => {
      const { downloads } = setupDownloadTest();

      await ctx.exportManager.export(mockCharacter);

      expect(downloads[0].filename).toBe("glaive-warrior.numenera");
    });

    it("should sanitize special characters in filename", async () => {
      const specialCharacter = { ...mockCharacter };
      specialCharacter.name = "Test@Character #1";

      const { downloads } = setupDownloadTest();

      await ctx.exportManager.export(specialCharacter);

      expect(downloads[0].filename).toBe("testcharacter-1.numenera");
    });

    it("should use .numenera extension", async () => {
      const { downloads } = setupDownloadTest();

      await ctx.exportManager.export(mockCharacter);

      expect(downloads[0].filename).toMatch(/\.numenera$/);
    });
  });
});
