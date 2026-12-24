import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from "vitest";
import { openCharacter } from "@/app/openCharacter";
import { t } from "@/i18n/index";
import type { CharacterId } from "@/storage/characterId";
import { saveComparisonViewEnabled } from "@/storage/comparisonViewPreference";
import { VERSION_HISTORY_DB_NAME } from "@/storage/storageConstants";
import { MockBroadcastChannel } from "../factories/mockBroadcastChannel";
import {
  find,
  holdHistory,
  onScreen,
  recordedVersions,
  setupApp,
  storeCharacter,
  storedTier,
} from "./helpers/appFixture";
import { nextTick } from "./helpers/testSetup";

describe("a version that cannot be restored", () => {
  const app = setupApp();
  let kael: CharacterId;
  let alert: MockInstance<typeof window.alert>;

  beforeEach(async () => {
    kael = await storeCharacter("Kael", [1, 2]);
    await openCharacter(app.ctx, kael);
    vi.spyOn(console, "error").mockImplementation(() => {});
    alert = vi.spyOn(window, "alert").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    saveComparisonViewEnabled(false);
    find("character-deleted-notice-dismiss")?.click();
  });

  function fillUpHistory(): void {
    const realPut = IDBObjectStore.prototype.put;
    vi.spyOn(IDBObjectStore.prototype, "put").mockImplementation(function (
      this: IDBObjectStore,
      ...args
    ) {
      if (this.transaction.db.name.startsWith(VERSION_HISTORY_DB_NAME)) {
        throw new DOMException("full", "QuotaExceededError");
      }
      return realPut.apply(this, args);
    });
  }

  async function goToOldVersion(): Promise<void> {
    find("version-nav-backward")!.click();
    await vi.waitFor(() => expect(find("version-restore-button")).not.toBeNull());
  }

  async function expectReported(): Promise<void> {
    await vi.waitFor(() => expect(alert.mock.calls).toEqual([[t("versionHistory.restoreFailed")]]));
    expect(await recordedVersions(kael)).toEqual(["Kael 1", "Kael 2"]);
    expect(await storedTier(kael)).toBe(2);
  }

  it("is reported, and stays on screen as the old version", async () => {
    await goToOldVersion();
    fillUpHistory();

    find("version-restore-button")!.click();

    await expectReported();
    expect(onScreen().versions).toBe("Version 1 of 2");
    expect(find("version-warning-banner")).not.toBeNull();
  });

  it("is reported in the comparison, which still shows it", async () => {
    saveComparisonViewEnabled(true);
    find("version-nav-backward")!.click();
    fillUpHistory();

    find("compare-pane-left-restore")!.click();

    await expectReported();
    expect(find("compare-pane-left-counter")?.textContent).toContain("Version 1 of 2");
  });

  it("is not reported when another tab has deleted the character meanwhile", async () => {
    await goToOldVersion();
    const release = await holdHistory(kael);
    find("version-restore-button")!.click();
    MockBroadcastChannel.latest().receive({
      type: "character-deleted",
      tabId: "other-tab",
      characterId: kael,
      characterName: "Kael",
    });
    await vi.waitFor(() => expect(app.ctx.openCharacter?.id).not.toBe(kael));
    await release();
    await vi.waitFor(() => expect(find("character-deleted-notice")).not.toBeNull());
    for (let tick = 0; tick < 5; tick++) await nextTick();

    expect(alert).not.toHaveBeenCalled();
  });
});
