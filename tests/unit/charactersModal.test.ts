import { afterEach, describe, expect, it, vi } from "vitest";
import type { CharactersModalConfig } from "@/components/CharactersModal";
import { ModalService, type CharactersDialog } from "@/services/modalService";
import { createTestCharacter } from "../factories/character";
import { find } from "./helpers/appFixture";

const KAEL = { ...createTestCharacter({ name: "Kael", portrait: undefined }), id: "kael" };
const MIRA = {
  ...createTestCharacter({ name: "Mira", portrait: "data:image/png;,m" }),
  id: "mira",
};
const UNNAMED = { ...createTestCharacter({ name: " ", portrait: undefined }), id: "unnamed" };

describe("the Characters dialog", () => {
  let dialog: CharactersDialog;

  function open(overrides: Partial<CharactersModalConfig> = {}): CharactersModalConfig {
    const config: CharactersModalConfig = {
      characters: [KAEL, MIRA, UNNAMED],
      openId: "kael",
      onOpen: vi.fn(),
      onExport: vi.fn(),
      onDelete: vi.fn(),
      onNew: vi.fn(),
      onImport: vi.fn(),
      onAddExample: vi.fn(),
      onExportAll: vi.fn(),
      onClose: vi.fn(),
      ...overrides,
    };
    dialog = ModalService.openCharactersModal(config);
    return config;
  }

  afterEach(() => dialog.close());

  function inRow(id: string, testId: string): HTMLElement | null {
    return document.querySelector(`[data-character-id="${id}"] [data-testid="${testId}"]`);
  }

  function textIn(id: string, testId: string): string | undefined {
    return inRow(id, testId)?.textContent?.trim();
  }

  function press(key: string): void {
    document.activeElement?.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
  }

  function openMenu(id: string): HTMLElement {
    const button = inRow(id, "character-menu")!;
    button.focus();
    button.click();
    return button;
  }

  it("shows the portrait, or else the first letter, or else a question mark", () => {
    open();

    expect(inRow("mira", "character-open")?.querySelector("img")?.src).toBe("data:image/png;,m");
    expect(textIn("kael", "character-row-portrait")).toBe("K");
    expect(textIn("unnamed", "character-row-portrait")).toBe("?");
    expect(textIn("unnamed", "character-row-name")).toBe("Unnamed character");
  });

  it("marks the open character and puts the focus on it", () => {
    open({ openId: "mira" });

    expect(document.querySelectorAll('[aria-current="true"]')).toHaveLength(1);
    expect(textIn("mira", "character-open")).toContain("Open now");
    expect(document.activeElement).toBe(inRow("mira", "character-open"));
  });

  it("takes the focus also when the open character is not listed", () => {
    open({ openId: "not stored" });

    expect(document.activeElement).toBe(find("characters-modal"));
  });

  it("closes on Escape, on the close button and on the backdrop, but not on a click inside", () => {
    const { onClose } = open();

    find("characters-modal")!.click();
    expect(onClose).not.toHaveBeenCalled();

    press("Escape");
    find("characters-close")!.click();
    find("characters-modal-backdrop")!.click();
    expect(onClose).toHaveBeenCalledTimes(3);
  });

  it("offers to export a character in the menu of its row", () => {
    const { onExport } = open();
    expect(find("character-export")).toBeNull();

    openMenu("mira");
    expect(document.querySelectorAll('[data-testid="character-export"]')).toHaveLength(1);
    inRow("mira", "character-export")!.click();

    expect(onExport).toHaveBeenCalledExactlyOnceWith("mira");
    expect(find("character-export")).toBeNull();
    expect(document.activeElement).toBe(inRow("mira", "character-menu"));
  });

  it("offers to delete a character in the menu of its row", () => {
    const { onDelete } = open();

    openMenu("mira");
    inRow("mira", "character-delete")!.click();

    expect(onDelete).toHaveBeenCalledExactlyOnceWith(MIRA);
  });

  it("keeps the focus in the dialog when the row that has it goes away", () => {
    const config = open();
    openMenu("unnamed").click();

    dialog.update({ ...config, characters: [KAEL, MIRA] });

    expect(inRow("unnamed", "character-open")).toBeNull();
    expect(document.activeElement).toBe(inRow("kael", "character-open"));
  });

  it("closes the menu on Escape before the dialog", () => {
    const { onClose } = open();
    const button = openMenu("mira");
    expect(button.getAttribute("aria-expanded")).toBe("true");
    inRow("mira", "character-export")!.focus();

    press("Escape");

    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(button);
    expect(onClose).not.toHaveBeenCalled();
    press("Escape");
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("closes the menu on a second tap on its button", () => {
    open();

    openMenu("mira");
    openMenu("mira");

    expect(find("character-export")).toBeNull();
  });

  it("has one menu open at a time", () => {
    open();

    openMenu("mira");
    openMenu("kael");
    expect(inRow("mira", "character-export")).toBeNull();
    expect(inRow("kael", "character-export")).not.toBeNull();
  });

  it("only closes the menu on a tap elsewhere", () => {
    const { onClose, onOpen, onNew } = open();

    const elsewhere = [
      find("characters-modal-backdrop"),
      inRow("mira", "character-open"),
      find("new-button"),
    ];
    for (const element of elsewhere) {
      openMenu("mira");
      element!.click();
      expect(find("character-export")).toBeNull();
    }

    for (const action of [onClose, onOpen, onNew]) expect(action).not.toHaveBeenCalled();
  });

  it("keeps Tab inside", () => {
    open();
    find("export-all-button")!.focus();

    press("Tab");

    expect(document.activeElement).toBe(find("characters-close"));
  });

  it("says whose menu a button opens", () => {
    open();

    expect(inRow("mira", "character-menu")?.getAttribute("aria-label")).toBe("More for Mira");
    expect(inRow("unnamed", "character-menu")?.getAttribute("aria-label")).toBe(
      "More for Unnamed character"
    );
  });
});
