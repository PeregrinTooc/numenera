import { ensureBodyContainer } from "./bodyContainer";
import { CompareView } from "@/components/CompareView";
import { showRestoredVersion } from "./showVersion";
import type { AppContext } from "./appContext";

export function openCompareView(ctx: AppContext): void {
  const versionState = ctx.versionState;
  if (!versionState) return;

  const rightIndex = versionState.getCurrentVersionIndex();
  const leftIndex = Math.max(0, rightIndex - 1);

  ctx.compareView = new CompareView({
    versionState,
    layoutStore: ctx.layoutStore,
    initialLeftIndex: leftIndex,
    initialRightIndex: rightIndex,
    onExit: () => closeCompareView(ctx),
    onRestored: () => void showRestoredVersion(ctx, versionState.getLatestCharacter()),
  });

  const compareViewContainer = ensureBodyContainer("compare-view-container");
  ctx.compareView.mount(compareViewContainer);
}

function closeCompareView(ctx: AppContext): void {
  if (ctx.compareView) {
    ctx.compareView.unmount();
    ctx.compareView = null;
  }
}
