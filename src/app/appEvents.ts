import type { AppContext } from "./appContext";
import { recordEdit } from "./recordEdit";

// Registered once: the listeners read the context at fire time. Registering per
// render would stack them (each render builds a new closure that
// removeEventListener cannot match), firing the handler once per prior render.
export function registerAppEventListeners(ctx: AppContext, app: HTMLElement): void {
  ctx.characterStore.onEdit((before, after) => {
    recordEdit(ctx, before, after);
    void ctx.actions.renderCharacterSheet(after, true);
  });

  ctx.characterStore.onReplay((character) => {
    void ctx.actions.renderCharacterSheet(character, true);
    void ctx.actions.updateVersionNavigator(false);
    ctx.autoSaveService.requestSave();
  });

  // The settings panel lives in the sheet's header
  app.addEventListener("settings-updated", () => {
    ctx.currentSheet?.rerender();
  });
}
