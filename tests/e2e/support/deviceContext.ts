import { devices, type Browser, type BrowserContext } from "@playwright/test";
import type { DeviceProfile } from "./device.js";

/** A browser that has never opened the app, on the given device: its storage starts empty. */
export async function newDeviceContext(
  browser: Browser,
  device: DeviceProfile
): Promise<BrowserContext> {
  // Locale is pinned to en-US: i18next's LanguageDetector falls back to
  // navigator.language, which otherwise inherits the host OS locale. Step
  // definitions assert on hardcoded English strings, so an unpinned locale
  // makes every scenario fail deterministically on a non-English machine
  // (doesn't show up in CI, which already runs en-US).
  const descriptor = devices[device.descriptor];
  if (!descriptor) throw new Error(`Playwright has no device "${device.descriptor}"`);
  const context = await browser.newContext({
    ...descriptor,
    // The desktop profile needs touch for tap() and the Chromium touch-gesture scenarios.
    hasTouch: true,
    locale: "en-US",
  });
  // tsx transpiles step definitions with esbuild's `keepNames`, which wraps
  // every named function/class in a `__name(fn, "fn")` helper. Playwright
  // serialises callbacks passed to page.evaluate/addInitScript and runs them
  // in the browser, where that helper does not exist. Define it as an
  // identity function before anything else runs. Passed as a string so the
  // shim itself is never transformed.
  await context.addInitScript("globalThis.__name = (fn) => fn;");

  // On the context, so that a second tab gets it too. It runs before the app
  // boots, so the app creates its ManualClock instead of the system clock.
  await context.addInitScript(() => {
    window.__useManualClock = true;
  });
  return context;
}
