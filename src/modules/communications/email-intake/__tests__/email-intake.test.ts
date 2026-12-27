// Synthetic only: no mailbox, no network, no database. Every Gmail answer and
// every database answer below is a fixture built in this file.
import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  HOME_TRADES_MAILBOX, isEligible, leadFields, parseFrom, reviewQuery, sourceReceipt, toCandidate,
  type GmailMessageMeta,
} from "../policy";
import { GmailBlocked, gmailReader, parseBatch, type GmailReader } from "../gmail.server";
import { importEnquiries, reviewEnquiries, type IntakeDb, type IntakeDeps } from "../intake.server";
import { stageLabel, stageValue } from "../pipeline";

const meta = (id: string, over: Partial<GmailMessageMeta> = {}): GmailMessageMeta => ({
  id, threadId: `t-${id}`, labelIds: ["INBOX", "UNREAD"], internalDate: "1798243200000",
  from: `"Pat Example" <pat-${id}@example.com>`, subject: `Quote for deck ${id}`, ...over,
});

function reader(messages: GmailMessageMeta[], email: string | null = HOME_TRADES_MAILBOX) {
  const calls: string[] = [];
  const r: GmailReader = {
    profileEmail: async () => { calls.push("profile"); return email; },
    userLabels: async () => { calls.push("labels"); return [{ id: "Label_7", name: "Leads" }]; },
    listMessageIds: async () => { calls.push("list"); return messages.map((m) => m.id); },
    listPage: async () => { calls.push("list"); return { ids: messages.map((m) => m.id), next: null }; },
    metadata: async (ids) => { calls.push("metadata"); return messages.filter((m) => ids.includes(m.id)); },
  };
  return { r, calls };
}

/** A fake of the caller's client that enforces the same unique rule as the database. */
function db(opts: { staff?: unknown; staffError?: boolean; org?: unknown; orgError?: boolean } = {}) {
  const rows: Record<string, unknown>[] = [];
  const client: IntakeDb = {
    rpc: async (name) => {
      if (name === "is_staff") return { data: "staff" in opts ? opts.staff : true, error: opts.staffError ? { message: "x" } : null };
      return { data: "org" in opts ? opts.org : "org-a", error: opts.orgError ? { message: "x" } : null };
    },
    from: () => ({
      select: () => ({
        in: async (_c, values) => ({ data: rows.filter((r) => values.includes(r["source_receipt"] as string)), error: null }),
      }),
      insert: (row) => ({
        select: () => ({
          single: async () => {
            await Promise.resolve(); // yield, so concurrent imports interleave
            if (rows.some((r) => r["organisation_id"] === row["organisation_id"] && r["source_receipt"] === row["source_receipt"])) {
              return { data: null, error: { code: "23505" } };
            }
            const saved = { id: `lead-${rows.length + 1}`, ...row };
            rows.push(saved);
            return { data: { id: saved.id }, error: null };
          },
        }),
      }),
    }),
  };
  return { client, rows };
}

const deps = (d: ReturnType<typeof db>, g: () => GmailReader, ...user: [unknown?]): IntakeDeps =>
  ({ db: d.client, userId: user.length ? user[0] : "user-1", gmail: g });

describe("policy", () => {
  it("never offers sent, bin, spam or draft mail, and always excludes them in the search", () => {
    for (const l of ["SENT", "TRASH", "SPAM", "DRAFT"]) expect(isEligible(["INBOX", l], null)).toBe(false);
    expect(isEligible(["INBOX"], null)).toBe(true);
    expect(isEligible(["CATEGORY_PROMOTIONS"], null)).toBe(false);
    expect(isEligible(["Label_7"], "Label_7")).toBe(true);
    expect(isEligible("INBOX", null)).toBe(false);
    for (const q of [reviewQuery(null), reviewQuery("Label_7")]) {
      expect(q).toContain("-in:sent"); expect(q).toContain("-in:trash"); expect(q).toContain("-in:spam");
    }
  });
  it("reads the sender and refuses the mailbox's own mail", () => {
    expect(parseFrom('"Pat, Example" <Pat@Example.com>')).toEqual({ name: "Pat, Example", email: "pat@example.com" });
    expect(parseFrom("pat@example.com")).toEqual({ name: "", email: "pat@example.com" });
    expect(parseFrom("not an address")).toBeNull();
    expect(toCandidate(meta("a", { from: `Us <${HOME_TRADES_MAILBOX}>` }), HOME_TRADES_MAILBOX, null)).toBeNull();
  });
  it("keeps only sender, subject and date for a lead", () => {
    const c = toCandidate(meta("a"), HOME_TRADES_MAILBOX, null)!;
    expect(leadFields(c)).toEqual({
      title: "Quote for deck a", source: "email",
      notes: "Email enquiry from Pat Example <pat-a@example.com> · received 2026-12-26",
    });
  });
  it("makes a stable opaque receipt per mailbox and conversation", async () => {
    const a = await sourceReceipt(HOME_TRADES_MAILBOX, "t-1");
    expect(a).toMatch(/^gmail-thread:v1:[0-9a-f]{64}$/);
    expect(a).not.toContain("t-1");
    expect(await sourceReceipt(" HomeTradesCompany@gmail.com", "t-1")).toBe(a);
    expect(await sourceReceipt("other@example.com", "t-1")).not.toBe(a);
    expect(await sourceReceipt(HOME_TRADES_MAILBOX, "t-2")).not.toBe(a);
  });
  it("maps saved stages to the pipeline's labels and back", () => {
    expect(stageLabel("quoted")).toBe("Quoted");
    expect(stageLabel("unknown")).toBe("New");
    expect(stageValue("Won")).toBe("won");
  });
});

describe("mailbox reader", () => {
  it("fails closed when Gmail is not connected", () => {
    expect(() => gmailReader({}, vi.fn())).toThrowError(GmailBlocked);
    try { gmailReader({ LOVABLE_API_KEY: "k" }, vi.fn()); } catch (e) { expect((e as GmailBlocked).block).toBe("not_connected"); }
  });
  it("only reads: GET requests plus the read-only batch, with credentials on the outer request only", async () => {
    const seen: { url: string; method: string; body: string }[] = [];
    const f = vi.fn(async (url: string, init?: RequestInit) => {
      seen.push({ url, method: init?.method ?? "GET", body: String(init?.body ?? "") });
      if (url.includes("/batch/")) {
        const part = (o: unknown) => `--b1\r\nContent-Type: application/http\r\n\r\nHTTP/1.1 200 OK\r\nContent-Type: application/json\r\n\r\n${JSON.stringify(o)}\r\n`;
        const body = part({ id: "m1", threadId: "t1", labelIds: ["INBOX"], internalDate: "1", payload: { headers: [{ name: "From", value: "a@example.com" }, { name: "Subject", value: "Hi" }] } }) + "--b1--";
        return new Response(body, { status: 200, headers: { "content-type": "multipart/mixed; boundary=b1" } });
      }
      if (url.includes("/profile")) return Response.json({ emailAddress: HOME_TRADES_MAILBOX });
      return Response.json({ messages: [{ id: "m1" }] });
    });
    const r = gmailReader({ LOVABLE_API_KEY: "lov-secret", GOOGLE_MAIL_API_KEY: "conn-secret" }, f);
    expect(await r.profileEmail()).toBe(HOME_TRADES_MAILBOX);
    expect(await r.listMessageIds("in:inbox", null, 5)).toEqual(["m1"]);
    expect(await r.metadata(["m1", "bad id!"])).toEqual([{ id: "m1", threadId: "t1", labelIds: ["INBOX"], internalDate: "1", from: "a@example.com", subject: "Hi" }]);
    expect(seen.filter((s) => s.method !== "GET").map((s) => s.url)).toEqual(["https://connector-gateway.lovable.dev/google_mail/batch/gmail/v1"]);
    for (const s of seen) {
      expect(s.url.startsWith("https://connector-gateway.lovable.dev/google_mail/")).toBe(true);
      expect(s.url).not.toMatch(/send|modify|trash|drafts|delete/);
      expect(s.body).not.toMatch(/lov-secret|conn-secret|POST |DELETE |format=full|format=raw/);
    }
  });
  it("refuses a batch with a failed or malformed part instead of dropping it", () => {
    const bad = "--b\r\nContent-Type: application/http\r\n\r\nHTTP/1.1 403 Forbidden\r\n\r\n{}\r\n--b--";
    expect(() => parseBatch("multipart/mixed; boundary=b", bad)).toThrowError(GmailBlocked);
    expect(() => parseBatch("application/json", "{}")).toThrowError(GmailBlocked);
    expect(() => parseBatch("multipart/mixed; boundary=b", "--b\r\nnonsense\r\n--b--")).toThrowError(GmailBlocked);
  });
  it("maps a permission refusal to the missing-permission gate", async () => {
    const r = gmailReader({ LOVABLE_API_KEY: "a", GOOGLE_MAIL_API_KEY: "b" }, async () => new Response("{}", { status: 403 }));
    await expect(r.profileEmail()).rejects.toMatchObject({ block: "missing_permission" });
  });
});

describe("who may use the intake", () => {
  const cases: [string, Parameters<typeof db>[0], unknown, string][] = [
    ["signed out", {}, undefined, "forbidden"],
    ["empty identity", {}, "", "forbidden"],
    ["not staff", { staff: false }, "u", "forbidden"],
    ["staff check errored", { staff: true, staffError: true }, "u", "forbidden"],
    ["malformed staff result", { staff: "true" }, "u", "forbidden"],
    ["organisation check errored", { orgError: true }, "u", "forbidden"],
    ["no active organisation", { org: null }, "u", "no_organisation"],
  ];
  it.each(cases)("refuses when %s, before touching the mailbox", async (_n, o, userId, block) => {
    const g = vi.fn(() => reader([meta("a")]).r);
    const d = db(o);
    expect(await reviewEnquiries(deps(d, g, userId), null)).toMatchObject({ ok: false, block });
    expect(await importEnquiries(deps(d, g, userId), ["a"], null)).toMatchObject({ ok: false, block });
    expect(g).not.toHaveBeenCalled();
    expect(d.rows).toHaveLength(0);
  });
  it("puts every server function behind sign-in", () => {
    for (const f of ["intake.functions.ts", "pipeline.functions.ts"]) {
      const src = readFileSync(resolve(__dirname, "..", f), "utf8");
      const fns = src.match(/createServerFn\(/g)?.length ?? 0;
      expect(fns).toBeGreaterThan(0);
      expect(src.match(/\.middleware\(\[requireSupabaseAuth\]\)/g)?.length).toBe(fns);
    }
  });
});

describe("mailbox identity", () => {
  it.each([
    ["a different mailbox", "someone@example.com", "wrong_mailbox"],
    ["a lookalike", "hometradescompany@gmail.com.example.com", "wrong_mailbox"],
    ["no provable identity", null, "identity_unproven"],
  ])("reads nothing from %s", async (_n, email, block) => {
    const { r, calls } = reader([meta("a")], email);
    const d = db();
    const review = await reviewEnquiries(deps(d, () => r), null);
    expect(review).toMatchObject({ ok: false, block });
    expect((review as { steps: string[] }).steps.length).toBeGreaterThan(0);
    expect(await importEnquiries(deps(d, () => r), ["a"], null)).toMatchObject({ ok: false, block });
    expect(calls).toEqual(["profile", "profile"]);
    expect(d.rows).toHaveLength(0);
  });
  it("gives connection steps when Gmail is not connected", async () => {
    const r = await reviewEnquiries(deps(db(), () => gmailReader({}, vi.fn())), null);
    expect(r).toMatchObject({ ok: false, block: "not_connected" });
    expect(JSON.stringify(r)).toContain(HOME_TRADES_MAILBOX);
  });
});

describe("review and import", () => {
  const inbox = [
    meta("a"), meta("b"),
    meta("reply", { threadId: "t-a" }),                 // same conversation as "a"
    meta("sent", { labelIds: ["SENT"] }),
    meta("spam", { labelIds: ["INBOX", "SPAM"] }),
    meta("bin", { labelIds: ["TRASH"] }),
  ];

  it("lists one row per eligible conversation and imports nothing by itself", async () => {
    const d = db();
    const r = await reviewEnquiries(deps(d, () => reader(inbox).r), null);
    if (!r.ok) throw new Error("expected a list");
    expect(r.candidates.map((c) => c.messageId)).toEqual(["a", "b"]);
    expect(r.candidates.every((c) => !c.alreadyImported)).toBe(true);
    expect(JSON.stringify(r)).not.toMatch(/threadId|"t-|snippet|body/);
    expect(d.rows).toHaveLength(0);
  });

  it("imports only what the operator selected, into the caller's organisation", async () => {
    const d = db();
    const emit = vi.fn(async () => undefined);
    const r = await importEnquiries({ ...deps(d, () => reader(inbox).r), emit }, ["b"], null);
    expect(r).toEqual({ ok: true, created: 1, evidence: 0, duplicates: 0, refused: 0, failed: 0 });
    expect(d.rows).toHaveLength(1);
    expect(Object.keys(d.rows[0]!).sort()).toEqual(["id", "notes", "organisation_id", "source", "source_receipt", "title"]);
    expect(d.rows[0]).toMatchObject({ organisation_id: "org-a", source: "email", title: "Quote for deck b" });
    expect(emit).toHaveBeenCalledTimes(1);
  });

  it("refuses selected mail that is sent, spam, binned, unknown or not a valid id", async () => {
    const d = db();
    const r = await importEnquiries(deps(d, () => reader(inbox).r), ["sent", "spam", "bin", "ghost", "../x"], null);
    expect(r).toEqual({ ok: true, created: 0, evidence: 0, duplicates: 0, refused: 4, failed: 0 });
    expect(d.rows).toHaveLength(0);
  });

  it("does not create a second lead on re-import, for a reply in the same conversation, or when run concurrently", async () => {
    const d = db();
    const go = (ids: string[]) => importEnquiries(deps(d, () => reader(inbox).r), ids, null);
    const [x, y] = await Promise.all([go(["a"]), go(["a"])]);
    if (!x.ok || !y.ok) throw new Error("expected results");
    expect(x.created + y.created).toBe(1);
    expect(x.duplicates + y.duplicates).toBe(1);
    expect(await go(["a"])).toMatchObject({ created: 0, duplicates: 1 });
    expect(await go(["reply"])).toMatchObject({ created: 0, duplicates: 1 });
    expect(d.rows).toHaveLength(1);
    const again = await reviewEnquiries(deps(d, () => reader(inbox).r), null);
    if (!again.ok) throw new Error("expected a list");
    expect(again.candidates.find((c) => c.messageId === "a")?.alreadyImported).toBe(true);
    expect(again.candidates.find((c) => c.messageId === "b")?.alreadyImported).toBe(false);
  });

  it("keeps organisations apart: the same conversation is a separate lead elsewhere", async () => {
    const a = db({ org: "org-a" });
    const b = db({ org: "org-b" });
    await importEnquiries(deps(a, () => reader(inbox).r), ["a"], null);
    await importEnquiries(deps(b, () => reader(inbox).r), ["a"], null);
    expect(a.rows[0]).toMatchObject({ organisation_id: "org-a" });
    expect(b.rows[0]).toMatchObject({ organisation_id: "org-b" });
  });

  it("only reviews a label the mailbox really has", async () => {
    const d = db();
    expect(await reviewEnquiries(deps(d, () => reader(inbox).r), "Label_missing")).toMatchObject({ ok: false });
    const labelled = [meta("l", { labelIds: ["Label_7"] }), meta("i")];
    const r = await reviewEnquiries(deps(d, () => reader(labelled).r), "Label_7");
    if (!r.ok) throw new Error("expected a list");
    expect(r.candidates.map((c) => c.messageId)).toEqual(["l"]);
  });
});

describe("existing message handling is untouched", () => {
  it("keeps text-message events and the email event separate", () => {
    const sms = readFileSync(resolve(__dirname, "../../lib/import.functions.ts"), "utf8");
    expect(sms).toContain("communication.sms.received");
    const intake = ["policy.ts", "intake.server.ts", "intake.functions.ts", "gmail.server.ts"]
      .map((f) => readFileSync(resolve(__dirname, "..", f), "utf8")).join("\n");
    expect(intake).not.toMatch(/sms|twilio/i);
    expect(intake).toContain("communication.email.received");
  });
});
