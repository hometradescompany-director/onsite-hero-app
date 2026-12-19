import { describe, expect, it, vi } from "vitest";
const capture = vi.hoisted(() => ({ options: null as unknown }));
vi.mock("ai", () => ({
  DefaultChatTransport: class {
    constructor(options: unknown) {
      capture.options = options;
    }
  },
}));
import { companionTransport } from "@/modules/companions/chat/transport";
interface CapturedOptions {
  api: string;
  body: Record<string, unknown>;
  headers: () => Promise<Record<string, string>>;
}

describe("shared companion transport", () => {
  it("blocks workspace network dispatch when no token exists", async () => {
    companionTransport({
      personaSlug: "socrates",
      context: null,
      workspace: "native-crud",
      getToken: async () => undefined,
    });
    await expect((capture.options as CapturedOptions).headers()).rejects.toThrow("Sign in");
  });
  it("marks the workspace and forwards only its existing bearer token", async () => {
    companionTransport({
      personaSlug: "socrates",
      context: { kind: "native-crud", id: "one" },
      workspace: "native-crud",
      getToken: async () => "synthetic-test-token",
    });
    const options = capture.options as CapturedOptions;
    expect(options.api).toBe("/api/chat");
    expect(options.body).toEqual({
      personaSlug: "socrates",
      context: { kind: "native-crud", id: "one" },
      workspace: "native-crud",
    });
    expect(await options.headers()).toEqual({
      Authorization: "Bearer synthetic-test-token",
      "X-Atlas-Workspace": "native-crud",
    });
  });
  it("preserves the existing companion transport's optional anonymous access", async () => {
    companionTransport({ personaSlug: "socrates", context: null, getToken: async () => undefined });
    expect(await (capture.options as CapturedOptions).headers()).toEqual({});
  });
});
