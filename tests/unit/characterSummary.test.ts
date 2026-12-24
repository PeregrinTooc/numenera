import { describe, expect, it } from "vitest";
import { summarizeCharacter } from "@/utils/characterSummary";

describe("the summary of a character", () => {
  const mira = { tier: 1, descriptor: "Clever", type: "Nano", focus: "Talks to Machines" };

  it.each([
    [{}, "Tier 1 Clever Nano who Talks to Machines"],
    [{ focus: "" }, "Tier 1 Clever Nano"],
    [{ descriptor: "" }, "Tier 1 Nano who Talks to Machines"],
    [{ type: " ", focus: "" }, "Tier 1 Clever"],
    [{ descriptor: "", type: "" }, "Tier 1 · Talks to Machines"],
    [{ descriptor: "", type: "", focus: " " }, "Tier 1"],
  ])("without what %j blanks out reads %s", (blank, summary) => {
    expect(summarizeCharacter({ ...mira, ...blank })).toBe(summary);
  });
});
