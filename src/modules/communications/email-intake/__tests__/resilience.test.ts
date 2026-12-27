// Synthetic only: every mailbox and database answer is built in this file.
import { describe, expect, it, vi } from "vitest";
import { HOME_TRADES_MAILBOX, engineeringSignal, type GmailMessageMeta } from "../policy";
import { gmailReader, type GmailReader } from "../gmail.server";
import { importEnquiries, reviewEnquiries, type IntakeDb, type IntakeDeps } from "../intake.server";

const meta = (id: string, over: Partial<GmailMessageMeta> = {}): GmailMessageMeta => ({
  id, threadId: `t-${id}`, labelIds: ["INBOX"], internalDate: "1798243200000",
  from: `"Pat Example" <pat-${id}@example.com>`, subject: `Quote ${id}`, ...over,
});
const github = (id: string, subject: string, name = "dependabot[bot]") =>
  meta(id, { threadId: "t-shared", from: `"${name}" <notifications@github.com>`, subject });

function reader(messages: GmailMessageMeta[]): GmailReader {
  return {
    profileEmail: async () => HOME_TRADES_MAILBOX,
    userLabels: async () => [],
    listMessageIds: async () => messages.map((m) => m.id),
    listPage: async () => ({ ids: [...messages.map((m) => m.id), "lost"], next: "tok_2" }),
    metadata: async (ids) => messages.filter((m) => ids.includes(m.id)),
  };
}

function db(failTitle?: string) {
  const rows: Record<string, unknown>[] = [];
  const client: IntakeDb = {
    rpc: async (name) => ({ data: name === "is_staff" ? true : "org-a", error: null }),
    from: () => ({
      select: () => ({ in: async () => ({ data: [], error: null }) }),
      insert: (row) => ({
        select: () => ({
          single: async () => {
            if (row["title"] === failTitle) throw new Error("connection dropped");
            rows.push(row);
            return { data: { id: `lead-${rows.length}` }, error: null };
          },
        }),
      }),
    }),
  };
  return { client, rows };
}
const deps = (d: ReturnType<typeof db>, r: GmailReader, extra: Partial<IntakeDeps> = {}): IntakeDeps =>
  ({ db: d.client, userId: "user-1", gmail: () => r, ...extra });

const part = (code: number, json: unknown) =>
  `--b\r\nContent-Type: application/http\r\n\r\nHTTP/1.1 ${code} X\r\nContent-Type: application/json\r\n\r\n${JSON.stringify(json)}\r\n`;
const raw = (id: string) => ({ id, threadId: `t-${id}`, labelIds: ["INBOX"], internalDate: "1", payload: { headers: [] } });
const batchResponse = (body: string) =>
  new Response(`${body}--b--`, { status: 200, headers: { "content-type": "multipart/mixed; boundary=b" } });

describe("email intake — one bad message never stops the rest", () => {
  it("keeps the readable messages of a batch and asks again only for the missing one", async () => {
    const bodies: string[] = [];
    const fetchImpl = vi.fn(async (_url: string, init?: RequestInit) => {
      bodies.push(String(init?.body));
      return bodies.length === 1
        ? batchResponse(part(200, raw("m1")) + part(429, {}))
        : batchResponse(part(200, raw("m2")));
    });
    const r = gmailReader({ LOVABLE_API_KEY: "k", GOOGLE_MAIL_API_KEY: "c" }, fetchImpl);
    expect((await r.metadata(["m1", "m2"])).map((m) => m.id)).toEqual(["m1", "m2"]);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(bodies[1]).toContain("/messages/m2?");
    expect(bodies[1]).not.toContain("/messages/m1?");
  });

  it("returns what it has when a message stays unreadable, and still stops on a permission refusal", async () => {
    const busy = vi.fn(async () => batchResponse(part(200, raw("m1")) + part(500, {})));
    const r = gmailReader({ LOVABLE_API_KEY: "k", GOOGLE_MAIL_API_KEY: "c" }, busy);
    expect((await r.metadata(["m1", "m2"])).map((m) => m.id)).toEqual(["m1"]);
    const denied = vi.fn(async () => batchResponse(part(200, raw("m1")) + part(403, {})));
    const d = gmailReader({ LOVABLE_API_KEY: "k", GOOGLE_MAIL_API_KEY: "c" }, denied);
    await expect(d.metadata(["m1", "m2"])).rejects.toMatchObject({ block: "missing_permission" });
  });

  it("reports unreadable messages and the next page instead of failing the review", async () => {
    const r = await reviewEnquiries(deps(db(), reader([meta("a")])), null);
    expect(r).toMatchObject({ ok: true, unreadable: 1, nextPageToken: "tok_2" });
  });

  it("saves the other leads when one insert throws", async () => {
    const d = db("Quote b");
    const r = await importEnquiries(deps(d, reader([meta("a"), meta("b"), meta("c")])), ["a", "b", "c"], null);
    expect(r).toEqual({ ok: true, created: 2, evidence: 0, duplicates: 0, refused: 0, failed: 1 });
    expect(d.rows.map((x) => x["title"])).toEqual(["Quote a", "Quote c"]);
  });
});

describe("email intake — engineering reports are evidence, never leads", () => {
  it("reads structured facts only from fixed senders", () => {
    expect(engineeringSignal("notifications@github.com", "dependabot[bot]", "[acme/atlas] Bump vite from 5 to 6 (#412)"))
      .toEqual({ kind: "dependabot", repository: "acme/atlas", reference: 412, outcome: null });
    expect(engineeringSignal("notifications@github.com", "acme", "[acme/atlas] Run failed: CI - main (abc1234)"))
      .toEqual({ kind: "ci", repository: "acme/atlas", reference: null, outcome: "failed" });
    expect(engineeringSignal("someone@github.com.evil.example", "GitHub", "[acme/atlas] Run failed")).toBeNull();
  });

  it("records each ticked report once on the spine and writes no lead", async () => {
    const d = db();
    const held = new Set<string>();
    const record = vi.fn(async (e: { receipt: string }) => {
      if (held.has(e.receipt)) return "duplicate" as const;
      held.add(e.receipt);
      return "created" as const;
    });
    const inbox = [github("g1", "[acme/atlas] Run failed: CI - main (abc)", "acme"), github("g2", "[acme/atlas] Bump x (#7)"), meta("a")];
    const first = await importEnquiries(deps(d, reader(inbox), { record }), ["g1", "g2", "a"], null);
    expect(first).toEqual({ ok: true, created: 1, evidence: 2, duplicates: 0, refused: 0, failed: 0 });
    expect(d.rows.map((x) => x["title"])).toEqual(["Quote a"]);
    expect(record.mock.calls[0]?.[0]).toMatchObject({ signal: { kind: "ci", repository: "acme/atlas", outcome: "failed" } });
    const again = await importEnquiries(deps(d, reader(inbox), { record }), ["g1", "g2"], null);
    expect(again).toMatchObject({ evidence: 0, duplicates: 2 });
  });

  it("counts a report as failed when it cannot be recorded, and never falls back to a lead", async () => {
    const d = db();
    const inbox = [github("g1", "[acme/atlas] Bump x (#7)")];
    expect(await importEnquiries(deps(d, reader(inbox)), ["g1"], null)).toMatchObject({ evidence: 0, failed: 1 });
    const broken = vi.fn(async () => { throw new Error("spine down"); });
    expect(await importEnquiries(deps(d, reader(inbox), { record: broken }), ["g1"], null)).toMatchObject({ evidence: 0, failed: 1 });
    expect(d.rows).toHaveLength(0);
  });
});
