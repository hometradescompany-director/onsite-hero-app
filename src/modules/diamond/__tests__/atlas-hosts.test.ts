import { describe, expect, it } from "vitest";
import { parseAtlasOwnOrigin } from "../lib/atlas-hosts";

describe("Diamond assessment targets", () => {
  it("accepts Atlas's own domain and preview address", () => {
    expect(parseAtlasOwnOrigin("https://endless-technologies.tech/more/diamond")).toBe("https://endless-technologies.tech");
    expect(parseAtlasOwnOrigin("https://id-preview--d387b620-9214-499c-9e87-1890a12131ad.lovable.app")).toBe(
      "https://id-preview--d387b620-9214-499c-9e87-1890a12131ad.lovable.app",
    );
  });

  it.each([
    "https://example.com",
    "http://endless-technologies.tech",
    "https://endless-technologies.tech.evil.example",
    "https://evil.example/?x=endless-technologies.tech",
    "https://user@endless-technologies.tech",
    "https://endless-technologies.tech:8443",
    "https://169.254.169.254",
    "http://localhost:8080",
    "https://other-project.lovable.app",
    "not a url",
    "",
  ])("refuses %s", (origin) => {
    expect(() => parseAtlasOwnOrigin(origin)).toThrow(/Atlas's own/);
  });

  it("refuses non-string input", () => {
    expect(() => parseAtlasOwnOrigin(undefined)).toThrow(/Atlas's own/);
  });
});
