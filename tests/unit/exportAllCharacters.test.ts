import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { openCharacter } from "@/app/openCharacter";
import { parseCharacterFile } from "@/storage/characterFile";
import type { CharacterId } from "@/storage/characterId";
import { sharedLayoutStore } from "@/storage/layoutStorage";
import { clearCharacterState, listStoredCharacters } from "@/storage/storageFactory";
import { find, setupApp, storeCharacter, withTier } from "./helpers/appFixture";
import {
  createMockHandle,
  createMockWritable,
  setupDownloadTest,
} from "./helpers/exportManagerFixture";
import { CHARACTER_STORE, seedStoredRecord } from "./helpers/seedStoredRecord";

const FILENAME = "numenera-characters-2026-01-15.numenera";

interface ExportedFile {
  characters: { character: { name: string; tier: number } }[];
}

describe("exporting all characters", () => {
  const app = setupApp();
  let kael: CharacterId;

  beforeEach(async () => {
    const earlier = await listStoredCharacters();
    await storeCharacter("Mira", [1]);
    kael = await storeCharacter("Kael", [2]);
    await openCharacter(app.ctx, kael);
    for (const { id } of earlier) await clearCharacterState(id);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    delete window.showSaveFilePicker;
    find("characters-close")?.click();
  });

  async function exportAll(): Promise<void> {
    find("characters-button")!.click();
    await vi.waitFor(() => expect(find("characters-modal")).not.toBeNull());
    find("export-all-button")!.click();
  }

  async function downloaded(): Promise<{ filename: string; text: string }> {
    const { downloads, contentOf } = setupDownloadTest();
    await exportAll();
    await vi.waitFor(() => expect(downloads).toHaveLength(1));
    return { filename: downloads[0].filename, text: await contentOf(downloads[0]) };
  }

  function namesAndTiers(text: string): string[] {
    const { characters } = JSON.parse(text) as ExportedFile;
    return characters.map(({ character }) => `${character.name} ${character.tier}`);
  }

  it("downloads one file named by the day, with the edit just made", async () => {
    await openCharacter(app.ctx, kael);
    app.ctx.characterStore.edit(withTier(4));

    const { filename, text } = await downloaded();

    expect(filename).toBe(FILENAME);
    expect(namesAndTiers(text)).toEqual(["Kael 4", "Mira 1"]);
    expect(find("characters-modal")).not.toBeNull();
  });

  it("holds per character what a file for one holds", async () => {
    sharedLayoutStore.saveSectionColumns({ cyphers: 1 });
    const single = setupDownloadTest();
    find("export-button")!.click();
    await vi.waitFor(() => expect(single.downloads).toHaveLength(1));
    const { character, layout, sectionColumns, ...header } = JSON.parse(
      await single.contentOf(single.downloads[0])
    ) as Record<string, unknown>;
    vi.restoreAllMocks();

    const { characters, ...headerOfAll } = JSON.parse((await downloaded()).text) as ExportedFile;

    expect(headerOfAll).toEqual(header);
    expect(characters[0]).toEqual({ character, layout, sectionColumns });
  });

  it("can be imported again", async () => {
    const { characters, unreadableCount, warnings } = parseCharacterFile((await downloaded()).text);

    expect(characters.map(({ name }) => name)).toEqual(["Kael", "Mira"]);
    expect(characters[0].portrait).toBe("data:image/png;base64,test");
    expect([unreadableCount, warnings]).toEqual([0, []]);
  });

  it("leaves out a character that cannot be read", async () => {
    await seedStoredRecord(CHARACTER_STORE, "damaged", "{raw");

    expect(namesAndTiers((await downloaded()).text)).toEqual(["Kael 2", "Mira 1"]);
  });

  it("asks where to save when the browser can, and no Quick Export writes there", async () => {
    const write = vi.fn().mockResolvedValue(undefined);
    const handle = createMockHandle(FILENAME);
    vi.mocked(handle.createWritable).mockResolvedValue(createMockWritable(write));
    const picker = vi.fn().mockResolvedValue(handle);
    window.showSaveFilePicker = picker;

    await exportAll();
    await vi.waitFor(() => expect(write).toHaveBeenCalledOnce());

    expect(picker).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ suggestedName: FILENAME })
    );
    expect(namesAndTiers(write.mock.calls[0][0] as string)).toEqual(["Kael 2", "Mira 1"]);
    find("characters-close")!.click();
    await openCharacter(app.ctx, kael);
    await app.ctx.openCharacter?.exportManager.whenReady();
    expect(app.ctx.openCharacter?.exportManager.hasRememberedLocation()).toBe(false);
  });

  it("says nothing when the user cancels, and can be tried again", async () => {
    const alert = vi.spyOn(window, "alert").mockImplementation(() => undefined);
    const picker = vi.fn().mockRejectedValue(new DOMException("", "AbortError"));
    window.showSaveFilePicker = picker;

    await exportAll();
    await vi.waitFor(() => expect(picker).toHaveBeenCalledOnce());
    await vi.waitFor(() => {
      find("export-all-button")!.click();
      expect(picker).toHaveBeenCalledTimes(2);
    });

    expect(alert).not.toHaveBeenCalled();
  });
});
