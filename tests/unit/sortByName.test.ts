import { describe, expect, it } from "vitest";
import { sortByName } from "@/utils/sortByName";

const names = (...list: string[]): { name: string }[] => list.map((name) => ({ name }));

describe("sortByName", () => {
  it("sorts by name, without regard to case or accents", () => {
    expect(sortByName(names("mira", "Zoe", "Émile", "Kael"))).toEqual(
      names("Émile", "Kael", "mira", "Zoe")
    );
  });

  it("puts characters without a name last", () => {
    expect(sortByName(names("", "Zoe", " ", "Kael"))).toEqual(names("Kael", "Zoe", "", " "));
  });
});
