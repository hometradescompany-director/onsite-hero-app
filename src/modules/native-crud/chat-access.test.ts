import { beforeEach, describe, expect, it, vi } from "vitest";

const mocked = vi.hoisted(() => ({
  auth: vi.fn(),
  staff: vi.fn(),
  provider: vi.fn(),
  stream: vi.fn(),
  registry: vi.fn(),
  facts: vi.fn(),
  thread: vi.fn(),
  save: vi.fn(),
}));
vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: unknown) => ({ options }),
}));
vi.mock("@/lib/supabase-auth.server", () => ({ getRequestUser: mocked.auth }));
vi.mock("@/modules/companions/chat/provider-select.server", () => ({
  CHAT_MAX_OUTPUT_TOKENS: 4000,
  selectChatProvider: mocked.provider,
  sanitizeProviderError: () => "Provider unavailable",
  shouldExtractFacts: () => false,
}));
vi.mock("@/modules/companions/registry/entity-register.server", () => ({
  loadEntityBySlug: mocked.registry,
}));
vi.mock("@/modules/secrets/resolver.server", () => ({ resolveSecret: vi.fn() }));
vi.mock("@/lib/ai-gateway.server", () => ({
  createLovableAiGatewayProvider: () => () => "mock-model",
}));
vi.mock("@ai-sdk/openai", () => ({ createOpenAI: () => ({ responses: () => "mock-model" }) }));
vi.mock("ai", () => ({ convertToModelMessages: async () => [], streamText: mocked.stream }));
vi.mock("@/modules/companions/memory/memory.server", () => ({
  ensureThread: mocked.thread,
  loadUserFacts: mocked.facts,
  saveMessages: mocked.save,
  messageText: () => "",
  recordFactsFromExchange: vi.fn(),
  renderContextBlock: () => "",
  renderMemoryBlock: () => "",
}));
import { Route } from "@/routes/api/chat";
const post = (
  Route.options as unknown as {
    server: { handlers: { POST: (input: { request: Request }) => Promise<Response> } };
  }
).server.handlers.POST;

function request(body: Record<string, unknown>, header = false) {
  return new Request("http://localhost/api/chat", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(header ? { "X-Atlas-Workspace": "native-crud" } : {}),
    },
    body: JSON.stringify({ messages: [], personaSlug: "socrates", ...body }),
  });
}
beforeEach(() => {
  vi.clearAllMocks();
  mocked.auth.mockResolvedValue(null);
  mocked.staff.mockResolvedValue({ data: true, error: null });
  mocked.registry.mockResolvedValue(null);
  mocked.provider.mockResolvedValue({
    kind: "openai",
    apiKey: "synthetic-test-only",
    model: "mock-model",
  });
  mocked.facts.mockResolvedValue([]);
  mocked.thread.mockResolvedValue("owned-thread");
  mocked.stream.mockReturnValue({ toUIMessageStreamResponse: () => new Response("mock stream") });
});

describe("existing chat endpoint: Native CRUD authentication before paid work", () => {
  it.each([
    [{}, true],
    [{ workspace: "native-crud" }, false],
    [{ context: { kind: "native-crud", id: "session" } }, false],
  ] as const)("refuses anonymous workspace marker %j (header %s)", async (body, header) => {
    expect((await post({ request: request(body, header) })).status).toBe(401);
    expect(mocked.provider).not.toHaveBeenCalled();
    expect(mocked.registry).not.toHaveBeenCalled();
    expect(mocked.stream).not.toHaveBeenCalled();
    expect(mocked.thread).not.toHaveBeenCalled();
  });
  it.each([
    { data: false, error: null },
    { data: true, error: { message: "denied" } },
  ])("refuses nonstaff or failed role verification", async (role) => {
    mocked.auth.mockResolvedValue({ userId: "actor", supabase: { rpc: mocked.staff } });
    mocked.staff.mockResolvedValue(role);
    expect((await post({ request: request({ workspace: "native-crud" }) })).status).toBe(403);
    expect(mocked.staff).toHaveBeenCalledWith("is_staff", { _user_id: "actor" });
    expect(mocked.provider).not.toHaveBeenCalled();
    expect(mocked.thread).not.toHaveBeenCalled();
  });
  it("authenticated staff reaches only the existing provider path and owner-scoped memory", async () => {
    const client = { rpc: mocked.staff };
    mocked.auth.mockResolvedValue({ userId: "actor", supabase: client });
    const response = await post({
      request: request(
        {
          workspace: "native-crud",
          context: { kind: "native-crud", id: "session" },
          model: "ignored",
          provider: "ignored",
        },
        true,
      ),
    });
    expect(response.status).toBe(200);
    expect(mocked.thread).toHaveBeenCalledWith(client, "actor", "socrates", {
      kind: "native-crud",
      id: "session",
    });
    expect(mocked.stream).toHaveBeenCalledWith(expect.objectContaining({ model: "mock-model" }));
    expect(mocked.provider).toHaveBeenCalledTimes(1);
  });
  it("does not change the existing anonymous companion access contract", async () => {
    expect((await post({ request: request({}) })).status).toBe(200);
    expect(mocked.staff).not.toHaveBeenCalled();
    expect(mocked.thread).not.toHaveBeenCalled();
  });
  it("refuses a workspace response when canonical thread storage is unavailable", async () => {
    mocked.auth.mockResolvedValue({ userId: "actor", supabase: { rpc: mocked.staff } });
    mocked.thread.mockResolvedValue(null);
    expect((await post({ request: request({ workspace: "native-crud" }) })).status).toBe(503);
    expect(mocked.stream).not.toHaveBeenCalled();
  });
  it("saves the completed streamed exchange through the verified owner's lifecycle", async () => {
    const client = { rpc: mocked.staff };
    mocked.auth.mockResolvedValue({ userId: "actor", supabase: client });
    const response = vi.fn((_options: unknown) => new Response("mock stream"));
    mocked.stream.mockReturnValue({ toUIMessageStreamResponse: response });
    await post({ request: request({ workspace: "native-crud", context: { kind: "native-crud", id: "session" } }) });
    const callbacks = response.mock.calls[0]?.[0] as unknown as { onFinish: (result: { messages: unknown[] }) => Promise<void> };
    const messages = [{ id: "prompt", role: "user", parts: [{ type: "text", text: "Review" }] }, { id: "reply", role: "assistant", parts: [{ type: "text", text: "Advice" }] }];
    await callbacks.onFinish({ messages });
    expect(mocked.save).toHaveBeenCalledWith(client, "actor", "owned-thread", messages, true);
  });
});
