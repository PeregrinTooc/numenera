import { describe, it, expect, vi, beforeEach } from "vitest";
import { render } from "lit-html";
import { CharacterSheet } from "@/components/CharacterSheet";
import { Character } from "@/types/character";
import { setupTestContainer } from "./helpers/testSetup.js";
import { ManualClock } from "@/services/manualClock";
import { sharedLayoutStore } from "@/storage/layoutStorage";

describe("CharacterSheet - Version History Integration", () => {
  const getContainer = setupTestContainer();
  let container: HTMLElement;
  let mockCharacter: Character;
  let characterSheet: CharacterSheet;

  beforeEach(() => {
    // The id matters: components re-render themselves into #app, the same
    // element main.ts renders the sheet into.
    container = getContainer();
    container.id = "app";

    mockCharacter = {
      name: "Test Character",
      descriptor: "Clever",
      type: "Jack",
      focus: "Who Controls Beasts",
      tier: 1,
      effort: 1,
      currentXp: 0,
      totalXp: 0,
      shins: 0,
      armor: 0,
      maxCyphers: 3,
      stats: {
        might: { pool: 10, edge: 0, current: 10 },
        speed: { pool: 10, edge: 0, current: 10 },
        intellect: { pool: 10, edge: 0, current: 10 },
      },
      recoveryRolls: {
        action: false,
        tenMinutes: false,
        oneHour: false,
        tenHours: false,
        modifier: 0,
      },
      damageTrack: {
        impairment: "healthy",
      },
      abilities: [],
      specialAbilities: [],
      attacks: [],
      cyphers: [],
      artifacts: [],
      oddities: [],
      equipment: [],
      textFields: {
        background: "",
        notes: "",
      },
    };

    characterSheet = new CharacterSheet(
      mockCharacter,
      new ManualClock(),
      sharedLayoutStore,
      vi.fn(), // onLoad
      vi.fn(), // onNew
      vi.fn(), // onImport
      vi.fn(), // onExport
      vi.fn(), // edit
      vi.fn(), // onQuickExport
      vi.fn() // onSaveAs
    );
  });

  it("should render successfully", () => {
    characterSheet.mount(container);

    expect(container.querySelector(".parchment-container")).toBeTruthy();
  });

  it("draws the card sections as part of the sheet's own template", () => {
    characterSheet.showCharacter({
      ...mockCharacter,
      cyphers: [{ name: "New Cypher", level: "1d6", effect: "Test effect" }],
    });

    render(characterSheet.render(), container);

    expect(container.querySelector('[data-testid="cypher-item"]')).not.toBeNull();
  });

  it("opens the settings panel from the gear", () => {
    characterSheet.mount(container);

    container.querySelector<HTMLButtonElement>('[data-testid="settings-gear-button"]')?.click();

    expect(container.querySelector('[data-testid="settings-panel"]')).not.toBeNull();
    document.body.click();
  });

  it("keeps the rest of the sheet's DOM when a card changes", () => {
    characterSheet.mount(container);
    const attacksBefore = container.querySelector('[data-testid="attacks-section"]');
    const basicInfoBefore = container.querySelector('[data-testid="basic-info"]');

    characterSheet.showCharacter({
      ...mockCharacter,
      cyphers: [{ name: "New Cypher", level: "1d6", effect: "Test effect" }],
    });
    characterSheet.mount(container);

    expect(container.querySelector('[data-testid="cypher-item"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="attacks-section"]')).toBe(attacksBefore);
    expect(container.querySelector('[data-testid="basic-info"]')).toBe(basicInfoBefore);
  });

  describe("getSectionTemplate", () => {
    it("keeps the recovery section's DOM and ticked state across re-mounts", () => {
      const sheet = new CharacterSheet(
        mockCharacter,
        new ManualClock(),
        sharedLayoutStore,
        vi.fn(),
        vi.fn(),
        vi.fn(),
        vi.fn(),
        vi.fn(),
        vi.fn(),
        vi.fn()
      );
      sheet.mount(container);
      const section = container.querySelector('[data-testid="recovery-damage-section"]');
      const checkbox = container.querySelector(
        '[data-testid="recovery-ten-minutes"]'
      ) as HTMLInputElement;
      checkbox.checked = true;
      checkbox.dispatchEvent(new Event("change", { bubbles: true }));

      sheet.mount(container);

      expect(container.querySelector('[data-testid="recovery-damage-section"]')).toBe(section);
      const after = container.querySelector(
        '[data-testid="recovery-ten-minutes"]'
      ) as HTMLInputElement;
      expect(after.checked).toBe(true);
    });
  });
});
