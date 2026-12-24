import { ConflictDetectionService } from "@/services/conflictDetectionService";
import type { CrossTabChannel } from "@/services/crossTabChannel";
import { ConflictWarningModal } from "@/components/ConflictWarningModal";
import type { VersionSquashedDetail } from "@/services/versionHistoryService";
import { getVersionHistory } from "@/storage/storageFactory";
import { logger } from "@/utils/logger";
import { getOpenCharacter, type AppContext } from "./appContext";

/** Multi-tab conflict detection: service, modal, and the events that feed it. */
export function registerConflictDetection(ctx: AppContext, otherTabs: CrossTabChannel): void {
  const conflictDetectionService = new ConflictDetectionService(
    otherTabs,
    ctx.clock,
    () => ctx.openCharacter?.history?.recorded ?? null
  );
  ctx.characterStore.onEdit(() => conflictDetectionService.checkForStaleState());
  ctx.characterStore.onReplay(() => conflictDetectionService.checkForStaleState());

  const appEl = document.getElementById("app");
  if (appEl) {
    new ConflictWarningModal(appEl, ctx.clock);
  }

  window.addEventListener("conflict-resolved", async (event: Event) => {
    const customEvent = event as CustomEvent<{ resolution: string; remoteEtag: string }>;
    const { resolution } = customEvent.detail;

    if (resolution === "load-remote") {
      window.location.reload();
    }
  });

  const lookForMissedVersion = (): void => {
    noticeMissedVersion(ctx, conflictDetectionService).catch((error) => {
      // Continuing is fine: the next version another tab records is noticed again
      logger.error("Failed to look for a version recorded meanwhile:", error);
    });
  };
  window.addEventListener("character-opened", lookForMissedVersion);
  otherTabs.onReturn(lookForMissedVersion);

  window.addEventListener("version-squashed", (event: Event) => {
    const { characterId, character } = (event as CustomEvent<VersionSquashedDetail>).detail;
    void conflictDetectionService.notifyVersionSaved(characterId, character);
  });
}

/**
 * Look for a version another tab has recorded while this one did not hear of it, as the
 * character was still being loaded or the page was in the back/forward cache.
 */
async function noticeMissedVersion(
  ctx: AppContext,
  conflictDetectionService: ConflictDetectionService
): Promise<void> {
  const { id, history } = getOpenCharacter(ctx);
  if (!history) return;

  const versions = await (await getVersionHistory(id)).getAllVersions();
  const latest = versions[versions.length - 1];
  if (latest && history.state.findVersionIndexById(latest.id) === -1) {
    conflictDetectionService.handleVersionSaved(id, latest.etag, latest.timestamp);
  }
}
