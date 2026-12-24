import { afterEach, beforeEach, expect, vi, type MockInstance } from "vitest";
import { openCharacter } from "@/app/openCharacter";
import { SQUASH_DELAY_MS } from "@/services/versionHistoryService";
import type { CharacterId } from "@/storage/characterId";
import { SCHEMA_VERSION } from "@/storage/storageConstants";
import { clearCharacterState, listStoredCharacters } from "@/storage/storageFactory";
import type { Character } from "@/types/character";
import { createTestCharacter } from "../../factories/character";
import { find, setupApp, storeCharacter, type AppFixture } from "./appFixture";
import { pickFileContaining } from "./pickedFile";

export const named = (name: string, tier = 5): Character => createTestCharacter({ name, tier });

export function fileWith(character: Character): Record<string, unknown> {
  return { version: "1.0", schemaVersion: SCHEMA_VERSION, character };
}

export function fileWithAll(...characters: Character[]): Record<string, unknown> {
  const entries = characters.map((character) => ({ character }));
  return { version: "1.0", schemaVersion: SCHEMA_VERSION, characters: entries };
}

export async function startImport(content: unknown): Promise<void> {
  pickFileContaining(content);
  await tapImport();
}

export async function tapImport(): Promise<void> {
  find("characters-button")!.click();
  await vi.waitFor(() => expect(find("characters-modal")).not.toBeNull());
  find("import-button")!.focus();
  find("import-button")!.click();
}

export function finished(): Promise<void> {
  return vi.waitFor(() => expect(find("characters-modal")).toBeNull());
}

export function asked(): Promise<void> {
  return vi.waitFor(() => expect(find("import-choice-modal")).not.toBeNull());
}

export async function answer(testId: string): Promise<void> {
  await asked();
  find(testId)!.click();
}

export function press(key: string): void {
  document.activeElement?.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
}

/** What is stored, as "name tier", sorted. */
export async function stored(): Promise<string[]> {
  const records = await listStoredCharacters();
  return records
    .map(({ raw }) => raw as Character)
    .map(({ name, tier }) => `${name} ${tier}`)
    .sort();
}

export interface ImportFixture extends AppFixture {
  /** Open at the start of each test, at tier 2. */
  readonly kael: CharacterId;
  /** The other character stored, at tier 2. */
  readonly mira: CharacterId;
  readonly alert: MockInstance<typeof window.alert>;
  /** Lets the time pass after which an edit becomes a version. */
  settle(): Promise<void>;
}

/** The app with the characters Kael and Mira, and nothing left over from the test before. */
export function setupImport(): ImportFixture {
  const app = setupApp();
  let kael: CharacterId;
  let mira: CharacterId;
  let alert: MockInstance<typeof window.alert>;

  beforeEach(async () => {
    alert = vi.spyOn(window, "alert").mockImplementation(() => undefined);
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const earlier = await listStoredCharacters();
    kael = await storeCharacter("Kael", [1, 2]);
    mira = await storeCharacter("Mira", [1, 2]);
    await openCharacter(app.ctx, kael);
    for (const { id } of earlier) await clearCharacterState(id);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    find("import-cancel")?.click();
    find("characters-close")?.click();
  });

  return {
    get ctx() {
      return app.ctx;
    },
    get clock() {
      return app.clock;
    },
    get kael() {
      return kael;
    },
    get mira() {
      return mira;
    },
    get alert() {
      return alert;
    },
    settle: async () => {
      app.clock.advance(SQUASH_DELAY_MS);
      await app.ctx.openCharacter?.history?.service.recordBuffer();
    },
  };
}
