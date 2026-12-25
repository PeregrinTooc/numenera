import { ensureBodyContainer } from "./bodyContainer";
import { hideContinuingNotice } from "./continuingNotice";
import { showRestoredVersion, showVersion } from "./showVersion";
import { VersionWarningBanner } from "@/components/VersionWarningBanner";
import type { AppContext } from "./appContext";

/** Sync the old-version warning banner and the sheet's import-button state with `versionState`. */
export function syncVersionWarning(ctx: AppContext): void {
  const versionState = ctx.openCharacter.history?.state;
  if (!versionState) return;

  const isViewingOldVersion = versionState.isViewingOldVersion();

  if (ctx.currentSheet) {
    ctx.currentSheet.setIsViewingOldVersion(isViewingOldVersion);
  }

  const bannerContainer = ensureBodyContainer("version-warning-banner-container");

  if (isViewingOldVersion) {
    hideContinuingNotice();
    const metadata = versionState.getCurrentVersionMetadata();
    if (metadata) {
      const options = {
        description: metadata.description,
        timestamp: metadata.timestamp,
        clock: ctx.clock,
        onReturn: async (): Promise<void> => {
          await showVersion(ctx, versionState.restoreToLatest());
        },
        onRestore: async (): Promise<void> => {
          await versionState.restoreCurrentVersion();
          await showRestoredVersion(ctx, versionState.getLatestCharacter());
        },
      };
      if (!ctx.versionWarningBanner) {
        ctx.versionWarningBanner = new VersionWarningBanner(options);
        ctx.versionWarningBanner.mount(bannerContainer);
      } else {
        ctx.versionWarningBanner.update(options);
      }
    }
  } else {
    if (ctx.versionWarningBanner) {
      ctx.versionWarningBanner.unmount();
      ctx.versionWarningBanner = null;
    }
  }
}
