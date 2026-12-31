import { describe, expect, it, vi } from "vitest";
import { STORAGE_WRITE_FAILED_EVENT } from "@/storage/storageWriteFailure";
import { abortWriteTransactions } from "./helpers/abortingTransaction";
import {
  KAEL,
  MIRA,
  OPEN_CHARACTER_KEY,
  askToDelete,
  charactersAfterReload,
  everythingStored,
  find,
  named,
  press,
  setupDeletions,
  startApp,
  store,
  textsOf,
  watchReloads,
  blockSessionStorage,
} from "./helpers/charactersPage";

const notice = (): string | undefined =>
  find("character-deleted-notice")?.textContent?.replace(/\s+/g, " ").trim();

describe("deleting the open character", () => {
  const { downloads, loadPage, deleteRow, deleteOnPage } = setupDeletions();

  it("goes with the history it has open, for the first of the others", async () => {
    await store({ current: named("Kael"), mira: named("Mira"), zed: named("Zed") });
    await loadPage();
    await (await import("@/storage/storageFactory")).getVersionHistory();
    await deleteOnPage(KAEL);
    await vi.waitFor(() => expect(window.sessionStorage.getItem(OPEN_CHARACTER_KEY)).toBe("mira"));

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

  it.each([
    [
      "where nothing can be stored",
      (): void => abortWriteTransactions(new DOMException("full", "QuotaExceededError")),
    ],
    ["where the browser blocks the tab's storage", blockSessionStorage],
  ])("does not stop the start %s", async (_where, prepare) => {
    await store({ "deletion-mark": { name: "Kael" } });
    const failed = vi.fn();
    window.addEventListener(STORAGE_WRITE_FAILED_EVENT, failed, { once: true });
    prepare();

    await startApp();

    expect(failed).toHaveBeenCalledOnce();
  });

  it("is noticed by a page that comes back from the back/forward cache", async () => {
    await startApp();
    await store({ "deletion-mark": { name: "Kael" }, mira: named("Mira") });

    const shown = new Event("pageshow");
    window.dispatchEvent(Object.assign(shown, { persisted: true }));

    await vi.waitFor(() => expect(window.sessionStorage.getItem(OPEN_CHARACTER_KEY)).toBe("mira"));
  });

  it("and leaves the open one only when told to, as reloading could stop the download", async () => {
    const reload = watchReloads();
    await loadPage();
    await askToDelete(KAEL);
    find("delete-export")!.click();
    find("delete-export")!.click();
    await vi.waitFor(() => expect(find("character-deleted-modal")).not.toBeNull());

    expect(textsOf("character-deleted-modal")[0]).toMatch(/“Kael” was exported and deleted/);
    expect(downloads).toHaveLength(1);
    expect(find("delete-character-modal")).toBeNull();
    expect(document.activeElement).toBe(find("deleted-continue"));
    press("Tab");
    expect(document.activeElement).toBe(find("deleted-continue"));
    expect(reload).not.toHaveBeenCalled();
    find("deleted-continue")!.click();
    expect(reload).toHaveBeenCalledOnce();
    expect(await charactersAfterReload()).toEqual(["Mira (open)"]);
  });
});
