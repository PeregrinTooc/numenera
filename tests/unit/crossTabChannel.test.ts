import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CrossTabChannel, type ConflictMessage } from "@/services/crossTabChannel";
import { MockBroadcastChannel } from "../factories/mockBroadcastChannel";
import { enterBackForwardCache, returnFromBackForwardCache } from "./helpers/pageLifecycle";

describe("CrossTabChannel", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("connects on an insecure origin, which has no crypto.randomUUID", () => {
    vi.stubGlobal("BroadcastChannel", MockBroadcastChannel);
    vi.stubGlobal("crypto", { getRandomValues: crypto.getRandomValues.bind(crypto) });

    const [one, other] = [new CrossTabChannel(), new CrossTabChannel()];

    expect(one.tabId).not.toBe(other.tabId);
  });

  describe("in the back/forward cache", () => {
    let otherTab: InstanceType<typeof window.BroadcastChannel>;
    let sent: ConflictMessage[];
    let received: ConflictMessage[];
    let channel: CrossTabChannel;

    beforeEach(() => {
      channel = new CrossTabChannel();
      received = [];
      channel.onMessage((message) => received.push(message));
      otherTab = new window.BroadcastChannel("numenera-character-sync");
      sent = [];
      otherTab.onmessage = ({ data }) => sent.push(data as ConflictMessage);
    });

    afterEach(() => {
      otherTab.close();
      channel.close();
    });

    const sendFromOtherTab = (characterId: string): void =>
      otherTab.postMessage({ type: "character-deleted", tabId: "other", characterId });

    /** Messages arrive in order, so once this one has, so have those before it. */
    async function untilReceived(characterId: string): Promise<void> {
      sendFromOtherTab(characterId);
      await vi.waitFor(() => expect(received.at(-1)?.characterId).toBe(characterId));
    }

    it("listens to no other tab, as a message would throw the page out of the cache", async () => {
      await untilReceived("before");
      enterBackForwardCache();
      sendFromOtherTab("meanwhile");
      returnFromBackForwardCache();

      await untilReceived("after");

      expect(received.map(({ characterId }) => characterId)).toEqual(["before", "after"]);
    });

    it("still tells the others what it finishes on the way there, and what it does later", async () => {
      enterBackForwardCache();
      channel.broadcast({ type: "character-deleted", characterId: "on the way" });
      returnFromBackForwardCache();
      channel.broadcast({ type: "character-deleted", characterId: "back again" });

      await vi.waitFor(() =>
        expect(sent.map(({ characterId }) => characterId).filter(Boolean)).toEqual([
          "on the way",
          "back again",
        ])
      );
    });

    it("says when the page is back, as it may have missed something", () => {
      const onReturn = vi.fn();
      channel.onReturn(onReturn);

      window.dispatchEvent(new window.PageTransitionEvent("pageshow", { persisted: false }));
      expect(onReturn).not.toHaveBeenCalled();

      enterBackForwardCache();
      returnFromBackForwardCache();
      expect(onReturn).toHaveBeenCalledOnce();
    });
  });
});
