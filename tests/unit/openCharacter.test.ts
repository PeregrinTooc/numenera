import { describe, expect, it, vi } from "vitest";
import { createApp } from "@/app/createApp";
import { openCharacter } from "@/app/openCharacter";
import { lastOpenedCharacters } from "@/storage/lastOpenedCharacter";
import { loadCharacterState } from "@/storage/storageFactory";
import type { Attack } from "@/types/character";
import { createTestCharacter } from "../factories/character";
import {
  find,
  onScreen,
  recordedVersions,
  setupApp,
  storeCharacter,
  storedTier,
  withTier,
} from "./helpers/appFixture";

describe("opening a character", () => {
  const app = setupApp();

  it("shows each character with its own versions, there and back again", async () => {
    const kael = await storeCharacter("Kael", [1, 2, 3]);
    const mira = await storeCharacter("Mira", [1, 2]);

    await openCharacter(app.ctx, kael);
    expect(onScreen()).toEqual({ name: "Kael", versions: "Version 3 of 3" });
    await openCharacter(app.ctx, mira);
    expect(onScreen()).toEqual({ name: "Mira", versions: "Version 2 of 2" });
    await openCharacter(app.ctx, kael);
    expect(onScreen()).toEqual({ name: "Kael", versions: "Version 3 of 3" });
  });

  it("saves and records an edit under the character that is open", async () => {
    const kael = await storeCharacter("Kael", [1]);
    const mira = await storeCharacter("Mira", [1]);
    await openCharacter(app.ctx, kael);
    await openCharacter(app.ctx, mira);

    app.ctx.characterStore.edit(withTier(5));
    app.clock.advance(5000);

    await vi.waitFor(async () => {
      expect(await storedTier(mira)).toBe(5);
      expect(await recordedVersions(mira)).toEqual(["Mira 1", "Mira 5"]);
    });
    expect(await storedTier(kael)).toBe(1);
    expect(await recordedVersions(kael)).toEqual(["Kael 1"]);
  });

  it("stores a new character and starts its history", async () => {
    const id = crypto.randomUUID();

    await openCharacter(app.ctx, id, createTestCharacter({ name: "Fresh" }));

    expect(onScreen().name).toBe("Fresh");
    expect((await loadCharacterState(id))?.name).toBe("Fresh");
    expect(await recordedVersions(id)).toEqual(["Fresh 1"]);
  });

  it("starts one history when a new character is opened twice in a row", async () => {
    const id = crypto.randomUUID();
    const fresh = createTestCharacter({ name: "Fresh" });

    await Promise.all([openCharacter(app.ctx, id, fresh), openCharacter(app.ctx, id, fresh)]);

    expect(await recordedVersions(id)).toEqual(["Fresh 1"]);
  });

  it("ends on the character asked for last, even if another takes longer to open", async () => {
    const slow = await storeCharacter(
      "Slow",
      Array.from({ length: 40 }, (_, tier) => tier)
    );
    const quick = await storeCharacter("Quick");

    await Promise.all([openCharacter(app.ctx, slow), openCharacter(app.ctx, quick)]);

    expect(onScreen().name).toBe("Quick");
  });

  it("stays on the open character when the other one is not stored", async () => {
    await openCharacter(app.ctx, await storeCharacter("Kael", [1, 2]));

    await expect(openCharacter(app.ctx, "gone")).rejects.toThrow("gone");

    expect(onScreen()).toEqual({ name: "Kael", versions: "Version 2 of 2" });
    await openCharacter(app.ctx, await storeCharacter("Mira"));
    expect(onScreen().name).toBe("Mira");
  });

  describe("that cannot be shown", () => {
    const unshowable = createTestCharacter({ name: "Odd", attacks: [{} as Attack] });

    it("stays on the open one, which takes the next edit and is opened next time", async () => {
      const kael = await storeCharacter("Kael", [1, 2]);
      await openCharacter(app.ctx, kael);

      await expect(openCharacter(app.ctx, "odd", unshowable)).rejects.toThrow();

      expect(onScreen()).toEqual({ name: "Kael", versions: "Version 2 of 2" });
      app.ctx.characterStore.edit(withTier(5));
      app.clock.advance(5000);
      await vi.waitFor(async () => {
        expect(await storedTier(kael)).toBe(5);
        expect(await recordedVersions(kael)).toEqual(["Kael 1", "Kael 2", "Kael 5"]);
      });
      expect(lastOpenedCharacters()).toEqual([kael, kael]);
      expect(await loadCharacterState("odd")).toBeNull();
    });

    it("stays on the old version that was on screen", async () => {
      await openCharacter(app.ctx, await storeCharacter("Kael", [1, 2]));
      find("version-nav-backward")!.click();
      await vi.waitFor(() => expect(find("version-warning-banner")).not.toBeNull());

      await expect(openCharacter(app.ctx, "odd", unshowable)).rejects.toThrow();

      expect(onScreen()).toEqual({ name: "Kael", versions: "Version 1 of 2" });
      expect(app.ctx.characterStore.get()).toMatchObject({ name: "Kael", tier: 1 });
      expect(find("version-warning-banner")).not.toBeNull();
    });

    it("leaves room for another one when none is open yet", async () => {
      const kael = await storeCharacter("Kael");
      const ctx = createApp();
      await expect(openCharacter(ctx, "odd", unshowable)).rejects.toThrow();

      expect(ctx.openCharacter).toBeNull();
      await openCharacter(ctx, kael);

      expect(onScreen().name).toBe("Kael");
    });
  });
});
