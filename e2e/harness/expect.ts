import { expect as baseExpect } from "vitest";
import { Locator, sleep, StrictModeError, type TextMatcher } from "./locator";
import { BASE_URL, Page } from "./page";

export const EXPECT_TIMEOUT = 10_000;

type Opts = { timeout?: number };

function show(m: unknown) {
  return m instanceof RegExp ? m.toString() : JSON.stringify(m);
}

function textMatches(actual: string, expected: TextMatcher, contain: boolean) {
  const norm = actual.replace(/\s+/g, " ").trim();
  if (expected instanceof RegExp) return expected.test(norm);
  return contain ? norm.includes(expected.replace(/\s+/g, " ").trim()) : norm === expected.trim();
}

/** Retry `probe` until `pass(value) !== negate` or the timeout lapses. */
async function retry<T>(
  probe: () => Promise<T>,
  pass: (v: T) => boolean,
  negate: boolean,
  timeout: number,
  describe: (last: T | undefined, err?: unknown) => string,
) {
  const deadline = Date.now() + timeout;
  let last: T | undefined;
  let lastErr: unknown;
  for (;;) {
    try {
      last = await probe();
      lastErr = undefined;
      if (pass(last) !== negate) return;
    } catch (e) {
      if (e instanceof StrictModeError) throw e;
      lastErr = e;
    }
    if (Date.now() > deadline) throw new Error(describe(last, lastErr));
    await sleep(100);
  }
}

function locatorAssertions(locator: Locator, message: string | undefined, negate: boolean) {
  const prefix = (what: string) =>
    `${message ? `${message}: ` : ""}expect(${locator})${negate ? ".not" : ""}.${what}`;
  const single = async <T>(fn: string, arg?: unknown) => {
    const r = await locator.evalAll<{ n: number; v?: T }>(
      `async (els, arg) => els.length === 1 ? { n: 1, v: await (${fn})(els[0], arg) } : { n: els.length }`,
      arg,
    );
    if (r.n > 1) throw new StrictModeError(`${prefix("…")} — strict mode violation: resolved to ${r.n} elements`);
    return r;
  };
  return {
    async toBeVisible(o: Opts = {}) {
      await retry(
        () => single<boolean>("(el) => window.__atlasVisible(el)"),
        (r) => r.n === 1 && r.v === true,
        negate,
        o.timeout ?? EXPECT_TIMEOUT,
        (r, e) => `${prefix("toBeVisible()")} failed — ${r ? (r.n === 0 ? "no element" : "element hidden") : String(e)}`,
      );
    },
    async toHaveCount(n: number, o: Opts = {}) {
      await retry(
        () => locator.count(),
        (c) => c === n,
        negate,
        o.timeout ?? EXPECT_TIMEOUT,
        (c) => `${prefix(`toHaveCount(${n})`)} failed — received ${c}`,
      );
    },
    async toHaveAttribute(name: string, value: TextMatcher, o: Opts = {}) {
      await retry(
        () => single<string | null>("(el, n) => el.getAttribute(n)", name),
        (r) => r.n === 1 && r.v != null && (value instanceof RegExp ? value.test(r.v) : r.v === value),
        negate,
        o.timeout ?? EXPECT_TIMEOUT,
        (r) => `${prefix(`toHaveAttribute(${show(name)}, ${show(value)})`)} failed — received ${r ? (r.n ? show(r.v) : "no element") : "nothing"}`,
      );
    },
    async toContainText(expected: TextMatcher, o: Opts = {}) {
      await retry(
        () => single<string>("(el) => el.innerText || el.textContent || ''"),
        (r) => r.n === 1 && textMatches(r.v ?? "", expected, true),
        negate,
        o.timeout ?? EXPECT_TIMEOUT,
        (r) => `${prefix(`toContainText(${show(expected)})`)} failed — received ${r ? (r.n ? show((r.v ?? "").slice(0, 400)) : "no element") : "nothing"}`,
      );
    },
    async toHaveText(expected: TextMatcher, o: Opts = {}) {
      await retry(
        () => single<string>("(el) => el.innerText || el.textContent || ''"),
        (r) => r.n === 1 && textMatches(r.v ?? "", expected, false),
        negate,
        o.timeout ?? EXPECT_TIMEOUT,
        (r) => `${prefix(`toHaveText(${show(expected)})`)} failed — received ${r ? show(r.v) : "nothing"}`,
      );
    },
    async toBeEnabled(o: Opts = {}) {
      await retry(
        () => single<boolean>(`(el) => !el.disabled && el.getAttribute("aria-disabled") !== "true"`),
        (r) => r.n === 1 && r.v === true,
        negate,
        o.timeout ?? EXPECT_TIMEOUT,
        (r) => `${prefix("toBeEnabled()")} failed — ${r?.n ? "disabled" : "no element"}`,
      );
    },
  };
}

function pageAssertions(page: Page, message: string | undefined, negate: boolean) {
  const prefix = (what: string) => `${message ? `${message}: ` : ""}expect(page)${negate ? ".not" : ""}.${what}`;
  return {
    async toHaveURL(expected: TextMatcher, o: Opts = {}) {
      const want = typeof expected === "string" ? new URL(expected, BASE_URL).toString() : expected;
      await retry(
        async () => page.url(),
        (u) => (want instanceof RegExp ? want.test(u) : u === want),
        negate,
        o.timeout ?? EXPECT_TIMEOUT,
        (u) => `${prefix(`toHaveURL(${show(expected)})`)} failed — received ${u}`,
      );
    },
    async toHaveTitle(expected: TextMatcher, o: Opts = {}) {
      await retry(
        () => page.title(),
        (t) => (expected instanceof RegExp ? expected.test(t) : t === expected),
        negate,
        o.timeout ?? EXPECT_TIMEOUT,
        (t) => `${prefix(`toHaveTitle(${show(expected)})`)} failed — received ${show(t)}`,
      );
    },
  };
}

type LocatorAssertions = ReturnType<typeof locatorAssertions> & { not: ReturnType<typeof locatorAssertions> };
type PageAssertions = ReturnType<typeof pageAssertions> & { not: ReturnType<typeof pageAssertions> };

function harnessExpect(subject: Locator, message?: string): LocatorAssertions;
function harnessExpect(subject: Page, message?: string): PageAssertions;
function harnessExpect<T>(subject: T, message?: string): ReturnType<typeof baseExpect<T>>;
function harnessExpect(subject: unknown, message?: string): unknown {
  if (subject instanceof Locator) {
    return { ...locatorAssertions(subject, message, false), not: locatorAssertions(subject, message, true) };
  }
  if (subject instanceof Page) {
    return { ...pageAssertions(subject, message, false), not: pageAssertions(subject, message, true) };
  }
  return baseExpect(subject, message);
}

/** Retrying assertions for locators/pages; plain values fall through to Vitest's `expect`. */
export const expect = Object.assign(harnessExpect, { poll: baseExpect.poll });
