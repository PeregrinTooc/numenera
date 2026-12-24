import { afterEach, describe, expect, it } from "vitest";
import { hideContinuingNotice, showContinuingNotice } from "@/app/continuingNotice";
import { find } from "./helpers/appFixture";

describe("the notice that an edit continues from an old version", () => {
  afterEach(hideContinuingNotice);

  it("names the version and says the newer one is kept, announced to screen readers", () => {
    showContinuingNotice(2);

    expect(find("continuing-notice")?.getAttribute("role")).toBe("status");
    expect(find("continuing-notice")?.textContent).toContain(
      "Continuing from version 2. Your newer version is still in the history."
    );
  });

  it("can be dismissed", () => {
    showContinuingNotice(2);

    find("continuing-notice-dismiss")?.click();

    expect(find("continuing-notice")).toBeNull();
  });
});
