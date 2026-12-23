// Events components dispatch to tell the app a character changed

import type { Character } from "@/types/character";

/** Ask the app to auto-save, dispatching from `target` so the event bubbles up to #app. */
export function notifyCharacterUpdated(target: EventTarget, character: Character): void {
  target.dispatchEvent(
    new CustomEvent("character-updated", { detail: character, bubbles: true, composed: true })
  );
}
