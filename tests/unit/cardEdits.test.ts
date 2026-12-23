import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, type TemplateResult } from "lit-html";
import { fireEvent } from "@testing-library/dom";
import { CharacterStore } from "@/app/characterStore";
import { Abilities } from "@/components/Abilities";
import { Attacks } from "@/components/Attacks";
import { CyphersBox } from "@/components/CyphersBox";
import { ItemsBox } from "@/components/ItemsBox";
import { SpecialAbilities } from "@/components/SpecialAbilities";
import type { CharacterCollectionKey } from "@/components/helpers/CollectionBehavior";
import type { Character, EditCharacter } from "@/types/character";
import { setupTestContainer } from "./helpers/testSetup.js";
import { createTestCharacter } from "../factories/character.js";

interface CardCase {
  kind: string;
  collection: CharacterCollectionKey;
  section: (character: Character, edit: EditCharacter) => { render: () => TemplateResult };
}

const itemsBox: CardCase["section"] = (c, edit) => new ItemsBox(c, vi.fn(), edit);

const CASES: CardCase[] = [
  { kind: "cypher", collection: "cyphers", section: (c, edit) => new CyphersBox(c, vi.fn(), edit) },
  { kind: "equipment", collection: "equipment", section: itemsBox },
  { kind: "artifact", collection: "artifacts", section: itemsBox },
  { kind: "oddity", collection: "oddities", section: itemsBox },
  { kind: "attack", collection: "attacks", section: (c, edit) => new Attacks(c, vi.fn(), edit) },
  { kind: "ability", collection: "abilities", section: (c, edit) => new Abilities(c, edit) },
  {
    kind: "special-ability",
    collection: "specialAbilities",
    section: (c, edit) => new SpecialAbilities(c, edit),
  },
];

const CARDS = {
  cyphers: ["A", "B", "C"].map((name) => ({ name, level: "1", effect: "" })),
  artifacts: ["A", "B", "C"].map((name) => ({ name, level: "1", effect: "" })),
  equipment: ["A", "B", "C"].map((name) => ({ name, description: "" })),
  oddities: ["A", "B", "C"],
  attacks: ["A", "B", "C"].map((name) => ({ name, damage: 1, modifier: 0, range: "" })),
  abilities: ["A", "B", "C"].map((name) => ({ name, description: "" })),
  specialAbilities: ["A", "B", "C"].map((name) => ({ name, source: "", description: "" })),
};

describe.each(CASES)("Changing $kind cards", ({ kind, collection, section }) => {
  const getContainer = setupTestContainer();
  let store: CharacterStore;
  let original: Character;

  beforeEach(() => {
    original = createTestCharacter(globalThis.structuredClone(CARDS));
    store = new CharacterStore();
    store.show(original);
    render(section(original, (change) => store.edit(change)).render(), getContainer());
  });

  function names(character: Character): string[] {
    return character[collection].map((card) => (typeof card === "string" ? card : card.name));
  }

  function cards(): HTMLElement[] {
    return [...getContainer().querySelectorAll<HTMLElement>(`[data-testid^="${kind}-item"]`)];
  }

  function press(testId: string): void {
    fireEvent.click(document.querySelector(`[data-testid="${testId}"]`) as HTMLElement);
  }

  function saveCardNamed(name: string): void {
    const firstField = document.querySelector(
      '[data-testid="card-edit-modal"] :is(input, textarea)'
    ) as HTMLElement;
    fireEvent.input(firstField, { target: { value: name } });
    press("card-modal-confirm");
  }

  it("adds a card at the end", () => {
    press(`add-${kind}-button`);
    saveCardNamed("New");

    expect(names(store.get())).toEqual(["A", "B", "C", "New"]);
  });

  it("replaces the edited card", () => {
    press(`${kind}-edit-button-1`);
    saveCardNamed("Edited");

    expect(names(store.get())).toEqual(["A", "Edited", "C"]);
  });

  it("removes a deleted card", () => {
    press(`${kind}-delete-button-1`);

    expect(names(store.get())).toEqual(["A", "C"]);
  });

  it("moves a dragged card", () => {
    fireEvent.dragStart(cards()[0]);
    fireEvent.dragOver(cards()[2]);
    fireEvent.drop(cards()[2]);

    expect(names(store.get())).toEqual(["B", "C", "A"]);
  });

  it("keeps the cards as they are when something else is dropped on them", () => {
    fireEvent.drop(cards()[1]);

    expect(store.get()).toBe(original);
  });

  it("leaves the character it started from unchanged", () => {
    press(`${kind}-delete-button-1`);

    expect(names(original)).toEqual(["A", "B", "C"]);
  });
});
