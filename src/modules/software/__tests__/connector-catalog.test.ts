import { describe, expect, it } from "vitest";
import { projectConnectorCatalog } from "../connector-catalog";

describe("connector catalog boundaries", () => {
  it("separates inbound ChatGPT and Lovable from outbound provider calls", () => {
    const entries = projectConnectorCatalog();
    expect(entries.find(e => e.id === "chatgpt-mcp")?.direction).toBe("inbound");
    expect(entries.find(e => e.id === "lovable-mcp")?.direction).toBe("inbound");
    expect(entries.find(e => e.id === "openai-api")?.direction).toBe("outbound");
    expect(entries.find(e => e.id === "lovable-api")?.direction).toBe("outbound");
  });
  it("never invents an active connection or authority from declarations", () => {
    for (const entry of projectConnectorCatalog()) {
      expect(entry.connectionState).toBe("unknown");
      expect(entry.authorityEffect).toBe("none");
    }
  });
  it("keeps registration and mTLS qualification independent", () => {
    const entries = projectConnectorCatalog();
    expect(entries.find(e => e.id === "chatgpt-mcp")?.standing).toBe("registration_required");
    expect(entries.find(e => e.id === "lovable-mcp")?.standing).toBe("registration_required");
    expect(entries.find(e => e.id === "mtls")?.standing).toBe("qualification_required");
    expect(new Set(entries.map(e => e.id)).size).toBe(entries.length);
  });
});
