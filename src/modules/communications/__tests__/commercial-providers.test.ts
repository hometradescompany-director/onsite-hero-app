import { test } from "vitest";
import assert from "node:assert/strict";
import {
  brevoClient,
  checkApollo,
  checkTelnyx,
  expleeClient,
  outlookReader,
  sendTelnyxSms,
} from "../lib/commercial-providers.server";

const response = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const campaign = {
  id: 9,
  project_id: 2,
  name: "Synthetic canary",
  status: "discovery",
  daily_limit_usd: 5,
};
const approval = {
  projectId: "2",
  campaignId: "9",
  status: "discovery",
  maxDailyUsd: 5,
  operationId: "one-approved-operation",
};

test("Explee scopes a campaign lookup to the configured project", async () => {
  const result = await expleeClient("test", "2", async (url, init) => {
    assert.equal(new URL(String(url)).searchParams.get("project_id"), "2");
    assert.equal(new Headers(init?.headers).get("X-API-Key"), "test");
    assert.equal(init?.redirect, "error");
    return response({ campaigns: [campaign] });
  }).list();
  assert.deepEqual(result, [
    { id: "9", name: "Synthetic canary", status: "discovery", dailyLimitUsd: 5 },
  ]);
});

test("Explee refuses a wrong project and distinguishes a billing block", async () => {
  await assert.rejects(
    expleeClient("test", "2", async () =>
      response({ campaigns: [{ ...campaign, project_id: 3 }] }),
    ).list(),
    { message: "identity_unproven" },
  );
  await assert.rejects(expleeClient("test", "2", async () => response({}, 402)).list(), {
    message: "payment_required",
  });
});

test("Explee start rejects a budget violation and denied claim without POST", async () => {
  let requests = 0;
  const client = expleeClient("test", "2", async (_url, init) => {
    assert.notEqual(init?.method, "POST");
    requests++;
    return response({ campaigns: [campaign] });
  });
  await assert.rejects(
    client.start({ ...approval, maxDailyUsd: 4 }, async () => true),
    {
      message: "approval_required",
    },
  );
  await assert.rejects(
    client.start(approval, async () => false),
    {
      message: "approval_required",
    },
  );
  assert.equal(requests, 2);
});

test("Explee start requests exactly once; dropped response is unknown", async () => {
  let writes = 0;
  const client = expleeClient("test", "2", async (url, init) => {
    if (init?.method === "POST") {
      writes++;
      assert.equal(url, "https://api.explee.com/public/api/v1/autogtm/campaigns/9/start");
      throw new Error("lost response");
    }
    return response({ campaigns: [campaign] });
  });
  assert.deepEqual(await client.start(approval, async () => true), { status: "unknown" });
  assert.equal(writes, 1);
});

test("Brevo list and Apollo health use distinct credentials", async () => {
  const rows = await brevoClient("b", async (_url, init) => {
    assert.equal(new Headers(init?.headers).get("api-key"), "b");
    return response({ campaigns: [{ id: 1, name: "Test", status: "draft" }] });
  }).list();
  assert.equal(rows[0]?.status, "draft");
  await checkApollo("a", async (_url, init) => {
    assert.equal(new Headers(init?.headers).get("x-api-key"), "a");
    return response({ healthy: true, is_logged_in: true });
  });
  await assert.rejects(
    checkApollo("a", async () => response({ healthy: true, is_logged_in: false })),
    { message: "identity_unproven" },
  );
});

test("Telnyx claim refusal prevents network I/O; acceptance is not delivery", async () => {
  const input = {
    from: "+61412345678",
    to: "+61487654321",
    text: "Synthetic",
    operationId: "single-synthetic-operation",
  };
  let requests = 0;
  const fake: typeof fetch = async (url, init) => {
    requests++;
    assert.equal(url, "https://api.telnyx.com/v2/messages");
    assert.equal(init?.method, "POST");
    assert.equal(new Headers(init?.headers).get("Authorization"), "Bearer t");
    return response({ data: { id: "message-1" } });
  };
  await assert.rejects(
    sendTelnyxSms("t", input, async () => false, fake),
    {
      message: "approval_required",
    },
  );
  assert.equal(requests, 0);
  assert.deepEqual(await sendTelnyxSms("t", input, async (v) => Object.isFrozen(v), fake), {
    status: "accepted",
    providerId: "message-1",
  });
  assert.equal(requests, 1);
  await checkTelnyx("t", async (url) => {
    assert.equal(url, "https://api.telnyx.com/v2/balance");
    return response({ data: {} });
  });
});

test("Outlook verifies a pinned principal before every message read", async () => {
  const row = {
    id: "Abc+123=",
    subject: "Mail",
    from: { emailAddress: { address: "sample@example.invalid" } },
    receivedDateTime: "2027-01-01T00:00:00Z",
    isRead: false,
  };
  let profileReads = 0;
  let mailReads = 0;
  const reader = outlookReader(
    "principal",
    async () => "token",
    async (url, init) => {
      if (String(url).includes("/me?")) {
        profileReads++;
        return response({ id: "principal" });
      }
      mailReads++;
      assert.equal(new Headers(init?.headers).get("Prefer"), 'outlook.body-content-type="text"');
      if (String(url).includes("/messages?")) return response({ value: [row] });
      assert.ok(String(url).includes("Abc%2B123%3D"));
      return response({ ...row, body: { contentType: "text", content: "Hello" } });
    },
  );
  assert.equal((await reader.list())[0]?.id, row.id);
  assert.equal((await reader.open(row.id)).body, "Hello");
  assert.equal(profileReads, 2);
  assert.equal(mailReads, 2);
  let called = 0;
  const wrong = outlookReader(
    "principal",
    async () => "token",
    async () => {
      called++;
      return response({ id: "wrong" });
    },
  );
  await assert.rejects(wrong.list(), { message: "identity_unproven" });
  assert.equal(called, 1);
});

test("Outlook refuses HTML and path traversal", async () => {
  let called = 0;
  const reader = outlookReader(
    "p",
    async () => "token",
    async (url) => {
      called++;
      if (String(url).includes("/me?")) return response({ id: "p" });
      return response({
        id: "1",
        subject: "x",
        receivedDateTime: "now",
        isRead: true,
        body: { contentType: "html", content: "<script>x</script>" },
      });
    },
  );
  await assert.rejects(reader.open("../secret"), { message: "provider_error" });
  assert.equal(called, 0);
  await assert.rejects(reader.open("1"), { message: "provider_error" });
});

test("managed Outlook uses only the pinned connector route and same opaque connection", async () => {
  const { outlookManagedReader } = await import("../lib/commercial-providers.server");
  let calls = 0;
  const reader = outlookManagedReader("principal", "project", "connection", async (url, init) => {
    calls++;
    assert.ok(
      String(url).startsWith("https://connector-gateway.lovable.dev/microsoft_outlook/v1.0/me"),
    );
    assert.equal(new Headers(init?.headers).get("Authorization"), "Bearer project");
    assert.equal(new Headers(init?.headers).get("X-Connection-Api-Key"), "connection");
    if (String(url).includes("/me?")) return response({ id: "principal" });
    return response({ value: [] });
  });
  assert.deepEqual(await reader.list(), []);
  assert.equal(calls, 2);
});
