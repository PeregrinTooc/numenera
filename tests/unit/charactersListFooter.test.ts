import { describe, expect, it, vi } from "vitest";
import {
  charactersAfterReload,
  find,
  loadCharactersPage,
  openList,
  setupCharacters,
} from "./helpers/charactersPage";

describe("the footer of the characters list", () => {
  setupCharacters();

  it.each([
    ["new-button", "New character", ["Kael", "Mira", "Unnamed character (open)"]],
    ["load-button", "Add example", ["Kael", "Kael the Wanderer (open)", "Mira"]],
  ])("adds and opens a character with %s, labelled %s", async (button, label, characters) => {
    await loadCharactersPage();
    await openList();
    expect(find(button)!.textContent!.trim()).toBe(label);

    find(button)!.click();

    expect(find("characters-modal")).toBeNull();
    await vi.waitFor(() =>
      expect(window.sessionStorage.getItem("numenera-open-character")).not.toBe("current")
    );
    expect(await charactersAfterReload()).toEqual(characters);
  });
});
