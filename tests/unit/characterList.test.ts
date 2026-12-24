import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { openCharacter } from "@/app/openCharacter";
import { FULL_CHARACTER } from "@/data/mockCharacters";
import { t } from "@/i18n/index";
import type { CharacterId } from "@/storage/characterId";
import {
  clearCharacterState,
  listStoredCharacters,
  saveCharacterState,
} from "@/storage/storageFactory";
import { createTestCharacter } from "../factories/character";
import { abortWriteTransactions } from "./helpers/abortingTransaction";
import {
  find,
  holdHistory,
  onScreen,
  setupApp,
  storeCharacter,
  withTier,
} from "./helpers/appFixture";
import { setupDownloadTest, setupExportTest } from "./helpers/exportManagerFixture";
import { CHARACTER_STORE, seedStoredRecord } from "./helpers/seedStoredRecord";

describe("the list of characters", () => {
  const app = setupApp();
  let kael: CharacterId;
  let mira: CharacterId;

  beforeEach(async () => {
    const earlier = await listStoredCharacters();
    mira = await storeCharacter("Mira", [1, 2]);
    kael = await storeCharacter("Kael", [1, 2]);
    await openCharacter(app.ctx, kael);
    for (const { id } of earlier) await clearCharacterState(id);
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    find("characters-close")?.click();
  });

  async function openList(): Promise<void> {
    find("characters-button")!.click();
    await vi.waitFor(() => expect(find("characters-modal")).not.toBeNull());
  }

  function closed(): Promise<void> {
    return vi.waitFor(() => expect(find("characters-modal")).toBeNull());
  }

  function listed(testId = "character-row-name"): (string | undefined)[] {
    const shown = document.querySelectorAll(`[data-testid="${testId}"]`);
    return [...shown].map((element) => element.textContent?.trim());
  }

  function inRow(id: CharacterId, testId: string): HTMLElement {
    return document.querySelector(`[data-character-id="${id}"] [data-testid="${testId}"]`)!;
  }

  function exportFromMenu(id: CharacterId): void {
    inRow(id, "character-menu").click();
    inRow(id, "character-export").click();
  }

  it("shows the stored characters by name, with the edit just made to the open one", async () => {
    app.ctx.characterStore.edit(withTier(5));

    await openList();

    expect(listed()).toEqual(["Kael", "Mira"]);
    expect(listed("character-row-summary")[0]).toContain("Tier 5");
    expect(inRow(kael, "character-open").getAttribute("aria-current")).toBe("true");
  });

  it("leaves out a character that cannot be read", async () => {
    await seedStoredRecord(CHARACTER_STORE, "damaged", "{raw");

    await openList();

    expect(listed()).toEqual(["Kael", "Mira"]);
  });

  it("switches, closes and gives the focus back", async () => {
    await openList();
    inRow(mira, "character-open").click();
    await closed();

    expect(onScreen()).toEqual({ name: "Mira", versions: "Version 2 of 2" });
    expect(document.activeElement).toBe(find("characters-button"));
  });

  it("stays open until the other character is shown", async () => {
    const release = await holdHistory(mira);
    await openList();
    inRow(mira, "character-open").click();
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(find("characters-modal")).not.toBeNull();
    await release();
    await closed();
    expect(onScreen().name).toBe("Mira");
  });

  it("goes back to the open character as it is", async () => {
    find("version-nav-backward")!.click();
    await vi.waitFor(() => expect(find("version-warning-banner")).not.toBeNull());

    await openList();
    inRow(kael, "character-open").click();
    await closed();

    expect(onScreen()).toEqual({ name: "Kael", versions: "Version 1 of 2" });
  });

  it("adds one character for a double tap on New, and counts it", async () => {
    await openList();
    find("new-button")!.click();
    find("new-button")!.click();
    await closed();

    expect(onScreen().name).toBe("");
    expect(await listStoredCharacters()).toHaveLength(3);
    await vi.waitFor(() => {
      expect(find("characters-button")?.textContent?.trim()).toBe("Characters (3)");
    });
  });

  it("adds the example character", async () => {
    await openList();
    find("load-button")!.click();
    await closed();

    expect(onScreen().name).toBe(FULL_CHARACTER.name);
    await openList();
    expect(listed()).toEqual(["Kael", FULL_CHARACTER.name, "Mira"]);
  });

  it("adds a character on an insecure origin, which has no crypto.randomUUID", async () => {
    await openList();
    vi.stubGlobal("crypto", { getRandomValues: crypto.getRandomValues.bind(crypto) });
    find("new-button")!.click();
    await closed();
    vi.unstubAllGlobals();

    expect(await listStoredCharacters()).toHaveLength(3);
  });

  it("closes on a character that cannot be saved, so that the error can be read", async () => {
    await openList();
    vi.spyOn(console, "error").mockImplementation(() => {});
    abortWriteTransactions(new DOMException("full", "QuotaExceededError"));
    app.ctx.characterStore.edit(withTier(5));

    inRow(mira, "character-open").click();
    await closed();

    expect(onScreen().name).toBe("Kael");
    expect(app.ctx.characterStore.get().tier).toBe(5);
    expect(find("save-indicator")?.textContent).toContain(t("autoSave.storageFull"));
  });

  it("offers Import only while the latest version is on screen", async () => {
    await openList();
    expect(find("import-button")).toHaveProperty("disabled", false);
    find("characters-close")!.click();

    find("version-nav-backward")!.click();
    await vi.waitFor(() => expect(find("version-warning-banner")).not.toBeNull());
    await openList();

    expect(find("import-button")).toHaveProperty("disabled", true);
  });

  it("exports a character as it is stored, whatever this tab holds", async () => {
    const { downloads, contentOf } = setupDownloadTest();
    await openList();
    await saveCharacterState(kael, createTestCharacter({ name: "Kael of tab 2", tier: 6 }));

    exportFromMenu(kael);
    await vi.waitFor(() => expect(downloads).toHaveLength(1));

    expect(downloads[0].filename).toBe("kael-of-tab-2.numenera");
    expect(JSON.parse(await contentOf(downloads[0])).character.tier).toBe(6);
    expect(find("characters-modal")).not.toBeNull();
  });

  it("saves the edits of the open character before it exports it", async () => {
    const { downloads, contentOf } = setupDownloadTest();
    await openList();
    app.ctx.characterStore.edit(withTier(4));

    exportFromMenu(kael);
    await vi.waitFor(() => expect(downloads).toHaveLength(1));

    expect(JSON.parse(await contentOf(downloads[0])).character.tier).toBe(4);
  });

  it("remembers the file for the character exported, not for the open one", async () => {
    setupExportTest();
    const quickExport = vi.fn();
    window.addEventListener("export-handle-updated", quickExport);
    await openList();
    exportFromMenu(mira);
    await vi.waitFor(() => expect(quickExport).toHaveBeenCalledOnce());
    window.removeEventListener("export-handle-updated", quickExport);

    expect(app.ctx.openCharacter?.exportManager.hasRememberedLocation()).toBe(false);
    await openCharacter(app.ctx, mira);
    await app.ctx.openCharacter?.exportManager.whenReady();
    expect(app.ctx.openCharacter?.exportManager.hasRememberedLocation()).toBe(true);
  });

  it("says so when a character to export is no longer stored", async () => {
    const alert = vi.spyOn(window, "alert").mockImplementation(() => undefined);
    vi.spyOn(console, "error").mockImplementation(() => {});
    await openList();
    await clearCharacterState(mira);

    exportFromMenu(mira);

    await vi.waitFor(() => expect(alert).toHaveBeenCalledOnce());
  });
});
