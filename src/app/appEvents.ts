import type { AppContext } from "./appContext";
import { recordEdit } from "./recordEdit";

function handleCharacterUpdated(ctx: AppContext): void {
  if (ctx.characterBeforeUpdate) {
    const character = ctx.characterStore.get();
    recordEdit(ctx, ctx.characterBeforeUpdate, character);
    ctx.characterBeforeUpdate = globalThis.structuredClone(character);
  }
}

// Registered once: the listeners read the context at fire time. Registering per
// render would stack them (each render builds a new closure that
// removeEventListener cannot match), firing the handler once per prior render.
export function registerAppEventListeners(ctx: AppContext, app: HTMLElement): void {
  ctx.characterStore.onEdit((before, after) => {
    recordEdit(ctx, before, after);
    void ctx.actions.renderCharacterSheet(after, true);
  });

  app.addEventListener("recovery-updated", () => {
    ctx.currentSheet?.rerender();
  });

  app.addEventListener("character-updated", () => handleCharacterUpdated(ctx));

  // The settings panel lives in the sheet's header
  app.addEventListener("settings-updated", () => {
    ctx.currentSheet?.rerender();
  });
}
