import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { openCharacter } from "@/app/openCharacter";
import type { CharacterId } from "@/storage/characterId";
import { clearCharacterState, listStoredCharacters } from "@/storage/storageFactory";
import type { Character } from "@/types/character";
import {
  askToDelete,
  deleteAsAsked,
  find,
  inRow,
  openList,
  setupApp,
  storeCharacter,
  withTier,
} from "./helpers/appFixture";
import { setupDownloadTest } from "./helpers/exportManagerFixture";

describe("exporting while the open character cannot be saved", () => {
  const app = setupApp();
  let files: ReturnType<typeof setupDownloadTest>;
  let kael: CharacterId;
  let mira: CharacterId;

  beforeEach(async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    files = setupDownloadTest();
    const earlier = await listStoredCharacters();
    kael = await storeCharacter("Kael", [1, 2]);
    mira = await storeCharacter("Mira", [1]);
    await openCharacter(app.ctx, kael);
    for (const { id } of earlier) await clearCharacterState(id);

    await openList();
    // Unlike a write, deleting goes through on a full storage
    vi.spyOn(IDBObjectStore.prototype, "put").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    app.ctx.characterStore.edit(withTier(5));
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    find("characters-close")?.click();
    await app.ctx.autoSaveService.flush();
  });

  function exportFromMenu(id: CharacterId): void {
    inRow(id, "character-menu").click();
    inRow(id, "character-export").click();
  }

  /** The only file downloaded, once there is one. */
  async function downloaded(): Promise<unknown> {
    await vi.waitFor(() => expect(files.downloads).toHaveLength(1));
    return JSON.parse(await files.contentOf(files.downloads[0]));
  }

  it("exports another character", async () => {
    exportFromMenu(mira);

    expect(await downloaded()).toMatchObject({ character: { name: "Mira", tier: 1 } });
  });

  it("exports the open one with the edit that cannot be saved", async () => {
    exportFromMenu(kael);

    const file = await downloaded();
    expect(file).toMatchObject({ character: { name: "Kael", tier: 5 } });
    expect(file).not.toHaveProperty("character.id");
  });

  it("exports the latest version of the open one while an old one is on screen", async () => {
    find("version-nav-backward")!.click();
    await vi.waitFor(() => expect(find("version-warning-banner")).not.toBeNull());

    exportFromMenu(kael);

    expect(await downloaded()).toMatchObject({ character: { name: "Kael", tier: 5 } });
  });

  it("exports all of them, the open one with the edit that cannot be saved", async () => {
    app.ctx.characterStore.edit((character) => ({ ...character, name: "Zed" }));

    find("export-all-button")!.click();

    const { characters } = (await downloaded()) as { characters: { character: Character }[] };
    expect(characters.map(({ character }) => `${character.name} ${character.tier}`)).toEqual([
      "Mira 1",
      "Zed 5",
    ]);
    expect(characters[1].character).not.toHaveProperty("id");
  });

  it("exports the edit that cannot be saved before it deletes the open one", async () => {
    askToDelete(kael);
    await deleteAsAsked(kael, "delete-export");

    expect(await downloaded()).toMatchObject({ character: { name: "Kael", tier: 5 } });
  });
});
