import { describe, expect, it, vi } from "vitest";
import { listRecorded, type RecordedDb } from "../evidence.server";
import { toRecordedReport } from "../recorded";

const row = (payload: Record<string, unknown>, id = "e1") => ({
  id,
  payload,
  occurred_at: "2026-12-26T01:00:00Z",
  created_at: "2026-12-26T02:00:00Z",
});
const good = { kind: "ci", repository: "acme/atlas", reference: 12, outcome: "failed" };

function db(staff: { data: unknown; error: unknown }, rows: unknown[] = [], count: number | null = rows.length) {
  const range = vi.fn(async () => ({ data: rows, error: null, count }));
  const chain = { order: () => chain, range };
  const from = vi.fn(() => ({ select: () => ({ eq: () => chain }) }));
  return { client: { rpc: vi.fn(async () => staff), from } as unknown as RecordedDb, from, range };
}

describe("recorded engineering reports", () => {
  it("keeps only the structured facts and drops rows that do not match", () => {
    expect(toRecordedReport(row({ ...good, subject: "secret text" }))).toEqual({
      id: "e1", kind: "ci", repository: "acme/atlas", reference: 12, outcome: "failed",
      occurredAt: "2026-12-26T01:00:00Z", recordedAt: "2026-12-26T02:00:00Z",
    });
    expect(toRecordedReport(row({ ...good, kind: "lead" }))).toBeNull();
    expect(toRecordedReport(row({ ...good, repository: "<script>" }))).toBeNull();
    expect(toRecordedReport(row({ ...good, reference: "12" }))).toBeNull();
    expect(toRecordedReport(row({ ...good, outcome: "exploded" }))).toBeNull();
  });

  it.each([
    ["not staff", { data: false, error: null }],
    ["check errored", { data: true, error: { message: "x" } }],
    ["odd result", { data: "true", error: null }],
  ])("refuses before reading when %s", async (_n, staff) => {
    const d = db(staff, [row(good)]);
    expect((await listRecorded(d.client, "u1", 0)).ok).toBe(false);
    expect(d.from).not.toHaveBeenCalled();
  });

  it("refuses a missing caller", async () => {
    const d = db({ data: true, error: null });
    expect((await listRecorded(d.client, undefined, 0)).ok).toBe(false);
    expect(d.from).not.toHaveBeenCalled();
  });

  it("returns a page for staff, counts unreadable rows and offers the next page", async () => {
    const d = db({ data: true, error: null }, [row(good), row({ kind: "nope" }, "e2")], 120);
    const r = await listRecorded(d.client, "u1", 50);
    expect(r).toMatchObject({ ok: true, total: 120, unreadable: 1, nextOffset: 52 });
    expect(r.ok && r.reports.map((x) => x.id)).toEqual(["e1"]);
    expect(d.range).toHaveBeenCalledWith(50, 99);
  });
});
