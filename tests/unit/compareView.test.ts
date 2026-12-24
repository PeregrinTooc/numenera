import { DEFAULT_START_MS, ManualClock } from "@/services/manualClock";
import { describe, it, expect, beforeEach, vi } from "vitest";
import { CompareView } from "@/components/CompareView";
import { t } from "@/i18n/index";
import { FIRST_CHARACTER_ID } from "@/storage/characterId";
import { VersionHistoryService } from "@/services/versionHistoryService";
import { VersionState } from "@/services/versionState";
import { createTestCharacter } from "../factories/character.js";
import { seedVersions, setupRealVersionHistory } from "./helpers/realVersionHistory";
import { setupTestContainer } from "./helpers/testSetup.js";
import { restoredDescription } from "@/services/versionDescriptionText";
import { sharedLayoutStore } from "@/storage/layoutStorage";

describe("CompareView", () => {
  const history = setupRealVersionHistory();
  let versionState: VersionState;
  const getContainer = setupTestContainer();

  const createMockCharacter = (name: string) => createTestCharacter({ name });

  const onRestore = async (index: number): Promise<boolean> => {
    await versionState.restoreVersionAtIndex(index);
    return true;
  };

  async function setUpVersions(count: number): Promise<void> {
    await seedVersions(
      history.manager,
      Array.from({ length: count }, (_, i) => ({
        name: `Version ${i + 1}`,
        description: `Edit ${i + 1}`,
      }))
    );
    await versionState.init();
  }

  beforeEach(() => {
    const clock = new ManualClock();
    versionState = new VersionState(
      createMockCharacter("Latest"),
      history.manager,
      new VersionHistoryService(FIRST_CHARACTER_ID, history.manager, clock),
      clock
    );
  });

  it("seeds the right pane with the given index and the left pane one before it", async () => {
    await setUpVersions(5);
    const compareView = new CompareView({
      versionState,
      layoutStore: sharedLayoutStore,
      initialLeftIndex: 3,
      initialRightIndex: 4,
      onExit: vi.fn(),
      onRestore,
    });

    compareView.mount(getContainer());

    expect(
      getContainer().querySelector('[data-testid="compare-pane-left-counter"]')?.textContent
    ).toContain("4");
    expect(
      getContainer().querySelector('[data-testid="compare-pane-right-counter"]')?.textContent
    ).toContain("5");
  });

  it.each([
    { moved: "left", other: "right", movedShows: 3, otherShows: 5 },
    { moved: "right", other: "left", movedShows: 4, otherShows: 4 },
  ])(
    "moving the $moved pane's arrow does not move the $other pane",
    async ({ moved, other, movedShows, otherShows }) => {
      await setUpVersions(5);
      const compareView = new CompareView({
        versionState,
        layoutStore: sharedLayoutStore,
        initialLeftIndex: 3,
        initialRightIndex: 4,
        onExit: vi.fn(),
        onRestore,
      });
      compareView.mount(getContainer());

      (
        getContainer().querySelector(
          `[data-testid="compare-pane-${moved}-backward"]`
        ) as HTMLButtonElement
      ).click();
      await new Promise((resolve) => setTimeout(resolve, 0));

      const counter = (pane: string): string | null | undefined =>
        getContainer().querySelector(`[data-testid="compare-pane-${pane}-counter"]`)?.textContent;
      const ofFive = (version: number): string =>
        t("versionHistory.versionCounter")
          .replace("{{current}}", String(version))
          .replace("{{total}}", "5");
      expect(counter(moved)).toBe(ofFive(movedShows));
      expect(counter(other)).toBe(ofFive(otherShows));
    }
  );

  it("disables a pane's restore button when it already shows the latest version", async () => {
    await setUpVersions(5);
    const compareView = new CompareView({
      versionState,
      layoutStore: sharedLayoutStore,
      initialLeftIndex: 3,
      initialRightIndex: 4,
      onExit: vi.fn(),
      onRestore,
    });
    compareView.mount(getContainer());

    const rightRestore = getContainer().querySelector(
      '[data-testid="compare-pane-right-restore"]'
    ) as HTMLButtonElement;
    const leftRestore = getContainer().querySelector(
      '[data-testid="compare-pane-left-restore"]'
    ) as HTMLButtonElement;

    expect(rightRestore.disabled).toBe(true);
    expect(leftRestore.disabled).toBe(false);
  });

  it("restoring a pane shows it as the new latest version", async () => {
    await setUpVersions(5);
    const compareView = new CompareView({
      versionState,
      layoutStore: sharedLayoutStore,
      initialLeftIndex: 3,
      initialRightIndex: 4,
      onExit: vi.fn(),
      onRestore,
    });
    compareView.mount(getContainer());

    const leftRestore = getContainer().querySelector(
      '[data-testid="compare-pane-left-restore"]'
    ) as HTMLButtonElement;
    leftRestore.click();

    await vi.waitFor(() =>
      expect(
        getContainer().querySelector('[data-testid="compare-pane-left-counter"]')?.textContent
      ).toContain("Version 6 of 6")
    );
    const stored = await history.manager.getAllVersions();
    expect(stored[stored.length - 1].character.name).toBe("Version 4");
    expect(stored[stored.length - 1].description).toBe(restoredDescription("Edit 4"));
  });

  it("keeps the other pane pointing at the same version id after a restore evicts the oldest (FIFO)", async () => {
    // At the 99-version cap the next save evicts version 1 and shifts every
    // remaining index down by one.
    await setUpVersions(99);
    const compareView = new CompareView({
      versionState,
      layoutStore: sharedLayoutStore,
      initialLeftIndex: 49, // "Version 50" - this pane must not move
      initialRightIndex: 80, // not the latest, so its restore is meaningful
      onExit: vi.fn(),
      onRestore,
    });
    compareView.mount(getContainer());

    const rightRestore = getContainer().querySelector(
      '[data-testid="compare-pane-right-restore"]'
    ) as HTMLButtonElement;
    rightRestore.click();

    // Left pane was showing "Version 50" (id-50), which is now at index 48
    // (index 49 shifted down by one because id-1 was evicted).
    await vi.waitFor(() =>
      expect(
        getContainer().querySelector('[data-testid="compare-pane-left-counter"]')?.textContent
      ).toContain("49")
    );
  });

  it("calls onExit when the exit button is clicked", async () => {
    await setUpVersions(3);
    const onExit = vi.fn();
    const compareView = new CompareView({
      versionState,
      layoutStore: sharedLayoutStore,
      initialLeftIndex: 1,
      initialRightIndex: 2,
      onExit,
      onRestore,
    });
    compareView.mount(getContainer());

    (
      getContainer().querySelector('[data-testid="comparison-exit-button"]') as HTMLButtonElement
    ).click();

    expect(onExit).toHaveBeenCalled();
  });

  it("shows every changed field in the header, uncapped", async () => {
    await seedVersions(history.manager, [{ name: "Version 1", description: "Initial" }]);
    await history.manager.saveVersion(
      { ...createMockCharacter("Version 2"), tier: 2, shins: 99, armor: 3 },
      "Edit 1",
      DEFAULT_START_MS
    );
    await versionState.init();

    const compareView = new CompareView({
      versionState,
      layoutStore: sharedLayoutStore,
      initialLeftIndex: 0,
      initialRightIndex: 1,
      onExit: vi.fn(),
      onRestore,
    });
    compareView.mount(getContainer());

    const items = getContainer().querySelectorAll('[data-testid="comparison-header"] li');
    expect(items.length).toBeGreaterThan(3);
  });
});
