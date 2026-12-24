import type { Clock } from "@/services/clock";
import { FIRST_CHARACTER_ID, type CharacterId } from "@/storage/characterId";
import type { Character } from "@/types/character";
import { generateETag } from "@/utils/etag";

import type { CrossTabChannel, ConflictMessage } from "./crossTabChannel.js";

export type ConflictResolution = "load-remote" | "save-local";

export interface ConflictDetail {
  localEtag: string;
  remoteEtag: string;
  remoteTimestamp: number;
  resolve: (resolution: ConflictResolution) => void;
}

/** What this tab knows of the recorded versions of one character. */
export class RecordedState {
  /** Recorded by another tab; the user's next change here would build on a stale state. */
  remoteVersion: { etag: string; timestamp: number } | null = null;

  constructor(
    readonly characterId: CharacterId,
    /** The version this tab's character builds on. */
    public etag: string,
    readonly hasUnrecordedChanges: () => boolean
  ) {}
}

export class ConflictDetectionService {
  constructor(
    private readonly otherTabs: CrossTabChannel,
    private readonly clock: Clock,
    /** The open character's, or null while there is none to compare with. */
    private readonly recordedState: () => RecordedState | null
  ) {
    otherTabs.onMessage((message) => this.handleMessage(message));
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
        break;
    }
  }

  /** Null unless `characterId` is the character that is open. */
  private recordedStateOf(characterId: CharacterId): RecordedState | null {
    const recorded = this.recordedState();
    return recorded?.characterId === characterId ? recorded : null;
  }

  private handleVersionSaved(message: ConflictMessage): void {
    const recorded = this.recordedStateOf(message.characterId ?? FIRST_CHARACTER_ID);
    if (!recorded || !message.etag || !message.timestamp) {
      return;
    }

    if (recorded.hasUnrecordedChanges() && recorded.etag !== message.etag) {
      this.emitConflict(recorded, message.etag, message.timestamp);
    } else {
      recorded.remoteVersion = { etag: message.etag, timestamp: message.timestamp };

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

  private emitConflict(recorded: RecordedState, remoteEtag: string, remoteTimestamp: number): void {
    const conflictDetail: ConflictDetail = {
      localEtag: recorded.etag,
      remoteEtag,
      remoteTimestamp,
      resolve: (resolution: ConflictResolution) => {
        this.resolveConflict(recorded, resolution, remoteEtag);
      },
    };

    window.dispatchEvent(new CustomEvent("version-conflict", { detail: conflictDetail }));
  }

  private resolveConflict(
    recorded: RecordedState,
    resolution: ConflictResolution,
    remoteEtag: string
  ): void {
    window.dispatchEvent(
      new CustomEvent("conflict-resolved", {
        detail: { resolution, remoteEtag },
      })
    );

    this.otherTabs.broadcast({
      type: "conflict-resolved",
      etag: resolution === "save-local" ? recorded.etag : remoteEtag,
    });
  }

  /** Tell the other tabs that `character` has been recorded as a version. */
  public async notifyVersionSaved(characterId: CharacterId, character: Character): Promise<void> {
    // Read before waiting: another character may be open by the time the etag is there
    const recorded = this.recordedStateOf(characterId);
    const etag = await generateETag(character);
    if (recorded) recorded.etag = etag;

    this.otherTabs.broadcast({
      type: "version-saved",
      characterId,
      etag,
      timestamp: this.clock.now(),
      characterName: character.name,
    });
  }

  /** Emit a conflict when the user's changes build on a state another tab has since replaced. */
  public checkForStaleState(): void {
    const recorded = this.recordedState();
    if (!recorded?.remoteVersion || !recorded.hasUnrecordedChanges()) return;

    const { etag, timestamp } = recorded.remoteVersion;
    if (etag !== recorded.etag) {
      this.emitConflict(recorded, etag, timestamp);
      recorded.remoteVersion = null;
    }
  }
}
