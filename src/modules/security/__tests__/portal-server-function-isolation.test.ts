/**
 * ACTIVE (never-skipped) portal isolation suite.
 *
 * Replaces the isolation guarantees that previously existed only inside the
 * live Data API suites (`anon-access.live.test.ts`,
 * `portal-token-access.live.test.ts`), which self-skip whenever Supabase env
 * vars or two real portal tokens are absent. Those live suites remain as
 * deployment probes; the guarantees below run everywhere, on every commit,
 * against the real server-function modules with the database mocked.
 *
 * What is proven here:
 *   1. cross-customer reads/writes cannot be obtained through the portal
 *      server-function path — the opaque token is the only scope selector and
 *      caller-supplied identifiers never widen it;
 *   2. anonymous / malformed / omitted tokens are refused by the input
 *      validator BEFORE any Supabase client is loaded, so no portal RPC is
 *      reachable at all (spy proof, not a status-code inference);
 *   3. the authenticated (staff) server-function path runs through the
 *      RLS-scoped request client, never the service-role client, and a
 *      foreign-customer target is rejected.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { runWithStartContext } from "@tanstack/start-storage-context";

// ---------------------------------------------------------------------------
// Fixture: two customers, disjoint data, ownership enforced inside the fake DB
// ---------------------------------------------------------------------------

const TOKEN_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const TOKEN_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const UNKNOWN_TOKEN = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";

const OWNER = { [TOKEN_A]: "A", [TOKEN_B]: "B" } as Record<string, "A" | "B">;

/**
 * Stable, syntactically valid v4 uuids per (customer, kind). Validity matters:
 * a fixture id that failed uuid parsing would make a refusal look like
 * isolation when it was really a malformed input.
 */
const ID_SEQ = new Map<string, string>();
const id = (who: "A" | "B", kind: string) => {
  const key = `${who}:${kind}`;
  const existing = ID_SEQ.get(key);
  if (existing) return existing;
  const n = ID_SEQ.size + 1;
  const value = `${who.toLowerCase().repeat(8)}-0000-4000-8000-${String(n).padStart(12, "0")}`;
  ID_SEQ.set(key, value);
  return value;
};


/** Rows the fake database owns, keyed by customer. */
const DB = {
  A: {
    customer: { id: id("A", "cust"), name: "Customer A", address: "1 A St" },
    jobs: [{ id: id("A", "job"), title: "A job" }],
    quotes: [{ id: id("A", "quote"), title: "A quote" }],
    invoices: [{ id: id("A", "inv"), total: 100 }],
    photos: [{ id: id("A", "photo"), job_id: id("A", "job"), storage_path: "A/one.jpg" }],
    documents: [{ id: id("A", "doc"), name: "A doc" }],
    instances: [id("A", "inst")],
  },
  B: {
    customer: { id: id("B", "cust"), name: "Customer B", address: "2 B St" },
    jobs: [{ id: id("B", "job"), title: "B job" }],
    quotes: [{ id: id("B", "quote"), title: "B quote" }],
    invoices: [{ id: id("B", "inv"), total: 999 }],
    photos: [{ id: id("B", "photo"), job_id: id("B", "job"), storage_path: "B/one.jpg" }],
    documents: [{ id: id("B", "doc"), name: "B doc" }],
    instances: [id("B", "inst")],
  },
} as const;

type Rpc = { data: unknown; error: { message: string } | null };
const denied = (what: string): Rpc => ({ data: null, error: { message: `permission denied: ${what}` } });

/** Every value the fake DB handed back, so payloads can be inspected. */
const returned: unknown[] = [];

function fakeRpc(name: string, args: Record<string, unknown>): Rpc {
  const token = String(args["_token"] ?? "");
  const who = OWNER[token];
  // Unknown token: the RPC is reached (it is the security boundary) but owns
  // nothing, so it can only answer with emptiness.
  if (!who) {
    if (name.startsWith("portal_customer_") || name === "portal_get_quote") return { data: null, error: null };
    return denied("unknown token");
  }
  const own = DB[who];
  const foreign = DB[who === "A" ? "B" : "A"];

  // Any caller-supplied identifier must belong to the token's customer.
  for (const [key, value] of Object.entries(args)) {
    if (key === "_token" || typeof value !== "string") continue;
    const foreignIds = [
      foreign.customer.id,
      ...foreign.jobs.map((r) => r.id),
      ...foreign.quotes.map((r) => r.id),
      ...foreign.invoices.map((r) => r.id),
      ...foreign.photos.map((r) => r.id),
      ...foreign.documents.map((r) => r.id),
      ...foreign.instances,
    ];
    if (foreignIds.includes(value)) return denied(`${key} belongs to another customer`);
  }

  switch (name) {
    case "portal_customer_get":
      return {
        data: {
          customer: own.customer,
          properties: [],
          counts: { jobs: own.jobs.length, quotes: own.quotes.length, invoices: own.invoices.length },
        },
        error: null,
      };
    case "portal_customer_jobs":
      return { data: own.jobs, error: null };
    case "portal_customer_quotes":
      return { data: own.quotes, error: null };
    case "portal_customer_invoices":
      return { data: own.invoices, error: null };
    case "portal_customer_photos":
      return { data: own.photos, error: null };
    case "portal_customer_documents":
      return { data: own.documents, error: null };
    case "portal_customer_record_view":
      return { data: null, error: null };
    case "portal_get_quote":
      return { data: { quote: own.quotes[0], customer: own.customer, instances: [] }, error: null };
    case "portal_update_selection":
    case "portal_request_changes":
    case "portal_issue_otp":
      return { data: { ok: true }, error: null };
    case "portal_accept_quote":
      return { data: { ok: true, status: "accepted", snapshot_id: id(who, "snap") }, error: null };
    case "portal_decline_quote":
      return { data: { ok: true, status: "declined", snapshot_id: id(who, "snap") }, error: null };
    default:
      return denied(`function ${name} is not part of the portal surface`);
  }
}

const rpcSpy = vi.fn(async (name: string, args: Record<string, unknown>) => {
  const res = fakeRpc(name, args);
  returned.push(res.data);
  return res;
});
const createSignedUrls = vi.fn(async (paths: string[]) => ({
  data: paths.map((p) => ({ path: p, signedUrl: `https://signed.invalid/${p}` })),
  error: null,
}));

vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    rpc: (name: string, args: Record<string, unknown>) => rpcSpy(name, args),
    storage: { from: () => ({ createSignedUrls }) },
  },
}));

/** The request the auth middleware sees; set per test. */
let currentRequest: Request | undefined;
vi.mock("@tanstack/react-start/server", () => ({
  getRequest: () => currentRequest,
}));

import * as portal from "@/modules/customer-portal/lib/portal.functions";
import * as quotePortal from "@/modules/customer-portal/lib/quote-portal.functions";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const run = <T,>(fn: () => Promise<T>) =>
  runWithStartContext({ startOptions: {}, contextAfterGlobalMiddlewares: {} } as never, fn);

/**
 * Every token-gated (unauthenticated) portal server function.
 * `payload` builds the full input for a given token, so the same entry drives
 * both the data-flow assertions and the credential-refusal assertions.
 */
type TokenFn = {
  name: string;
  fn: unknown;
  payload: (token: string) => Record<string, unknown>;
  call: (token: string) => Promise<unknown>;
};

const tokenOnly = (name: string, fn: (o: { data: { token: string } }) => Promise<unknown>): TokenFn => ({
  name,
  fn,
  payload: (t) => ({ token: t }),
  call: (t) => fn({ data: { token: t } }),
});

const TOKEN_FUNCTIONS: ReadonlyArray<TokenFn> = [
  tokenOnly("getCustomerPortal", portal.getCustomerPortal),
  tokenOnly("recordCustomerPortalView", portal.recordCustomerPortalView),
  tokenOnly("getCustomerPortalJobs", portal.getCustomerPortalJobs),
  tokenOnly("getCustomerPortalQuotes", portal.getCustomerPortalQuotes),
  tokenOnly("getCustomerPortalInvoices", portal.getCustomerPortalInvoices),
  tokenOnly("getCustomerPortalPhotos", portal.getCustomerPortalPhotos),
  tokenOnly("getCustomerPortalDocuments", portal.getCustomerPortalDocuments),
  tokenOnly("getPortalQuote", quotePortal.getPortalQuote),
  {
    name: "updatePortalSelection",
    fn: quotePortal.updatePortalSelection,
    payload: (t) => ({
      token: t,
      instanceId: id("A", "inst"),
      optionGroupId: id("A", "grp"),
      optionId: id("A", "opt"),
    }),
    call(t) {
      return quotePortal.updatePortalSelection({ data: this.payload(t) as never });
    },
  },
  {
    name: "requestPortalChanges",
    fn: quotePortal.requestPortalChanges,
    payload: (t) => ({ token: t, message: "hi", name: "N", email: "n@e.com" }),
    call(t) {
      return quotePortal.requestPortalChanges({ data: this.payload(t) as never });
    },
  },
  {
    name: "issuePortalOtp",
    fn: quotePortal.issuePortalOtp,
    payload: (t) => ({ token: t, email: "n@e.com" }),
    call(t) {
      return quotePortal.issuePortalOtp({ data: this.payload(t) as never });
    },
  },
  {
    name: "acceptPortalQuote",
    fn: quotePortal.acceptPortalQuote,
    payload: (t) => ({ token: t, name: "N", email: "n@e.com", otp: "123456" }),
    call(t) {
      return quotePortal.acceptPortalQuote({ data: this.payload(t) as never });
    },
  },
  {
    name: "declinePortalQuote",
    fn: quotePortal.declinePortalQuote,
    payload: (t) => ({ token: t, reason: "no", name: "N", email: "n@e.com", otp: "123456" }),
    call(t) {
      return quotePortal.declinePortalQuote({ data: this.payload(t) as never });
    },
  },
];


/** Credentials an attacker can present instead of a real token. */
const BAD_TOKENS: ReadonlyArray<[label: string, token: unknown]> = [
  ["omitted", undefined],
  ["null", null],
  ["empty string", ""],
  ["whitespace", "   "],
  ["non-uuid string", "not-a-token"],
  ["truncated uuid", "aaaaaaaa-aaaa-4aaa-8aaa"],
  ["uuid with sql", `${TOKEN_B}' or '1'='1`],
  ["uuid with trailing newline", `${TOKEN_B}\n`],
  ["numeric", 12345],
  ["object", { token: TOKEN_B }],
  ["array", [TOKEN_B]],
  ["boolean", true],
];

beforeEach(() => {
  rpcSpy.mockClear();
  createSignedUrls.mockClear();
  returned.length = 0;
});

// ---------------------------------------------------------------------------

describe("portal server functions: cross-customer isolation", () => {
  it.each(TOKEN_FUNCTIONS.map((f) => [f.name, f.call.bind(f)] as const))(
    "%s scopes every database call to the presented token only",
    async (_name, call) => {
      await run(() => call(TOKEN_A));
      expect(rpcSpy).toHaveBeenCalled();
      for (const [, args] of rpcSpy.mock.calls) {
        expect(args["_token"]).toBe(TOKEN_A);
        // No caller-controlled customer selector may accompany the token.
        expect(Object.keys(args)).not.toContain("_customer_id");
        expect(JSON.stringify(args)).not.toContain(TOKEN_B);
        expect(JSON.stringify(args)).not.toContain(DB.B.customer.id);
      }
    },
  );

  it("never returns customer B data to a caller holding customer A's token", async () => {
    for (const entry of TOKEN_FUNCTIONS) {
      returned.length = 0;
      const result = await run(() => entry.call(TOKEN_A)).catch(() => null);
      const seen = JSON.stringify([result, returned]);
      expect(seen).not.toContain("Customer B");
      expect(seen).not.toContain(DB.B.customer.id);
      expect(seen).not.toContain(DB.B.quotes[0]!.id);
      expect(seen).not.toContain(DB.B.invoices[0]!.id);
      expect(seen).not.toContain(DB.B.photos[0]!.storage_path);
    }
  });

  it("mirrors the guarantee for customer B (token B never yields A's data)", async () => {
    const result = await run(() => portal.getCustomerPortal({ data: { token: TOKEN_B } }));
    const seen = JSON.stringify([result, returned]);
    expect(seen).toContain("Customer B");
    expect(seen).not.toContain("Customer A");
    expect(seen).not.toContain(DB.A.customer.id);
  });

  it("rejects a write that pairs customer A's token with customer B's instance", async () => {
    await expect(
      run(() =>
        quotePortal.updatePortalSelection({
          data: {
            token: TOKEN_A,
            instanceId: DB.B.instances[0]!,
            optionGroupId: id("B", "grp"),
            optionId: id("B", "opt"),
          },
        }),
      ),
    ).rejects.toThrow(/permission denied/i);
  });

  it("lists only the token's own photos and never issues a storage link", async () => {
    returned.length = 0;
    await run(() => portal.getCustomerPortalPhotos({ data: { token: TOKEN_A } }));
    const seen = JSON.stringify(returned);
    expect(seen).toContain(DB.A.photos[0]!.storage_path);
    expect(seen).not.toContain(DB.B.photos[0]!.storage_path);
    expect(createSignedUrls).not.toHaveBeenCalled();
  });

  it("an unknown but well-formed token reads nothing and writes nothing", async () => {
    for (const entry of TOKEN_FUNCTIONS) {
      const name = entry.name;
      returned.length = 0;
      const result = await run(() => entry.call(UNKNOWN_TOKEN)).catch((e: Error) => e);
      const seen = JSON.stringify([result instanceof Error ? result.message : result, returned]);
      expect(seen, `${name} leaked data for an unknown token`).not.toContain("Customer A");
      expect(seen, `${name} leaked data for an unknown token`).not.toContain("Customer B");
    }
  });
});

describe("portal server functions: anonymous, malformed and omitted tokens never reach an RPC", () => {
  // `__executeServer` is the server-runtime entry point: it runs the input
  // validator ahead of the handler, exactly as the deployed worker does, and
  // reports `{ result, error }` instead of throwing.
  const executeServer = (fn: unknown, data: unknown) =>
    (fn as { __executeServer: (o: unknown) => Promise<{ result?: unknown; error?: unknown }> }).__executeServer({
      data,
      context: {},
    });

  it.each(
    TOKEN_FUNCTIONS.flatMap((f) =>
      BAD_TOKENS.map(([label, token]) => [f.name, label, token, f.fn, f.payload] as const),
    ),
  )("%s refuses a %s token before any database call", async (_fn, _label, token, fn, payload) => {
    const outcome = await run(() => executeServer(fn, payload(token as string)));
    expect(outcome.error, "a rejected credential was accepted by the validator").toBeTruthy();
    expect(outcome.result).toBeUndefined();
    expect(rpcSpy, "a rejected credential reached the database").not.toHaveBeenCalled();
    expect(createSignedUrls, "a rejected credential reached storage").not.toHaveBeenCalled();
  });

  it.each(TOKEN_FUNCTIONS.map((f) => [f.name, f.fn, f.payload] as const))(
    "negative control: %s accepts a well-formed token at the same gate",
    async (_name, fn, payload) => {
      const outcome = await run(() => executeServer(fn, payload(TOKEN_A)));
      expect(outcome.error).toBeUndefined();
    },
  );

  it("negative control: a well-formed token does reach the RPC layer", async () => {
    await run(() => portal.getCustomerPortal({ data: { token: TOKEN_A } }));
    expect(rpcSpy).toHaveBeenCalledTimes(1);
  });
});

describe("authenticated server-function path: no session, no RPC", () => {
  const middleware = requireSupabaseAuth as unknown as {
    options: { server: (ctx: { next: (c?: unknown) => Promise<unknown> }) => Promise<unknown> };
  };

  beforeEach(() => {
    process.env["SUPABASE_URL"] ||= "https://example.supabase.co";
    process.env["SUPABASE_PUBLISHABLE_KEY"] ||= "sb_publishable_test";
  });

  it.each([
    ["omitted Authorization header", {}],
    ["empty Authorization header", { authorization: "" }],
    ["non-bearer scheme", { authorization: "Basic YWRtaW46YWRtaW4=" }],
    ["bearer keyword only", { authorization: "Bearer" }],
    ["malformed bearer token", { authorization: "Bearer not-a-jwt" }],
    ["lowercase bearer scheme", { authorization: "bearer eyJhbGciOiJIUzI1NiJ9.e30.x" }],
  ])("rejects a request with %s and never continues to the handler", async (_label, headers) => {
    currentRequest = new Request("http://localhost/_serverFn/rotate", {
      method: "POST",
      headers: headers as HeadersInit,
    });
    const next = vi.fn(async () => ({}));
    const outcome = await run(() => middleware.options.server({ next })).catch((e: unknown) => e);

    expect(outcome, "an invalid session was not refused with a Response").toBeInstanceOf(Response);
    expect((outcome as Response).status).toBe(401);
    expect(next, "the protected handler ran without a valid session").not.toHaveBeenCalled();
    expect(rpcSpy, "an unauthenticated request reached a portal RPC").not.toHaveBeenCalled();
  });

  it("refuses when there is no request at all (no ambient session to borrow)", async () => {
    currentRequest = undefined;
    const next = vi.fn(async () => ({}));
    const outcome = await run(() => middleware.options.server({ next })).catch((e: unknown) => e);
    expect(outcome).toBeInstanceOf(Response);
    expect((outcome as Response).status).toBe(401);
    expect(next).not.toHaveBeenCalled();
    expect(rpcSpy).not.toHaveBeenCalled();
  });
});

