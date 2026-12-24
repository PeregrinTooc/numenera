import { afterAll, beforeAll, expect, it, vi } from "vitest";
import {
  listStoredCharacters,
  loadCharacterState,
  saveCharacterState,
} from "@/storage/storageFactory";
import { createTestCharacter } from "../factories/character";

beforeAll(() => {
  vi.stubGlobal("indexedDB", {
    open: () => {
      throw new DOMException("denied", "SecurityError");
    },
  });
});

afterAll(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

it("keeps the characters in localStorage when the browser denies IndexedDB", async () => {
  await saveCharacterState("kael", createTestCharacter({ name: "Kael" }));

  expect((await loadCharacterState("kael"))?.name).toBe("Kael");
  expect((await listStoredCharacters()).map(({ id }) => id)).toEqual(["kael"]);
});
