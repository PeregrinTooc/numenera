import { ConflictDetectionService } from "@/services/conflictDetectionService";
import { ConflictWarningModal } from "@/components/ConflictWarningModal";
import { reconcileVersionHistory } from "@/services/versionHistoryReconciliation";
import type { VersionSquashedDetail } from "@/services/versionHistoryService";
import { getVersionHistory, loadCharacterState, loadDeletionMark } from "@/storage/storageFactory";
import { generateETag } from "@/utils/etag";
import { activeHistoryService, latestCharacter, type AppContext } from "./appContext";
import type { Character } from "@/types/character";

/**
 * Another tab was closed with changes that it had stored, but not recorded. Without this, the next
 * change here would store this tab's own state over them.
 */
async function offerWhatClosedTabLeft(
  ctx: AppContext,
  conflictDetectionService: ConflictDetectionService,
  mayReturn: boolean
): Promise<void> {
  const mine = latestCharacter(ctx);
  // A deleted character can still be stored: a tab may have saved it once more when it closed.
  const stored = (await loadDeletionMark()) ? null : await loadCharacterState();
  if (!stored || (await generateETag(stored)) === (await generateETag(mine))) return;

  await conflictDetectionService.offerStored(stored);
  if (!mayReturn) await reconcileVersionHistory(await getVersionHistory(), stored, ctx.clock);
}

/** Multi-tab conflict detection: service, modal, and the events that feed it. */
export async function initConflictDetection(
  ctx: AppContext,
  initialCharacter: Character
): Promise<void> {
  const conflictDetectionService = new ConflictDetectionService(
    ctx.clock,
    () => (activeHistoryService(ctx)?.getBufferLength() ?? 0) > 0
  );
  ctx.characterStore.onEdit(() => conflictDetectionService.checkForStaleState());
  ctx.characterStore.onReplay(() => conflictDetectionService.checkForStaleState());

  conflictDetectionService.onTabClosed = (mayReturn) =>
    void offerWhatClosedTabLeft(ctx, conflictDetectionService, mayReturn);

  await conflictDetectionService.setCurrentEtag(initialCharacter);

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

  window.addEventListener("version-squashed", (event: Event) => {
    const { character } = (event as CustomEvent<VersionSquashedDetail>).detail;
    void conflictDetectionService.notifyVersionSaved(character);
  });
}
