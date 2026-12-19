import { createContext, runInContext } from "node:vm";
import { expect, test } from "vitest";
import type { PageDriver } from "./engine";
import type { Locator } from "./locator";
import { Page } from "./page";

function makePage() {
  function element(id: string, tagName: string, attrs: Record<string, string> = {}) {
    return {
      id,
      tagName,
      nodeType: 1,
      getAttribute: (name: string) => attrs[name] ?? null,
      hasAttribute: (name: string) => Object.hasOwn(attrs, name),
      matches: (selector: string) => selector.split(",").includes(tagName.toLowerCase()),
      checkVisibility: () => true,
      compareDocumentPosition(other: { id: string }) {
        return elements.findIndex((el) => el.id === id) < elements.findIndex((el) => el.id === other.id)
          ? 4 // DOCUMENT_POSITION_FOLLOWING
          : 2; // DOCUMENT_POSITION_PRECEDING
      },
    };
  }

  const elements = [
    element("native-1", "H1", { "aria-label": "Chapter 1" }),
    element("native-2", "H2", { "aria-label": "Chapter 2" }),
    element("native-3", "H3", { "aria-label": "Chapter 3" }),
    element("native-4", "H4", { "aria-label": "Chapter 3" }),
    element("native-5", "H5", { "aria-label": "Chapter 5" }),
    element("native-6", "H6", { "aria-label": "Chapter 6", "aria-level": "7" }),
    element("explicit-3", "DIV", { role: "heading", "aria-level": "3", "aria-label": "Chapter 3 appendix" }),
    element("explicit-7", "DIV", { role: "heading", "aria-level": "7", "aria-label": "Chapter 7" }),
    element("unranked", "DIV", { role: "heading" }),
    element("invalid", "DIV", { role: "heading", "aria-level": "3.5" }),
    element("hidden-3", "DIV", { role: "heading", "aria-level": "3", "aria-hidden": "true" }),
    element("other-role", "H3", { role: "button", "aria-level": "3" }),
    element("first-nav", "NAV", { "aria-label": "Main navigation" }),
    element("second-nav", "NAV", { "aria-label": "Page navigation" }),
    element("third-nav", "NAV", { "aria-label": "Footer navigation" }),
  ];
  const querySelectorAll = (selector: string) =>
    elements.filter((el) => selector === "*" || el.matches(selector));
  const context = createContext({ document: { documentElement: { querySelectorAll }, querySelectorAll }, window: {} });
  // Evaluate the adapter's actual browser script against this small DOM fixture.
  const driver: Pick<PageDriver, "evaluate"> = {
    evaluate: async <T>(expression: string): Promise<T> => runInContext(expression, context) as T,
  };
  return new Page(driver as PageDriver);
}

async function ids(locator: Locator) {
  return Array.from(await locator.evaluateAll((elements) => elements.map((el) => el.id)));
}

test.each([1, 2, 3, 4, 5, 6])("selects native h%i by heading level", async (level) => {
  const page = makePage();
  const expected = level === 3 ? ["native-3", "explicit-3"] : [`native-${level}`];
  expect(await ids(page.getByRole("heading", { level }))).toEqual(expected);
});

test("selects explicit headings by aria-level", async () => {
  const page = makePage();
  expect(await ids(page.getByRole("heading", { level: 7 }))).toEqual(["explicit-7"]);
  expect(await ids(page.getByRole("heading", { level: 8 }))).toEqual([]);
  expect(await ids(page.getByRole("heading", { level: 3.5 }))).toEqual([]);
});

test("combines heading level with name and exact matching", async () => {
  const page = makePage();
  expect(await ids(page.getByRole("heading", { level: 3, name: "chapter 3" }))).toEqual([
    "native-3", "explicit-3",
  ]);
  expect(await ids(page.getByRole("heading", { level: 3, name: "Chapter 3", exact: true }))).toEqual(["native-3"]);
  expect(await ids(page.getByRole("heading", { level: 3, name: /appendix$/ }))).toEqual(["explicit-3"]);
});

test("preserves ordinary roles and headings without a level filter", async () => {
  const page = makePage();
  expect(await ids(page.getByRole("navigation"))).toEqual(["first-nav", "second-nav", "third-nav"]);
  expect(await ids(page.getByRole("navigation", { name: "Page navigation", exact: true }))).toEqual(["second-nav"]);
  expect(await ids(page.getByRole("button"))).toEqual(["other-role"]);
  expect(await ids(page.getByRole("heading"))).toEqual([
    "native-1", "native-2", "native-3", "native-4", "native-5", "native-6",
    "explicit-3", "explicit-7", "unranked", "invalid",
  ]);
});

test("selects the final match with last()", async () => {
  const page = makePage();
  expect(await ids(page.getByRole("navigation").last())).toEqual(["third-nav"]);
});

test("selects the second-last match with nth(-2)", async () => {
  const page = makePage();
  expect(await ids(page.locator("nav").nth(-2))).toEqual(["second-nav"]);
});

test("keeps positive nth and returns no matches for out-of-range indexes", async () => {
  const page = makePage();
  expect(await ids(page.locator("nav").nth(1))).toEqual(["second-nav"]);
  expect(await ids(page.locator("nav").nth(3))).toEqual([]);
  expect(await ids(page.locator("nav").nth(-4))).toEqual([]);
  expect(await ids(page.locator("footer").last())).toEqual([]);
});
