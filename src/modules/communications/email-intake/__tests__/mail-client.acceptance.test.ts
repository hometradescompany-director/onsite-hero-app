import assert from "node:assert/strict";
import { test } from "vitest";
import { mailboxTransport, openMail, prepareReply, sendReply } from "../mail-client.server";
import { HOME_TRADES_MAILBOX, type GmailMessageMeta } from "../policy";
import { importEnquiries, type IntakeDb } from "../intake.server";

const ids = Array.from({ length: 20 }, (_, i) => "m" + i);
const meta = (id: string): GmailMessageMeta => ({
  id,
  threadId: "t" + id,
  labelIds: ["INBOX"],
  internalDate: "1798243200000",
  from: id === "m0" ? "GitHub <notifications@github.com>" : "Example <example@example.com>",
  subject: id === "m0" ? "[example/repo] Run succeeded" : "Enquiry " + id,
});
const raw = (id: string) => {
  const m = meta(id);
  return {
    id,
    threadId: m.threadId,
    labelIds: m.labelIds,
    payload: {
      mimeType: Number(id.slice(1)) % 5 === 0 ? "text/html" : "text/plain",
      headers: [
        { name: "From", value: m.from },
        { name: "Subject", value: m.subject },
        { name: "Message-ID", value: "<" + id + "@example.com>" },
      ],
      body: {
        data: Buffer.from(
          Number(id.slice(1)) % 5 === 0
            ? "<p>Body " + id + "</p><script>unsafe()</script>"
            : "Body " + id,
        ).toString("base64url"),
      },
    },
  };
};
const drafts = new Map<string, { threadId: string; raw: string }>();
const claims = new Set<string>(),
  sent = new Set<string>(),
  receipts = new Set<string>(),
  leads = new Set<string>(),
  evidence = new Set<string>();
let sends = 0,
  draftSeq = 0;
const db: IntakeDb = {
  rpc: async (name) => ({
    data: name === "active_organisation_id" ? "org-test" : true,
    error: null,
  }),
  from: () => ({
    select: () => ({ in: async () => ({ data: [], error: null }) }),
    insert: (row) => ({
      select: () => ({
        single: async () => {
          const k = String(row.source_receipt);
          if (leads.has(k)) return { data: null, error: { code: "23505" } };
          leads.add(k);
          assert.match(String(row.notes), /Classification:/);
          return { data: { id: k }, error: null };
        },
      }),
    }),
  }),
};
const reader = {
  profileEmail: async () => HOME_TRADES_MAILBOX,
  userLabels: async () => [],
  listMessageIds: async () => ids,
  listPage: async () => ({ ids, next: null }),
  metadata: async (xs: string[]) => xs.map(meta),
};
const fetcher = async (url: string, init?: RequestInit) => {
  assert.ok(url.startsWith("https://connector-gateway.lovable.dev/google_mail/"));
  const path = new URL(url).pathname;
  if (path.includes("/messages/")) {
    return Response.json(raw(path.split("/").at(-1)!));
  }
  if (path.endsWith("/drafts/send")) {
    const id = JSON.parse(String(init?.body)).id;
    assert.ok(drafts.has(id));
    assert.ok(!sent.has(id));
    sent.add(id);
    sends++;
    return Response.json({ id: "sent" + id, threadId: drafts.get(id)!.threadId });
  }
  if (path.endsWith("/drafts") && init?.method === "POST") {
    const id = "d" + ++draftSeq;
    drafts.set(id, JSON.parse(String(init.body)).message);
    return Response.json({ id });
  }
  const id = path.split("/").at(-1)!;
  return Response.json({ id, message: drafts.get(id) });
};
const deps = {
  db,
  userId: "operator",
  gmail: () => reader,
  transport: () =>
    mailboxTransport({ LOVABLE_API_KEY: "synthetic", GOOGLE_MAIL_API_KEY: "synthetic" }, fetcher),
  enabled: true,
  key: "synthetic-test-only-key-no-real-secret",
  claim: async (r: string) => {
    if (claims.has(r)) return false;
    claims.add(r);
    return true;
  },
  recordSent: async (r: string) => {
    receipts.add(r);
    return true;
  },
  record: async ({ receipt }: { receipt: string }) => {
    if (evidence.has(receipt)) return "duplicate" as const;
    evidence.add(receipt);
    return "created" as const;
  },
};
test("20-message read, classification, replay and simulated reply", async () => {
  for (const id of ids) {
    const m = await openMail(deps, id, null);
    assert.equal(m.id, id);
    assert.equal(m.body.trim(), "Body " + id);
    assert.ok(!m.body.includes("unsafe()"));
  }
  const classifications = Object.fromEntries(
    ids.slice(1).map((id, i) => [id, i % 2 ? "software_security" : "trade_plumbing"]),
  ) as Record<string, "software_security" | "trade_plumbing">;
  assert.deepEqual(await importEnquiries(deps, ids, null, classifications), {
    ok: true,
    created: 19,
    evidence: 1,
    duplicates: 0,
    refused: 0,
    failed: 0,
  });
  assert.deepEqual(await importEnquiries(deps, ids, null, classifications), {
    ok: true,
    created: 0,
    evidence: 0,
    duplicates: 20,
    refused: 0,
    failed: 0,
  });
  for (const id of ids.slice(1)) {
    const d = await prepareReply(deps, id, null, "Synthetic reply");
    assert.equal(d.recipient, "example@example.com");
    assert.equal((await sendReply(deps, d.token)).status, "sent");
    await assert.rejects(sendReply(deps, d.token));
  }
  assert.equal(sends, 19);
  assert.equal(receipts.size, 19);
  assert.equal(leads.size, 19);
  assert.equal(evidence.size, 1);
  console.log(
    JSON.stringify({
      opened: 20,
      leads: 19,
      evidence: 1,
      replayDuplicates: 20,
      mockedSends: sends,
      mockedReceipts: receipts.size,
    }),
  );
});
test("wrong mailbox, disabled send, tampered token, and noncommercial route fail closed", async () => {
  await assert.rejects(
    openMail(
      { ...deps, gmail: () => ({ ...reader, profileEmail: async () => "other@example.com" }) },
      "m1",
      null,
    ),
  );
  await assert.rejects(prepareReply({ ...deps, enabled: false }, "m1", null, "no"));
  const draft = await prepareReply(deps, "m1", null, "Synthetic reply");
  await assert.rejects(sendReply(deps, draft.token + "x"));
  await assert.rejects(sendReply({ ...deps, userId: "other" }, draft.token));
  const x = await importEnquiries(deps, ["m2"], null, { m2: "administration" });
  assert.deepEqual(x, { ok: true, created: 0, evidence: 0, duplicates: 0, refused: 1, failed: 0 });
  assert.equal(sends, 19);
});
