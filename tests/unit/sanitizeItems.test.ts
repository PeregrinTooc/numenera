import { describe, expect, it } from "vitest";
import { sanitizeCharacter } from "@/utils/characterSanitizer";
import { createCharacterWithItems } from "../factories/character";

function sanitizedWith(overrides: Record<string, unknown>): ReturnType<typeof sanitizeCharacter> {
  return sanitizeCharacter({ ...createCharacterWithItems(), ...overrides });
}

describe("repairing the entries of a character", () => {
  it("fills in what an attack lacks, and says which entry it was", () => {
    const punch = { name: "Punch", damage: 2, range: "Immediate" };
    const kick = { name: "Kick", damage: 3, modifier: 1, range: "Immediate" };

    const { character, warnings } = sanitizedWith({ attacks: [kick, punch] });

    expect(character.attacks).toEqual([kick, { ...punch, modifier: 0 }]);
    expect(warnings).toEqual([expect.stringContaining("attacks[1].modifier")]);
  });

  it("takes a number for the text it stands for, which is no loss worth a warning", () => {
    const cypher = { name: 7, level: 3, effect: "Explodes" };

    const { character, warnings } = sanitizedWith({ cyphers: [cypher] });

    expect(character.cyphers).toEqual([{ name: "7", level: "3", effect: "Explodes" }]);
    expect(warnings).toEqual([]);
  });

  it("leaves out an optional field it cannot use, with a warning", () => {
    const bash = { name: "Bash", description: "Hits hard" };

    const { character, warnings } = sanitizedWith({
      abilities: [{ ...bash, cost: "two", pool: "luck", action: ["1 action"] }],
    });

    expect(character.abilities).toStrictEqual([bash]);
    expect(warnings).toEqual([
      expect.stringContaining("abilities[0].cost"),
      expect.stringContaining("abilities[0].pool"),
      expect.stringContaining("abilities[0].action"),
    ]);
  });

  it("says nothing of an optional field that is not there", () => {
    const { character, warnings } = sanitizedWith({ equipment: [{ name: "Rope" }] });

    expect(character.equipment).toStrictEqual([{ name: "Rope" }]);
    expect(warnings).toEqual([]);
  });

  it("keeps a field it does not know", () => {
    const rope = { name: "Rope", description: "50 feet", weight: 5 };

    expect(sanitizedWith({ equipment: [rope] }).character.equipment).toEqual([rope]);
  });

  it.each([
    ["portrait", { portrait: 123 }],
    ["textFields.notes", { textFields: { background: "", notes: ["Met Mira"] } }],
  ])("warns when the %s cannot be used", (field, overrides) => {
    expect(sanitizedWith(overrides).warnings).toEqual([expect.stringContaining(`'${field}'`)]);
  });
});
