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

const CHANNEL_NAME = "numenera-character-sync";

/**
 * The way to the other tabs of the app: owns the BroadcastChannel and this tab's identity.
 * One per page, as a second one would take this tab's messages for those of another tab.
 */
export class CrossTabChannel {
  readonly tabId: string;
  private channel: BroadcastChannel | null = null;
  private listeners: MessageListener[] = [];
  private returnListeners: (() => void)[] = [];

  constructor() {
    this.tabId = `tab-${createRandomId()}`;
    this.open();

    // A message to a page in the back/forward cache throws it out of there, so it must not listen
    window.addEventListener("pagehide", () => this.close());
    window.addEventListener("pageshow", ({ persisted }) => {
      if (!persisted) return;
      this.open();
      this.returnListeners.forEach((listener) => listener());
    });
  }

  private open(): void {
    this.channel = new BroadcastChannel(CHANNEL_NAME);
    this.channel.onmessage = (event: MessageEvent) => {
      const message = event.data as ConflictMessage;
      if (message.tabId !== this.tabId) {
        this.listeners.forEach((listener) => listener(message));
      }
    };
    this.broadcast({ type: "tab-opened" });
  }

  /** `listener` gets every message another tab sends, unless the page is in the back/forward cache. */
  onMessage(listener: MessageListener): void {
    this.listeners.push(listener);
  }

  /** `listener` runs when the page is back from the back/forward cache, and may have missed messages. */
  onReturn(listener: () => void): void {
    this.returnListeners.push(listener);
  }

  broadcast(message: Omit<ConflictMessage, "tabId">): void {
    // A page that is being left still finishes what the others have to hear of
    const channel = this.channel ?? new BroadcastChannel(CHANNEL_NAME);
    channel.postMessage({ ...message, tabId: this.tabId });
    if (channel !== this.channel) channel.close();
  }

  close(): void {
    this.broadcast({ type: "tab-closed" });
    this.channel?.close();
    this.channel = null;
  }
}
