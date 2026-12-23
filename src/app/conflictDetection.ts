import { ConflictDetectionService } from "@/services/conflictDetectionService";
import { ConflictWarningModal } from "@/components/ConflictWarningModal";
import type { AppContext } from "./appContext";
import type { Character } from "@/types/character";

/** Multi-tab conflict detection: service, modal, and the events that feed it. */
export async function initConflictDetection(
  ctx: AppContext,
  initialCharacter: Character
): Promise<void> {
  const conflictDetectionService = new ConflictDetectionService(ctx.clock);
  ctx.characterStore.onEdit((_before, after) => conflictDetectionService.markDirty(after));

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

  window.addEventListener("version-squashed", async () => {
    await conflictDetectionService.notifyVersionSaved(ctx.characterStore.get());
    conflictDetectionService.clearDirty();
  });
}
