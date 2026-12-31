import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AppContext } from "@/app/appContext";
import {
  OPEN_CHARACTER_KEY,
  find,
  named,
  openList,
  setupDeletions,
  tabOn,
  watchReloads,
} from "./helpers/charactersPage";

describe("leaving the open character with a change that has not settled", () => {
  setupDeletions();
  let ctx: AppContext;
  let reload: () => void;

  /** The app on Kael, whose tier has just changed from 1 to 2. */
  beforeEach(async () => {
    window.__useManualClock = true;
    reload = watchReloads();
    const { getVersionHistory } = await tabOn("current");
    const { createAppContext } = await import("@/app/appContext");
    const { registerAppEventListeners } = await import("@/app/appEvents");
    const { VersionHistoryService } = await import("@/services/versionHistoryService");
    await (await import("@/i18n/index")).initI18n();

    ctx = createAppContext();
    ctx.actions = {
      renderCharacterSheet: async () => {},
      updateVersionNavigator: async () => {},
    };
    const history = await getVersionHistory();
    await history.saveVersion(named("Kael", { tier: 1 }), "Initial state", 1);
    ctx.versionHistoryService = new VersionHistoryService(history, ctx.clock);
    registerAppEventListeners(ctx);
    ctx.characterStore.show(named("Kael", { tier: 1 }));
    ctx.characterStore.edit((character) => ({ ...character, tier: 2 }));
    await openList();
  });

  afterEach(() => {
    delete window.__useManualClock;
  });

  async function expectRecorded(tiers: number[]): Promise<void> {
    const history = await (await tabOn("current")).getVersionHistory();
    const versions = await history.getAllVersions();
    expect(versions.map(({ character }) => character.tier)).toEqual(tiers);
  }

  it("records the change before another one is opened", async () => {
    document.querySelectorAll<HTMLElement>('[data-testid="character-open"]')[1].click();

    await vi.waitFor(() => expect(reload).toHaveBeenCalled());
    expect(window.sessionStorage.getItem(OPEN_CHARACTER_KEY)).toBe("mira");
    await expectRecorded([1, 2]);
  });

  it("records it before an import replaces the character, and does not save it over that", async () => {
    const text = JSON.stringify({ character: named("Kael", { tier: 5 }) });
    vi.stubGlobal("showOpenFilePicker", async () => [
      { getFile: async () => ({ text: async () => text }) },
    ]);
    find("import-button")!.click();
    await vi.waitFor(() => expect(find("import-replace")).not.toBeNull());

    find("import-replace")!.click();

    await vi.waitFor(() => expect(reload).toHaveBeenCalled());
    // As the app does when the page unloads
    await ctx.autoSaveService.flush();
    expect((await (await tabOn("current")).loadCharacterState())?.tier).toBe(5);
    await expectRecorded([1, 2]);
  });
});
