import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Character } from "@/types/character";
import {
  LOCAL_STORAGE_KEY,
  OPEN_CHARACTER_KEY,
  askToDelete,
  charactersAfterReload,
  everythingStored,
  failNext,
  find,
  loadCharactersPage,
  named,
  openList,
  press,
  setupCharacters,
  startApp,
  store,
  storeAllOf,
  tabOn,
  textsOf,
  useLocalStorageOnly,
} from "./helpers/charactersPage";

const [KAEL, MIRA] = [0, 1];
const notice = (): string | undefined =>
  find("character-deleted-notice")?.textContent?.replace(/\s+/g, " ").trim();

describe("deleting a character", () => {
  let alert: ReturnType<typeof vi.spyOn>;
  let downloads: Character[];

  setupCharacters();

  beforeEach(async () => {
    vi.stubGlobal("indexedDB", new IDBFactory());
    vi.stubGlobal(
      "BroadcastChannel",
      class {
        postMessage(): void {}
        close(): void {}
      }
    );
    await store({ current: named("Kael"), mira: named("Mira") });
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    alert = vi.spyOn(window, "alert").mockImplementation(() => {});
    downloads = [];
  });

  const loadPage = (saveOpenCharacter?: () => Promise<void>): Promise<unknown> =>
    loadCharactersPage(saveOpenCharacter, async (character) => void downloads.push(character));

  async function deleteRow(row: number): Promise<void> {
    await loadPage();
    await deleteOnPage(row);
  }

  async function deleteOnPage(row: number): Promise<void> {
    await askToDelete(row);
    const listedBefore = textsOf("character-row-name").length;
    find("delete-confirm")!.click();
    await vi.waitFor(() => expect(textsOf("character-row-name")).toHaveLength(listedBefore - 1));
  }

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

    await vi.waitFor(() => expect(alert).toHaveBeenCalledOnce());
    expect(alert.mock.lastCall![0]).toMatch(/^The character was not deleted: /);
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

  describe("that is open", () => {
    it("goes with the history it has open, for the first of the others", async () => {
      await store({ current: named("Kael"), mira: named("Mira"), zed: named("Zed") });
      await loadPage();
      await (await import("@/storage/storageFactory")).getVersionHistory();
      await deleteOnPage(KAEL);
      await vi.waitFor(() =>
        expect(window.sessionStorage.getItem(OPEN_CHARACTER_KEY)).toBe("mira")
      );

      await startApp();

      expect(notice()).toBeUndefined();
      expect(await everythingStored()).not.toContain("numenera-version-history-db");
      expect(await charactersAfterReload()).toEqual(["Mira (open)", "Zed"]);
    });

    it("in another tab says so once and opens the first of the others", async () => {
      await deleteRow(MIRA);
      window.sessionStorage.setItem(OPEN_CHARACTER_KEY, "mira");

      await startApp();

      expect(notice()).toMatch(/^“Mira” was deleted in another tab\./);
      find("character-deleted-notice-dismiss")!.click();
      expect(notice()).toBeUndefined();
      await startApp();
      expect(notice()).toBeUndefined();
      expect(await charactersAfterReload()).toEqual(["Kael (open)"]);
    });

    it("and the last one leaves a blank one", async () => {
      await store({ "deletion-mark": { name: "" } });

      await startApp();

      expect(notice()).toMatch(/^“Unnamed character” was deleted/);
      expect(await charactersAfterReload()).toEqual(["Unnamed character (open)"]);
    });

    it("is noticed by a page that comes back from the back/forward cache", async () => {
      await startApp();
      await store({ "deletion-mark": { name: "Kael" }, mira: named("Mira") });

      const shown = new Event("pageshow");
      window.dispatchEvent(Object.assign(shown, { persisted: true }));

      await vi.waitFor(() =>
        expect(window.sessionStorage.getItem(OPEN_CHARACTER_KEY)).toBe("mira")
      );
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

      await vi.waitFor(() => expect(alert).toHaveBeenCalledOnce());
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

    it("and Escape answers only the question", () => {
      press("Escape");

      expect(find("delete-character-modal")).toBeNull();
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
