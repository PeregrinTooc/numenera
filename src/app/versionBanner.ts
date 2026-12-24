import { ensureBodyContainer } from "./bodyContainer";
import { hideContinuingNotice } from "./continuingNotice";
import { showRestoredVersion, showVersion } from "./showVersion";
import { VersionWarningBanner } from "@/components/VersionWarningBanner";
import { getOpenCharacter, type AppContext, type OpenCharacter } from "./appContext";
import type { VersionState } from "@/services/versionState";

/** Sync the old-version warning banner and the sheet's import-button state with `versionState`. */
export function syncVersionWarning(ctx: AppContext): void {
  const opened = getOpenCharacter(ctx);
  const versionState = opened.history?.state;
  const isViewingOldVersion = versionState?.isViewingOldVersion() ?? false;

  if (ctx.currentSheet) {
    ctx.currentSheet.setIsViewingOldVersion(isViewingOldVersion);
  }

  if (versionState && isViewingOldVersion) {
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
      await versionState.restoreCurrentVersion();
      await showRestoredVersion(ctx, opened, versionState.getLatestCharacter());
    },
  };
  if (ctx.versionWarningBanner) {
    ctx.versionWarningBanner.update(options);
  } else {
    ctx.versionWarningBanner = new VersionWarningBanner(options);
    ctx.versionWarningBanner.mount(ensureBodyContainer("version-warning-banner-container"));
  }
}
