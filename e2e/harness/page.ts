import type { NavigationResult, PageDriver, RouteHandler, Viewport } from "./engine";
import { Locator, sleep, type TextMatcher } from "./locator";

export const BASE_URL =
  process.env["E2E_BASE_URL"] ?? `http://localhost:${Number(process.env["E2E_PORT"] ?? 8080)}`;

/** Glob → RegExp with `**` spanning segments and `*` within one. */
export function globToRegExp(glob: string): RegExp {
  let re = "";
  for (let i = 0; i < glob.length; i += 1) {
    const c = glob[i]!;
    if (c === "*") {
      if (glob[i + 1] === "*") {
        re += ".*";
        i += 1;
      } else re += "[^/]*";
    } else if (c === "?") re += ".";
    else re += c.replace(/[.+^${}()|[\]\\]/g, "\\$&");
  }
  return new RegExp(`^${re}$`);
}

/** Page facade the specs use. Everything goes through the engine-neutral driver. */
export class Page {
  constructor(readonly driver: PageDriver) {}

  get keyboard() {
    return this.driver.keyboard;
  }

  get mouse() {
    const m = this.driver.mouse;
    return { ...m, wheel: (dx: number, dy: number) => m.wheel(dx, dy) };
  }

  private root() {
    return new Locator(this.driver, []);
  }

  locator(selector: string) {
    return this.root().locator(selector);
  }
  getByTestId(id: string) {
    return this.root().getByTestId(id);
  }
  getByRole(role: string, options?: { name?: TextMatcher; exact?: boolean }) {
    return this.root().getByRole(role, options);
  }
  getByLabel(text: TextMatcher, options?: { exact?: boolean }) {
    return this.root().getByLabel(text, options);
  }
  getByPlaceholder(text: TextMatcher, options?: { exact?: boolean }) {
    return this.root().getByPlaceholder(text, options);
  }
  getByText(text: TextMatcher, options?: { exact?: boolean }) {
    return this.root().getByText(text, options);
  }

  goto(
    path: string,
    options: { waitUntil?: "load" | "domcontentloaded" | "networkidle" } = {},
  ): Promise<NavigationResult | null> {
    return this.driver.goto(new URL(path, BASE_URL).toString(), options.waitUntil ?? "load");
  }

  reload() {
    return this.driver.reload();
  }

  url() {
    return this.driver.url();
  }

  title() {
    return this.driver.title();
  }

  async waitForLoadState(state: "networkidle" | "load" | "domcontentloaded", options: { timeout?: number } = {}) {
    if (state === "networkidle") await this.driver.waitForNetworkIdle(options.timeout ?? 15_000);
  }

  waitForTimeout(ms: number) {
    return sleep(ms);
  }

  setViewportSize(viewport: Viewport) {
    return this.driver.setViewport(viewport);
  }

  viewportSize() {
    return this.driver.viewport();
  }

  /** `fn` must be self-contained: it is serialised into the page. */
  evaluate<T, A = unknown>(fn: ((arg: A) => T | Promise<T>) | string, arg?: A): Promise<T> {
    if (typeof fn === "string") return this.driver.evaluate<T>(fn);
    return this.driver.evaluate<T>(`(${fn.toString()})(${JSON.stringify(arg ?? null)})`);
  }

  /** Runs before any page script on every navigation in this test. */
  addInitScript<A>(fn: (arg: A) => void, arg: A) {
    return this.driver.addInitScript(`(${fn.toString()})(${JSON.stringify(arg)})`);
  }

  route(glob: string, handler: RouteHandler) {
    return this.driver.route(globToRegExp(glob), handler);
  }

  /** Raw Chrome DevTools Protocol session, for genuine touch input. */
  protocol() {
    return this.driver.protocol();
  }

  screenshot(options: { path: string }) {
    return this.driver.screenshot(options.path);
  }
}
