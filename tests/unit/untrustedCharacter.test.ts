import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CharacterSheet } from "@/components/CharacterSheet";
import { ManualClock } from "@/services/manualClock";
import { sharedLayoutStore } from "@/storage/layoutStorage";
import type { Character } from "@/types/character";
import { sanitizeCharacter } from "@/utils/characterSanitizer";

type Complete<T> = T extends object ? { [Field in keyof T]-?: Complete<T[Field]> } : T;

/** Every field there is, the optional ones included: one added to the types has to be added here. */
const COMPLETE: Complete<Character> = {
  name: "Kael",
  tier: 3,
  type: "Glaive",
  descriptor: "Strong",
  focus: "Bears a Halo of Fire",
  portrait: "data:image/png;base64,test",
  currentXp: 12,
  totalXp: 13,
  shins: 47,
  armor: 2,
  effort: 3,
  maxCyphers: 4,
  stats: {
    might: { pool: 15, edge: 2, current: 12 },
    speed: { pool: 12, edge: 1, current: 11 },
    intellect: { pool: 10, edge: 1, current: 8 },
  },
  cyphers: [{ name: "Detonation", level: "1d6+2", effect: "Explodes" }],
  artifacts: [{ name: "Lightning Rod", level: "6", effect: "Shoots lightning" }],
  oddities: ["A glowing cube"],
  abilities: [
    { name: "Bash", description: "Hits hard", cost: 1, pool: "might", action: "1 action" },
  ],
  equipment: [{ name: "Broadsword", description: "Heavy" }],
  attacks: [{ name: "Punch", damage: 2, modifier: 1, range: "Immediate", notes: "Quick" }],
  specialAbilities: [{ name: "Phase Sprint", description: "Through walls", source: "Focus" }],
  recoveryRolls: { action: true, tenMinutes: true, oneHour: true, tenHours: true, modifier: 2 },
  damageTrack: { impairment: "impaired" },
  textFields: { background: "Born in a village", notes: "Met Mira" },
};

/** Text that throws when it is put on the page: JSON can hold it, but not turn it into a string. */
const UNPRINTABLE = { toString: 1, valueOf: 1 };

const HOSTILE_VALUES: [string, unknown][] = [
  ["missing", undefined],
  ["null", null],
  ["a number", 5],
  ["not a finite number", Infinity],
  ["a text", "x"],
  ["a boolean", true],
  ["a list", [1]],
  ["an empty object", {}],
  ["an object that cannot be printed", UNPRINTABLE],
];

type Path = string[];

/** The paths of everything inside `value`: sections, lists and items as well as single fields. */
function pathsIn(value: unknown): Path[] {
  if (value === null || typeof value !== "object") return [];
  return Object.entries(value).flatMap(([key, inner]) => [
    [key],
    ...pathsIn(inner).map((path) => [key, ...path]),
  ]);
}

function at(value: unknown, path: Path): unknown {
  return path.reduce((inner, key) => (inner as Record<string, unknown> | undefined)?.[key], value);
}

function withValuesAt(paths: Path[], value: unknown): unknown {
  const character: unknown = globalThis.structuredClone(COMPLETE);
  for (const path of paths) {
    (at(character, path.slice(0, -1)) as Record<string, unknown>)[path.at(-1)!] = value;
  }
  return character;
}

/** "path: type" of everything inside `value`. */
function typesIn(value: unknown): string[] {
  return pathsIn(value).map((path) => {
    const inner = at(value, path);
    const type = Array.isArray(inner) ? "list" : typeof inner;
    return `${path.join(".")}: ${Number.isFinite(inner) || type !== "number" ? type : inner}`;
  });
}

const PATHS = pathsIn(COMPLETE);
const FIELDS = PATHS.filter((path) => typeof at(COMPLETE, path) !== "object");

describe("a character from an untrusted source", () => {
  it("is taken as it is when nothing is wrong with it", () => {
    expect(sanitizeCharacter(COMPLETE)).toEqual({ character: COMPLETE, warnings: [] });
  });

  describe.each(HOSTILE_VALUES)("holding %s", (_, hostile) => {
    it.each(PATHS.map((path) => [path.join("."), path] as const))(
      "in %s has only fields of the right type",
      (_name, path) => {
        const { character } = sanitizeCharacter(withValuesAt([path], hostile));

        // What is optional or in a list may be gone; what is there has the type the app expects
        expect(typesIn(COMPLETE)).toEqual(expect.arrayContaining(typesIn(character)));
      }
    );

    describe("in every field at once", () => {
      const uncaught = vi.fn((event: Event) => event.preventDefault());

      beforeEach(() => {
        localStorage.clear();
        document.body.innerHTML = '<div id="app"></div>';
        uncaught.mockClear();
        window.addEventListener("error", uncaught);
      });

      afterEach(() => {
        window.removeEventListener("error", uncaught);
        window.dispatchEvent(new CustomEvent("character-opened"));
      });

      it("can be shown, and each of its fields and cards opened for editing", () => {
        const { character } = sanitizeCharacter(withValuesAt(FIELDS, hostile));
        const ignore = (): void => undefined;
        const sheet = new CharacterSheet(
          character,
          new ManualClock(),
          sharedLayoutStore,
          ignore,
          ignore,
          ignore
        );
        sheet.mount(document.getElementById("app")!);

        const editable = document.querySelectorAll<HTMLElement>(
          '#app .editable-field, #app [data-testid*="-edit-button-"]'
        );
        expect(editable.length).toBeGreaterThan(20);
        for (const element of editable) {
          element.click();
          expect(document.querySelector('[role="dialog"]')).not.toBeNull();
          window.dispatchEvent(new CustomEvent("character-opened"));
        }
        expect(uncaught).not.toHaveBeenCalled();
      });
    });
  });
});
