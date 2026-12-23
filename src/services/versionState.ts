import { Character } from "@/types/character";
import { VersionHistoryManager } from "@/storage/versionHistory";
import { CharacterVersion } from "@/types/versionHistory";
import { sanitizeCharacter } from "@/utils/characterSanitizer";
import type { Clock } from "@/services/clock";
import { restoredDescription } from "./versionDescriptionText.js";

/** The old version an edit started from, and what undoing that edit brings back. */
interface Continuation {
  versionId: string;
  versionCharacter: Character;
  latestCharacter: Character;
}

export class VersionState {
  private latestCharacter: Character;
  private displayedCharacter: Character;
  private currentVersionIndex: number;
  private versionHistory: VersionHistoryManager;
  private allVersions: CharacterVersion[] = [];
  private continuation: Continuation | null = null;
  private clock: Clock;

  constructor(latestCharacter: Character, versionHistory: VersionHistoryManager, clock: Clock) {
    this.clock = clock;
    this.latestCharacter = latestCharacter;
    this.displayedCharacter = latestCharacter;
    this.versionHistory = versionHistory;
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

  getDisplayedCharacter(): Character {
    return this.displayedCharacter;
  }

  getLatestCharacter(): Character {
    return this.latestCharacter;
  }

  setLatestCharacter(character: Character): void {
    this.latestCharacter = character;
    if (!this.isViewingOldVersion()) {
      this.displayedCharacter = character;
    }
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
    // viewing an old version — and, since restoreCurrentVersion() promotes
    // displayedCharacter to latestCharacter, this also keeps a restore from
    // permanently dropping the image.
    return {
      ...sanitizedCharacter,
      portrait: this.latestCharacter.portrait,
    };
  }

  async navigateToVersion(index: number): Promise<void> {
    const character = this.buildCharacterFromVersion(index);
    this.currentVersionIndex = index;
    this.displayedCharacter = character;
  }

  /**
   * Pure accessor: returns the Character snapshot at the given index
   * without touching currentVersionIndex/displayedCharacter. Used by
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

  async navigateBackward(): Promise<void> {
    if (this.currentVersionIndex > 0) {
      await this.navigateToVersion(this.currentVersionIndex - 1);
    }
  }

  async navigateForward(): Promise<void> {
    if (this.currentVersionIndex < this.allVersions.length - 1) {
      await this.navigateToVersion(this.currentVersionIndex + 1);
    }
  }

  restoreToLatest(): void {
    this.currentVersionIndex = this.allVersions.length - 1;
    this.displayedCharacter = this.latestCharacter;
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

  /** Undo continueFromOldVersion: show the old version again. False when there is none. */
  returnToContinuedVersion(): boolean {
    if (!this.continuation) return false;
    this.latestCharacter = this.continuation.latestCharacter;
    this.displayedCharacter = this.continuation.versionCharacter;
    this.currentVersionIndex = this.findVersionIndexById(this.continuation.versionId);
    return true;
  }

  forgetContinuation(): void {
    this.continuation = null;
  }

  /** Make `character` the latest one and leave any old version for it. */
  showAsLatest(character: Character): void {
    this.latestCharacter = character;
    this.restoreToLatest();
  }

  /**
   * Restore current displayed version by saving it as a new version at the end
   * This is different from restoreToLatest - it takes the old version and makes it the new latest
   */
  async restoreCurrentVersion(): Promise<void> {
    if (!this.isViewingOldVersion()) {
      return;
    }

    const metadata = this.getCurrentVersionMetadata();
    if (!metadata) {
      return;
    }

    const description = restoredDescription(metadata.description);
    await this.versionHistory.saveVersion(this.displayedCharacter, description, this.clock.now());

    this.latestCharacter = this.displayedCharacter;

    await this.reload();

    this.currentVersionIndex = this.allVersions.length - 1;
    this.displayedCharacter = this.latestCharacter;
  }

  /**
   * Restore the version at an explicit index by saving it as a new version
   * at the end - a generalization of restoreCurrentVersion() for Comparison
   * View, where the version to restore is whichever pane's button was
   * clicked, not necessarily "the" displayed/current version.
   */
  async restoreVersionAtIndex(index: number): Promise<void> {
    if (index === this.allVersions.length - 1) {
      return;
    }

    const character = this.buildCharacterFromVersion(index);
    const version = this.allVersions[index];
    const description = restoredDescription(version.description);
    await this.versionHistory.saveVersion(character, description, this.clock.now());

    this.latestCharacter = character;
    await this.reload();
  }

  async reload(): Promise<void> {
    this.allVersions = await this.versionHistory.getAllVersions();
    // Every current caller reloads specifically because a new version was
    // just created (squash, restore, explicit save), so jumping to it and
    // showing it is always the right outcome here - there's no "were we
    // viewing latest" case to preserve, since currentVersionIndex is set to
    // the newest index unconditionally just below.
    if (this.allVersions.length > 0) {
      this.currentVersionIndex = this.allVersions.length - 1;
    }
    this.displayedCharacter = this.latestCharacter;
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
