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

export class ConflictDetectionService {
  private transport: CrossTabChannel;
  private currentEtag: string | null = null;
  // Remote update received while nothing here was unrecorded; lets us detect
  // stale state when the user starts editing
  private remoteVersionReceived: { etag: string; timestamp: number } | null = null;

  constructor(
    private readonly clock: Clock,
    private readonly hasUnrecordedChanges: () => boolean
  ) {
    this.transport = new CrossTabChannel((message) => this.handleMessage(message));
  }

  private handleMessage(message: ConflictMessage): void {
    switch (message.type) {
      case "version-saved":
        this.handleVersionSaved(message);
        break;
      case "request-latest":
        this.handleRequestLatest(message);
        break;
      case "respond-latest":
        this.handleRespondLatest(message);
        break;
      case "tab-opened":
        window.dispatchEvent(new CustomEvent("tab-opened", { detail: { tabId: message.tabId } }));
        break;
      case "tab-closed":
        break;
    }
  }

  private handleVersionSaved(message: ConflictMessage): void {
    if (!message.etag || !message.timestamp) {
      return;
    }

    if (this.hasUnrecordedChanges() && this.currentEtag !== message.etag) {
      this.emitConflict(message.etag, message.timestamp);
    } else {
      this.remoteVersionReceived = { etag: message.etag, timestamp: message.timestamp };

      window.dispatchEvent(
        new CustomEvent("newer-version-available", {
          detail: {
            etag: message.etag,
            timestamp: message.timestamp,
            characterName: message.characterName,
          },
        })
      );
    }
  }

  private handleRequestLatest(_message: ConflictMessage): void {
    if (this.currentEtag) {
      this.transport.broadcast({
        type: "respond-latest",
        etag: this.currentEtag,
        timestamp: this.clock.now(),
      });
    }
  }

  private handleRespondLatest(message: ConflictMessage): void {
    if (message.etag && message.etag !== this.currentEtag) {
      window.dispatchEvent(
        new CustomEvent("newer-version-available", {
          detail: {
            etag: message.etag,
            timestamp: message.timestamp,
          },
        })
      );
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
