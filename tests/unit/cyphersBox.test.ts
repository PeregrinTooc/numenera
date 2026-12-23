import type { Mock } from "vitest";
import { render } from "lit-html";
import { CyphersBox } from "@/components/CyphersBox";
import { Character } from "@/types/character";
import { screen, fireEvent } from "@testing-library/dom";
import { setupTestContainer } from "./helpers/testSetup.js";

describe("CyphersBox", () => {
  const getContainer = setupTestContainer();
  let container: HTMLElement;
  let mockCharacter: Character;
  let mockOnFieldUpdate: Mock<ConstructorParameters<typeof CyphersBox>[1]>;

  beforeEach(() => {
    container = getContainer();

    mockOnFieldUpdate = vi.fn();

    mockCharacter = {
      name: "Test Character",
      tier: 1,
      type: "Glaive",
      descriptor: "Strong",
      focus: "Combat",
      currentXp: 0,
      totalXp: 0,
      shins: 10,
      armor: 1,
      effort: 1,
      maxCyphers: 2,
      stats: {
        might: { pool: 10, edge: 0, current: 10 },
        speed: { pool: 10, edge: 0, current: 10 },
        intellect: { pool: 10, edge: 0, current: 10 },
      },
      cyphers: [
        { name: "Cypher 1", level: "3", effect: "Effect 1" },
        { name: "Cypher 2", level: "5", effect: "Effect 2" },
      ],
      artifacts: [],
      oddities: [],
      abilities: [],
      equipment: [],
      attacks: [],
      specialAbilities: [],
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
      textFields: {
        background: "",
        notes: "",
      },
    };
  });

  it("should render add button with correct test ID", () => {
    const component = new CyphersBox(mockCharacter, mockOnFieldUpdate, vi.fn());
    render(component.render(), container);

    const addButton = container.querySelector('[data-testid="add-cypher-button"]');
    expect(addButton).toBeTruthy();
  });

  it("should render add button even when no cyphers exist", () => {
    mockCharacter.cyphers = [];
    const component = new CyphersBox(mockCharacter, mockOnFieldUpdate, vi.fn());
    render(component.render(), container);

    const addButton = container.querySelector('[data-testid="add-cypher-button"]');
    expect(addButton).toBeTruthy();
  });

  it("should open modal when add button is clicked", () => {
    const component = new CyphersBox(mockCharacter, mockOnFieldUpdate, vi.fn());
    render(component.render(), container);

    fireEvent.click(screen.getByTestId("add-cypher-button"));

    expect(screen.getByTestId("card-modal-backdrop")).toBeTruthy();
  });
});
