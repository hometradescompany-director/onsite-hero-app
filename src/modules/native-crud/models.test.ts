import { describe, expect, it } from "vitest";
import { resolveModelChoice } from "./models";

describe("workspace model allowlist", () => {
  it("rejects ids outside the list", () => {
    expect(resolveModelChoice("openai:anything")).toEqual({ provider: "invalid" });
    expect(resolveModelChoice(42)).toEqual({ provider: "invalid" });
  });
  it("maps a listed id to its provider and model", () => {
    expect(resolveModelChoice("gateway:google/gemini-3.8-flash")).toEqual({ provider: "gateway", model: "google/gemini-3.8-flash" });
  });
  it("defaults to the server choice", () => {
    expect(resolveModelChoice(undefined)).toEqual({ provider: "auto" });
  });
});
