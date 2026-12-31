import { describe, expect, it, vi } from "vitest";
import { CharacterSheet } from "@/components/CharacterSheet";
import { ManualClock } from "@/services/manualClock";
import type { Character, EquipmentItem } from "@/types/character";
import { sanitizeCharacter } from "@/utils/characterSanitizer";
import { createCharacterWithItems, createTestCharacter } from "../factories/character";

/** Every field there is, the optional ones included. */
const COMPLETE: Character = createTestCharacter({
  cyphers: [{ name: "Detonation", level: "1d6+2", effect: "Explodes" }],
  artifacts: [{ name: "Lightning Rod", level: "6", effect: "Shoots lightning" }],
  oddities: ["A glowing cube"],
  abilities: [
    { name: "Bash", description: "Hits hard", cost: 1, pool: "might", action: "1 action" },
  ],
  equipment: [{ name: "Broadsword", description: "Heavy" }],
  attacks: [{ name: "Punch", damage: 2, modifier: 1, range: "Immediate", notes: "Quick" }],
  specialAbilities: [{ name: "Phase Sprint", description: "Through walls", source: "Focus" }],
});

function withRope(rope: EquipmentItem & { weight: number }): Character {
  return createTestCharacter({ equipment: [rope] });
}

/** JSON can hold it, but it throws when it is put on the page as text. */
const UNPRINTABLE = { toString: 1, valueOf: 1 };

const UNUSABLE = [undefined, null, NaN, Infinity, -Infinity, true, [1], { a: 1 }, UNPRINTABLE];

type Container = Record<string, unknown>;

/** "attacks[0].damage", as the warnings name it, to the object that holds `damage`, and "damage". */
function locate(character: unknown, field: string): [Container, string] {
  const keys = field.split(/[.[\]]+/);
  const last = keys.pop()!;
  return [keys.reduce((inner, key) => inner[key] as Container, character as Container), last];
}

function sanitizedWith(field: string, value: unknown): { repaired: unknown; warnings: string[] } {
  const input = globalThis.structuredClone(COMPLETE);
  const [container, key] = locate(input, field);
  if (value === undefined) delete container[key];
  else container[key] = value;

  const { character, warnings } = sanitizeCharacter(input);
  const [sanitized] = locate(character, field);
  return { repaired: sanitized[key], warnings };
}

const NUMBERS: [string, number][] = [
  ["tier", 1],
  ["currentXp", 0],
  ["totalXp", 0],
  ["shins", 0],
  ["armor", 0],
  ["effort", 1],
  ["maxCyphers", 2],
  ["stats.might.pool", 10],
  ["stats.might.edge", 0],
  ["stats.might.current", 10],
  ["stats.speed.pool", 10],
  ["stats.speed.edge", 0],
  ["stats.speed.current", 10],
  ["stats.intellect.pool", 10],
  ["stats.intellect.edge", 0],
  ["stats.intellect.current", 10],
  ["recoveryRolls.modifier", 0],
  ["attacks[0].damage", 0],
  ["attacks[0].modifier", 0],
];

const TEXTS = [
  "name",
  "type",
  "descriptor",
  "focus",
  "textFields.background",
  "textFields.notes",
  "cyphers[0].name",
  "cyphers[0].effect",
  "artifacts[0].name",
  "artifacts[0].effect",
  "abilities[0].name",
  "abilities[0].description",
  "equipment[0].name",
  "attacks[0].name",
  "attacks[0].range",
  "specialAbilities[0].name",
  "specialAbilities[0].description",
  "specialAbilities[0].source",
];

/** Text as well, but a number does no harm there. */
const LEVELS = ["cyphers[0].level", "artifacts[0].level"];

const OPTIONAL = [
  "portrait",
  "abilities[0].cost",
  "abilities[0].pool",
  "abilities[0].action",
  "equipment[0].description",
  "attacks[0].notes",
];

function openSheet(character: Character): HTMLElement {
  const container = document.createElement("div");
  document.body.replaceChildren(container);
  const nothing = vi.fn();
  new CharacterSheet(
    character,
    new ManualClock(),
    nothing,
    nothing,
    nothing,
    nothing,
    nothing
  ).mount(container);
  return container;
}

describe("a character without damage", () => {
  it.each([
    ["with every field", COMPLETE],
    ["without the optional ones", createCharacterWithItems({ portrait: undefined })],
    ["with a field the app does not know", withRope({ name: "Rope", weight: 5, description: "" })],
  ])("stays exactly as it is %s", (_, character) => {
    const { character: sanitized, warnings } = sanitizeCharacter(character);

    expect(warnings).toEqual([]);
    expect(sanitized).toEqual(character);
    // The order of an entry's fields counts as well: version history compares them as JSON
    expect(JSON.stringify(sanitized.equipment)).toBe(JSON.stringify(character.equipment));
    expect(JSON.stringify(sanitized.abilities)).toBe(JSON.stringify(character.abilities));
  });
});

describe("a damaged character", () => {
  it.each(NUMBERS)("gets a usable number for %s", (field, fallback) => {
    for (const value of [...UNUSABLE, "5"]) {
      expect(sanitizedWith(field, value)).toEqual({
        repaired: fallback,
        warnings: [expect.stringContaining(`'${field}'`)],
      });
    }
  });

  it.each([...TEXTS, ...LEVELS])("gets an empty text for %s", (field) => {
    for (const value of UNUSABLE) {
      expect(sanitizedWith(field, value)).toEqual({
        repaired: "",
        warnings: [expect.stringContaining(`'${field}'`)],
      });
    }
  });

  it.each(TEXTS)("does not take a number for the text of %s", (field) => {
    expect(sanitizedWith(field, 5)).toEqual({
      repaired: "",
      warnings: [expect.stringContaining(`'${field}'`)],
    });
  });

  it.each(LEVELS)("keeps a number for %s", (field) => {
    expect(sanitizedWith(field, 5)).toEqual({ repaired: 5, warnings: [] });
  });

  it.each(OPTIONAL)("goes without %s when that cannot be used", (field) => {
    for (const value of UNUSABLE.slice(1)) {
      expect(sanitizedWith(field, value)).toEqual({
        repaired: undefined,
        warnings: [expect.stringContaining(`'${field}'`)],
      });
    }
  });

  it.each(OPTIONAL)("may lack %s", (field) => {
    expect(sanitizedWith(field, undefined)).toEqual({ repaired: undefined, warnings: [] });
  });

  it("goes without a pool there is no such stat for", () => {
    expect(sanitizedWith("abilities[0].pool", "luck")).toEqual({
      repaired: undefined,
      warnings: [expect.stringContaining("'abilities[0].pool'")],
    });
  });

  it("loses an entry that is a list, and the warning counts from the original first one", () => {
    const { character, warnings } = sanitizeCharacter({
      ...COMPLETE,
      attacks: [[1], { ...COMPLETE.attacks[0], damage: "5" }],
    });

    expect(character.attacks).toEqual([{ ...COMPLETE.attacks[0], damage: 0 }]);
    expect(warnings).toEqual([
      expect.stringContaining("index 0"),
      expect.stringContaining("'attacks[1].damage'"),
    ]);
  });

  it.each(UNUSABLE.map((value, index) => ({ value, index })))(
    "can be shown, and each entry edited, with every field unusable (#$index)",
    ({ value }) => {
      localStorage.clear();
      const input = globalThis.structuredClone(COMPLETE);
      for (const field of [...NUMBERS.map(([name]) => name), ...TEXTS, ...LEVELS, ...OPTIONAL]) {
        const [container, key] = locate(input, field);
        container[key] = value;
      }

      const sheet = openSheet(sanitizeCharacter(input).character);

      const editButtons = sheet.querySelectorAll<HTMLElement>('[data-testid*="-edit-button-"]');
      expect(editButtons).toHaveLength(7);
      for (const button of editButtons) {
        button.click();
        const editor = document.querySelector('[data-testid="card-edit-modal"]');
        expect(editor, button.dataset.testid).not.toBeNull();
        document.querySelector<HTMLElement>('[data-testid="card-modal-cancel"]')!.click();
      }
    }
  );
});
