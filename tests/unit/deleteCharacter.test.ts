import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  KAEL,
  LOCAL_STORAGE_KEY,
  MIRA,
  OPEN_CHARACTER_KEY,
  askToDelete,
  charactersAfterReload,
  everythingStored,
  failNext,
  find,
  named,
  openList,
  press,
  setupDeletions,
  startApp,
  store,
  storeAllOf,
  tabOn,
  textsOf,
  useLocalStorageOnly,
} from "./helpers/charactersPage";

describe("deleting a character", () => {
  const { alerts, downloads, loadPage, deleteRow } = setupDeletions();

  describe("removes all of it, leaves a mark and touches no other", () => {
    async function expectOnlyDeleted(row: number, mark: string): Promise<void> {
      const before = await everythingStored();
      expect(before.length).toBeGreaterThan(3);

      await deleteRow(row);

      const others = before.filter((name) => name.endsWith("mira") !== (row === MIRA));
      expect(await everythingStored()).toEqual([...others, mark].sort());
    }

    it.each([
      [KAEL, "characters deletion-mark"],
      [MIRA, "characters deletion-mark:mira"],
    ])("in the databases, row %i", async (row, mark) => {
      await storeAllOf("mira");
      await storeAllOf("current");
      localStorage.setItem(`${LOCAL_STORAGE_KEY}:mira`, JSON.stringify(named("Mira before")));

      await expectOnlyDeleted(row, mark);
    });

    it.each([
      [KAEL, "numenera-character-deletion-mark"],
      [MIRA, "numenera-character-deletion-mark:mira"],
    ])("where IndexedDB does not work, row %i", async (row, mark) => {
      useLocalStorageOnly();
      localStorage.setItem("numenera-character-unreadable-backup", "garbled");
      localStorage.setItem("numenera-character-unreadable-backup:mira", "garbled");

      await expectOnlyDeleted(row, mark);
    });
  });

  it("does not wait for a tab that has its history open", async () => {
    const history = await (await tabOn("mira")).getVersionHistory();
    window.sessionStorage.clear();

    await deleteRow(MIRA);

    expect(textsOf("character-row-name")).toEqual(["Kael"]);
    history.close();
  });

  it("leaves the focus in the list when its row is gone", async () => {
    await deleteRow(MIRA);

    await vi.waitFor(() => expect(document.activeElement).toBe(find("characters-modal")));
  });

  it.each(["put", "delete"] as const)("changes nothing when it fails to %s", async (method) => {
    await storeAllOf("mira");
    window.sessionStorage.clear();
    const before = await everythingStored();
    await loadPage();
    await askToDelete(MIRA);
    failNext(method);

    find("delete-confirm")!.click();

    await vi.waitFor(() => expect(alerts).toHaveLength(1));
    expect(alerts[0]).toMatch(/^The character was not deleted: /);
    expect(await everythingStored()).toEqual(before);
    expect(await charactersAfterReload()).toEqual(["Kael (open)", "Mira"]);
  });

  describe("is final", () => {
    it.each([
      ["in IndexedDB", (): void => {}],
      ["in localStorage", useLocalStorageOnly],
    ])("also when another tab saves it afterwards, %s", async (_where, prepare) => {
      prepare();
      const otherTab = await tabOn("mira");
      await otherTab.loadCharacterState();
      window.sessionStorage.clear();
      await deleteRow(MIRA);

      await otherTab.saveCharacterState(named("Mira again"));

      expect(await charactersAfterReload()).toEqual(["Kael (open)"]);
      window.sessionStorage.setItem(OPEN_CHARACTER_KEY, "mira");
      await startApp();
      expect(await charactersAfterReload()).toEqual(["Kael (open)"]);
      expect((await everythingStored()).join()).not.toMatch(/(characters |state:)mira/);
    });

    it("for a copy left in localStorage", async () => {
      await deleteRow(MIRA);
      localStorage.setItem(`${LOCAL_STORAGE_KEY}:mira`, JSON.stringify(named("Mira before")));

      expect(await charactersAfterReload()).toEqual(["Kael (open)"]);
    });

    it("once IndexedDB works again", async () => {
      const { indexedDB } = globalThis;
      await store({ current: named("Kael") });
      useLocalStorageOnly();
      await deleteRow(MIRA);
      localStorage.setItem(`${LOCAL_STORAGE_KEY}:mira`, JSON.stringify(named("Mira again")));
      vi.stubGlobal("indexedDB", indexedDB);

      expect(await (await tabOn("mira")).loadCharacterState()).toBeNull();
      expect(await charactersAfterReload()).toEqual(["Kael"]);
    });

    it("for the one from before there were several, where no choice is remembered", async () => {
      await deleteRow(KAEL);
      localStorage.clear();
      window.sessionStorage.clear();

      await startApp();

      expect(await charactersAfterReload()).toEqual(["Mira (open)"]);
    });
  });

  describe("can export it first", () => {
    it("with what was changed since it was listed, the open one saved before", async () => {
      await loadPage(() => store({ current: named("Kael", { tier: 5 }), mira: named("Mira") }));
      await askToDelete(KAEL);

      find("delete-export")!.click();

      await vi.waitFor(() => expect(textsOf("character-row-name")).toEqual(["Mira"]));
      expect(downloads).toEqual([named("Kael", { tier: 5 })]);
    });

    it("and keeps it when it cannot be exported", async () => {
      await store({ current: named("Kael"), broken: "garbled" });
      await loadPage();
      await askToDelete(MIRA);

      find("delete-export")!.click();

      await vi.waitFor(() => expect(alerts).toHaveLength(1));
      expect(downloads).toEqual([]);
      expect(await everythingStored()).toContain("characters broken");
    });
  });

  describe("asks", () => {
    beforeEach(async () => {
      await loadPage();
      await askToDelete(MIRA);
    });

    it("whether to lose the history too, with the focus kept on the way back", () => {
      expect(textsOf("delete-character-modal")[0]).toMatch(/Delete “Mira”\?.*history.*undone/s);
      expect(document.activeElement).toBe(find("delete-cancel"));
      press("Tab");
      expect(document.activeElement).toBe(find("delete-confirm"));
      press("Tab", true);
      expect(document.activeElement).toBe(find("delete-cancel"));
    });

    it("and Escape answers only the question", async () => {
      press("Escape");

      await vi.waitFor(() => expect(find("delete-character-modal")).toBeNull());
      expect(find("characters-modal")).not.toBeNull();
      expect(document.activeElement!.getAttribute("aria-label")).toBe("More for Mira");
    });
  });

  it("starts in a menu that Escape or a click next to it closes, and only that", async () => {
    await loadPage();
    await openList();
    const button = find("character-menu")!;
    for (const close of [() => press("Escape"), () => find("character-open")!.click()]) {
      button.focus();
      button.click();
      expect(button.getAttribute("aria-expanded")).toBe("true");
      close();
      expect(find("character-delete")).toBeNull();
      expect(document.activeElement).toBe(button);
    }
    expect(find("characters-modal")).not.toBeNull();
  });
});
