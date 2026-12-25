import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { openDatabase, transactionDone } from "@/storage/idb";
import { STORAGE_WRITE_FAILED_EVENT } from "@/storage/storageWriteFailure";
import type { Character } from "@/types/character";
import { createTestCharacter } from "../factories/character";
import { abortWriteTransactions } from "./helpers/abortingTransaction";

const LOCAL_STORAGE_KEY = "numenera-character-state";

/** Leaves nothing but `records` in the character database. */
async function store(records: Record<string, unknown>): Promise<void> {
  const db = await openDatabase(
    "numenera-character-db",
    1,
    (database) => database.createObjectStore("characters"),
    (cause) => cause
  );
  const transaction = db.transaction("characters", "readwrite");
  const characters = transaction.objectStore("characters");
  characters.clear();
  for (const [key, value] of Object.entries(records)) characters.put(value, key);
  await transactionDone(transaction);
  db.close();
}

const named = (name: string, details: Partial<Character> = {}): Character =>
  createTestCharacter({ name, ...details });

/** A browser that has IndexedDB but cannot open anything in it. */
function breakIndexedDB(): void {
  vi.stubGlobal("indexedDB", {
    open: () => ({
      set onerror(report: () => void) {
        void Promise.resolve().then(report);
      },
    }),
  });
}

function find(testId: string): HTMLElement | null {
  return document.querySelector(`[data-testid="${testId}"]`);
}

function textsOf(testId: string, within = "body"): string[] {
  const elements = document.querySelectorAll(`${within} [data-testid="${testId}"]`);
  return Array.from(elements, (element) => element.textContent!.trim());
}

describe("the characters", () => {
  let saveOpenCharacter: () => Promise<void>;

  beforeEach(async () => {
    localStorage.clear();
    window.sessionStorage.clear();
    await store({ current: named("Kael"), mira: named("Mira") });
    saveOpenCharacter = async () => {};
    vi.spyOn(window, "addEventListener");
  });

  /** A page gone no longer answers when the list is asked for. */
  function leavePage(): void {
    vi.mocked(window.addEventListener).mock.calls.forEach((listener) => {
      if (listener[0] === "characters-requested") window.removeEventListener(...listener);
    });
  }

  afterEach(() => {
    leavePage();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    document.body.innerHTML = "";
  });

  /** A page that loads now, on the character this tab last opened. */
  async function loadPage(): Promise<import("@/characters/Characters").Characters> {
    leavePage();
    vi.resetModules();
    await (await import("@/i18n/index")).initI18n();
    const { Characters } = await import("@/characters/Characters");
    return new Characters(() => saveOpenCharacter());
  }

  function askForList(): void {
    window.dispatchEvent(new CustomEvent("characters-requested"));
  }

  async function openList(): Promise<void> {
    askForList();
    await vi.waitFor(() => expect(find("characters-modal")).not.toBeNull());
  }

  async function listed(testId = "character-row-name"): Promise<string[]> {
    await loadPage();
    await openList();
    return textsOf(testId);
  }

  describe("in the list", () => {
    it("come sorted by name, those without one last", async () => {
      await store({ current: named("Mira"), a: named(" "), b: named("Ärla"), c: named("kael") });

      expect(await listed()).toEqual(["Ärla", "kael", "Mira", "Unnamed character"]);
    });

    it("include one that is unreadable, but no copy kept of one", async () => {
      await store({
        current: "garbled",
        "unreadable-backup": "garbled before",
        mira: named("Mira"),
        "unreadable-backup:mira": named("Mira before"),
      });

      expect(await listed()).toEqual(["Mira", "Unnamed character"]);
    });

    it("include one left in localStorage from a time without IndexedDB", async () => {
      await store({ mira: named("Mira") });
      localStorage.setItem(`${LOCAL_STORAGE_KEY}:mira`, JSON.stringify(named("Mira before")));
      localStorage.setItem(`${LOCAL_STORAGE_KEY}:zed`, JSON.stringify(named("Zed")));

      expect(await listed()).toEqual(["Mira", "Zed"]);
    });

    it("come from localStorage where IndexedDB does not work", async () => {
      breakIndexedDB();
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(named("Kael")));
      localStorage.setItem(`${LOCAL_STORAGE_KEY}:mira`, JSON.stringify(named("Mira")));
      localStorage.setItem("numenera-character-unreadable-backup:mira", "garbled");

      expect(await listed()).toEqual(["Kael", "Mira"]);
    });

    it("need no localStorage", async () => {
      await loadPage();
      vi.spyOn(console, "warn").mockImplementation(() => {});
      vi.spyOn(console, "error").mockImplementation(() => {});
      vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
        throw new DOMException("blocked", "SecurityError");
      });

      await openList();

      expect(textsOf("character-row-name")).toEqual(["Kael", "Mira"]);
    });
  });

  it("say so when they cannot be read, and are listed once they can", async () => {
    const alert = vi.spyOn(window, "alert").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(IDBObjectStore.prototype, "getAll").mockImplementationOnce(() => {
      throw new DOMException("broken", "UnknownError");
    });
    await loadPage();

    askForList();
    await vi.waitFor(() => expect(alert).toHaveBeenCalledOnce());
    expect(alert.mock.lastCall![0]).toMatch(/^Failed to read the characters: /);
    await openList();
    expect(textsOf("character-row-name")).toEqual(["Kael", "Mira"]);
  });

  describe("in a row of the list", () => {
    it("show their portrait, or else the first letter of their name", async () => {
      await store({
        current: named("Kael", { portrait: undefined }),
        mira: named("Mira", { portrait: "data:image/png;,m" }),
      });

      expect(await listed("character-row-portrait")).toEqual(["K", ""]);
      expect(find("characters-modal")!.querySelector("img")!.src).toBe("data:image/png;,m");
    });

    it.each([
      [{ descriptor: "Clever", type: "Nano", focus: "Talks" }, "Tier 1 Clever Nano who Talks"],
      [{ descriptor: " ", type: "Nano", focus: "" }, "Tier 1 Nano"],
      [{ descriptor: "", type: "", focus: "Talks" }, "Tier 1 · Talks"],
      [{ descriptor: "", type: "", focus: "" }, "Tier 1"],
    ])("are described by what is filled in: %o", async (details, description) => {
      await store({ mira: named("Mira", details) });

      expect(await listed("character-row-summary")).toEqual([description]);
    });
  });

  describe("when the page moves on to another one", () => {
    let failures: string[];
    const recordFailure = (event: Event): void => {
      failures.push((event as CustomEvent<{ reason: string }>).detail.reason);
    };

    beforeEach(() => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      failures = [];
      window.addEventListener(STORAGE_WRITE_FAILED_EVENT, recordFailure);
    });

    /** What the list shows once the page has reloaded; the open character is marked. */
    async function charactersAfterReload(): Promise<string[]> {
      document.body.innerHTML = "";
      const names = await listed();
      const [open] = textsOf("character-row-name", '[aria-current="true"]');
      return names.map((name) => (name === open ? `${name} (open)` : name));
    }

    it("saves the open character before it opens the one clicked", async () => {
      let savedWhileOpen: string | null = null;
      saveOpenCharacter = async () => {
        savedWhileOpen = window.sessionStorage.getItem("numenera-open-character");
      };
      await loadPage();
      await openList();
      document.querySelectorAll<HTMLElement>('[data-testid="character-open"]')[1].click();

      expect(find("characters-modal")).toBeNull();
      await vi.waitFor(() => expect(savedWhileOpen).toBe("current"));
      expect(await charactersAfterReload()).toEqual(["Kael", "Mira (open)"]);
    });

    it("adds one where IndexedDB does not work", async () => {
      breakIndexedDB();
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(named("Kael")));
      await (await loadPage()).add(named("Zed"));

      expect(await charactersAfterReload()).toEqual(["Kael", "Zed (open)"]);
    });

    it("adds one under an id of its own and opens it, a single one on a double click", async () => {
      const page = await loadPage();
      await Promise.all([page.add(named("Zed")), page.add(named("Zed"))]);

      expect(await charactersAfterReload()).toEqual(["Kael", "Mira", "Zed (open)"]);
    });

    it("stays when the new one cannot be stored", async () => {
      const page = await loadPage();
      abortWriteTransactions(new DOMException("full", "QuotaExceededError"));
      await page.add(named("Zed"));

      expect(failures).toEqual(["quota"]);
      vi.mocked(IDBDatabase.prototype.transaction).mockRestore();
      expect(await charactersAfterReload()).toEqual(["Kael (open)", "Mira"]);
    });

    it("adds nothing when the open character cannot be saved", async () => {
      saveOpenCharacter = () => Promise.reject(new Error("broken"));
      await (await loadPage()).add(named("Zed"));

      expect(failures).toEqual(["unknown"]);
      expect(await charactersAfterReload()).toEqual(["Kael (open)", "Mira"]);
    });
  });

  describe("dialog", () => {
    let opener: HTMLButtonElement;

    beforeEach(async () => {
      opener = document.body.appendChild(document.createElement("button"));
      opener.focus();
      await loadPage();
      await openList();
    });

    function press(key: string, shiftKey = false): void {
      document.activeElement!.dispatchEvent(
        new KeyboardEvent("keydown", { key, shiftKey, bubbles: true })
      );
    }

    it("opens once however often it is asked for", async () => {
      press("Escape");
      askForList();
      await openList();
      askForList();
      await store({}); // waits for every read of the list

      expect(textsOf("characters-modal")).toHaveLength(1);
    });

    it("takes the focus and keeps it", () => {
      expect(document.activeElement).toBe(find("characters-modal"));

      press("Tab", true);
      expect(document.activeElement!.textContent).toContain("Mira");
      press("Tab");
      expect(document.activeElement).toBe(find("characters-close"));
    });

    it.each([
      ["Escape", () => press("Escape")],
      ["the close button", () => find("characters-close")!.click()],
      ["the backdrop", () => find("characters-modal-backdrop")!.click()],
      ["the open character", () => find("character-open")!.click()],
    ])("closes with %s and gives the focus back", (_way, close) => {
      close();

      expect(find("characters-modal")).toBeNull();
      expect(document.activeElement).toBe(opener);
    });
  });
});
