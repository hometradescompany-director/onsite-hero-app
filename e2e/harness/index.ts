/**
 * Atlas browser test harness (Puppeteer, Chromium only).
 *
 *   import { test, expect, type Page, type Locator } from "./harness";
 *
 * Specs depend on this module only — never on an engine package — so a second
 * engine can be added behind `engine.ts` without touching any spec.
 */
export { test } from "./runner";
export { expect } from "./expect";
export { Page } from "./page";
export { Locator } from "./locator";
export type { BrowserEngine, PageDriver, Viewport } from "./engine";
