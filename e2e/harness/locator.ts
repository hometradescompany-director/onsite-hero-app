import type { PageDriver } from "./engine";
import { INPAGE_ENGINE } from "./inpage";

export type TextMatcher = string | RegExp;
export type RoleOptions = { name?: TextMatcher; exact?: boolean; level?: number };

type Match = { value: string; exact?: boolean } | { re: string; flags: string };

export type Step =
  | { kind: "css"; selector: string }
  | { kind: "testid"; value: string }
  | { kind: "role"; role: string; name?: Match; level?: number }
  | { kind: "label"; text: Match }
  | { kind: "placeholder"; text: Match }
  | { kind: "text"; text: Match }
  | { kind: "hasText"; text: Match }
  | { kind: "nth"; index: number };

export function toMatch(m: TextMatcher, exact?: boolean): Match {
  return typeof m === "string" ? { value: m, exact } : { re: m.source, flags: m.flags.replace("g", "") };
}

export const ACTION_TIMEOUT = 10_000;
const POLL_MS = 100;

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Run `fn(elements, arg)` in the page against the elements this chain resolves to. */
export function runInPage<T>(driver: PageDriver, chain: Step[], fnSource: string, arg?: unknown) {
  const expr = `(async () => { ${INPAGE_ENGINE}; const els = window.__atlasLocate(${JSON.stringify(
    chain,
  )}); return await (${fnSource})(els, ${JSON.stringify(arg ?? null)}); })()`;
  return driver.evaluate<T>(expr);
}

export class StrictModeError extends Error {}

function describeChain(chain: Step[]): string {
  return chain
    .map((s) => {
      switch (s.kind) {
        case "css":
          return `locator(${JSON.stringify(s.selector)})`;
        case "testid":
          return `getByTestId(${JSON.stringify(s.value)})`;
        case "role":
          return `getByRole(${JSON.stringify(s.role)}${s.name ? `, ${JSON.stringify(s.name)}` : ""})`;
        case "nth":
          return `nth(${s.index})`;
        default:
          return `${s.kind}(${JSON.stringify((s as { text: Match }).text)})`;
      }
    })
    .join(".");
}

type ElementState =
  | { state: "missing" }
  | { state: "strict"; count: number }
  | { state: "hidden" }
  | { state: "disabled" }
  | { state: "moving" }
  | { state: "obscured"; by: string }
  | { state: "ready"; x: number; y: number };

const ACTIONABLE = String.raw`async (els, opts) => {
  if (els.length === 0) return { state: "missing" };
  if (els.length > 1) return { state: "strict", count: els.length };
  var el = els[0];
  el.scrollIntoView({ block: "center", inline: "center", behavior: "instant" });
  if (!window.__atlasVisible(el)) return { state: "hidden" };
  if (opts.enabled && (el.disabled || el.getAttribute("aria-disabled") === "true")) return { state: "disabled" };
  var a = el.getBoundingClientRect();
  await new Promise(function (r) { requestAnimationFrame(function () { requestAnimationFrame(r); }); });
  var b = el.getBoundingClientRect();
  if (a.x !== b.x || a.y !== b.y || a.width !== b.width || a.height !== b.height) return { state: "moving" };
  var x = b.x + b.width / 2, y = b.y + b.height / 2;
  if (opts.hit) {
    var hit = document.elementFromPoint(x, y);
    if (!hit || !(hit === el || el.contains(hit) || (hit.closest && hit.closest("label") && el.labels && Array.prototype.indexOf.call(el.labels, hit.closest("label")) !== -1))) {
      return { state: "obscured", by: hit ? hit.tagName.toLowerCase() + (hit.id ? "#" + hit.id : "") : "nothing" };
    }
  }
  return { state: "ready", x: x, y: y };
}`;

export class Locator {
  constructor(
    readonly driver: PageDriver,
    readonly chain: Step[],
  ) {}

  private with(step: Step) {
    return new Locator(this.driver, [...this.chain, step]);
  }

  toString() {
    return describeChain(this.chain);
  }

  locator(selector: string) {
    return this.with({ kind: "css", selector });
  }
  getByTestId(value: string) {
    return this.with({ kind: "testid", value });
  }
  getByRole(role: string, options: RoleOptions = {}) {
    return this.with({
      kind: "role",
      role,
      name: options.name === undefined ? undefined : toMatch(options.name, options.exact),
      level: options.level,
    });
  }
  getByLabel(text: TextMatcher, options: { exact?: boolean } = {}) {
    return this.with({ kind: "label", text: toMatch(text, options.exact) });
  }
  getByPlaceholder(text: TextMatcher, options: { exact?: boolean } = {}) {
    return this.with({ kind: "placeholder", text: toMatch(text, options.exact) });
  }
  getByText(text: TextMatcher, options: { exact?: boolean } = {}) {
    return this.with({ kind: "text", text: toMatch(text, options.exact) });
  }
  filter(options: { hasText: TextMatcher }) {
    return this.with({ kind: "hasText", text: toMatch(options.hasText) });
  }
  first() {
    return this.with({ kind: "nth", index: 0 });
  }
  last() {
    return this.with({ kind: "nth", index: -1 });
  }
  nth(index: number) {
    return this.with({ kind: "nth", index });
  }

  evalAll<T>(fnSource: string, arg?: unknown) {
    return runInPage<T>(this.driver, this.chain, fnSource, arg);
  }

  count() {
    return this.evalAll<number>("(els) => els.length");
  }

  /** Wait until exactly one element resolves; then run `fnSource(el, arg)`. */
  private async one<T>(fnSource: string, arg?: unknown, timeout = ACTION_TIMEOUT): Promise<T> {
    const deadline = Date.now() + timeout;
    for (;;) {
      const r = await this.evalAll<{ n: number; v?: T }>(
        `async (els, arg) => els.length === 1 ? { n: 1, v: await (${fnSource})(els[0], arg) } : { n: els.length }`,
        arg,
      );
      if (r.n === 1) return r.v as T;
      if (r.n > 1) throw new StrictModeError(`strict mode violation: ${this} resolved to ${r.n} elements`);
      if (Date.now() > deadline) throw new Error(`Timed out after ${timeout}ms waiting for ${this}`);
      await sleep(POLL_MS);
    }
  }

  private async actionable(opts: { enabled: boolean; hit: boolean }, timeout = ACTION_TIMEOUT) {
    const deadline = Date.now() + timeout;
    let last: ElementState = { state: "missing" };
    for (;;) {
      last = await this.evalAll<ElementState>(ACTIONABLE, opts);
      if (last.state === "ready") return last;
      if (last.state === "strict") {
        throw new StrictModeError(`strict mode violation: ${this} resolved to ${last.count} elements`);
      }
      if (Date.now() > deadline) {
        throw new Error(`Timed out after ${timeout}ms waiting for ${this} to be actionable (last state: ${JSON.stringify(last)})`);
      }
      await sleep(POLL_MS);
    }
  }

  async click(options: { force?: boolean } = {}) {
    const p = await this.actionable({ enabled: !options.force, hit: !options.force });
    await this.driver.mouse.click(p.x, p.y);
  }

  async dblclick(options: { force?: boolean } = {}) {
    const p = await this.actionable({ enabled: !options.force, hit: !options.force });
    await this.driver.mouse.click(p.x, p.y);
    await this.driver.mouse.click(p.x, p.y);
    await this.one(`(el) => { el.dispatchEvent(new MouseEvent("dblclick", { bubbles: true, detail: 2 })); }`);
  }

  /** `fn` must be self-contained: it is serialised into the page. */
  evaluate<T, A = unknown>(fn: (el: Element, arg: A) => T, arg?: A) {
    return this.one<T>(fn.toString(), arg);
  }

  async focus() {
    await this.one("(el) => { el.focus(); }");
  }

  async fill(value: string) {
    await this.actionable({ enabled: true, hit: false });
    await this.one(
      String.raw`(el, v) => {
        el.focus();
        if (el.isContentEditable) { el.textContent = v; el.dispatchEvent(new InputEvent("input", { bubbles: true })); return; }
        var proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
        Object.getOwnPropertyDescriptor(proto, "value").set.call(el, v);
        el.dispatchEvent(new Event("input", { bubbles: true }));
        el.dispatchEvent(new Event("change", { bubbles: true }));
      }`,
      value,
    );
  }

  clear() {
    return this.fill("");
  }

  /** Real key events, one character at a time. */
  async type(text: string) {
    await this.focus();
    await this.driver.keyboard.type(text);
  }

  async press(key: string) {
    await this.focus();
    await this.driver.keyboard.press(key);
  }

  async selectOption(value: string) {
    await this.actionable({ enabled: true, hit: false });
    const ok = await this.one<boolean>(
      String.raw`(el, v) => {
        var opt = Array.prototype.find.call(el.options, function (o) { return o.value === v; }) ||
                  Array.prototype.find.call(el.options, function (o) { return o.label === v || o.textContent.trim() === v; });
        if (!opt) return false;
        Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set.call(el, opt.value);
        el.dispatchEvent(new Event("input", { bubbles: true }));
        el.dispatchEvent(new Event("change", { bubbles: true }));
        return true;
      }`,
      value,
    );
    if (!ok) throw new Error(`${this} has no option ${JSON.stringify(value)}`);
  }

  async scrollIntoViewIfNeeded() {
    await this.one(`(el) => { el.scrollIntoView({ block: "center", behavior: "instant" }); }`);
  }

  boundingBox() {
    return this.one<Box | null>(
      `(el) => { if (!window.__atlasVisible(el)) return null; var r = el.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; }`,
    );
  }

  getAttribute(name: string) {
    return this.one<string | null>("(el, n) => el.getAttribute(n)", name);
  }

  innerText() {
    return this.one<string>("(el) => el.innerText");
  }

  textContent() {
    return this.one<string | null>("(el) => el.textContent");
  }

  async isVisible() {
    const r = await this.evalAll<number | boolean>("(els) => els.length > 1 ? els.length : (els.length === 1 && window.__atlasVisible(els[0]))");
    if (typeof r === "number") throw new StrictModeError(`strict mode violation: ${this} resolved to ${r} elements`);
    return r;
  }

  /** `fn` must be self-contained: it is serialised into the page. */
  evaluateAll<T, A = unknown>(fn: (els: Element[], arg: A) => T, arg?: A) {
    return this.evalAll<T>(fn.toString(), arg);
  }
}
