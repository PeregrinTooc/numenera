import { afterAll, describe, vi } from "vitest";
import { describeDamagedCharacters } from "./helpers/damagedCharactersSuite";

/** An IndexedDB that answers every attempt to open a database with a failure. */
const brokenIndexedDB = {
  open: () => {
    const request: { onerror?: () => void } = {};
    void Promise.resolve().then(() => request.onerror?.());
    return request;
  },
};

describe("damaged characters in localStorage", () => {
  // The app looks for IndexedDB once, when the suite boots it
  vi.stubGlobal("indexedDB", brokenIndexedDB);
  afterAll(() => {
    vi.unstubAllGlobals();
  });

  describeDamagedCharacters({
    seed: async (id, raw) => {
      const key = id === "current" ? "" : `:${id}`;
      localStorage.setItem(
        `numenera-character-state${key}`,
        typeof raw === "string" ? raw : JSON.stringify(raw)
      );
    },
    fillUp: () => {
      vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
        throw new DOMException("full", "QuotaExceededError");
      });
    },
    refuseRemoval: () => {
      vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
        throw new DOMException("refused", "SecurityError");
      });
    },
  });
});
