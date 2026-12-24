/** The page is left for another one, and kept to be shown again as it was. */
export function enterBackForwardCache(): void {
  window.dispatchEvent(new window.PageTransitionEvent("pagehide", { persisted: true }));
}

export function returnFromBackForwardCache(): void {
  window.dispatchEvent(new window.PageTransitionEvent("pageshow", { persisted: true }));
}
