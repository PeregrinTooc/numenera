import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CrossTabChannel } from "@/services/crossTabChannel";
import { MockBroadcastChannel } from "../factories/mockBroadcastChannel";

describe("CrossTabChannel", () => {
  beforeEach(() => {
    vi.stubGlobal("BroadcastChannel", MockBroadcastChannel);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("connects on an insecure origin, which has no crypto.randomUUID", () => {
    vi.stubGlobal("crypto", { getRandomValues: crypto.getRandomValues.bind(crypto) });

    const [one, other] = [new CrossTabChannel(), new CrossTabChannel()];

    expect(one.tabId).not.toBe(other.tabId);
  });
});
