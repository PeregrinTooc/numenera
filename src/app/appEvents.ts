import type { AppContext } from "./appContext";
import { recordEdit } from "./recordEdit";

// Registered once, so a change is handled once; the listeners read the context
// at fire time.
export function registerAppEventListeners(ctx: AppContext): void {
  ctx.characterStore.onEdit((before, after) => {
    recordEdit(ctx, before, after);
    void ctx.actions.renderCharacterSheet(after, true);
  });

  ctx.characterStore.onReplay((character) => {
    void ctx.actions.renderCharacterSheet(character, true);
    void ctx.actions.updateVersionNavigator(false);
    ctx.autoSaveService.requestSave();
  });
}
