import { render } from "lit-html";
import { screen } from "@testing-library/dom";
import { Abilities } from "@/components/Abilities";
import { t } from "@/i18n/index";
import type { Ability } from "@/types/character";
import { createTestCharacter } from "../factories/character.js";
import { setupTestContainer } from "./helpers/testSetup.js";

function shownText(testId: string): string {
  return (screen.getByTestId(testId).textContent ?? "").replace(/\s+/g, " ").trim();
}

describe("Abilities section", () => {
  const getContainer = setupTestContainer();

  function showAbilities(abilities: Ability[]): void {
    render(new Abilities(createTestCharacter({ abilities }), vi.fn()).render(), getContainer());
  }

  it("shows an ability's cost, pool, action and description", () => {
    showAbilities([
      { name: "Bash", cost: 1, pool: "might", action: "1 action", description: "Bash attack" },
    ]);

    expect(shownText("ability-name-Bash")).toBe("Bash");
    expect(shownText("ability-cost-bash")).toBe(`${t("abilities.cost")}: 1`);
    expect(shownText("ability-pool-bash")).toBe(t("stats.might"));
    expect(shownText("ability-action-bash")).toBe("1 action");
    expect(shownText("ability-description-0")).toBe("Bash attack");
  });

  it("names the pool in the active language", () => {
    showAbilities([
      { name: "Fleet of Foot", pool: "speed", description: "" },
      { name: "Scan", pool: "intellect", description: "" },
    ]);

    expect(shownText("ability-pool-fleet-of-foot")).toBe(t("stats.speed"));
    expect(shownText("ability-pool-scan")).toBe(t("stats.intellect"));
  });

  it("leaves out the cost, pool and action an ability does not have", () => {
    showAbilities([{ name: "Trained in Intimidation", description: "Trained" }]);

    expect(shownText("ability-name-Trained in Intimidation")).toBe("Trained in Intimidation");
    expect(screen.queryByTestId("ability-cost-trained-in-intimidation")).toBeNull();
    expect(screen.queryByTestId("ability-pool-trained-in-intimidation")).toBeNull();
    expect(screen.queryByTestId("ability-action-trained-in-intimidation")).toBeNull();
  });

  it("says when there are no abilities", () => {
    showAbilities([]);

    expect(shownText("empty-abilities")).toBe(t("abilities.empty"));
  });
});
