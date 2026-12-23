import { describe, it, expect, beforeEach } from "vitest";
import { render } from "lit-html";
import { CharacterStore } from "@/app/characterStore";
import { BottomTextFields } from "@/components/BottomTextFields";
import { FULL_CHARACTER } from "@/data/mockCharacters";
import { setupTestContainer } from "./helpers/testSetup";

describe("BottomTextFields", () => {
  const getContainer = setupTestContainer();
  let notes: HTMLTextAreaElement;
  let store: CharacterStore;

  beforeEach(() => {
    store = new CharacterStore();
    store.show(FULL_CHARACTER);
    const fields = new BottomTextFields(FULL_CHARACTER, (change) => store.edit(change));
    render(fields.renderNotes(), getContainer());
    notes = getContainer().querySelector<HTMLTextAreaElement>('[data-testid="character-notes"]')!;
  });

  it("makes a readonly field editable when pressed, before the press focuses it", () => {
    expect(notes.readOnly).toBe(true);

    notes.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true }));

    expect(notes.readOnly).toBe(false);
  });

  it("starts editing when the field takes focus, so leaving it saves and locks it", () => {
    notes.focus();
    expect(notes.readOnly).toBe(false);
    notes.value = "Met a stranger";
    notes.blur();

    expect(store.get().textFields).toEqual({
      ...FULL_CHARACTER.textFields,
      notes: "Met a stranger",
    });
    expect(notes.readOnly).toBe(true);
  });

  it("reports no change when the field is left as it was", () => {
    notes.focus();
    notes.blur();

    expect(store.get()).toBe(FULL_CHARACTER);
    expect(notes.readOnly).toBe(true);
  });
});
