import { afterEach, describe, expect, it } from "vitest";
import { FIRST_CHARACTER_ID } from "@/storage/characterId";
import {
  deleteFileHandle,
  loadPersistedFileHandle,
  persistFileHandle,
} from "@/storage/fileHandleStore";

const SECOND_ID = "second-character";

/** Structured clone, which IndexedDB stores with, only takes plain data in this environment. */
function fileHandle(name: string): FileSystemFileHandle {
  return { name, kind: "file" } as FileSystemFileHandle;
}

describe("fileHandleStore", () => {
  afterEach(async () => {
    await deleteFileHandle(FIRST_CHARACTER_ID);
    await deleteFileHandle(SECOND_ID);
  });

  it("remembers one export file per character", async () => {
    await persistFileHandle(FIRST_CHARACTER_ID, fileHandle("first.numenera"));
    await persistFileHandle(SECOND_ID, fileHandle("second.numenera"));

    expect((await loadPersistedFileHandle(FIRST_CHARACTER_ID))?.name).toBe("first.numenera");
    expect((await loadPersistedFileHandle(SECOND_ID))?.name).toBe("second.numenera");
  });

  it("forgets the export file of one character only", async () => {
    await persistFileHandle(FIRST_CHARACTER_ID, fileHandle("first.numenera"));
    await persistFileHandle(SECOND_ID, fileHandle("second.numenera"));

    await deleteFileHandle(SECOND_ID);

    expect((await loadPersistedFileHandle(FIRST_CHARACTER_ID))?.name).toBe("first.numenera");
    expect(await loadPersistedFileHandle(SECOND_ID)).toBeUndefined();
  });
});
