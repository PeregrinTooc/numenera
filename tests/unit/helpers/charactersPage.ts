import { afterEach, beforeEach, expect, vi } from "vitest";
import type { Characters } from "@/characters/Characters";
import { openDatabase, runRequest, transactionDone } from "@/storage/idb";
import type { Character } from "@/types/character";
import { createTestCharacter } from "../../factories/character";
import { createMockHandle } from "./exportManagerFixture";

export const LOCAL_STORAGE_KEY = "numenera-character-state";
export const OPEN_CHARACTER_KEY = "numenera-open-character";

/** Leaves nothing but `records` in the character database. */
export async function store(records: Record<string, unknown>): Promise<void> {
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

const readKeys = (db: IDBDatabase, storeName: string): Promise<unknown[]> =>
  runRequest(
    db,
    storeName,
    "readonly",
    (objectStore) => objectStore.getAllKeys(),
    () => new Error(`Failed to read ${storeName}`)
  );

/** Every key under which something is stored for a character; a version history counts as one. */
export async function everythingStored(): Promise<string[]> {
  const found = Object.keys(localStorage).filter(
    (key) => !["i18nextLng", OPEN_CHARACTER_KEY, "numenera-characters-in-indexeddb"].includes(key)
  );
  for (const { name, version } of await indexedDB.databases()) {
    const db = await openDatabase(
      name!,
      version!,
      () => {},
      (cause) => cause
    );
    for (const storeName of db.objectStoreNames) {
      if (storeName === "versions") found.push(name!);
      else found.push(...(await readKeys(db, storeName)).map((key) => `${storeName} ${key}`));
    }
    db.close();
  }
  return found.sort();
}

export const named = (name: string, details: Partial<Character> = {}): Character =>
  createTestCharacter({ name, ...details });

export function find(testId: string): HTMLElement | null {
  return document.querySelector(`[data-testid="${testId}"]`);
}

export function textsOf(testId: string, within = "body"): string[] {
  const elements = document.querySelectorAll(`${within} [data-testid="${testId}"]`);
  return Array.from(elements, (element) => element.textContent!.trim());
}

/** A page gone no longer answers when the list is asked for or a page is shown again. */
function leavePage(): void {
  vi.mocked(window.addEventListener).mock.calls.forEach((listener) => {
    if (["characters-requested", "pageshow"].includes(listener[0])) {
      window.removeEventListener(...listener);
    }
  });
}

/** Registers hooks that give each test the characters Kael, who is open, and Mira. */
export function setupCharacters(): void {
  beforeEach(async () => {
    localStorage.clear();
    window.sessionStorage.clear();
    await store({ current: named("Kael"), mira: named("Mira") });
    vi.spyOn(window, "addEventListener");
  });

  afterEach(() => {
    leavePage();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    document.body.innerHTML = "";
  });
}

/** A page that loads now, on the character this tab last opened. */
export async function loadCharactersPage(
  saveOpenCharacter: () => Promise<void> = async () => {},
  download: (character: Character) => Promise<void> = async () => {}
): Promise<Characters> {
  leavePage();
  vi.resetModules();
  await (await import("@/i18n/index")).initI18n();
  const page = await import("@/characters/Characters");
  return new page.Characters(
    saveOpenCharacter,
    download,
    () => named("Kael"),
    async () => {}
  );
}

/** What the app does when it starts: a page that leaves a deleted character loads again. */
export async function startApp(): Promise<void> {
  document.body.innerHTML = "";
  let page: typeof import("@/characters/deletedOpenCharacter");
  do {
    leavePage();
    vi.resetModules();
    await (await import("@/i18n/index")).initI18n();
    page = await import("@/characters/deletedOpenCharacter");
  } while (await page.leaveOnceDeleted());
  page.tellOfDeletion();
}

export function askForList(): void {
  window.dispatchEvent(new CustomEvent("characters-requested"));
}

export async function openList(): Promise<void> {
  askForList();
  await vi.waitFor(() => expect(find("characters-modal")).not.toBeNull());
}

export async function listed(testId = "character-row-name"): Promise<string[]> {
  await loadCharactersPage();
  await openList();
  return textsOf(testId);
}

/** What the list shows once the page has reloaded; the open character is marked. */
export async function charactersAfterReload(): Promise<string[]> {
  document.body.innerHTML = "";
  const names = await listed();
  const [open] = textsOf("character-row-name", '[aria-current="true"]');
  return names.map((name) => (name === open ? `${name} (open)` : name));
}

/** Asks to delete the character in this row of the list, which gets opened. */
export async function askToDelete(row: number): Promise<void> {
  await openList();
  document.querySelectorAll<HTMLElement>('[data-testid="character-menu"]')[row].click();
  find("character-delete")!.click();
}

type Storage = typeof import("@/storage/storageFactory");

/** The app's storage as a tab that has the character `id` open uses it. */
export async function tabOn(id: string): Promise<Storage> {
  window.sessionStorage.setItem(OPEN_CHARACTER_KEY, id);
  vi.resetModules();
  return import("@/storage/storageFactory");
}

/** Gives the character `id` everything the app can keep for it. */
export async function storeAllOf(id: string): Promise<void> {
  const { saveCorruptedCharacterBackup, getVersionHistory } = await tabOn(id);
  await saveCorruptedCharacterBackup("garbled");
  const history = await getVersionHistory();
  await history.saveVersion(named(id), "Edited", 1);
  history.close();
  await (await import("@/storage/fileHandleStore")).persistFileHandle(createMockHandle());
}

/** Kael and Mira in a browser that has IndexedDB but cannot open anything in it. */
export function useLocalStorageOnly(): void {
  vi.stubGlobal("indexedDB", {
    databases: async () => [],
    open: () => ({
      set onerror(report: () => void) {
        void Promise.resolve().then(report);
      },
    }),
  });
  localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(named("Kael")));
  localStorage.setItem(`${LOCAL_STORAGE_KEY}:mira`, JSON.stringify(named("Mira")));
}

/** Aborts the transaction of the next such request, as a browser does on a full storage. */
export function failNext(method: "put" | "delete"): void {
  const original = IDBObjectStore.prototype[method] as (...args: unknown[]) => IDBRequest;
  vi.spyOn(IDBObjectStore.prototype, method).mockImplementationOnce(function (
    this: IDBObjectStore,
    ...args: unknown[]
  ) {
    const request = original.apply(this, args);
    this.transaction.abort();
    return request;
  });
}

export function press(key: string, shiftKey = false): void {
  document.activeElement!.dispatchEvent(
    new KeyboardEvent("keydown", { key, shiftKey, bubbles: true })
  );
}

/** Counts the reloads of the page, which jsdom cannot do. */
export function watchReloads(): () => void {
  const reload = vi.fn();
  vi.stubGlobal("location", { search: "", reload });
  return reload;
}

export function blockSessionStorage(): void {
  vi.spyOn(window, "sessionStorage", "get").mockImplementation(() => {
    throw new DOMException("blocked", "SecurityError");
  });
}

/** The rows of the list that `setupDeletions` starts with. */
export const [KAEL, MIRA] = [0, 1];

interface DeletionsFixture {
  /** What the user was told in alerts. */
  alerts: string[];
  downloads: Character[];
  loadPage: (saveOpenCharacter?: () => Promise<void>) => Promise<unknown>;
  /** Deletes the character in this row, on a page that loads now. */
  deleteRow: (row: number) => Promise<void>;
  deleteOnPage: (row: number) => Promise<void>;
}

/** `setupCharacters` in a browser that has stored nothing else and where no other tab listens. */
export function setupDeletions(): DeletionsFixture {
  const alerts: string[] = [];
  const downloads: Character[] = [];
  setupCharacters();

  beforeEach(async () => {
    alerts.length = 0;
    downloads.length = 0;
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
    vi.spyOn(window, "alert").mockImplementation((message) => void alerts.push(String(message)));
  });

  const loadPage = (saveOpenCharacter?: () => Promise<void>): Promise<unknown> =>
    loadCharactersPage(saveOpenCharacter, async (character) => void downloads.push(character));

  async function deleteOnPage(row: number): Promise<void> {
    await askToDelete(row);
    const listedBefore = textsOf("character-row-name").length;
    find("delete-confirm")!.click();
    await vi.waitFor(() => expect(textsOf("character-row-name")).toHaveLength(listedBefore - 1));
  }

  async function deleteRow(row: number): Promise<void> {
    await loadPage();
    await deleteOnPage(row);
  }
  return { alerts, downloads, loadPage, deleteRow, deleteOnPage };
}
