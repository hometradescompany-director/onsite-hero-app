import { describe, it, expect, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
vi.mock("@/lib/ai-gateway.server", () => ({ createLovableAiGatewayProvider: vi.fn() }));
import { listWorkspaceThreads, loadThreadMessages, loadWorkspaceHistory, saveMessages } from "./memory.server";

function client(results: { data: unknown; error: unknown }[]) {
  const calls: [string, unknown[]][] = [];
  const query: Record<string, unknown> = {};
  for (const method of ["from", "select", "eq", "order", "limit", "in", "insert"]) {
    query[method] = (...args: unknown[]) => { calls.push([method, args]); return query; };
  }
  query["maybeSingle"] = async () => results.shift();
  query["then"] = (resolve: (value: unknown) => unknown) => Promise.resolve(results.shift()).then(resolve);
  return { db: query as unknown as SupabaseClient<Database>, calls };
}
describe("Native CRUD canonical history", () => {
  it("discovers only the caller's workspace threads without writes", async () => {
    const { db, calls } = client([{ data: [{ id: "thread", persona_slug: "socrates", context_id: "session", title: "Review" }], error: null }]);
    expect(await listWorkspaceThreads(db, "owner")).toHaveLength(1);
    expect(calls).toContainEqual(["eq", ["user_id", "owner"]]);
    expect(calls).toContainEqual(["eq", ["context_kind", "native-crud"]]);
    expect(calls.some(([method]) => method === "insert")).toBe(false);
  });
  it("fails discovery closed instead of inventing empty history", async () => {
    const { db } = client([{ data: null, error: { message: "denied" } }]);
    await expect(listWorkspaceThreads(db, "owner")).rejects.toThrow("unavailable");
  });
  it("does not read messages for missing or foreign threads", async () => {
    const { db, calls } = client([{ data: null, error: null }]);
    await expect(loadWorkspaceHistory(db, "other-owner", "foreign-thread")).rejects.toThrow("unavailable");
    expect(calls).toContainEqual(["eq", ["user_id", "other-owner"]]);
    expect(calls.filter(([method]) => method === "from")).toEqual([["from", ["persona_threads"]]]);
  });
  it("reads the latest owned messages in chronological order with stable client IDs", async () => {
    const { db, calls } = client([{ data: { id: "thread" }, error: null }, { data: [
      { id: "db2", client_message_id: "reply", role: "assistant", parts: [{ type: "text", text: "Saved reply" }] },
      { id: "db1", client_message_id: "prompt", role: "user", parts: [{ type: "text", text: "Saved prompt" }] },
    ], error: null }]);
    const messages = await loadWorkspaceHistory(db, "owner", "thread");
    expect(messages.map((message) => message.id)).toEqual(["prompt", "reply"]);
    expect(calls).toContainEqual(["eq", ["thread_id", "thread"]]);
    expect(calls.filter(([method, args]) => method === "eq" && args[0] === "user_id")).toHaveLength(2);
  });
  it("does not treat a failed message read as an empty writable thread", async () => {
    const { db } = client([{ data: { id: "thread" }, error: null }, { data: null, error: {} }]);
    await expect(loadWorkspaceHistory(db, "owner", "thread")).rejects.toThrow("unavailable");
  });
  it.each([true, false])("saves only new messages under the verified owner and canonical thread (strict: %s)", async (strict) => {
    const { db, calls } = client([{ data: [{ client_message_id: "old" }], error: null }, { data: null, error: null }]);
    await saveMessages(db, "owner", "thread", [
      { id: "old", role: "user", parts: [{ type: "text", text: "Old" }] },
      { id: "new", role: "assistant", parts: [{ type: "text", text: "New" }] },
    ], strict);
    expect(calls.find(([method]) => method === "insert")?.[1]).toEqual([[{
      thread_id: "thread", user_id: "owner", role: "assistant", parts: [{ type: "text", text: "New" }], client_message_id: "new",
      created_at: expect.any(String),
    }]]);
  });
  it.each([true, false])("surfaces persistence failure (lookup: %s)", async (lookup) => {
    const { db, calls } = client(lookup ? [{ data: null, error: {} }] : [{ data: [], error: null }, { data: null, error: {} }]);
    await expect(saveMessages(db, "owner", "thread", [{ id: "new", role: "user", parts: [] }], true)).rejects.toThrow("could not be saved");
    if (lookup) expect(calls.some(([method]) => method === "insert")).toBe(false);
  });
  it.each([true, false])("preserves chronological user/assistant order within one batch insert (strict: %s)", async (strict) => {
    const { db, calls } = client([{ data: [], error: null }, { data: null, error: null }]);
    await saveMessages(db, "owner", "thread", [{ id: "prompt", role: "user", parts: [] }, { id: "reply", role: "assistant", parts: [] }], strict);
    const rows = calls.find(([method]) => method === "insert")?.[1][0] as { created_at: string }[];
    expect(Date.parse(rows[1]!.created_at)).toBeGreaterThan(Date.parse(rows[0]!.created_at));
  });
  it("retains legacy empty client IDs using the stable stored row IDs", async () => {
    const { db } = client([{
      data: [
        { id: "db2", client_message_id: "", role: "assistant", parts: [] },
        { id: "db1", client_message_id: "", role: "assistant", parts: [] },
      ],
      error: null,
    }]);
    expect((await loadThreadMessages(db, "owner", "thread")).map((message) => message.id))
      .toEqual(["db1", "db2"]);
  });
  it("skips empty and repeated IDs", async () => {
    const { db, calls } = client([{ data: [], error: null }, { data: null, error: null }]);
    await saveMessages(db, "owner", "thread", [
      { id: "", role: "assistant", parts: [] },
      { id: "same", role: "assistant", parts: [] },
      { id: "same", role: "assistant", parts: [] },
    ]);
    const rows = calls.find(([method]) => method === "insert")?.[1][0] as { client_message_id: string }[];
    expect(rows.map(row => row.client_message_id)).toEqual(["same"]);
  });
  it("does not insert after non-strict lookup failure", async () => {
    const { db, calls } = client([{ data: null, error: { message: "denied" } }]);
    await saveMessages(db, "owner", "thread", [{ id: "new", role: "user", parts: [] }]);
    expect(calls.some(([method]) => method === "insert")).toBe(false);
  });
});
