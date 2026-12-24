import { getOpenCharacter, type AppContext } from "./appContext";

/** Offer Quick Export in the header once the open character has a file to go to. */
export function syncExportButtons(ctx: AppContext): void {
  ctx.currentSheet?.setHeaderHasRememberedLocation(
    getOpenCharacter(ctx).exportManager.hasRememberedLocation()
  );
  ctx.currentSheet?.rerender();
}
