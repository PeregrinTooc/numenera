import { ConflictDetectionService } from "@/services/conflictDetectionService";
import type { CrossTabChannel } from "@/services/crossTabChannel";
import { ConflictWarningModal } from "@/components/ConflictWarningModal";
import type { VersionSquashedDetail } from "@/services/versionHistoryService";
import type { AppContext } from "./appContext";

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

  window.addEventListener("version-squashed", (event: Event) => {
    const { characterId, character } = (event as CustomEvent<VersionSquashedDetail>).detail;
    void conflictDetectionService.notifyVersionSaved(characterId, character);
  });
}
