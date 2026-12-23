import { render } from "lit-html";
import { screen } from "@testing-library/dom";
import { RecoveryDamageSection } from "@/components/RecoveryDamageSection";
import { NEW_CHARACTER } from "@/data/mockCharacters";
import { t } from "@/i18n/index";
import type { Character } from "@/types/character";
import { createTestCharacter } from "../factories/character.js";
import { setupTestContainer } from "./helpers/testSetup.js";

const ROLLS = [
  { testId: "recovery-action", name: "recovery.action", time: "recovery.timeAction" },
  { testId: "recovery-ten-minutes", name: "recovery.tenMinutes", time: "recovery.time10min" },
  { testId: "recovery-one-hour", name: "recovery.oneHour", time: "recovery.time1hour" },
  { testId: "recovery-ten-hours", name: "recovery.tenHours", time: "recovery.time10hours" },
];

const STATUSES = [
  { testId: "damage-healthy", status: "healthy", name: "damage.healthy" },
  { testId: "damage-impaired", status: "impaired", name: "damage.impaired" },
  { testId: "damage-debilitated", status: "debilitated", name: "damage.debilitated" },
] as const;

function normalised(text: string | null | undefined): string {
  return (text ?? "").replace(/\s+/g, " ").trim();
}

function labelOf(testId: string): string {
  return normalised(screen.getByTestId(testId).closest("label")?.textContent);
}

function checkbox(testId: string): HTMLInputElement {
  return screen.getByTestId<HTMLInputElement>(testId);
}

describe("Recovery rolls and damage track", () => {
  const getContainer = setupTestContainer();

  function show(overrides: Partial<Character> = {}): void {
    render(
      new RecoveryDamageSection(createTestCharacter(overrides), vi.fn()).render(),
      getContainer()
    );
  }

  function withRecovery(changes: Partial<Character["recoveryRolls"]>): Partial<Character> {
    return { recoveryRolls: { ...NEW_CHARACTER.recoveryRolls, ...changes } };
  }

  it("titles both sections", () => {
    show();

    expect(screen.getByTestId("recovery-rolls-section").textContent).toContain(t("recovery.title"));
    expect(screen.getByTestId("damage-track-section").textContent).toContain(t("damage.title"));
  });

  it("names each recovery roll with the time it takes", () => {
    show();

    for (const { testId, name, time } of ROLLS) {
      expect(labelOf(testId)).toBe(`${t(name)} (${t(time)})`);
    }
  });

  it.each([2, 0])("shows a recovery modifier of %i after 1d6", (modifier) => {
    show(withRecovery({ modifier }));

    expect(normalised(screen.getByTestId("recovery-modifier-display").textContent)).toBe(
      `1d6 + ${modifier}`
    );
  });

  it("ticks only the recovery rolls already used", () => {
    show(withRecovery({ tenMinutes: true }));

    expect(ROLLS.map(({ testId }) => checkbox(testId).checked)).toEqual([
      false,
      true,
      false,
      false,
    ]);
  });

  it("starts a new character with every recovery roll available", () => {
    render(
      new RecoveryDamageSection(globalThis.structuredClone(NEW_CHARACTER), vi.fn()).render(),
      getContainer()
    );

    expect(ROLLS.some(({ testId }) => checkbox(testId).checked)).toBe(false);
  });

  it("describes what impaired and debilitated mean", () => {
    show();

    expect(labelOf("damage-healthy")).toBe(t("damage.healthy"));
    expect(labelOf("damage-impaired")).toBe(
      `${t("damage.impaired")} (${t("damage.impairedDesc")})`
    );
    expect(labelOf("damage-debilitated")).toBe(
      `${t("damage.debilitated")} (${t("damage.debilitatedDesc")})`
    );
  });

  it.each(STATUSES)("selects only $status when the character is $status", ({ status }) => {
    show({ damageTrack: { impairment: status } });

    expect(STATUSES.filter(({ testId }) => checkbox(testId).checked).map((s) => s.status)).toEqual([
      status,
    ]);
  });
});
