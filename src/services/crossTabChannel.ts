// BroadcastChannel and MessageEvent are DOM globals
/* eslint-disable no-undef */

import { characterNames } from "@/characters/characterNames";

export interface ConflictMessage {
  type: "version-saved" | "conflict-resolved" | "tab-opened" | "tab-closed";
  tabId: string;
  etag?: string;
  timestamp?: number;
  characterName?: string;
  /** With "tab-closed": the page waits in the back/forward cache. */
  mayReturn?: boolean;
}

/**
 * Transport for the conflict protocol: owns the BroadcastChannel and this
 * tab's identity, and delivers messages from other tabs to a handler.
 */
export class CrossTabChannel {
  readonly tabId: string;
  private channel: BroadcastChannel;

  constructor(onMessage: (message: ConflictMessage) => void) {
    this.tabId = `tab-${crypto.randomUUID()}`;
    this.channel = new BroadcastChannel(characterNames.tabChannel);

    this.channel.onmessage = (event: MessageEvent) => {
      const message = event.data as ConflictMessage;
      if (message.tabId !== this.tabId) {
        onMessage(message);
      }
    };

    this.broadcast({ type: "tab-opened" });
  }

  broadcast(message: Omit<ConflictMessage, "tabId">): void {
    this.channel.postMessage({ ...message, tabId: this.tabId });
  }

  close(): void {
    this.broadcast({ type: "tab-closed" });
    this.channel.close();
  }
}
