import { afterEach, describe, expect, it } from "vitest";
import { t } from "@/i18n/index";
import { layoutDiffers, parseCharacterFile } from "@/storage/characterFile";
import { getDefaultLayout, sharedLayoutStore } from "@/storage/layoutStorage";
import { SCHEMA_VERSION } from "@/storage/storageConstants";
import { createTestCharacter } from "../factories/character";

const KAEL = createTestCharacter({ name: "Kael" });
const MIRA = createTestCharacter({ name: "Mira" });

function parse(content: Record<string, unknown>): ReturnType<typeof parseCharacterFile> {
  return parseCharacterFile(JSON.stringify({ schemaVersion: SCHEMA_VERSION, ...content }));
}

describe("a file with several characters", () => {
  it("gives them in the order of the file", () => {
    const { characters, unreadableCount, warnings } = parse({
      characters: [{ character: MIRA }, { character: KAEL }],
    });

    expect(characters).toEqual([MIRA, KAEL]);
    expect(unreadableCount).toBe(0);
    expect(warnings).toEqual([]);
  });

  it("may hold a single one", () => {
    expect(parse({ characters: [{ character: KAEL }] }).characters).toEqual([KAEL]);
  });

  it("leaves out and counts entries that hold no character", () => {
    const { characters, unreadableCount } = parse({
      characters: [null, "Kael", {}, { character: [] }, { character: "Kael" }, { character: MIRA }],
    });

    expect(characters).toEqual([MIRA]);
    expect(unreadableCount).toBe(5);
  });

  it("is refused when no entry holds a character", () => {
    for (const characters of [[], [null], [{ character: 7 }]]) {
      expect(() => parse({ characters })).toThrow("errors.noCharacterData");
    }
  });

  it("repairs the characters as a file for one does", () => {
    const { characters, warnings } = parse({
      characters: [{ character: KAEL }, { character: { ...MIRA, tier: "five" } }],
    });

    expect(characters[1].tier).toBe(1);
    expect(warnings).toHaveLength(1);
  });

  it("warns once about its schema version", () => {
    const { warnings } = parse({
      schemaVersion: "0.9.0",
      characters: [{ character: KAEL }, { character: MIRA }],
    });

    expect(warnings).toHaveLength(1);
  });

  it("brings the layout of the first character that can be read", () => {
    const reversed = getDefaultLayout().reverse();

    const { layout, sectionColumns, warnings } = parse({
      characters: [
        { layout: getDefaultLayout() },
        { character: KAEL, layout: reversed, sectionColumns: { items: 1 } },
        { character: MIRA, layout: "none", sectionColumns: "none" },
      ],
    });

    expect(layout).toEqual(reversed);
    expect(sectionColumns).toEqual({ items: 1 });
    expect(warnings).toEqual([]);
  });

  it("warns about a layout that cannot be used", () => {
    const { layout, warnings } = parse({
      characters: [{ character: KAEL, layout: [{ id: "x" }] }],
    });

    expect(layout).toBeUndefined();
    expect(warnings).toEqual([t("fileOperations.invalidLayout")]);
  });
});

describe("whether an imported layout differs from the current one", () => {
  afterEach(() => localStorage.clear());

  const differs = (content: Record<string, unknown>): boolean =>
    layoutDiffers(sharedLayoutStore, parse({ character: KAEL, ...content }));

  it("differs when the file arranges the sections differently", () => {
    expect(differs({ layout: getDefaultLayout().reverse() })).toBe(true);
  });

  it("does not differ when the file has the current arrangement", () => {
    expect(differs({ layout: getDefaultLayout() })).toBe(false);
  });

  it("differs when only a column choice the file names differs", () => {
    expect(differs({ layout: getDefaultLayout(), sectionColumns: { items: 1 } })).toBe(true);
  });

  it("does not differ when the file's column choices match the current ones", () => {
    sharedLayoutStore.saveSectionColumns({ items: 1 });

    expect(differs({ layout: getDefaultLayout(), sectionColumns: { items: 1, cyphers: 2 } })).toBe(
      false
    );
  });

  it("does not differ when the file has neither a layout nor column choices", () => {
    expect(differs({})).toBe(false);
  });
});
