import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CharacterId } from "@/storage/characterId";
import { characterWriter } from "@/storage/characterWriter";
import { loadCharacterState } from "@/storage/storageFactory";
import { createTestCharacter } from "../factories/character";
import { storedTier } from "./helpers/appFixture";

describe("CharacterWriter", () => {
  let kael: CharacterId;

  beforeEach(async () => {
    kael = crypto.randomUUID();
    await save(1);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  function save(tier: number): Promise<void> {
    return characterWriter(kael).save(createTestCharacter({ name: "Kael", tier }));
  }

  function refuseRemoval(): void {
    vi.spyOn(IDBObjectStore.prototype, "delete").mockImplementation(() => {
      throw new DOMException("broken", "UnknownError");
    });
  }

  it("deletes also what was being saved, and drops saves that come later", async () => {
    const writer = characterWriter(kael);
    const earlier = save(2);
    const deleted = writer.delete();
    const during = save(3);
    await Promise.all([earlier, deleted, during]);
    expect(await loadCharacterState(kael)).toBeNull();

    await writer.save(createTestCharacter({ tier: 4 }));
    expect(await loadCharacterState(kael)).toBeNull();
  });

  it("makes the saves that came during a deletion that fails", async () => {
    refuseRemoval();
    const deleted = characterWriter(kael).delete();
    const during = save(3);

    await expect(deleted).rejects.toThrow("broken");
    await during;

    expect(await storedTier(kael)).toBe(3);
  });

  it("saves a character that is stored under the id again after a deletion", async () => {
    await characterWriter(kael).delete();

    await save(5);

    expect(await storedTier(kael)).toBe(5);
  });
});
