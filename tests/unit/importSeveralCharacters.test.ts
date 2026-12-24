import { describe, expect, it, vi, beforeEach } from "vitest";
import { openCharacter } from "@/app/openCharacter";
import { t } from "@/i18n/index";
import { CHARACTER_DB_NAME } from "@/storage/storageConstants";
import type { Character } from "@/types/character";
import { abortWriteTransactions } from "./helpers/abortingTransaction";
import { find, onScreen, recordedVersions, storedTier, withTier } from "./helpers/appFixture";
import {
  answer,
  asked,
  fileWith,
  fileWithAll,
  finished,
  named,
  press,
  setupImport,
  startImport,
  stored,
} from "./helpers/importFixture";

describe("importing a file as a whole", () => {
  const app = setupImport();

  describe("a file with several characters", () => {
    it("adds them all and opens the first", async () => {
      await startImport(fileWithAll(named("Zed"), named("Ann"), named("Ben")));
      await finished();

      expect(onScreen().name).toBe("Zed");
      expect(await stored()).toEqual(["Ann 5", "Ben 5", "Kael 2", "Mira 2", "Zed 5"]);
    });

    it("asks about every known name before it writes anything", async () => {
      await startImport(fileWithAll(named("Mira"), named("Zed"), named("Kael")));
      await answer("import-replace");
      await vi.waitFor(() =>
        expect(find("import-choice-modal")?.textContent).toContain("Replace Kael")
      );
      expect(await stored()).toEqual(["Kael 2", "Mira 2"]);

      press("Escape");
      await vi.waitFor(() => expect(find("import-choice-modal")).toBeNull());

      expect(onScreen().name).toBe("Kael");
      expect(await stored()).toEqual(["Kael 2", "Mira 2"]);
    });

    it("records an import in the history of each character it replaces", async () => {
      await startImport(fileWithAll(named("Mira"), named("Zed"), named("Kael")));
      await answer("import-replace");
      await answer("import-replace");
      await finished();

      expect(onScreen().name).toBe("Mira");
      await app.settle();
      expect(await stored()).toEqual(["Kael 5", "Mira 5", "Zed 5"]);
      expect(await recordedVersions(app.kael)).toEqual(["Kael 1", "Kael 2", "Kael 5"]);
      expect(await recordedVersions(app.mira)).toEqual(["Mira 1", "Mira 2", "Mira 5"]);
    });

    it("adds both of two characters with the same name", async () => {
      await startImport(fileWithAll(named("Zed", 3), named("Zed", 4)));
      await finished();

      expect(await stored()).toEqual(["Kael 2", "Mira 2", "Zed 3", "Zed 4"]);
    });

    it("replaces a character with one of two with its name, and adds the other", async () => {
      await startImport(fileWithAll(named("Mira", 3), named("Mira", 4)));
      await answer("import-replace");
      await finished();

      expect(app.ctx.openCharacter?.id).toBe(app.mira);
      expect(await stored()).toEqual(["Kael 2", "Mira 3", "Mira 4"]);
    });

    it("says once what it had to leave out and to adjust", async () => {
      const file = fileWithAll(
        { ...named("Zed"), tier: "x" } as unknown as Character,
        named("Ann")
      );
      (file.characters as unknown[]).push("garbled");
      await startImport(file);
      await finished();
      app.clock.advance(100);

      expect(app.alert).toHaveBeenCalledOnce();
      expect(app.alert.mock.calls[0][0]).toContain("1 character in the file could not be read");
      expect(app.alert.mock.calls[0][0]).toContain("Field 'tier'");
      expect(await stored()).toEqual(["Ann 5", "Kael 2", "Mira 2", "Zed 1"]);
    });
  });

  it("writes nothing and says why when the file is unusable", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    await startImport(fileWithAll());

    await vi.waitFor(() => expect(app.alert).toHaveBeenCalledOnce());
    expect(app.alert.mock.calls[0][0]).toContain("File does not contain character data");
    expect(find("characters-modal")).not.toBeNull();
    expect(await stored()).toEqual(["Kael 2", "Mira 2"]);
  });

  describe("when the storage is full", () => {
    beforeEach(() => {
      vi.spyOn(console, "error").mockImplementation(() => undefined);
    });

    const fillStorage = (): void =>
      abortWriteTransactions(new DOMException("full", "QuotaExceededError"));

    it("names the characters that could not be added and stays where it was", async () => {
      await startImport(fileWithAll(named("Zed"), named(""), named("Mira")));
      await asked();
      fillStorage();
      find("import-add-copy")!.click();
      await finished();
      app.clock.advance(100);

      expect(app.alert).toHaveBeenCalledOnce();
      expect(app.alert.mock.calls[0][0]).toContain("Zed, Unnamed character, Mira");
      expect(onScreen().name).toBe("Kael");
    });

    it("names the character that could not be replaced", async () => {
      await startImport(fileWith(named("Mira")));
      await asked();
      fillStorage();
      find("import-replace")!.click();
      await finished();
      app.clock.advance(100);

      expect(app.alert.mock.calls[0][0]).toContain("Mira");
      expect(find("save-indicator")?.textContent).toContain(t("autoSave.storageFull"));
      expect(await storedTier(app.mira)).toBe(2);
    });

    it("goes back to the stored character after a failed replacement, for good", async () => {
      await startImport(fileWith(named("Mira")));
      await asked();
      abortWriteTransactions(
        new DOMException("full", "QuotaExceededError"),
        (database) => database === CHARACTER_DB_NAME
      );
      find("import-replace")!.click();
      await finished();

      expect(app.ctx.characterStore.get()).toMatchObject({ name: "Mira", tier: 2 });
      vi.restoreAllMocks();
      await openCharacter(app.ctx, app.kael);
      await app.settle();
      expect(await stored()).toEqual(["Kael 2", "Mira 2"]);
      expect(await recordedVersions(app.mira)).toEqual(["Mira 1", "Mira 2"]);
    });

    it("does not start when the open character cannot be saved", async () => {
      fillStorage();
      app.ctx.characterStore.edit(withTier(4));
      await startImport(fileWith(named("Zed")));

      await vi.waitFor(() => expect(app.alert).toHaveBeenCalledOnce());
      expect(app.alert.mock.calls[0][0]).toContain(t("errors.openCharacterNotSaved"));
      expect(app.ctx.characterStore.get().tier).toBe(4);
    });
  });
});
