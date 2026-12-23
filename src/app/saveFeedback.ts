import { render } from "lit-html";
import { forwardAutoSaveFailures } from "@/services/autoSaveFailureBridge";
import {
  STORAGE_WRITE_FAILED_EVENT,
  type StorageWriteFailedDetail,
} from "@/storage/storageWriteFailure";
import type { AppContext } from "./appContext";

function renderSaveIndicator(ctx: AppContext): void {
  const indicatorContainer = document.getElementById("save-indicator-container");
  if (indicatorContainer) {
    render(ctx.saveIndicator.render(), indicatorContainer);
  }
}

/** Wire auto-save outcomes (success timestamp, write failures) to the save indicator. */
export function registerSaveFeedback(ctx: AppContext): void {
  // A failed auto-save and a failed fire-and-forget persist both end up as one
  // storage-write-failed event; show it until the next successful save clears it.
  forwardAutoSaveFailures(ctx.autoSaveService);
  window.addEventListener(STORAGE_WRITE_FAILED_EVENT, (event: Event) => {
    ctx.saveIndicator.showError((event as CustomEvent<StorageWriteFailedDetail>).detail.reason);
    renderSaveIndicator(ctx);
  });

  ctx.autoSaveService.on("save-completed", async (event) => {
    const date = new Date(event.timestamp);
    const hours = date.getHours().toString().padStart(2, "0");
    const minutes = date.getMinutes().toString().padStart(2, "0");
    const seconds = date.getSeconds().toString().padStart(2, "0");
    const formattedTime = `${hours}:${minutes}:${seconds}`;

    ctx.saveIndicator.updateTimestamp(formattedTime);

    const { versionState, versionHistoryService } = ctx;
    if (versionState && versionHistoryService) {
      // Only reload if buffer is empty (meaning squash just completed), and never
      // under an old version on screen: reloading moves on to the latest one
      if (
        versionHistoryService.getBufferLength() === 0 &&
        !versionHistoryService.isTimerActive() &&
        !versionState.isViewingOldVersion()
      ) {
        await versionState.reload();
        await ctx.actions.updateVersionNavigator(false);
      }
    }

    // Only re-render the indicator, not the full sheet
    // Full sheet re-render would cause flash during drag-drop operations
    renderSaveIndicator(ctx);
  });
}
