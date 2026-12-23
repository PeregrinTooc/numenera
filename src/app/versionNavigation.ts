import { ensureBodyContainer } from "./bodyContainer";
import { VersionNavigator } from "@/components/VersionNavigator";
import { loadComparisonViewEnabled } from "@/storage/comparisonViewPreference";
import { isPhoneViewport } from "@/utils/viewport";
import { openCompareView } from "./compareViewController";
import type { AppContext } from "./appContext";
import type { Character } from "@/types/character";

/**
 * Put the character of the version moved to on screen and bring the navigator
 * up to date. Null means there was no version to move to.
 */
export async function showVersion(ctx: AppContext, character: Character | null): Promise<void> {
  if (!character) return;
  await ctx.actions.renderCharacterSheet(character, true);
  await ctx.actions.updateVersionNavigator(false);
}

export async function updateVersionNavigator(ctx: AppContext, shouldReload = false): Promise<void> {
  const versionState = ctx.versionState;
  if (!versionState) {
    return;
  }

  // Only reload when explicitly requested (e.g., after creating a new version)
  // NOT after navigation, as that would reset to latest
  if (shouldReload) {
    await versionState.reload();
  }

  const versionCount = versionState.getVersionCount();
  const currentIndex = versionState.getCurrentVersionIndex();

  const handleNavigateBackward = async (): Promise<void> => {
    if (!ctx.versionState) return;

    // Comparison View is opt-in (settings) and unavailable on phone-width
    // viewports (two full sheets side by side don't fit there) - falls
    // back to the single-pane flow below in either of those cases. It
    // deliberately never calls versionState.navigateBackward(), so
    // opening/closing it never disturbs this single-pane position.
    if (loadComparisonViewEnabled() && !isPhoneViewport()) {
      openCompareView(ctx);
      return;
    }

    await showVersion(ctx, await ctx.versionState.navigateBackward());
  };

  const handleNavigateForward = async (): Promise<void> => {
    if (!ctx.versionState) return;
    await showVersion(ctx, await ctx.versionState.navigateForward());
  };

  const options = {
    versionCount,
    currentIndex,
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
    const versionState = ctx.versionState;
    if (versionState) {
      const wasViewingOld = versionState.isViewingOldVersion();
      await versionState.reload();

      if (wasViewingOld) {
        await ctx.actions.renderCharacterSheet(versionState.getLatestCharacter(), true);
      }

      await ctx.actions.updateVersionNavigator(true);
    }
  });
}
