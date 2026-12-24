import { describe, expect, it } from "vitest";
import { bootstrap } from "@/app/bootstrap";
import { createApp } from "@/app/createApp";
import { IMPORT_FEEDBACK_DELAY_MS } from "@/app/importFeedback";
import type { Attack } from "@/types/character";
import { find, listedNames, onScreen, openList, withTier } from "./helpers/appFixture";
import {
  fileWith,
  finished,
  named,
  setupImport,
  startImport,
  stored,
} from "./helpers/importFixture";

const WITHOUT_MODIFIER = { name: "Punch", damage: 2, range: "Immediate" } as Attack;

describe("importing a character with a damaged entry", () => {
  const app = setupImport();

  it("repairs it with a note, and opens the character, also next time", async () => {
    await startImport(fileWith({ ...named("Odd"), attacks: [WITHOUT_MODIFIER] }));
    await finished();
    app.clock.advance(IMPORT_FEEDBACK_DELAY_MS);

    expect(onScreen().name).toBe("Odd");
    expect(find("attack-name-Punch")).not.toBeNull();
    expect(app.alert.mock.calls[0][0]).toContain("attacks[0].modifier");
    app.ctx.characterStore.edit(withTier(6));
    await app.ctx.autoSaveService.flush();
    expect(await stored()).toEqual(["Kael 2", "Mira 2", "Odd 6"]);

    document.body.innerHTML = '<div id="app"></div>';
    await bootstrap(createApp());

    expect(onScreen().name).toBe("Odd");
    await openList();
    expect(listedNames()).toEqual(["Kael", "Mira", "Odd"]);
  });
});
