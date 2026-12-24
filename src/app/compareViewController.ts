import { ensureBodyContainer } from "./bodyContainer";
import { CompareView } from "@/components/CompareView";
import { showRestoredVersion } from "./showVersion";
import { getOpenCharacter, type AppContext } from "./appContext";

export function openCompareView(ctx: AppContext): void {
  const opened = getOpenCharacter(ctx);
  if (!opened.history) return;

  const versionState = opened.history.state;
  const rightIndex = versionState.getCurrentVersionIndex();
  const leftIndex = Math.max(0, rightIndex - 1);

  ctx.compareView = new CompareView({
    versionState,
    layoutStore: opened.layoutStore,
    initialLeftIndex: leftIndex,
    initialRightIndex: rightIndex,
    onExit: () => closeCompareView(ctx),
    onRestored: () => void showRestoredVersion(ctx, opened, versionState.getLatestCharacter()),
  });

  const compareViewContainer = ensureBodyContainer("compare-view-container");
  ctx.compareView.mount(compareViewContainer);
}

export function closeCompareView(ctx: AppContext): void {
  if (ctx.compareView) {
    ctx.compareView.unmount();
    ctx.compareView = null;
  }
}
