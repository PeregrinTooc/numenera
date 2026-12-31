import { performance } from "node:perf_hooks";
import { Before, After, BeforeAll, AfterAll } from "@cucumber/cucumber";
import { chromium, webkit, Browser } from "@playwright/test";
import { CustomWorld } from "./world";
import { resolveDevice } from "./device.js";
import { newDeviceContext } from "./deviceContext.js";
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
  this.context = await newDeviceContext(browser, DEVICE);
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
      text.includes("[Abilities.render]")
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
  // A scenario can use another device, which has a context of its own
  await Promise.all(browser.contexts().map((context) => context.close()));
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
