import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dirname, "..", "..", "..", "..");
const DOCTRINE = join(ROOT, "mem", "doctrine", "a1-a1-perspective-lock.md");
const INDEX = join(ROOT, "mem", "index.md");

const doctrine = readFileSync(DOCTRINE, "utf8");
const index = readFileSync(INDEX, "utf8");

describe("A1-A1 perspective lock", () => {
  it("is referenced from the memory index", () => {
    expect(index).toContain("mem://doctrine/a1-a1-perspective-lock");
    expect(index).toContain("A1-A1");
  });

  it("keeps A1-A1 declared active and unresolved, not ratified", () => {
    expect(doctrine).toMatch(/provisional/i);
    expect(doctrine).toMatch(/UNRESOLVED/);
    expect(doctrine).toMatch(/does\s+not ratify/i);
  });

  it("preserves both scales of the perspective model", () => {
    expect(doctrine).toMatch(/macro/i);
    expect(doctrine).toMatch(/millions of/i);
    expect(doctrine).toMatch(/micro/i);
    expect(doctrine).toMatch(/denominator/i);
    expect(doctrine).toMatch(/invert/i);
  });

  it("states that product/system topology does not supersede the model", () => {
    expect(doctrine).toMatch(/topology does\s+not supersede/i);
    expect(doctrine).toMatch(/silent omission is\s+not resolution/i);
  });
});
