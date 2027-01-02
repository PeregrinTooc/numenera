import { beforeEach, describe, expect, it, vi } from "vitest";
import { STORAGE_WRITE_FAILED_EVENT } from "@/storage/storageWriteFailure";
import { loadLayout, loadSectionColumns } from "@/storage/layoutStorage";
import type { Character } from "@/types/character";
import { DEFAULT_LAYOUT, type Layout } from "@/types/layout";
import { createCharacterWithItems } from "../factories/character";
import { abortWriteTransactions } from "./helpers/abortingTransaction";
import {
  OPEN_CHARACTER_KEY,
  charactersAfterReload,
  find,
  named,
  openList,
  press,
  setupDeletions,
  store,
  tabOn,
  textsOf,
  watchReloads,
} from "./helpers/charactersPage";

const REVERSED_LAYOUT: Layout = [...DEFAULT_LAYOUT].reverse();
const WITH_LAYOUT = { layout: REVERSED_LAYOUT, sectionColumns: { cyphers: 1 } };

/** Answers the file picker; returns it to count how often it opens. */
function offerFile(content: unknown): ReturnType<typeof vi.fn> {
  const text = typeof content === "string" ? content : JSON.stringify(content);
  const picker = vi.fn(async () => [{ getFile: async () => ({ text: async () => text }) }]);
  vi.stubGlobal("showOpenFilePicker", picker);
  return picker;
}

async function appeared(testId: string): Promise<HTMLElement> {
  await vi.waitFor(() => expect(find(testId)).not.toBeNull());
  return find(testId)!;
}

async function tierOf(id: string): Promise<number | undefined> {
  return (await (await tabOn(id)).loadCharacterState())?.tier;
}

describe("importing a character", () => {
  const { alerts, loadPage } = setupDeletions();
  let reload: () => void;

  beforeEach(() => {
    reload = watchReloads();
  });

  async function importFile(content: unknown): Promise<ReturnType<typeof vi.fn>> {
    const picker = offerFile(content);
    await loadPage();
    await openList();
    find("import-button")!.focus();
    find("import-button")!.click();
    return picker;
  }

  const importCharacter = (character: Partial<Character>, more = {}): Promise<unknown> =>
    importFile({ character, ...more });

  const reloaded = (): Promise<void> => vi.waitFor(() => expect(reload).toHaveBeenCalled());

  async function expectNothingImported(): Promise<void> {
    expect(reload).not.toHaveBeenCalled();
    expect(loadLayout()).toEqual(DEFAULT_LAYOUT);
    expect(loadSectionColumns()).toEqual({});
    expect(await charactersAfterReload()).toEqual(["Kael (open)", "Mira"]);
    expect(await tierOf("current")).toBe(named("Kael").tier);
    expect(await tierOf("mira")).toBe(named("Mira").tier);
  }

  it("adds and opens one with a name of its own, without asking", async () => {
    await importCharacter(named("Test Hero"));

    await reloaded();
    expect(alerts).toEqual([]);
    expect(await charactersAfterReload()).toEqual(["Kael", "Mira", "Test Hero (open)"]);
  });

  it("does not ask about characters that have no name in common", async () => {
    await store({ current: named(" "), mira: named("Mira") });
    await importCharacter(named(""));

    await reloaded();
    expect(await charactersAfterReload()).toHaveLength(3);
  });

  describe("asks about a name I have", () => {
    it("with an answer for each character of that name, told apart by what they are", async () => {
      await store({
        current: named("Kael"),
        mira: named("Mira", { tier: 1 }),
        other: named(" MIRA ", { tier: 2 }),
      });
      await importCharacter(named("Mira", { tier: 5 }));

      await appeared("import-choice-modal");

      expect(textsOf("import-choice-modal")[0]).toMatch(/named Mira.*Tier 5/s);
      const answers = textsOf("import-replace").map((text) => text.replace(/\s+/g, " "));
      expect(answers.sort()).toEqual([
        expect.stringMatching(/^Replace MIRA Tier 2/),
        expect.stringMatching(/^Replace Mira Tier 1/),
      ]);
      expect(document.activeElement).toBe(find("import-add-copy"));
    });

    it("and replaces the one that is chosen", async () => {
      await importCharacter(named("Mira", { tier: 5 }));

      (await appeared("import-replace")).click();

      await reloaded();
      expect(await charactersAfterReload()).toEqual(["Kael", "Mira (open)"]);
      expect(await tierOf("mira")).toBe(5);
    });

    it("and replaces the open one", async () => {
      await importCharacter(named("Kael", { tier: 5 }));

      (await appeared("import-replace")).click();

      await reloaded();
      expect(await charactersAfterReload()).toEqual(["Kael (open)", "Mira"]);
      expect(await tierOf("current")).toBe(5);
    });

    it("and leaves it alone when a copy is added", async () => {
      await importCharacter(named("Mira", { tier: 5 }));

      (await appeared("import-add-copy")).click();

      await reloaded();
      const copyId = window.sessionStorage.getItem(OPEN_CHARACTER_KEY)!;
      expect(copyId).not.toBe("mira");
      expect(await charactersAfterReload()).toHaveLength(3);
      expect(await tierOf("mira")).toBe(named("Mira").tier);
      expect(await tierOf(copyId)).toBe(5);
    });

    it("and adds the character when another tab has deleted the chosen one meanwhile", async () => {
      await importCharacter(named("Mira", { tier: 5 }));
      const replace = await appeared("import-replace");
      await store({ current: named("Kael"), "deletion-mark:mira": { name: "Mira" } });

      replace.click();

      await reloaded();
      expect(await charactersAfterReload()).toEqual(["Kael", "Mira (open)"]);
    });

    it.each([
      ["Escape", (): void => press("Escape")],
      ["the backdrop", (): void => find("import-choice-modal-backdrop")!.click()],
      ["its button", (): void => find("import-cancel")!.click()],
    ])("and %s imports nothing and leads back to the list", async (_answer, cancel) => {
      await importCharacter({ ...named("Mira", { tier: 5 }) }, WITH_LAYOUT);
      await appeared("import-choice-modal");

      cancel();

      expect(find("import-choice-modal")).toBeNull();
      await vi.waitFor(() => expect(document.activeElement).toBe(find("import-button")));
      expect(alerts).toEqual([]);
      expect(find("layout-choice-modal")).toBeNull();
      await expectNothingImported();
    });
  });

  it("reloads other tabs that show the replaced character once it is stored", async () => {
    const told: [string, number | undefined][] = [];
    vi.stubGlobal(
      "BroadcastChannel",
      class {
        constructor(private name: string) {}
        async postMessage({ type }: { type: string }): Promise<void> {
          if (type === "character-deleted") told.push([this.name, await tierOf("mira")]);
        }
        close(): void {}
      }
    );
    await importCharacter(named("Mira", { tier: 5 }));

    (await appeared("import-replace")).click();

    await vi.waitFor(() => expect(told).toEqual([["numenera-character-sync:mira", 5]]));
  });

  it.each(["import-replace", "import-add-copy"])(
    "that cannot be stored changes nothing, not even the layout, with %s",
    async (answer) => {
      const failed = vi.fn();
      window.addEventListener(STORAGE_WRITE_FAILED_EVENT, failed, { once: true });
      await importCharacter(named("Mira", { tier: 5 }), WITH_LAYOUT);
      (await appeared(answer)).click();
      const useLayout = await appeared("use-imported-layout");
      abortWriteTransactions(new DOMException("full", "QuotaExceededError"));

      useLayout.click();

      await vi.waitFor(() => expect(failed).toHaveBeenCalledOnce());
      expect(find("characters-modal")).toBeNull();
      await expectNothingImported();
    }
  );

  describe("asks about the file's layout before it stores anything", () => {
    beforeEach(async () => {
      await importCharacter(named("Test Hero"), WITH_LAYOUT);
      await appeared("layout-choice-modal");
      expect((await (await tabOn("current")).loadRawCharacterStates()).size).toBe(2);
      find("keep-current-layout")!.focus();
    });

    it("and uses it", async () => {
      find("use-imported-layout")!.click();

      await reloaded();
      expect(loadLayout()).toEqual(REVERSED_LAYOUT);
      expect(loadSectionColumns()).toEqual({ cyphers: 1 });
    });

    it.each([
      ["with the button", (): void => find("keep-current-layout")!.click()],
      ["with Escape", (): void => press("Escape")],
    ])("and keeps mine %s, importing the character all the same", async (_how, keep) => {
      keep();

      await reloaded();
      expect(loadLayout()).toEqual(DEFAULT_LAYOUT);
      expect(await charactersAfterReload()).toContain("Test Hero (open)");
    });
  });

  it("repairs a damaged entry and says so", async () => {
    const character = createCharacterWithItems({ name: "Test Hero" });
    const { modifier: _modifier, ...damaged } = character.attacks[0];

    await importFile({ character: { ...character, attacks: [damaged] } });

    await reloaded();
    expect(alerts).toEqual([
      "Note about “Test Hero”: Missing field 'attacks[0].modifier' - using default value",
    ]);
    const id = window.sessionStorage.getItem(OPEN_CHARACTER_KEY)!;
    expect((await (await tabOn(id)).loadCharacterState())?.attacks[0].modifier).toBe(0);
  });

  it("explains why a file cannot be read, and the list stays for another try", async () => {
    await importFile({ version: "1.0" });

    await vi.waitFor(() =>
      expect(alerts).toEqual(["Failed to import character: File does not contain character data"])
    );
    expect(textsOf("character-row-name")).toEqual(["Kael", "Mira"]);
    offerFile({ character: named("Test Hero") });
    find("import-button")!.click();
    await reloaded();
  });

  it("asks for one file and stores one character, however often it is clicked", async () => {
    const picker = offerFile({ character: named("Mira", { tier: 5 }) });
    await loadPage();
    await openList();

    find("import-button")!.click();
    find("import-button")!.click();
    const addCopy = await appeared("import-add-copy");
    addCopy.click();
    addCopy.click();

    await reloaded();
    expect(picker).toHaveBeenCalledOnce();
    expect(await charactersAfterReload()).toHaveLength(3);
  });

  it("does nothing when no file is picked", async () => {
    offerFile("");
    vi.stubGlobal("showOpenFilePicker", async () => {
      throw new DOMException("closed", "AbortError");
    });
    await loadPage();
    await openList();

    find("import-button")!.click();

    await new Promise((resolve) => setTimeout(resolve));
    expect(alerts).toEqual([]);
    expect(find("characters-modal")).not.toBeNull();
    await expectNothingImported();
  });
});
