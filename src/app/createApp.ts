import { createAppContext, type AppContext } from "./appContext";
import { renderCharacterSheet } from "./renderCharacterSheet";
import { registerSaveFeedback } from "./saveFeedback";
import { registerVersionSquashedListener, updateVersionNavigator } from "./versionNavigation";

/** The app with its modules wired together, ready for `bootstrap`. */
export function createApp(): AppContext {
  const ctx = createAppContext();

  // Rendering and version navigation call each other; wire them here so neither
  // module imports the other.
  ctx.actions = {
    renderCharacterSheet: (character, skipImmediateSave) =>
      renderCharacterSheet(ctx, character, skipImmediateSave),
    updateVersionNavigator: (shouldReload) => updateVersionNavigator(ctx, shouldReload),
  };

  registerSaveFeedback(ctx);
  registerVersionSquashedListener(ctx);
  return ctx;
}
