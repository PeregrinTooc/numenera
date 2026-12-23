import { describe, expect, it, vi } from "vitest";
import { CharacterStore } from "@/app/characterStore";
import { createTestCharacter } from "../factories/character.js";

describe("CharacterStore", () => {
  const kael = createTestCharacter({ name: "Kael" });

  it("holds the character on screen", () => {
    const store = new CharacterStore();
    store.show(kael);

    expect(store.get()).toBe(kael);
  });

  it("fails loudly when asked for a character before one is shown", () => {
    expect(() => new CharacterStore().get()).toThrow("No character is shown yet");
  });

  it("replaces the character on an edit and tells listeners what it was before", () => {
    const store = new CharacterStore();
    store.show(kael);
    const onEdit = vi.fn();
    store.onEdit(onEdit);

    store.edit((character) => ({ ...character, name: "Aria" }));

    expect(store.get().name).toBe("Aria");
    expect(kael.name).toBe("Kael");
    expect(onEdit).toHaveBeenCalledExactlyOnceWith(kael, store.get());
  });

  it("does not report a character that takes the screen as an edit", () => {
    const store = new CharacterStore();
    const onEdit = vi.fn();
    store.onEdit(onEdit);

    store.show(kael);

    expect(onEdit).not.toHaveBeenCalled();
  });

  it("replays a character from the edit history without reporting an edit", () => {
    const store = new CharacterStore();
    store.show(kael);
    const onEdit = vi.fn();
    const onReplay = vi.fn();
    store.onEdit(onEdit);
    store.onReplay(onReplay);
    const aria = createTestCharacter({ name: "Aria" });

    store.replay(aria);

    expect(store.get()).toBe(aria);
    expect(onReplay).toHaveBeenCalledExactlyOnceWith(aria);
    expect(onEdit).not.toHaveBeenCalled();
  });
});
