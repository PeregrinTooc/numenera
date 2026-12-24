import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { showContinuingNotice } from "@/app/continuingNotice";
import { openCharacter } from "@/app/openCharacter";
import { t } from "@/i18n/index";
import { AUTO_SAVE_DEBOUNCE_MS } from "@/services/autoSaveService";
import { SQUASH_DELAY_MS } from "@/services/versionHistoryService";
import type { CharacterId } from "@/storage/characterId";
import { saveComparisonViewEnabled } from "@/storage/comparisonViewPreference";
import { CHARACTER_DB_NAME, VERSION_HISTORY_DB_NAME } from "@/storage/storageConstants";
import { loadCharacterState } from "@/storage/storageFactory";
import { abortWriteTransactions } from "./helpers/abortingTransaction";
import {
  connectStoreHold,
  find,
  holdHistory,
  onScreen,
  recordedVersions,
  setupApp,
  storeCharacter,
  storedTier,
  withTier,
} from "./helpers/appFixture";
import { nextTick } from "./helpers/testSetup";

describe("leaving a character for another", () => {
  const app = setupApp();
  let kael: CharacterId;
  let mira: CharacterId;

  beforeEach(async () => {
    kael = await storeCharacter("Kael", [1, 2]);
    mira = await storeCharacter("Mira", [1, 2, 3]);
    await openCharacter(app.ctx, kael);
  });

  async function expectMiraUntouched(): Promise<void> {
    expect(onScreen()).toEqual({ name: "Mira", versions: "Version 3 of 3" });
    expect(await storedTier(mira)).toBe(3);
    expect(await recordedVersions(mira)).toEqual(["Mira 1", "Mira 2", "Mira 3"]);
  }

  async function expectKaelKept(versions: string[]): Promise<void> {
    expect((await loadCharacterState(kael))?.name).toBe("Kael");
    expect(await recordedVersions(kael)).toEqual(versions);
    expect(await storedTier(kael)).toBe(Number(versions.at(-1)?.split(" ")[1]));
  }

  it.each([
    ["not saved yet", 0],
    ["being saved", AUTO_SAVE_DEBOUNCE_MS],
    ["being recorded", SQUASH_DELAY_MS],
  ])("keeps an edit that is %s with the character it was made to", async (_, elapsed) => {
    app.ctx.characterStore.edit(withTier(5));
    app.clock.advance(elapsed);

    await openCharacter(app.ctx, mira);
    app.clock.advance(SQUASH_DELAY_MS);
    await nextTick();

    await expectMiraUntouched();
    await expectKaelKept(["Kael 1", "Kael 2", "Kael 5"]);
  });

  it("keeps an edit made while the other character is being opened", async () => {
    const release = await holdHistory(mira);
    const opened = openCharacter(app.ctx, mira);
    await nextTick();
    app.ctx.characterStore.edit(withTier(6));
    await release();
    await opened;

    await expectMiraUntouched();
    await expectKaelKept(["Kael 1", "Kael 2", "Kael 6"]);
  });

  it("keeps text that is still being typed", async () => {
    const notes = find("character-notes") as HTMLTextAreaElement;
    notes.focus();
    notes.value = "Met Mira";

    await openCharacter(app.ctx, mira);

    expect((await loadCharacterState(kael))?.textFields.notes).toBe("Met Mira");
    expect((await loadCharacterState(mira))?.textFields.notes).toBe("");
    expect((find("character-notes") as HTMLTextAreaElement).value).toBe("");
  });

  it("does not give a portrait still being read to the other character", async () => {
    let finishReading = (): void => undefined;
    const readAsDataURL = FileReader.prototype.readAsDataURL;
    vi.spyOn(FileReader.prototype, "readAsDataURL").mockImplementationOnce(function (
      this: FileReader,
      file
    ) {
      finishReading = () => readAsDataURL.call(this, file);
    });
    const before = (await loadCharacterState(mira))?.portrait;
    const input = find("portrait-file-input") as HTMLInputElement;
    const picture = new File(["picture"], "kael.png", { type: "image/png" });
    Object.defineProperty(input, "files", { value: [picture], configurable: true });
    input.dispatchEvent(new Event("change", { bubbles: true }));

    await openCharacter(app.ctx, mira);
    finishReading();
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(app.ctx.characterStore.get().portrait).toBe(before);
    await expectMiraUntouched();
  });

  it("does not bring the character back when its last version is noticed late", async () => {
    app.ctx.characterStore.edit(withTier(5));
    find("version-nav-backward")!.click();
    await vi.waitFor(() => expect(find("version-warning-banner")).not.toBeNull());
    const versions = await connectStoreHold(`${VERSION_HISTORY_DB_NAME}-${kael}`, "versions");
    // Capturing, so that it runs before the app looks up the new version
    window.addEventListener("version-squashed", versions.hold, { once: true, capture: true });

    await openCharacter(app.ctx, mira);
    await versions.release();
    await nextTick();

    await expectMiraUntouched();
    expect(find("version-warning-banner")).toBeNull();
    await expectKaelKept(["Kael 1", "Kael 2", "Kael 5"]);
  });

  it("does not show the versions of the character left when they load late", async () => {
    const release = await holdHistory(kael);
    const updated = app.ctx.actions.updateVersionNavigator(true);
    await openCharacter(app.ctx, mira);
    await release();
    await updated;

    await expectMiraUntouched();
  });

  it("finishes restoring a version without showing or saving it as the other character", async () => {
    find("version-nav-backward")!.click();
    await vi.waitFor(() => expect(find("version-restore-button")).not.toBeNull());
    const release = await holdHistory(kael);
    find("version-restore-button")!.click();

    await openCharacter(app.ctx, mira);
    await release();

    await vi.waitFor(async () => expect(await storedTier(kael)).toBe(1));
    await expectMiraUntouched();
    await expectKaelKept(["Kael 1", "Kael 2", "Kael 1"]);
  });

  it("leaves an old version, and comes back to the latest one", async () => {
    find("version-nav-backward")!.click();
    await vi.waitFor(() => expect(find("version-warning-banner")).not.toBeNull());

    await openCharacter(app.ctx, mira);
    await expectMiraUntouched();
    expect(find("version-warning-banner")).toBeNull();

    await openCharacter(app.ctx, kael);
    expect(onScreen()).toEqual({ name: "Kael", versions: "Version 2 of 2" });
    await expectKaelKept(["Kael 1", "Kael 2"]);
  });

  it("takes down what was shown about the versions of the character left", async () => {
    saveComparisonViewEnabled(true);
    find("version-nav-backward")!.click();
    expect(find("comparison-view")).not.toBeNull();
    showContinuingNotice(1);

    await openCharacter(app.ctx, mira);
    saveComparisonViewEnabled(false);

    expect(find("comparison-view")).toBeNull();
    expect(find("continuing-notice")).toBeNull();
  });

  describe("when it cannot be saved", () => {
    beforeEach(() => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      abortWriteTransactions(new DOMException("full", "QuotaExceededError"));
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    it.each([
      ["just made", 0],
      ["that auto-save has failed to save", AUTO_SAVE_DEBOUNCE_MS],
    ])("stays on it with an edit %s, and says so", async (_, elapsed) => {
      app.ctx.characterStore.edit(withTier(5));
      app.clock.advance(elapsed);
      await nextTick();

      await expect(openCharacter(app.ctx, mira)).rejects.toThrow("errors.openCharacterNotSaved");

      expect(onScreen().name).toBe("Kael");
      expect(app.ctx.characterStore.get().tier).toBe(5);
      expect(find("save-indicator")?.textContent).toContain(t("autoSave.storageFull"));

      vi.restoreAllMocks();
      await openCharacter(app.ctx, mira);
      await expectMiraUntouched();
      await expectKaelKept(["Kael 1", "Kael 2", "Kael 5"]);
    });

    it("stays on it with a version restored, until that can be saved", async () => {
      vi.restoreAllMocks();
      vi.spyOn(console, "error").mockImplementation(() => {});
      abortWriteTransactions(
        new DOMException("full", "QuotaExceededError"),
        (database) => database === CHARACTER_DB_NAME
      );
      find("version-nav-backward")!.click();
      await vi.waitFor(() => expect(find("version-restore-button")).not.toBeNull());
      find("version-restore-button")!.click();
      await vi.waitFor(() => expect(onScreen().versions).toBe("Version 3 of 3"));
      expect(find("save-indicator")?.textContent).toContain(t("autoSave.storageFull"));

      await expect(openCharacter(app.ctx, mira)).rejects.toThrow("errors.openCharacterNotSaved");

      vi.restoreAllMocks();
      await openCharacter(app.ctx, mira);
      await expectMiraUntouched();
      await expectKaelKept(["Kael 1", "Kael 2", "Kael 1"]);
    });

    it("leaves it when there is nothing to save", async () => {
      await openCharacter(app.ctx, mira);

      expect(onScreen().name).toBe("Mira");
    });
  });
});
