import { render } from "lit-html";
import { screen } from "@testing-library/dom";
import { CyphersBox } from "@/components/CyphersBox";
import { ItemsBox } from "@/components/ItemsBox";
import { t } from "@/i18n/index";
import type { Character } from "@/types/character";
import { createTestCharacter } from "../factories/character.js";
import { setupTestContainer } from "./helpers/testSetup.js";

function shownText(testId: string): string {
  return (screen.getByTestId(testId).textContent ?? "").replace(/\s+/g, " ").trim();
}

describe("Cypher and item sections", () => {
  const getContainer = setupTestContainer();

  function showCyphers(overrides: Partial<Character>): void {
    render(
      new CyphersBox(createTestCharacter(overrides), vi.fn(), vi.fn()).render(),
      getContainer()
    );
  }

  function showItems(overrides: Partial<Character>): void {
    render(new ItemsBox(createTestCharacter(overrides), vi.fn(), vi.fn()).render(), getContainer());
  }

  it("shows each cypher with its level", () => {
    showCyphers({
      cyphers: [
        { name: "Detonation (Cell)", level: "1d6+2", effect: "Explodes" },
        { name: "Stim (Injector)", level: "1d6", effect: "Heals" },
      ],
    });

    expect(screen.getAllByTestId("cypher-item")).toHaveLength(2);
    expect(shownText("cypher-level-Detonation (Cell)")).toBe(`${t("cyphers.level")}: 1d6+2`);
    expect(shownText("cypher-level-Stim (Injector)")).toBe(`${t("cyphers.level")}: 1d6`);
  });

  it("shows an artifact with its level", () => {
    showItems({ artifacts: [{ name: "Lightning Rod", level: "6", effect: "Calls lightning" }] });

    expect(shownText("artifact-name-Lightning Rod")).toBe("Lightning Rod");
    expect(shownText("artifact-level-Lightning Rod")).toBe(`${t("artifacts.level")}: 6`);
  });

  it("shows each oddity as written", () => {
    const oddities = ["A glowing cube that hums", "A piece of metal that's always cold"];
    showItems({ oddities });

    expect(screen.getAllByTestId("oddity-item")).toHaveLength(2);
    for (const oddity of oddities) expect(shownText(`oddity-${oddity}`)).toBe(`🔮 ${oddity}`);
  });
});
