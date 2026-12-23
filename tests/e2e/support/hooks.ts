import { performance } from "node:perf_hooks";
import { Before, After, BeforeAll, AfterAll } from "@cucumber/cucumber";
import { chromium, webkit, devices, Browser } from "@playwright/test";
import { CustomWorld } from "./world";
import { resolveDevice } from "./device.js";
import { createDsls } from "./dsls.js";
import { waitForInitialVersionSaved } from "./app-ready.js";
import { BASE_URL } from "./serverUrl.js";

let browser: Browser;

const DEVICE = resolveDevice(process.env.DEVICE);
const ENGINES = { chromium, webkit } as const;

BeforeAll({ timeout: 60000 }, async function () {
  browser = await ENGINES[DEVICE.engine].launch({
    headless: !process.env.HEADED,
    // Optional escape hatch for environments where Playwright's pinned
    // browser download isn't reachable. Unset by default (undefined), so
    // normal local/CI runs are unaffected and use Playwright's own browser.
    // PW_EXEC_PATH points at a Chromium binary; never hand it to WebKit.
    executablePath:
      DEVICE.engine === "chromium" ? process.env.PW_EXEC_PATH || undefined : undefined,
  });
});

Before(async function (this: CustomWorld) {
  // Locale is pinned to en-US: i18next's LanguageDetector falls back to
  // navigator.language, which otherwise inherits the host OS locale. Step
  // definitions assert on hardcoded English strings, so an unpinned locale
  // makes every scenario fail deterministically on a non-English machine
  // (doesn't show up in CI, which already runs en-US).
  const descriptor = devices[DEVICE.descriptor];
  if (!descriptor) throw new Error(`Playwright has no device "${DEVICE.descriptor}"`);
  this.context = await browser.newContext({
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
  await this.context.addInitScript("globalThis.__name = (fn) => fn;");

  // On the context, so that a second tab gets it too. It runs before the app
  // boots, so the app creates its ManualClock instead of the system clock.
  await this.context.addInitScript(() => {
    window.__useManualClock = true;
  });

  this.page = await this.context.newPage();
  Object.assign(this, createDsls(this.page, DEVICE));

  this.page.on("console", (msg) => {
    const text = msg.text();
    if (
      text.includes("[VersionHistoryService]") ||
      text.includes("[performSquash]") ||
      text.includes("[save-completed]") ||
      text.includes("[UNDO]") ||
      text.includes("[renderCharacterSheet]") ||
      text.includes("[character-updated]") ||
      text.includes("[Abilities.render]") ||
      text.includes("[collection-updated]")
    ) {
      console.log(`[Browser Console] ${text}`);
    }
  });

  // Clears through the app's own test APIs (window.__testStorage /
  // window.__testVersionHistory) rather than indexedDB.deleteDatabase(),
  // because the page we just navigated to has already booted the app and
  // opened its own connections to these exact databases. A delete request
  // against a database the same page holds open fires "blocked" instead of
  // succeeding; clearing through the already-open connections avoids that.
  //
  // On a fresh store the app saves its initial version at the end of its
  // asynchronous boot, which page.goto can return before. Clearing before that
  // save lands lets it arrive afterwards as a stale version, which the next boot
  // then reconciles into an extra one.
  await this.page.goto(BASE_URL);
  await waitForInitialVersionSaved(this.page);
  await this.storageHelper.clearStorage();
  await this.storageHelper.clearVersions();

  await this.page.waitForLoadState("networkidle");
});

After(async function (this: CustomWorld) {
  await this.page?.close();
  await this.context?.close();
});

// WebKit occasionally fails to exit after every scenario has passed. Playwright
// then force-kills it once its own 30 s close timeout runs out, so this hook
// must outlast that window instead of failing at the same moment.
const SLOW_CLOSE_MS = 5000;

AfterAll({ timeout: 60000 }, async function () {
  const started = performance.now();
  await browser?.close();
  const elapsed = Math.round(performance.now() - started);
  if (elapsed > SLOW_CLOSE_MS) console.warn(`Closing ${DEVICE.engine} took ${elapsed} ms`);
});
