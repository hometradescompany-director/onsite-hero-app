// The companion path through `atlas-message-envelope/v1`, without any model:
// a fake conversation table stands in for what a real turn would store.
import { describe, expect, it } from "vitest";
import { projectMessageReceipts, type MessageSpineInsert, type MessageSpineRow, type MessageSpineStore } from "@/modules/gateway/lib/message-ledger";
import { admitCompanionMessage, attestCompanionAccepted, attestCompanionOutcome } from "../envelope.server";

const USER = "33333333-3333-4333-8333-333333333333";
const THREAD = "44444444-4444-4444-8444-444444444444";
const T0 = 1_800_000_000_000;

function makeStore(): MessageSpineStore & { rows: MessageSpineRow[] } {
  const rows: MessageSpineRow[] = [];
  return {
    rows,
    async insertOnce(row: MessageSpineInsert) {
      if (rows.some((existing) => existing.dedupKey === row.dedupKey)) return { inserted: false as const };
      const stored = { id: `event-${rows.length + 1}`, ...row };
      rows.push(stored);
      return { inserted: true as const, row: stored };
    },
    async findByDedupKey(key: string) { return rows.find((row) => row.dedupKey === key) ?? null; },
    async listAdmittedSince(recipientRef: string) { return rows.filter((row) => row.cellId === recipientRef && row.name === "message.envelope.admitted"); },
  };
}

function conversation(stored: { id: string; role: string; client_message_id: string | null }[]) {
  const query: Record<string, unknown> = {};
  for (const method of ["select", "eq", "order", "gte"]) query[method] = () => query;
  query["limit"] = async () => ({ data: stored, error: null });
  return { from: () => query } as never;
}

async function admitOne(store: MessageSpineStore, attemptId = "attempt-1") {
  const admission = await admitCompanionMessage({
    store, userId: USER, personaSlug: "athena", threadId: THREAD, clientMessageId: "msg-1", nowMs: T0, attemptId,
  });
  if (!admission.admitted) throw new Error(`not admitted: ${admission.reason}`);
  return admission;
}

describe("companion messaging through the canonical envelope", () => {
  it("admits a turn with references only, and never the words", async () => {
    const store = makeStore();
    const { envelope } = await admitOne(store);
    expect(envelope.actorRef).toBe(`atlas-user:${USER}`);
    expect(envelope.recipientRef).toBe("companion:athena");
    expect(envelope.contentRef).toMatch(/^persona-message:[0-9a-f]{48}$/);
    expect(JSON.stringify(store.rows)).not.toContain("msg-1");
  });

  it("refuses a companion name that is not a plain slug", async () => {
    const store = makeStore();
    const refused = await admitCompanionMessage({
      store, userId: USER, personaSlug: "Athena Prime", threadId: THREAD, clientMessageId: "msg-1", nowMs: T0, attemptId: "attempt-1",
    });
    expect(refused.admitted).toBe(false);
    expect(store.rows).toHaveLength(0);
  });

  it("attests only what is actually stored", async () => {
    const store = makeStore();
    const { envelope, clientMessageId } = await admitOne(store);
    await attestCompanionAccepted(store, envelope, THREAD, T0 + 5);
    const outcome = (stored: Parameters<typeof conversation>[0]) =>
      attestCompanionOutcome({ store, supabase: conversation(stored), userId: USER, threadId: THREAD, envelope, clientMessageId, nowMs: T0 + 50 });

    // Nothing stored: accepted stands alone.
    await outcome([]);
    expect(projectMessageReceipts(store.rows)[0]?.receipts).toMatchObject({ delivered: null, observed: null, acted: null });

    // The person's message is stored but no reply exists: delivered only.
    await outcome([{ id: "row-user", role: "user", client_message_id: "msg-1" }]);
    let view = projectMessageReceipts(store.rows)[0];
    expect(view?.receipts.delivered?.evidenceRef).toBe("persona-message:row-user");
    expect(view?.receipts.observed).toBeNull();

    // A reply stored after it: observed, on the reply's own row. Acted never.
    await outcome([
      { id: "row-old-reply", role: "assistant", client_message_id: "old" },
      { id: "row-user", role: "user", client_message_id: "msg-1" },
      { id: "row-reply", role: "assistant", client_message_id: "reply-1" },
    ]);
    view = projectMessageReceipts(store.rows)[0];
    expect(view?.receipts.observed?.evidenceRef).toBe("persona-message:row-reply");
    expect(view?.receipts.accepted?.evidenceRef).toBe(`persona-thread:${THREAD}`);
    expect(view?.receipts.acted).toBeNull();
  });
});
