import { ensureBodyContainer } from "./bodyContainer";
import { hideContinuingNotice } from "./continuingNotice";
import { showRestoredVersion, showVersion } from "./showVersion";
import { VersionWarningBanner } from "@/components/VersionWarningBanner";
import { getOpenCharacter, type AppContext, type OpenCharacter } from "./appContext";
import type { VersionState } from "@/services/versionState";
import { logger } from "@/utils/logger";

/** Show the old-version warning banner while an old version is on screen. */
export function syncVersionWarning(ctx: AppContext): void {
  const opened = getOpenCharacter(ctx);
  const versionState = opened.history?.state;

  if (versionState?.isViewingOldVersion()) {
    hideContinuingNotice();
    showOldVersionBanner(ctx, opened, versionState);
  } else {
    ctx.versionWarningBanner?.unmount();
    ctx.versionWarningBanner = null;
  }
}

function showOldVersionBanner(
  ctx: AppContext,
  opened: OpenCharacter,
  versionState: VersionState
): void {
  const metadata = versionState.getCurrentVersionMetadata();
  if (!metadata) return;

  const options = {
    description: metadata.description,
    timestamp: metadata.timestamp,
    clock: ctx.clock,
    onReturn: () => showVersion(ctx, versionState.restoreToLatest()),
    onRestore: async (): Promise<void> => {
      try {
        await versionState.restoreCurrentVersion();
        await showRestoredVersion(ctx, opened, versionState.getLatestCharacter());
      } catch (error) {
        // Continuing is fine: the old version stays on screen, or its character was just deleted
        logger.error("Failed to restore the version:", error);
      }
    },
  };
  if (ctx.versionWarningBanner) {
    ctx.versionWarningBanner.update(options);
  } else {
    ctx.versionWarningBanner = new VersionWarningBanner(options);
    ctx.versionWarningBanner.mount(ensureBodyContainer("version-warning-banner-container"));
  }
}
