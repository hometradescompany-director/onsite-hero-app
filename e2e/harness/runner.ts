import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, afterEach as vAfterEach, beforeEach as vBeforeEach, describe as vDescribe, it } from "vitest";
import type { BrowserEngine, BrowserSession, Viewport } from "./engine";
import { Page } from "./page";
import { puppeteerEngine } from "./puppeteer-engine";

/** Engine selection. Only Puppeteer is implemented; the seam accepts others. */
function selectEngine(): BrowserEngine {
  const wanted = process.env["E2E_ENGINE"] ?? "puppeteer";
  if (wanted !== "puppeteer") {
    throw new Error(`E2E_ENGINE=${wanted} is not implemented; only "puppeteer" is available.`);
  }
  return puppeteerEngine;
}

export const DEFAULT_VIEWPORT: Viewport = { width: 1280, height: 900 };
const DEFAULT_TIMEOUT = 45_000;
export const ARTIFACT_DIR = process.env["E2E_ARTIFACT_DIR"] ?? "test-results/e2e";

let session: BrowserSession | null = null;
let current: { page: Page; skip: (note?: string) => void } | null = null;
const timeoutStack: number[] = [DEFAULT_TIMEOUT];

export interface Fixtures {
  page: Page;
}

type Body = (fixtures: Fixtures) => Promise<void> | void;

function fixtures(): Fixtures {
  if (!current) throw new Error("No browser page: the e2e harness setup did not run.");
  return { page: current.page };
}

function slug(s: string) {
  return s.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").slice(0, 120);
}

async function captureFailure(name: string, error: unknown) {
  if (!current) return;
  const dir = join(ARTIFACT_DIR, slug(name));
  mkdirSync(dir, { recursive: true });
  const driver = current.page.driver;
  await driver.screenshot(join(dir, "failure.png")).catch(() => {});
  const html = await driver.html().catch(() => "");
  writeFileSync(join(dir, "page.html"), html);
  writeFileSync(
    join(dir, "failure.txt"),
    `url: ${driver.url()}\n\n${error instanceof Error ? error.stack ?? error.message : String(error)}\n`,
  );
}

/** Installed by the Vitest setup file: one browser per worker, one fresh page per test. */
export function installLifecycle() {
  beforeAll(async () => {
    session = await selectEngine().launch();
  }, 60_000);
  afterAll(async () => {
    await session?.close();
    session = null;
  });
  vBeforeEach(async (ctx) => {
    if (!session) throw new Error("Browser session failed to launch");
    const driver = await session.newPage(DEFAULT_VIEWPORT);
    current = { page: new Page(driver), skip: (note) => ctx.skip(note) };
  });
  vAfterEach(async () => {
    await current?.page.driver.close();
    current = null;
  });
}

function wrap(name: string, body: Body) {
  return async () => {
    try {
      await body(fixtures());
    } catch (error) {
      await captureFailure(name, error);
      throw error;
    }
  };
}

function test(name: string, body: Body) {
  it(name, wrap(name, body), timeoutStack[timeoutStack.length - 1]);
}

test.describe = (name: string, body: () => void) => {
  vDescribe(name, () => {
    timeoutStack.push(timeoutStack[timeoutStack.length - 1]!);
    try {
      body();
    } finally {
      timeoutStack.pop();
    }
  });
};

test.beforeEach = (body: Body) => vBeforeEach(wrap("beforeEach", body), 60_000);
test.afterEach = (body: Body) => vAfterEach(async () => body(fixtures()), 60_000);

/** Per-describe options. Only `viewport` is meaningful for this suite. */
test.use = (options: { viewport?: Viewport }) => {
  if (options.viewport) {
    const vp = options.viewport;
    vBeforeEach(async () => {
      await fixtures().page.setViewportSize(vp);
    });
  }
};

/** Applies to tests registered after it in the enclosing describe. */
test.setTimeout = (ms: number) => {
  timeoutStack[timeoutStack.length - 1] = ms;
};

/** Runtime skip from inside a test body. */
test.skip = (condition: boolean, reason?: string) => {
  if (condition) current?.skip(reason);
};

export { test };
