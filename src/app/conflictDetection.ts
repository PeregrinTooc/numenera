import { ConflictDetectionService } from "@/services/conflictDetectionService";
import { ConflictWarningModal } from "@/components/ConflictWarningModal";
import type { VersionSquashedDetail } from "@/services/versionHistoryService";
import { activeHistoryService, type AppContext } from "./appContext";
import type { Character } from "@/types/character";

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
