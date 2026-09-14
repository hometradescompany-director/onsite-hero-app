// Council/v0 — the one live transport, tested at its boundary.
//
// Only the evidenced Lovable AI Gateway path may reach the network. Anything
// else is refused before transport, and a provider failure stays a failure.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { getSeat, resolveSeatStatus } from "../seats";
import { MAX_OUTPUT_TOKENS, REQUEST_TIMEOUT_MS, invokeSeat } from "../council.server";

const connectedGemini = () => resolveSeatStatus(getSeat("gemini")!, { LOVABLE_API_KEY: true });

const realFetch = globalThis.fetch;

beforeEach(() => {
  process.env["LOVABLE_API_KEY"] = "test-key-not-a-real-secret";
});

afterEach(() => {
  globalThis.fetch = realFetch;
  vi.restoreAllMocks();
});

describe("Council/v0 — gateway adapter", () => {
  it("calls the evidenced gateway path once, bounded, with no tools", async () => {
    const fetchMock = vi.fn(async (_url: unknown, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
      expect(body["model"]).toBe("google/gemini-3-flash-preview");
      expect(body["max_tokens"]).toBe(MAX_OUTPUT_TOKENS);
      expect(body["tools"]).toBeUndefined();
      expect(body["functions"]).toBeUndefined();
      return new Response(
        JSON.stringify({ choices: [{ message: { content: "One considered view." } }] }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const result = await invokeSeat(connectedGemini(), "Topic: should Atlas push?");

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0]![0])).toBe(
      "https://ai.gateway.lovable.dev/v1/chat/completions",
    );
    expect(result.outcome).toBe("spoken");
    expect(result.text).toBe("One considered view.");
    expect(result.evidence.join(" ")).toContain("google/gemini-3-flash-preview");
    expect(REQUEST_TIMEOUT_MS).toBeGreaterThan(0);
  });

  it("never reaches the network for a seat that is not connected", async () => {
    const fetchMock = vi.fn();
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    for (const id of ["astra", "codex", "copilot", "lovable"] as const) {
      const status = resolveSeatStatus(getSeat(id)!, { LOVABLE_API_KEY: true });
      const result = await invokeSeat(status, "anything");
      expect(result.outcome).toBe("failed");
      expect(result.text).toBe("");
      expect(result.evidence.join(" ")).toContain("refused before transport");
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("records a gateway error as a failure and never invents a reply", async () => {
    globalThis.fetch = (async () =>
      new Response("nope", { status: 429 })) as unknown as typeof fetch;

    const result = await invokeSeat(connectedGemini(), "Topic");
    expect(result.outcome).toBe("failed");
    expect(result.text).toBe("");
    expect(result.evidence.join(" ")).toContain("rate limited");
  });

  it("records an empty completion as a failure rather than an empty answer", async () => {
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ choices: [{ message: { content: "   " } }] }), {
        status: 200,
      })) as unknown as typeof fetch;

    const result = await invokeSeat(connectedGemini(), "Topic");
    expect(result.outcome).toBe("failed");
    expect(result.evidence.join(" ")).toContain("empty completion");
  });

  it("records a transport error as a failure, carrying no provider text", async () => {
    globalThis.fetch = (async () => {
      throw new Error("socket hang up");
    }) as unknown as typeof fetch;

    const result = await invokeSeat(connectedGemini(), "Topic");
    expect(result.outcome).toBe("failed");
    expect(result.text).toBe("");
    expect(result.evidence.join(" ")).toContain("transport error");
  });

  it("keeps no configuration value in any evidence string", async () => {
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ choices: [{ message: { content: "Reply." } }] }), {
        status: 200,
      })) as unknown as typeof fetch;

    const result = await invokeSeat(connectedGemini(), "Topic");
    expect(result.evidence.join(" ")).not.toContain("test-key-not-a-real-secret");
  });
});
