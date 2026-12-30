import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  validator: vi.fn(),
  rpc: vi.fn(),
  from: vi.fn(),
  download: vi.fn(),
  storageFrom: vi.fn(),
  fetch: vi.fn(),
}));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    const chain = {
      middleware: () => chain,
      inputValidator: (validate: (input: unknown) => unknown) => {
        mocks.validator.mockImplementation(validate);
        return chain;
      },
      handler: (handler: unknown) => handler,
    };
    return chain;
  },
}));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
import { extractDocument } from "../extract.functions";

const OWNER = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
let doc: Record<string, unknown> | null;
let docError: unknown;
let updates: ReturnType<typeof vi.fn>;
const run = extractDocument as unknown as (input: {
  data: { documentId: string };
  context: { userId: string; supabase: unknown };
}) => Promise<unknown>;
const execute = () =>
  run({
    data: { documentId: ID },
    context: {
      userId: OWNER,
      supabase: { rpc: mocks.rpc, from: mocks.from, storage: { from: mocks.storageFrom } },
    },
  });

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("LOVABLE_API_KEY", "synthetic-test-only");
  vi.stubGlobal("fetch", mocks.fetch);
  doc = {
    id: ID,
    uploaded_by: OWNER,
    organisation_id: ID,
    storage_path: `${OWNER}/${ID}.pdf`,
    mime_type: "application/pdf",
    status: "pending",
    review_notes: null,
    updated_at: "2026-12-30T00:00:00Z",
  };
  docError = null;
  mocks.rpc.mockResolvedValue({ data: true, error: null });
  updates = vi.fn(() => {
    const chain = {
      eq: vi.fn(() => chain),
      select: vi.fn(() => chain),
      single: vi
        .fn()
        .mockResolvedValue({ data: { id: ID, updated_at: "2026-12-30T00:00:01Z" }, error: null }),
      then: (resolve: (value: { error: null }) => unknown) =>
        Promise.resolve({ error: null }).then(resolve),
    };
    return chain;
  });
  mocks.from.mockImplementation(() => ({
    select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: doc, error: docError }) }) }),
    update: updates,
  }));
  mocks.storageFrom.mockReturnValue({ download: mocks.download });
  mocks.download.mockResolvedValue({ data: new Blob(["synthetic document"]), error: null });
  mocks.fetch.mockResolvedValue({
    ok: true,
    json: async () => ({
      choices: [{ message: { content: '{"doc_kind":"unknown","confidence":0}' } }],
    }),
  });
});

describe("document extraction authority before storage or provider work", () => {
  it("validates the caller-selected document ID", () => {
    expect(() => mocks.validator({ documentId: "not-a-uuid" })).toThrow();
    expect(mocks.validator({ documentId: ID })).toEqual({ documentId: ID });
  });
  it.each([
    ["not staff", () => mocks.rpc.mockResolvedValueOnce({ data: false, error: null })],
    ["staff check fails", () => mocks.rpc.mockResolvedValueOnce({ data: true, error: {} })],
    [
      "missing document",
      () => {
        doc = null;
      },
    ],
    [
      "document query fails",
      () => {
        docError = {};
      },
    ],
    [
      "no organisation",
      () => {
        doc!.organisation_id = null;
      },
    ],
    [
      "foreign organisation",
      () =>
        mocks.rpc
          .mockResolvedValueOnce({ data: true, error: null })
          .mockResolvedValueOnce({ data: false, error: null }),
    ],
    [
      "organisation check fails",
      () =>
        mocks.rpc
          .mockResolvedValueOnce({ data: true, error: null })
          .mockResolvedValueOnce({ data: true, error: {} }),
    ],
    [
      "forged foreign uploader and path",
      () => {
        doc!.uploaded_by = OTHER;
        doc!.storage_path = `${OTHER}/${ID}.pdf`;
      },
    ],
    [
      "own uploader with foreign path",
      () => {
        doc!.storage_path = `${OTHER}/${ID}.pdf`;
      },
    ],
    [
      "missing uploader",
      () => {
        doc!.uploaded_by = null;
      },
    ],
    [
      "path traversal",
      () => {
        doc!.storage_path = `${OWNER}/../${OTHER}/${ID}.pdf`;
      },
    ],
    [
      "committed document",
      () => {
        doc!.status = "committed";
      },
    ],
    [
      "concurrent extraction",
      () => {
        doc!.status = "extracting";
      },
    ],
  ] as const)(
    "refuses %s before any download, status write, or AI request",
    async (_name, setup) => {
      setup();
      expect(await execute()).toMatchObject({ ok: false });
      expect(mocks.download).not.toHaveBeenCalled();
      expect(updates).not.toHaveBeenCalled();
      expect(mocks.fetch).not.toHaveBeenCalled();
    },
  );
  it("extracts an authorised owner document using caller storage", async () => {
    expect(await execute()).toMatchObject({ ok: true });
    expect(mocks.storageFrom).toHaveBeenCalledWith("document-intake");
    expect(mocks.download).toHaveBeenCalledWith(`${OWNER}/${ID}.pdf`);
    expect(mocks.fetch).toHaveBeenCalledTimes(1);
  });
  it("does not fall back to privileged download when caller storage denies access", async () => {
    mocks.download.mockResolvedValue({ data: null, error: {} });
    expect(await execute()).toEqual({ ok: false, error: "Could not download file" });
    expect(mocks.download).toHaveBeenCalledTimes(1);
    expect(mocks.fetch).not.toHaveBeenCalled();
  });
});
describe("interrupted extraction", () => {
  it.each([
    ["download rejection", () => mocks.download.mockRejectedValueOnce(new Error("offline"))],
    ["network rejection", () => mocks.fetch.mockRejectedValueOnce(new Error("offline"))],
    ["invalid response JSON", () => mocks.fetch.mockResolvedValueOnce(new Response("invalid"))],
    ["missing content", () => mocks.fetch.mockResolvedValueOnce(Response.json({ choices: [] }))],
    [
      "null payload",
      () =>
        mocks.fetch.mockResolvedValueOnce(
          Response.json({ choices: [{ message: { content: "null" } }] }),
        ),
    ],
  ] as const)("releases only its own claim after %s", async (_, interrupt) => {
    interrupt();
    expect(await execute()).toMatchObject({ ok: false });
    expect(updates).toHaveBeenCalledTimes(2);
    expect(updates).toHaveBeenLastCalledWith(expect.objectContaining({ status: "failed" }));
    expect(updates.mock.results[1].value.eq.mock.calls).toEqual([
      ["id", ID],
      ["status", "extracting"],
      ["updated_at", "2026-12-30T00:00:01Z"],
    ]);
  });
});
