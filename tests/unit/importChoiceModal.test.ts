import { afterEach, describe, expect, it } from "vitest";
import { ModalService, type ImportAnswer } from "@/services/modalService";
import { createTestCharacter } from "../factories/character";
import { find } from "./helpers/appFixture";

const TOUGH = { ...createTestCharacter({ name: "Mira", descriptor: "Tough" }), id: "tough" };
const CLEVER = { ...createTestCharacter({ name: "Mira", descriptor: "Clever" }), id: "clever" };

describe("the question about an imported name that exists", () => {
  afterEach(() => find("import-choice-modal-backdrop")?.click());

  function ask(): Promise<ImportAnswer | null> {
    const imported = createTestCharacter({ name: "Mira", descriptor: "Swift", tier: 6 });
    return ModalService.askHowToImport(imported, [TOUGH, CLEVER]);
  }

  function replaceButtons(): HTMLElement[] {
    return [...document.querySelectorAll<HTMLElement>('[data-testid="import-replace"]')];
  }

  function press(key: string): void {
    document.activeElement?.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
  }

  it("offers each character with the name, told apart by what they are", async () => {
    const answer = ask();

    const labels = replaceButtons().map((button) => button.textContent?.replace(/\s+/g, " "));
    expect(labels[0]).toContain("Replace Mira Tier 1 Tough Glaive who Battles");
    expect(labels[1]).toContain("Replace Mira Tier 1 Clever Glaive who Battles");
    expect(replaceButtons().map((button) => button.dataset.characterId)).toEqual([
      "tough",
      "clever",
    ]);

    replaceButtons()[1].click();
    expect(await answer).toEqual({ replaces: "clever" });
    expect(find("import-choice-modal")).toBeNull();
  });

  it("says what the file holds", () => {
    void ask();

    expect(find("import-choice-modal")?.textContent).toContain("Tier 6 Swift Glaive who Battles");
  });

  it("puts the focus on the answer that changes nothing I have", async () => {
    const answer = ask();
    expect(document.activeElement).toBe(find("import-add-copy"));

    find("import-add-copy")!.click();

    expect(await answer).toEqual({ replaces: null });
  });

  it("cancels on Escape, on the backdrop and on the button that phones need", async () => {
    const byEscape = ask();
    press("Escape");
    expect(await byEscape).toBeNull();

    const byBackdrop = ask();
    find("import-choice-modal-backdrop")!.click();
    expect(await byBackdrop).toBeNull();

    const byButton = ask();
    find("import-cancel")!.click();
    expect(await byButton).toBeNull();
  });

  it("keeps Tab inside", () => {
    void ask();
    find("import-cancel")!.focus();

    press("Tab");

    expect(document.activeElement).toBe(replaceButtons()[0]);
  });
});
