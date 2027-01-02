import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadLayout } from "@/storage/layoutStorage";
import { STORAGE_WRITE_FAILED_EVENT } from "@/storage/storageWriteFailure";
import { DEFAULT_LAYOUT, type Layout } from "@/types/layout";
import { abortWriteTransactions } from "./helpers/abortingTransaction";
import {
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

/** Answers the file picker with a file that has these entries. */
function offerFileWith(characters: unknown[], more = {}): void {
  const text = JSON.stringify({ characters, ...more });
  vi.stubGlobal("showOpenFilePicker", async () => [
    { getFile: async () => ({ text: async () => text }) },
  ]);
}

async function tierOf(id: string): Promise<number | undefined> {
  return (await (await tabOn(id)).loadCharacterState())?.tier;
}

describe("importing a file with several characters", () => {
  const { alerts, loadPage } = setupDeletions();
  let reload: () => void;

  beforeEach(() => {
    reload = watchReloads();
  });

  async function importEntries(entries: unknown[], more = {}): Promise<void> {
    offerFileWith(entries, more);
    await loadPage();
    await openList();
    find("import-button")!.focus();
    find("import-button")!.click();
  }

  async function expectNothingImported(): Promise<void> {
    expect(reload).not.toHaveBeenCalled();
    expect(loadLayout()).toEqual(DEFAULT_LAYOUT);
    expect(await charactersAfterReload()).toEqual(["Kael (open)", "Mira"]);
    expect(await tierOf("current")).toBe(named("Kael").tier);
    expect(await tierOf("mira")).toBe(named("Mira").tier);
  }

  const reloaded = (): Promise<void> => vi.waitFor(() => expect(reload).toHaveBeenCalled());

  /** Waits for the question that says this, and returns it without its line breaks. */
  async function question(progress: string): Promise<string> {
    const text = (): string => find("import-choice-modal")!.textContent!.replace(/\s+/g, " ");
    await vi.waitFor(() => expect(text()).toContain(progress));
    return text();
  }

  it("adds all of them without asking, and the open character stays open", async () => {
    await importEntries([{ character: named("Test Hero") }, { character: named("Zed") }]);

    await reloaded();
    expect(alerts).toEqual([]);
    expect(await charactersAfterReload()).toEqual(["Kael (open)", "Mira", "Test Hero", "Zed"]);
  });

  describe("shows the list when the page has reloaded", () => {
    /** What the app does when it starts. */
    async function restart(): Promise<void> {
      document.body.innerHTML = "";
      await loadPage();
      (await import("@/characters/importCharacter")).showListAfterImport();
    }

    it("once, with the new ones in it", async () => {
      await importEntries([{ character: named("Test Hero") }, { character: named("Zed") }]);
      await reloaded();

      await restart();

      await vi.waitFor(() =>
        expect(textsOf("character-row-name")).toEqual(["Kael", "Mira", "Test Hero", "Zed"])
      );
      const askedAgain = vi.fn();
      window.addEventListener("characters-requested", askedAgain, { once: true });
      await restart();
      expect(askedAgain).not.toHaveBeenCalled();
    });

    it("but not after a file for a single character, which is open then", async () => {
      vi.stubGlobal("showOpenFilePicker", async () => [
        {
          getFile: async () => ({
            text: async () => JSON.stringify({ character: named("Test Hero") }),
          }),
        },
      ]);
      await loadPage();
      await openList();
      find("import-button")!.click();
      await reloaded();
      const asked = vi.fn();
      window.addEventListener("characters-requested", asked, { once: true });

      await restart();

      expect(asked).not.toHaveBeenCalled();
    });
  });

  describe("asks only about names I have", () => {
    it("one after another, saying how many there are", async () => {
      await importEntries([
        { character: named("Mira", { tier: 5 }) },
        { character: named("Test Hero") },
        { character: named("Kael", { tier: 6 }) },
      ]);

      expect(await question("1 of 2")).toMatch(/named Mira.*Tier 5/);
      expect(document.activeElement).toBe(find("import-add-copy"));
      find("import-add-copy")!.click();
      expect(await question("2 of 2")).toMatch(/named Kael.*Tier 6/);
      expect(document.activeElement).toBe(find("import-add-copy"));
      expect(reload).not.toHaveBeenCalled();
      find("import-add-copy")!.click();

      await reloaded();
      expect(await charactersAfterReload()).toHaveLength(5);
    });

    it("and does not count when it is the only one", async () => {
      await importEntries([{ character: named("Mira") }, { character: named("Test Hero") }]);

      expect(await question("named Mira")).not.toContain("1 of 1");
    });

    it("and a double click answers only the first of two", async () => {
      await importEntries([{ character: named("Kael") }, { character: named("Mira") }]);
      await question("1 of 2");
      find("import-add-copy")!.click();
      await question("2 of 2");

      find("import-replace")!.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 2 }));

      expect(await question("2 of 2")).toContain("named Mira");
    });

    it("and offers a character that is already replaced no second time", async () => {
      await store({ current: named("Kael"), mira: named("Mira"), other: named("Mira") });
      await importEntries([2, 3, 4].map((tier) => ({ character: named("Mira", { tier }) })));

      await question("1 of 3");
      expect(textsOf("import-replace")).toHaveLength(2);
      find("import-replace")!.click();
      await question("2 of 3");
      expect(textsOf("import-replace")).toHaveLength(1);
      find("import-replace")!.click();
      await question("3 of 3");
      expect(textsOf("import-replace")).toEqual([]);
      find("import-add-copy")!.click();

      await reloaded();
      expect(await charactersAfterReload()).toHaveLength(4);
      expect([await tierOf("mira"), await tierOf("other")].sort()).toEqual([2, 3]);
    });

    it("and replaces one, adds a copy of another and those with names of their own", async () => {
      await importEntries([
        { character: named("Kael", { tier: 5 }) },
        { character: named("Mira", { tier: 6 }) },
        { character: named("Test Hero") },
      ]);

      await question("1 of 2");
      find("import-replace")!.click();
      await question("2 of 2");
      find("import-add-copy")!.click();

      await reloaded();
      expect(await charactersAfterReload()).toEqual(["Kael (open)", "Mira", "Mira", "Test Hero"]);
      expect(await tierOf("current")).toBe(5);
      expect(await tierOf("mira")).toBe(named("Mira").tier);
    });

    it.each([
      ["Escape", (): void => press("Escape")],
      ["the backdrop", (): void => find("import-choice-modal-backdrop")!.click()],
      ["its button", (): void => find("import-cancel")!.click()],
    ])("and %s at the second question imports nothing at all", async (_answer, cancel) => {
      await importEntries([
        { character: named("Test Hero") },
        { character: named("Kael", { tier: 5 }) },
        { character: named("Mira", { tier: 6 }), layout: REVERSED_LAYOUT },
      ]);
      await question("1 of 2");
      find("import-replace")!.click();
      await question("2 of 2");

      cancel();

      await vi.waitFor(() => expect(document.activeElement).toBe(find("import-button")));
      expect(find("import-choice-modal")).toBeNull();
      await expectNothingImported();
    });
  });

  it("adds two of the same name, if none of mine has it, without asking", async () => {
    await importEntries([{ character: named("Zed") }, { character: named("Zed") }]);

    await reloaded();
    expect(await charactersAfterReload()).toEqual(["Kael (open)", "Mira", "Zed", "Zed"]);
  });

  it("opens nothing else for a list of one", async () => {
    await importEntries([{ character: named("Test Hero") }]);

    await reloaded();
    expect(await charactersAfterReload()).toEqual(["Kael (open)", "Mira", "Test Hero"]);
  });

  it("goes by the list if the file also has a single character", async () => {
    await importEntries([{ character: named("Test Hero") }], { character: named("Zed") });

    await reloaded();
    expect(await charactersAfterReload()).toEqual(["Kael (open)", "Mira", "Test Hero"]);
  });

  describe("leaves out entries that hold no character", () => {
    it.each([
      [[null], "1 character in the file could not be read and was left out."],
      [
        ["Zed", {}, { character: "Zed" }],
        "3 characters in the file could not be read and were left out.",
      ],
    ])("and says how many: %j", async (unreadable, message) => {
      await importEntries([...unreadable, { character: named("Test Hero") }]);

      await reloaded();
      expect(alerts).toEqual([message]);
      expect(await charactersAfterReload()).toEqual(["Kael (open)", "Mira", "Test Hero"]);
    });

    it.each([[[]], [[null, {}]]])("and explains it if none is left: %j", async (entries) => {
      await importEntries(entries);

      await vi.waitFor(() =>
        expect(alerts).toEqual(["Failed to import character: File does not contain character data"])
      );
      await expectNothingImported();
    });
  });

  describe("tells everything about the file in one alert", () => {
    const { focus: _focus, ...damaged } = named("Zed");

    it("with what was repaired in any of them", async () => {
      await importEntries([{ character: named("Test Hero") }, { character: damaged }, null]);

      await reloaded();
      expect(alerts).toEqual([
        "1 character in the file could not be read and was left out.\n\n" +
          "Note about “Zed”: Missing field 'focus' - using default value",
      ]);
    });

    it("with a note for each that was repaired", async () => {
      await importEntries([{ character: damaged }, { character: damaged }]);

      await reloaded();
      expect(alerts).toEqual([
        "Note about “Zed”: Missing field 'focus' - using default value\n\n" +
          "Note about “Zed”: Missing field 'focus' - using default value",
      ]);
    });

    it("with the number of repairs, if one had several, and the details in the console", async () => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      const { type: _type, ...worse } = damaged;

      await importEntries([{ character: worse }, { character: { ...damaged, name: " " } }]);

      await reloaded();
      expect(alerts).toEqual([
        "Note: 2 adjustments were made to “Zed”. Check console for details.\n\n" +
          "Note about “Unnamed character”: Missing field 'focus' - using default value",
      ]);
      expect(warn).toHaveBeenCalledWith("Import warnings about “Zed”:", [
        "Missing field 'type' - using default value",
        "Missing field 'focus' - using default value",
      ]);
    });

    it("without a name for what is about the file as a whole", async () => {
      await importEntries([{ character: damaged, sectionColumns: { futureSection: 2 } }]);

      await reloaded();
      expect(alerts).toEqual([
        "Note: Some column choices in the imported file could not be used and were ignored.\n\n" +
          "Note about “Zed”: Missing field 'focus' - using default value",
      ]);
    });
  });

  describe("asks once about the layout", () => {
    it("if that of the first character differs, and uses it", async () => {
      await importEntries([
        { character: named("Test Hero"), layout: REVERSED_LAYOUT },
        { character: named("Zed"), layout: DEFAULT_LAYOUT },
      ]);

      await vi.waitFor(() => expect(find("use-imported-layout")).not.toBeNull());
      find("use-imported-layout")!.click();

      await reloaded();
      expect(loadLayout()).toEqual(REVERSED_LAYOUT);
    });

    it.each([
      [["Test Hero"], "The character will be imported"],
      [["Test Hero", "Zed"], "The characters will be imported"],
    ])("and speaks of as many characters as there are: %j", async (names, sentence) => {
      await importEntries(
        names.map((name) => ({ character: named(name), layout: REVERSED_LAYOUT }))
      );

      await vi.waitFor(() => expect(find("layout-choice-modal")).not.toBeNull());
      expect(find("layout-choice-modal")!.textContent).toContain(sentence);
    });

    it("but not if only that of a later one differs", async () => {
      await importEntries([
        { character: named("Test Hero"), layout: DEFAULT_LAYOUT },
        { character: named("Zed"), layout: REVERSED_LAYOUT },
      ]);

      await reloaded();
      expect(loadLayout()).toEqual(DEFAULT_LAYOUT);
    });
  });

  it("adds one that another tab has deleted meanwhile, and replaces the others", async () => {
    await importEntries([4, 5].map((tier) => ({ character: named("Mira", { tier }) })));
    await question("1 of 2");
    find("import-replace")!.click();
    await question("2 of 2");
    await store({ current: named("Kael"), "deletion-mark:mira": { name: "Mira" } });

    find("import-add-copy")!.click();

    await reloaded();
    expect(await charactersAfterReload()).toEqual(["Kael (open)", "Mira", "Mira"]);
  });

  it("that cannot be stored changes nothing, not even the layout, and says so", async () => {
    const failed = vi.fn();
    window.addEventListener(STORAGE_WRITE_FAILED_EVENT, failed, { once: true });
    await importEntries([
      { character: named("Test Hero"), layout: REVERSED_LAYOUT },
      { character: named("Zed") },
    ]);
    await vi.waitFor(() => expect(find("use-imported-layout")).not.toBeNull());
    abortWriteTransactions(new DOMException("full", "QuotaExceededError"));

    find("use-imported-layout")!.click();

    await vi.waitFor(() => expect(failed).toHaveBeenCalledOnce());
    await expectNothingImported();
  });
});
