import { beforeEach, describe, expect, it } from "vitest";
import type { AppContext } from "@/app/appContext";
import { createApp } from "@/app/createApp";
import { openCharacter } from "@/app/openCharacter";
import { renderCharacterSheet } from "@/app/renderCharacterSheet";
import { getDefaultLayout, sharedLayoutStore } from "@/storage/layoutStorage";
import type { Layout } from "@/types/layout";
import { createTestCharacter } from "../factories/character.js";

const notesFirst = (): Layout => getDefaultLayout().reverse();

function firstSection(): string | undefined {
  return document.querySelector<HTMLElement>("[data-section-id]")?.dataset.sectionId;
}

function cypherColumns(): string | undefined {
  return document.querySelector<HTMLElement>('[data-testid="section-columns-cyphers"]')?.dataset
    .columns;
}

describe("renderCharacterSheet: the layout of the character shown", () => {
  let ctx: AppContext;

  beforeEach(async () => {
    localStorage.clear();
    document.body.innerHTML = '<div id="app"></div>';
    ctx = createApp();
    await openCharacter(ctx, "kael", createTestCharacter({ name: "Kael" }));
  });

  it("opening a character shows the layout stored by then", async () => {
    sharedLayoutStore.saveLayout(notesFirst());
    sharedLayoutStore.saveSectionColumns({ cyphers: 1 });

    await openCharacter(ctx, "aria", createTestCharacter({ name: "Aria" }));

    expect(firstSection()).toBe("background");
    expect(cypherColumns()).toBe("1");
  });

  it("an edit keeps the layout on screen, whatever has been stored since", async () => {
    sharedLayoutStore.saveLayout(notesFirst());

    await renderCharacterSheet(ctx, createTestCharacter({ name: "Kael the Old" }), true);

    expect(firstSection()).toBe("basicInfo");
  });
});
