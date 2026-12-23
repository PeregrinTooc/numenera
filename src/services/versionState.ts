import { Character } from "@/types/character";
import { VersionHistoryManager } from "@/storage/versionHistory";
import { CharacterVersion } from "@/types/versionHistory";
import { sanitizeCharacter } from "@/utils/characterSanitizer";
import type { Clock } from "@/services/clock";
import type { VersionHistoryService } from "@/services/versionHistoryService";
import { restoredDescription } from "./versionDescriptionText.js";

/** The old version an edit started from, and what undoing that edit brings back. */
interface Continuation {
  versionId: string;
  versionCharacter: Character;
  latestCharacter: Character;
}

export class VersionState {
  private latestCharacter: Character;
  private currentVersionIndex: number;
  private versionHistory: VersionHistoryManager;
  private historyService: VersionHistoryService;
  private allVersions: CharacterVersion[] = [];
  private continuation: Continuation | null = null;
  private clock: Clock;

  constructor(
    latestCharacter: Character,
    versionHistory: VersionHistoryManager,
    historyService: VersionHistoryService,
    clock: Clock
  ) {
    this.clock = clock;
    this.latestCharacter = latestCharacter;
    this.versionHistory = versionHistory;
    this.historyService = historyService;
    this.currentVersionIndex = -1; // -1 means viewing latest (not a historical version)
  }

  async init(): Promise<void> {
    this.allVersions = await this.versionHistory.getAllVersions();
    if (this.allVersions.length > 0) {
      this.currentVersionIndex = this.allVersions.length - 1;
    }
  }

  isViewingOldVersion(): boolean {
    return this.allVersions.length > 0 && this.currentVersionIndex < this.allVersions.length - 1;
  }

  getLatestCharacter(): Character {
    return this.latestCharacter;
  }

  setLatestCharacter(character: Character): void {
    this.latestCharacter = character;
  }

  getCurrentVersionIndex(): number {
    return this.currentVersionIndex;
  }

  getVersionCount(): number {
    return this.allVersions.length;
  }

  /**
   * Builds the Character for a stored version, without touching any
   * navigation state. Shared by navigateToVersion (which does mutate state)
   * and getCharacterAtVersion (which deliberately doesn't), so both apply
   * the same sanitize + portrait re-attachment.
   */
  private buildCharacterFromVersion(index: number): Character {
    if (index < 0 || index >= this.allVersions.length) {
      throw new Error(`Invalid version index: ${index}`);
    }

    const version = this.allVersions[index];
    // Snapshots are persisted in IndexedDB and can predate later Character
    // shape changes (e.g. the xp -> currentXp/totalXp split), so sanitize
    // on the way in rather than trusting the raw stored shape.
    const { character: sanitizedCharacter } = sanitizeCharacter(version.character);
    // Versions never store a portrait (see versionHistory.ts saveVersion),
    // so re-attach the current one rather than letting it disappear while
    // viewing an old version — and, since a restore makes this character the
    // latest one, this also keeps a restore from permanently dropping the image.
    return {
      ...sanitizedCharacter,
      portrait: this.latestCharacter.portrait,
    };
  }

  /** Move to the version at `index`; the character returned is the one to show. */
  async navigateToVersion(index: number): Promise<Character> {
    const character = this.buildCharacterFromVersion(index);
    this.currentVersionIndex = index;
    return character;
  }

  /**
   * Pure accessor: returns the Character snapshot at the given index
   * without touching currentVersionIndex. Used by
   * Comparison View's independent panes, which each track their own index
   * locally instead of sharing the single-pointer navigation state above.
   */
  getCharacterAtVersion(index: number): Character {
    return this.buildCharacterFromVersion(index);
  }

  /**
   * Stable id for the version at an index, and the reverse lookup. A pane
   * in Comparison View should track a version by this id rather than a raw
   * index, since versions are FIFO-capped at 99 (versionHistory.ts) — a
   * restore or new save can evict the oldest version and shift every later
   * index down by one, silently pointing a cached raw index at the wrong
   * version.
   */
  getVersionIdAtIndex(index: number): string {
    if (index < 0 || index >= this.allVersions.length) {
      throw new Error(`Invalid version index: ${index}`);
    }
    return this.allVersions[index].id;
  }

  findVersionIndexById(id: string): number {
    return this.allVersions.findIndex((version) => version.id === id);
  }

  /** Null when there is no earlier version. */
  async navigateBackward(): Promise<Character | null> {
    if (this.currentVersionIndex <= 0) return null;
    return this.navigateToVersion(this.currentVersionIndex - 1);
  }

  /** Null when there is no later version. */
  async navigateForward(): Promise<Character | null> {
    if (this.currentVersionIndex >= this.allVersions.length - 1) return null;
    return this.navigateToVersion(this.currentVersionIndex + 1);
  }

  /** Leave any old version; returns the latest character, to be shown. */
  restoreToLatest(): Character {
    this.currentVersionIndex = this.allVersions.length - 1;
    return this.latestCharacter;
  }

  /** Make `edited`, an edit of the old version on screen (`before`), the latest character. */
  continueFromOldVersion(before: Character, edited: Character): void {
    this.continuation = {
      versionId: this.getVersionIdAtIndex(this.currentVersionIndex),
      versionCharacter: before,
      latestCharacter: this.latestCharacter,
    };
    this.showAsLatest(edited);
  }

  /** The number of the version last continued from, or null when there is none. */
  getContinuedVersionNumber(): number | null {
    return this.continuation && this.findVersionIndexById(this.continuation.versionId) + 1;
  }

  /**
   * Undo continueFromOldVersion: move back to the old version and return its
   * character, to be shown. Null when there is none.
   */
  returnToContinuedVersion(): Character | null {
    if (!this.continuation) return null;
    this.latestCharacter = this.continuation.latestCharacter;
    this.currentVersionIndex = this.findVersionIndexById(this.continuation.versionId);
    return this.continuation.versionCharacter;
  }

  forgetContinuation(): void {
    this.continuation = null;
  }

  /** Make `character` the latest one and leave any old version for it. */
  showAsLatest(character: Character): void {
    this.latestCharacter = character;
    this.restoreToLatest();
  }

  /** Save the old version on screen as a new version, making it the latest. */
  async restoreCurrentVersion(): Promise<void> {
    await this.restoreVersionAtIndex(this.currentVersionIndex);
  }

  /**
   * Restore the version at an explicit index by saving it as a new version
   * at the end. Comparison View restores whichever pane's button was clicked,
   * which need not be the version this class is on.
   */
  async restoreVersionAtIndex(index: number): Promise<void> {
    if (index === this.allVersions.length - 1) {
      return;
    }

    const character = this.buildCharacterFromVersion(index);
    const version = this.allVersions[index];
    const description = restoredDescription(version.description);

    // Recorded first, a waiting edit cannot land after the restored version. The
    // copy above is already taken, as recording can shift indices or evict the version.
    await this.historyService.recordBuffer();
    await this.versionHistory.saveVersion(character, description, this.clock.now());

    this.latestCharacter = character;
    await this.reload();
  }

  async reload(): Promise<void> {
    this.allVersions = await this.versionHistory.getAllVersions();
    // Every current caller reloads specifically because a new version was
    // just created (squash, restore, explicit save), so jumping to it is
    // always the right outcome here - there's no "were we viewing latest"
    // case to preserve.
    if (this.allVersions.length > 0) {
      this.currentVersionIndex = this.allVersions.length - 1;
    }
  }

  getCurrentVersionMetadata(): { description: string; timestamp: Date } | null {
    if (this.currentVersionIndex >= 0 && this.currentVersionIndex < this.allVersions.length) {
      const version = this.allVersions[this.currentVersionIndex];
      return {
        description: version.description,
        timestamp: new Date(version.timestamp),
      };
    }
    return null;
  }
}
