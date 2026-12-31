import { afterEach, beforeEach, expect, vi } from "vitest";
import type { Characters } from "@/characters/Characters";
import { openDatabase, transactionDone } from "@/storage/idb";
import type { Character } from "@/types/character";
import { createTestCharacter } from "../../factories/character";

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

export const named = (name: string, details: Partial<Character> = {}): Character =>
  createTestCharacter({ name, ...details });

export function find(testId: string): HTMLElement | null {
  return document.querySelector(`[data-testid="${testId}"]`);
}

export function textsOf(testId: string, within = "body"): string[] {
  const elements = document.querySelectorAll(`${within} [data-testid="${testId}"]`);
  return Array.from(elements, (element) => element.textContent!.trim());
}

/** A page gone no longer answers when the list is asked for. */
function leavePage(): void {
  vi.mocked(window.addEventListener).mock.calls.forEach((listener) => {
    if (listener[0] === "characters-requested") window.removeEventListener(...listener);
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
  saveOpenCharacter: () => Promise<void> = async () => {}
): Promise<Characters> {
  leavePage();
  vi.resetModules();
  await (await import("@/i18n/index")).initI18n();
  const page = await import("@/characters/Characters");
  return new page.Characters(saveOpenCharacter);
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
