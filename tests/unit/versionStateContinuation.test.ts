import { beforeEach, describe, expect, it } from "vitest";
import type { Character } from "@/types/character";
import { seedVersions } from "./helpers/realVersionHistory";
import { createMockCharacter, setupVersionState } from "./helpers/versionStateFixture";

describe("VersionState: continuing from an old version", () => {
  const fx = setupVersionState();
  let old: Character;
  const edited = createMockCharacter("Edited");

  beforeEach(async () => {
    await seedVersions(fx.versionHistory, [
      { name: "Version 1", description: "Initial" },
      { name: "Version 2", description: "Edit 1" },
      { name: "Version 3", description: "Edit 2" },
    ]);
    await fx.versionState.init();
    old = await fx.versionState.navigateToVersion(1);
    fx.versionState.continueFromOldVersion(old, edited);
  });

  it("makes the edited character the latest one", () => {
    expect(fx.versionState.isViewingOldVersion()).toBe(false);
    expect(fx.versionState.getLatestCharacter()).toBe(edited);
    expect(fx.versionState.getContinuedVersionNumber()).toBe(2);
  });

  it("keeps the edited character once the history is read again", async () => {
    await fx.versionState.reload();

    expect(fx.versionState.getLatestCharacter()).toBe(edited);
  });

  it("returns to the old version and brings the previous latest character back", () => {
    expect(fx.versionState.returnToContinuedVersion()).toBe(old);

    expect(fx.versionState.getCurrentVersionIndex()).toBe(1);
    expect(fx.versionState.getLatestCharacter()).toBe(fx.mockCharacter);
  });

  it("has nothing to return to once the continuation is forgotten", () => {
    fx.versionState.forgetContinuation();

    expect(fx.versionState.getContinuedVersionNumber()).toBeNull();
    expect(fx.versionState.returnToContinuedVersion()).toBeNull();
    expect(fx.versionState.getLatestCharacter()).toBe(edited);
  });
});
