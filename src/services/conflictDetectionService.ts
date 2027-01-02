import type { Clock } from "@/services/clock";
import type { Character } from "@/types/character";
import { generateETag } from "@/utils/etag";

import { CrossTabChannel, type ConflictMessage } from "./crossTabChannel.js";

export type ConflictResolution = "load-remote" | "save-local";

export interface ConflictDetail {
  localEtag: string;
  remoteEtag: string;
  remoteTimestamp: number;
  resolve: (resolution: ConflictResolution) => void;
}

/** A state of the character that another tab has recorded or left behind. */
interface RemoteState {
  etag: string;
  timestamp: number;
  characterName?: string;
}

export class ConflictDetectionService {
  private transport: CrossTabChannel;
  private currentEtag: string | null = null;
  // Remote update received while nothing here was unrecorded; lets us detect
  // stale state when the user starts editing
  private remoteVersionReceived: RemoteState | null = null;

  /** Called when another tab is gone; `mayReturn` if its page waits in the back/forward cache. */
  onTabClosed: (mayReturn: boolean) => void = () => {};

  constructor(
    private readonly clock: Clock,
    private readonly hasUnrecordedChanges: () => boolean
  ) {
    this.transport = new CrossTabChannel((message) => this.handleMessage(message));

    // A phone can close a tab without beforeunload. The channel stays open, because the page can
    // come back from the back/forward cache.
    window.addEventListener("pagehide", ({ persisted }) => this.announceLeaving(persisted));
  }

  /**
   * Only with unrecorded changes: the other tabs have heard of everything else, and comparing could
   * take a change that waits to be stored there for one made here.
   */
  private announceLeaving(mayReturn: boolean): void {
    if (this.hasUnrecordedChanges()) this.transport.broadcast({ type: "tab-closed", mayReturn });
  }

  private handleMessage(message: ConflictMessage): void {
    switch (message.type) {
      case "version-saved":
        this.handleVersionSaved(message);
        break;
      case "tab-opened":
        window.dispatchEvent(new CustomEvent("tab-opened", { detail: { tabId: message.tabId } }));
        break;
      case "tab-closed":
        this.onTabClosed(message.mayReturn === true);
        break;
    }
  }

  private handleVersionSaved(message: ConflictMessage): void {
    if (!message.etag || !message.timestamp) {
      return;
    }

    const { etag, timestamp, characterName } = message;
    this.offerOrAsk({ etag, timestamp, characterName });
  }

  private offerOrAsk(remote: RemoteState): void {
    if (this.hasUnrecordedChanges() && this.currentEtag !== remote.etag) {
      this.emitConflict(remote.etag, remote.timestamp);
    } else {
      this.remoteVersionReceived = remote;

      window.dispatchEvent(new CustomEvent("newer-version-available", { detail: remote }));
    }
  }

  private emitConflict(remoteEtag: string, remoteTimestamp: number): void {
    const conflictDetail: ConflictDetail = {
      localEtag: this.currentEtag || "",
      remoteEtag,
      remoteTimestamp,
      resolve: (resolution: ConflictResolution) => {
        this.resolveConflict(resolution, remoteEtag);
      },
    };

    window.dispatchEvent(new CustomEvent("version-conflict", { detail: conflictDetail }));
  }

  private resolveConflict(resolution: ConflictResolution, remoteEtag: string): void {
    window.dispatchEvent(
      new CustomEvent("conflict-resolved", {
        detail: { resolution, remoteEtag },
      })
    );

    this.transport.broadcast({
      type: "conflict-resolved",
      etag: resolution === "save-local" ? this.currentEtag || undefined : remoteEtag,
    });
  }

  public async notifyVersionSaved(character: Character): Promise<void> {
    const etag = await generateETag(character as unknown as Record<string, unknown>);
    this.currentEtag = etag;

    this.transport.broadcast({
      type: "version-saved",
      etag,
      timestamp: this.clock.now(),
      characterName: character.name,
    });
  }

  public async setCurrentEtag(character: Character): Promise<void> {
    this.currentEtag = await generateETag(character as unknown as Record<string, unknown>);
  }

  /** Offer what another tab has left in storage, or ask about it. */
  public async offerStored(stored: Character): Promise<void> {
    const etag = await generateETag(stored);
    this.offerOrAsk({ etag, timestamp: this.clock.now(), characterName: stored.name });
  }

  /** Emit a conflict when the user's changes build on a state another tab has since replaced. */
  public checkForStaleState(): void {
    if (!this.remoteVersionReceived || !this.hasUnrecordedChanges()) return;

    if (this.remoteVersionReceived.etag !== this.currentEtag) {
      this.emitConflict(this.remoteVersionReceived.etag, this.remoteVersionReceived.timestamp);
      this.remoteVersionReceived = null;
    }
  }

  public close(): void {
    this.transport.close();
  }
}
