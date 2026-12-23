import { beforeEach, describe, expect, it } from "vitest";
import { fireEvent, screen } from "@testing-library/dom";
import { render } from "lit-html";
import { CharacterStore } from "@/app/characterStore";
import { RecoveryDamageSection } from "@/components/RecoveryDamageSection";
import type { Character } from "@/types/character";
import { setupTestContainer } from "./helpers/testSetup.js";
import { createTestCharacter } from "../factories/character.js";

describe("RecoveryDamageSection", () => {
  const getContainer = setupTestContainer();
  let original: Character;
  let store: CharacterStore;

  function show(): void {
    const section = new RecoveryDamageSection(store.get(), (change) => store.edit(change));
    render(section.render(), getContainer());
  }

  beforeEach(() => {
    original = createTestCharacter({
      recoveryRolls: {
        action: false,
        tenMinutes: false,
        oneHour: true,
        tenHours: false,
        modifier: 2,
      },
      damageTrack: { impairment: "healthy" },
    });
    store = new CharacterStore();
    store.show(original);
    show();
  });

  it("changes only the ticked recovery roll", () => {
    fireEvent.click(screen.getByTestId("recovery-ten-minutes"));

    expect(store.get().recoveryRolls).toEqual({ ...original.recoveryRolls, tenMinutes: true });
  });

  it("changes the recovery modifier", () => {
    fireEvent.click(screen.getByTestId("recovery-modifier-display"));
    fireEvent.input(screen.getByTestId("edit-modal-input"), { target: { value: "5" } });
    fireEvent.click(screen.getByTestId("modal-confirm-button"));

    expect(store.get().recoveryRolls).toEqual({ ...original.recoveryRolls, modifier: 5 });
  });

  it("changes the damage status", () => {
    fireEvent.click(screen.getByTestId("damage-impaired"));

    expect(store.get().damageTrack.impairment).toBe("impaired");
  });

  it("leaves the character it started from unchanged", () => {
    fireEvent.click(screen.getByTestId("recovery-action"));
    fireEvent.click(screen.getByTestId("damage-impaired"));

    expect(original.recoveryRolls.action).toBe(false);
    expect(original.damageTrack.impairment).toBe("healthy");
  });

  it("shows the earlier roll and status when that character is shown again", () => {
    fireEvent.click(screen.getByTestId("recovery-action"));
    fireEvent.click(screen.getByTestId("damage-impaired"));
    show();
    store.show(original);
    show();

    expect(screen.getByTestId<HTMLInputElement>("recovery-action").checked).toBe(false);
    expect(screen.getByTestId<HTMLInputElement>("damage-healthy").checked).toBe(true);
  });
});
