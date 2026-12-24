import { describe, vi } from "vitest";
import { describeDamagedCharacters } from "./helpers/damagedCharactersSuite";
import { abortWriteTransactions } from "./helpers/abortingTransaction";
import { CHARACTER_STORE, seedStoredRecord } from "./helpers/seedStoredRecord";

describe("damaged characters in IndexedDB", () => {
  describeDamagedCharacters({
    seed: (id, raw) => seedStoredRecord(CHARACTER_STORE, id, raw),
    fillUp: () =>
      abortWriteTransactions(
        new DOMException("full", "QuotaExceededError"),
        (database) => database === CHARACTER_STORE.database
      ),
    refuseRemoval: () => {
      vi.spyOn(IDBObjectStore.prototype, "delete").mockImplementation(() => {
        throw new DOMException("refused", "UnknownError");
      });
    },
  });
});
