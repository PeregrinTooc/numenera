import { ConflictDetectionService, RecordedState } from "@/services/conflictDetectionService";
import { ConflictWarningModal } from "@/components/ConflictWarningModal";
import type { VersionSquashedDetail } from "@/services/versionHistoryService";
import { generateETag } from "@/utils/etag";
import { activeHistoryService, type AppContext } from "./appContext";
import type { Character } from "@/types/character";

/** Multi-tab conflict detection: service, modal, and the events that feed it. */
export async function initConflictDetection(
  ctx: AppContext,
  initialCharacter: Character
): Promise<void> {
  const recordedState = new RecordedState(
    await generateETag(initialCharacter),
    () => (activeHistoryService(ctx)?.getBufferLength() ?? 0) > 0
  );
  const conflictDetectionService = new ConflictDetectionService(ctx.clock, () => recordedState);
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

  window.addEventListener("version-squashed", (event: Event) => {
    const { character } = (event as CustomEvent<VersionSquashedDetail>).detail;
    void conflictDetectionService.notifyVersionSaved(character);
  });
}
