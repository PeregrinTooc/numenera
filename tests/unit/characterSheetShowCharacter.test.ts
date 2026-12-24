import { beforeEach, describe, expect, it, vi } from "vitest";
import { CharacterSheet } from "@/components/CharacterSheet";
import { ManualClock } from "@/services/manualClock";
import { createTestCharacter } from "../factories/character.js";
import { sharedLayoutStore } from "@/storage/layoutStorage";

describe("CharacterSheet showing another character", () => {
  const container = document.createElement("div");
  let sheet: CharacterSheet;

  beforeEach(() => {
    localStorage.clear();
    sheet = new CharacterSheet(
      createTestCharacter({ name: "Kael" }),
      new ManualClock(),
      sharedLayoutStore,
      vi.fn(),
      vi.fn(),
      vi.fn(),
      vi.fn(),
      vi.fn()
    );
    sheet.mount(container);
  });

  it("shows the new character's fields and cards", () => {
    sheet.showCharacter(
      createTestCharacter({
        name: "Aria",
        cyphers: [{ name: "Detonation", level: "4", effect: "Explodes" }],
      })
    );
    sheet.mount(container);

    expect(container.querySelector('[data-testid="character-name"]')?.textContent).toContain(
      "Aria"
    );
    expect(container.querySelector('[data-testid="cypher-item"]')?.textContent).toContain(
      "Detonation"
    );
  });

  it("stays in layout edit mode", () => {
    sheet.toggleLayoutEditMode();

    sheet.showCharacter(createTestCharacter({ name: "Aria" }));
    sheet.mount(container);

    expect(container.querySelector(".layout-edit-mode")).not.toBeNull();
  });
});
