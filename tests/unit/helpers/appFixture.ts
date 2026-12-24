import { beforeAll } from "vitest";
import type { AppContext } from "@/app/appContext";
import { bootstrap } from "@/app/bootstrap";
import { createApp } from "@/app/createApp";
import type { ManualClock } from "@/services/manualClock";
import type { CharacterId } from "@/storage/characterId";
import {
  getVersionHistory,
  loadCharacterState,
  saveCharacterState,
} from "@/storage/storageFactory";
import { VERSION_HISTORY_DB_NAME } from "@/storage/storageConstants";
import type { Character } from "@/types/character";
import { createTestCharacter } from "../../factories/character";
import { installMockBroadcastChannel } from "../../factories/mockBroadcastChannel";

export interface AppFixture {
  readonly ctx: AppContext;
  readonly clock: ManualClock;
}

/**
 * Boots the whole app once per test file, on a ManualClock and real storage over fake
 * IndexedDB. Its window listeners outlive a test, as in a page, so every test opens
 * characters of its own in the same session.
 */
export function setupApp(): AppFixture {
  let ctx: AppContext;

  beforeAll(async () => {
    installMockBroadcastChannel();
    document.body.innerHTML = '<div id="app"></div>';
    window.__useManualClock = true;
    ctx = createApp();
    await bootstrap(ctx);
  });

  return {
    get ctx() {
      return ctx;
    },
    get clock() {
      return window.__manualClock!;
    },
  };
}

/** Stores a character with one version per tier, the last being what it is now. */
export async function storeCharacter(name: string, tiers: number[] = [1]): Promise<CharacterId> {
  const id = crypto.randomUUID();
  const history = await getVersionHistory(id);
  for (const tier of tiers) {
    const character = createTestCharacter({ name, tier });
    await history.saveVersion(character, `tier ${tier}`, 0);
    await saveCharacterState(id, character);
  }
  return id;
}

export async function storedTier(id: CharacterId): Promise<number | undefined> {
  return (await loadCharacterState(id))?.tier;
}

/** The name and tier of every recorded version, oldest first. */
export async function recordedVersions(id: CharacterId): Promise<string[]> {
  const versions = await (await getVersionHistory(id)).getAllVersions();
  return versions.map(({ character }) => `${character.name} ${character.tier}`);
}

export const withTier =
  (tier: number) =>
  (character: Character): Character => ({ ...character, tier });

export function find(testId: string): HTMLElement | null {
  return document.querySelector<HTMLElement>(`[data-testid="${testId}"]`);
}

/** The name on the sheet and the version counter, which is null with a single version. */
export function onScreen(): { name?: string; versions: string | null } {
  return {
    name: find("character-name")?.textContent?.trim(),
    versions: find("version-counter")?.textContent ?? null,
  };
}

export interface StoreHold {
  /** From now on no other read or write of the store gets through. */
  hold(): void;
  release(): Promise<void>;
}

/** Can make an object store as slow as a test needs it to be. */
export async function connectStoreHold(database: string, store: string): Promise<StoreHold> {
  const db = await new Promise<IDBDatabase>((resolve) => {
    const open = indexedDB.open(database);
    open.onsuccess = () => resolve(open.result);
  });
  let transaction: IDBTransaction;
  let isHeld = true;
  // A transaction stays open, and blocks the others, for as long as it has requests
  const keepOpen = (): void => {
    if (isHeld) transaction.objectStore(store).count().onsuccess = keepOpen;
  };

  return {
    hold: () => {
      transaction = db.transaction(store, "readwrite");
      keepOpen();
    },
    release: () =>
      new Promise((resolve) => {
        transaction.oncomplete = () => {
          db.close();
          resolve();
        };
        isHeld = false;
      }),
  };
}

/** Holds the versions of `id` back until the returned function is called. */
export async function holdHistory(id: CharacterId): Promise<() => Promise<void>> {
  const versions = await connectStoreHold(`${VERSION_HISTORY_DB_NAME}-${id}`, "versions");
  versions.hold();
  return versions.release;
}
