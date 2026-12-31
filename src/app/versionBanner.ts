import { ensureBodyContainer } from "./bodyContainer";
import { hideContinuingNotice } from "./continuingNotice";
import { showRestoredVersion, showVersion } from "./showVersion";
import { VersionWarningBanner } from "@/components/VersionWarningBanner";
import type { AppContext } from "./appContext";

/** Sync the old-version warning banner with `versionState`. */
export function syncVersionWarning(ctx: AppContext): void {
  const versionState = ctx.versionState;
  if (!versionState) return;

  const bannerContainer = ensureBodyContainer("version-warning-banner-container");

  if (versionState.isViewingOldVersion()) {
    hideContinuingNotice();
    const metadata = versionState.getCurrentVersionMetadata();
    if (metadata) {
      const options = {
        description: metadata.description,
        timestamp: metadata.timestamp,
        clock: ctx.clock,
        onReturn: async (): Promise<void> => {
          if (!ctx.versionState) return;
          await showVersion(ctx, ctx.versionState.restoreToLatest());
        },
        onRestore: async (): Promise<void> => {
          if (!ctx.versionState) return;
          await ctx.versionState.restoreCurrentVersion();
          await showRestoredVersion(ctx, ctx.versionState.getLatestCharacter());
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
