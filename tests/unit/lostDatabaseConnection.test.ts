import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { forceCloseDatabase } from "fake-indexeddb";
import { DEFAULT_START_MS } from "@/services/manualClock";
import {
  getVersionHistory,
  loadCharacterState,
  loadRawCharacterStates,
  saveCharacterState,
} from "@/storage/storageFactory";
import { createTestCharacter } from "../factories/character";

describe("a database connection that the browser closed", () => {
  const connections: IDBDatabase[] = [];

  beforeEach(() => {
    const open = indexedDB.open.bind(indexedDB);
    vi.spyOn(indexedDB, "open").mockImplementation((name, version) => {
      const request = open(name, version);
      request.addEventListener("success", () => connections.push(request.result));
      return request;
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  /** What iOS can do to a page while it is in the background. */
  async function loseConnections(): Promise<void> {
    type FakeDatabase = Parameters<typeof forceCloseDatabase>[0];
    await Promise.all(
      connections.splice(0).map((connection) => {
        const closed = new Promise((resolve) => connection.addEventListener("close", resolve));
        forceCloseDatabase(connection as unknown as FakeDatabase);
        return closed;
      })
    );
  }

  it("is opened again to read and save characters", async () => {
    await saveCharacterState(createTestCharacter({ name: "Before" }));

    await loseConnections();
    expect((await loadRawCharacterStates()).get("current")).toMatchObject({ name: "Before" });

    await loseConnections();
    await saveCharacterState(createTestCharacter({ name: "After" }));
    expect((await loadCharacterState())?.name).toBe("After");
  });

  it("is opened again to read and save versions", async () => {
    const history = await getVersionHistory();
    await history.saveVersion(createTestCharacter({}), "Before", DEFAULT_START_MS);

    await loseConnections();
    await history.saveVersion(createTestCharacter({}), "After", DEFAULT_START_MS + 1);

    const descriptions = (await history.getAllVersions()).map(({ description }) => description);
    expect(descriptions).toEqual(["Before", "After"]);
  });

  it("is opened again later when opening it fails at first", async () => {
    await saveCharacterState(createTestCharacter({ name: "Kept" }));

    await loseConnections();
    vi.mocked(indexedDB.open).mockImplementationOnce(() => {
      throw new DOMException("Connection to Indexed Database server lost", "UnknownError");
    });
    await expect(loadRawCharacterStates()).rejects.toThrow();

    expect((await loadRawCharacterStates()).get("current")).toMatchObject({ name: "Kept" });
  });
});
