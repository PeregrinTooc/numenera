import { ensureBodyContainer } from "./bodyContainer";
import { VersionNavigator } from "@/components/VersionNavigator";
import { loadComparisonViewEnabled } from "@/storage/comparisonViewPreference";
import { isPhoneViewport } from "@/utils/viewport";
import { openCompareView } from "./compareViewController";
import { showVersion } from "./showVersion";
import { getOpenCharacter, type AppContext } from "./appContext";

export async function updateVersionNavigator(ctx: AppContext, shouldReload = false): Promise<void> {
  // Only reload when explicitly requested (e.g., after creating a new version)
  // NOT after navigation, as that would reset to latest
  if (shouldReload) {
    await getOpenCharacter(ctx).history?.state.reload();
  }

  // Read after the reload: another character may be open by then
  const versionState = getOpenCharacter(ctx).history?.state;
  if (!versionState) {
    ctx.versionNavigator?.unmount();
    ctx.versionNavigator = null;
    return;
  }

  const handleNavigateBackward = async (): Promise<void> => {
    // Comparison View is opt-in (settings) and unavailable on phone-width
    // viewports (two full sheets side by side don't fit there) - falls
    // back to the single-pane flow below in either of those cases. It
    // deliberately never calls versionState.navigateBackward(), so
    // opening/closing it never disturbs this single-pane position.
    if (loadComparisonViewEnabled() && !isPhoneViewport()) {
      openCompareView(ctx);
      return;
    }

    await showVersion(ctx, await versionState.navigateBackward());
  };

  const handleNavigateForward = async (): Promise<void> => {
    await showVersion(ctx, await versionState.navigateForward());
  };

  const options = {
    versionCount: versionState.getVersionCount(),
    currentIndex: versionState.getCurrentVersionIndex(),
    onNavigateBackward: handleNavigateBackward,
    onNavigateForward: handleNavigateForward,
  };

  if (!ctx.versionNavigator) {
    ctx.versionNavigator = new VersionNavigator(options);

    const navigatorContainer = ensureBodyContainer("version-navigator-container");
    ctx.versionNavigator.mount(navigatorContainer);
  } else {
    ctx.versionNavigator.update(options);
  }
}

export function registerVersionSquashedListener(ctx: AppContext): void {
  window.addEventListener("version-squashed", async () => {
    const recorded = ctx.openCharacter;
    const versionState = recorded?.history?.state;
    if (!versionState) return;

    const wasViewingOld = versionState.isViewingOldVersion();
    await versionState.reload();
    if (ctx.openCharacter !== recorded) return;

    if (wasViewingOld) {
      await ctx.actions.renderCharacterSheet(versionState.getLatestCharacter(), true);
    }
    await ctx.actions.updateVersionNavigator(true);
  });
}
