import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CharacterId } from "@/storage/characterId";
import { deleteStoredCharacter } from "@/storage/deleteStoredCharacter";
import { loadPersistedFileHandle, persistFileHandle } from "@/storage/fileHandleStore";
import { lastOpenedCharacters, rememberOpenedCharacter } from "@/storage/lastOpenedCharacter";
import { getVersionHistory, loadCharacterState } from "@/storage/storageFactory";
import { createTestCharacter } from "../factories/character";
import { holdHistory, recordedVersions, storeCharacter } from "./helpers/appFixture";
import { nextTick } from "./helpers/testSetup";

describe("deleting a stored character", () => {
  let kael: CharacterId;
  let mira: CharacterId;

  beforeEach(async () => {
    kael = await storeCharacter("Kael", [1, 2]);
    mira = await storeCharacter("Mira", [1, 2]);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("removes the character and its versions, and nothing of the others", async () => {
    await deleteStoredCharacter(mira);

    expect(await loadCharacterState(mira)).toBeNull();
    expect(await recordedVersions(mira)).toEqual([]);
    expect((await loadCharacterState(kael))?.tier).toBe(2);
    expect(await recordedVersions(kael)).toEqual(["Kael 1", "Kael 2"]);
  });

  it("forgets the file it was exported to", async () => {
    const file = { name: "file.numenera" } as FileSystemFileHandle;
    await persistFileHandle(kael, file);
    await persistFileHandle(mira, file);

    await deleteStoredCharacter(mira);

    await vi.waitFor(async () => expect(await loadPersistedFileHandle(mira)).toBeUndefined());
    expect(await loadPersistedFileHandle(kael)).toEqual(file);
  });

  it("forgets that it was opened last, in this tab and on this device", async () => {
    rememberOpenedCharacter(mira);
    await deleteStoredCharacter(kael);
    expect(lastOpenedCharacters()).toEqual([mira, mira]);

    await deleteStoredCharacter(mira);
    expect(lastOpenedCharacters()).toEqual([]);
  });

  it("refuses to record another version, and to finish recording one", async () => {
    const versions = await getVersionHistory(mira);
    const release = await holdHistory(mira);
    const refused = expect(
      versions.saveVersion(createTestCharacter(), "early", 0)
    ).rejects.toThrow();
    await nextTick();

    const deleted = deleteStoredCharacter(mira);
    await expect(versions.saveVersion(createTestCharacter(), "late", 0)).rejects.toThrow();
    await Promise.all([release(), refused]);
    await deleted;

    expect(await recordedVersions(mira)).toEqual([]);
  });

  it("removes the character also when its versions cannot be reached", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(IDBObjectStore.prototype, "clear").mockImplementation(() => {
      throw new DOMException("broken", "UnknownError");
    });

    await deleteStoredCharacter(mira);

    expect(await loadCharacterState(mira)).toBeNull();
  });

  it("rejects when the character cannot be removed", async () => {
    vi.spyOn(IDBObjectStore.prototype, "delete").mockImplementation(() => {
      throw new DOMException("broken", "UnknownError");
    });

    await expect(deleteStoredCharacter(mira)).rejects.toThrow("broken");
  });
});
