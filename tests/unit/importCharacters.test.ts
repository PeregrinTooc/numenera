import { describe, expect, it, vi } from "vitest";
import { clearCharacterState, getVersionHistory } from "@/storage/storageFactory";
import { createTestCharacter } from "../factories/character";
import { MockBroadcastChannel } from "../factories/mockBroadcastChannel";
import {
  find,
  onScreen,
  recordedVersions,
  storeCharacter,
  storedTier,
  withTier,
} from "./helpers/appFixture";
import {
  answer,
  asked,
  fileWith,
  finished,
  named,
  press,
  setupImport,
  startImport,
  stored,
  tapImport,
} from "./helpers/importFixture";

describe("importing a character", () => {
  const app = setupImport();

  it("adds and opens a character whose name is new", async () => {
    await startImport(fileWith(named("Test Hero")));
    await finished();

    expect(onScreen().name).toBe("Test Hero");
    expect(await stored()).toEqual(["Kael 2", "Mira 2", "Test Hero 5"]);
  });

  describe("a name I already have", () => {
    it("asks, whatever the case and the spaces around it, and stores nothing yet", async () => {
      await startImport(fileWith(named(" mira ")));
      await asked();

      expect(find("import-choice-modal")?.textContent).toContain("mira");
      expect(find("import-replace")?.textContent).toContain("Tier 2");
      expect(await stored()).toEqual(["Kael 2", "Mira 2"]);
    });

    it("adds a copy", async () => {
      await startImport(fileWith(named("Mira")));
      await answer("import-add-copy");
      await finished();

      expect(app.ctx.characterStore.get()).toMatchObject({ name: "Mira", tier: 5 });
      expect(await stored()).toEqual(["Kael 2", "Mira 2", "Mira 5"]);
    });

    it("never asks about a character without a name", async () => {
      await storeCharacter(" ");
      await startImport(fileWith(named("")));
      await finished();

      expect(await stored()).toHaveLength(4);
    });

    it("goes back to the list on Escape and imports nothing", async () => {
      await startImport(fileWith(named("Mira")));
      await asked();
      press("Escape");
      await vi.waitFor(() => expect(find("import-choice-modal")).toBeNull());

      expect(document.activeElement).toBe(find("import-button"));
      expect(onScreen().name).toBe("Kael");
      expect(await stored()).toEqual(["Kael 2", "Mira 2"]);
    });
  });

  describe("replacing a character", () => {
    it("keeps its id and its history, and records the import", async () => {
      await startImport(fileWith(named("Mira")));
      await answer("import-replace");
      await finished();

      expect(app.ctx.openCharacter?.id).toBe(app.mira);
      expect(app.ctx.characterStore.get()).toMatchObject({ name: "Mira", tier: 5 });
      expect(await stored()).toEqual(["Kael 2", "Mira 5"]);
      await app.settle();
      expect(await recordedVersions(app.mira)).toEqual(["Mira 1", "Mira 2", "Mira 5"]);
      const versions = await (await getVersionHistory(app.mira)).getAllVersions();
      expect(versions[2].description).toBe("versionHistory.changes.imported");
    });

    it("keeps an edit just made to the open character in its history", async () => {
      app.ctx.characterStore.edit(withTier(4));
      await startImport(fileWith(named("Kael")));
      await answer("import-replace");
      await finished();

      expect(await storedTier(app.kael)).toBe(5);
      await app.settle();
      expect(await recordedVersions(app.kael)).toEqual(["Kael 1", "Kael 2", "Kael 4", "Kael 5"]);
    });

    it("undoes the import as a whole, the portrait included", async () => {
      await startImport(fileWith({ ...named("Kael"), portrait: "data:image/png;,new" }));
      await answer("import-replace");
      await finished();
      const replaced = createTestCharacter({ name: "Kael", tier: 2 });

      const undo = new KeyboardEvent("keydown", { key: "z", ctrlKey: true, bubbles: true });
      document.body.dispatchEvent(undo);

      await vi.waitFor(() => expect(app.ctx.characterStore.get()).toEqual(replaced));
    });

    it("adds it instead when another tab deletes the character before the answer", async () => {
      await startImport(fileWith(named("Kael")));
      await asked();
      await clearCharacterState(app.kael);
      await (await getVersionHistory(app.kael)).clear();
      MockBroadcastChannel.latest().receive({
        type: "character-deleted",
        tabId: "other-tab",
        characterId: app.kael,
        characterName: "Kael",
      });
      await vi.waitFor(() => expect(find("character-deleted-notice")).not.toBeNull());

      await answer("import-replace");
      await finished();

      expect(onScreen().name).toBe("Kael");
      expect(app.ctx.openCharacter?.id).not.toBe(app.kael);
      expect(await stored()).toEqual(["Kael 5", "Mira 2"]);
      await app.settle();
      expect(await recordedVersions(app.kael)).toEqual([]);
    });

    it("returns to the latest version first", async () => {
      find("version-nav-backward")!.click();
      await vi.waitFor(() => expect(find("version-warning-banner")).not.toBeNull());

      await startImport(fileWith(named("Kael")));
      await answer("import-replace");
      await finished();

      expect(find("version-warning-banner")).toBeNull();
      await app.settle();
      expect(await recordedVersions(app.kael)).toEqual(["Kael 1", "Kael 2", "Kael 5"]);
      await vi.waitFor(() => expect(onScreen().versions).toBe("Version 3 of 3"));
    });
  });

  it("shows the import warnings 100 ms after the character is open", async () => {
    await startImport({ ...fileWith(named("Test Hero")), schemaVersion: "0.9.0" });
    await finished();

    app.clock.advance(99);
    expect(app.alert).not.toHaveBeenCalled();
    app.clock.advance(1);
    expect(app.alert).toHaveBeenCalledExactlyOnceWith(expect.stringContaining("0.9.0"));
  });

  it("goes back to the list when no file is picked", async () => {
    window.showOpenFilePicker = vi.fn().mockRejectedValue(new DOMException("", "AbortError"));
    await tapImport();

    expect(find("characters-modal")).not.toBeNull();
    expect(onScreen().name).toBe("Kael");
  });
});
