// BroadcastChannel and MessageEvent are DOM globals
/* eslint-disable no-undef */

import type { CharacterId } from "@/storage/characterId";
import { createRandomId } from "@/utils/randomId";

export interface ConflictMessage {
  type: "version-saved" | "conflict-resolved" | "tab-opened" | "tab-closed" | "character-deleted";
  tabId: string;
  /** Missing in what a tab with an older app sends, which knows only the first character. */
  characterId?: CharacterId;
  etag?: string;
  timestamp?: number;
  characterName?: string;
}

type MessageListener = (message: ConflictMessage) => void;

/**
 * The way to the other tabs of the app: owns the BroadcastChannel and this tab's identity.
 * One per page, as a second one would take this tab's messages for those of another tab.
 */
export class CrossTabChannel {
  readonly tabId: string;
  private channel: BroadcastChannel;
  private listeners: MessageListener[] = [];

  constructor() {
    this.tabId = `tab-${createRandomId()}`;
    this.channel = new BroadcastChannel("numenera-character-sync");

    this.channel.onmessage = (event: MessageEvent) => {
      const message = event.data as ConflictMessage;
      if (message.tabId !== this.tabId) {
        this.listeners.forEach((listener) => listener(message));
      }
    };

    this.broadcast({ type: "tab-opened" });

    window.addEventListener("beforeunload", () => this.close());
  }

  /** `listener` gets every message another tab sends. */
  onMessage(listener: MessageListener): void {
    this.listeners.push(listener);
  }

  broadcast(message: Omit<ConflictMessage, "tabId">): void {
    this.channel.postMessage({ ...message, tabId: this.tabId });
  }

  close(): void {
    this.broadcast({ type: "tab-closed" });
    this.channel.close();
  }
}
