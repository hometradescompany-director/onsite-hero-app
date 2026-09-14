import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import {
  planFixtureImport,
  validateAgainstManifest,
  checksumOf,
  TARGET_TABLE,
  UNSUPPORTED_REASON,
  EVIDENCE_BYTES_ABSENCE,
  type FixturePayload,
  type FixtureRecord,
} from "../ingestion/contract";
import { importFixture, type IngestClient } from "../ingestion/import.server";
import { findManifest } from "../fixtures";

function recordsFor(fixtureId: string): FixtureRecord[] {
  const m = findManifest(fixtureId)!;
  const out: FixtureRecord[] = [];
  const push = (type: FixtureRecord["type"], n: number, tag: string) => {
    for (let i = 0; i < n; i++) {
      out.push({
        type,
        source_id: `${m.source_id_prefix}${tag}-${String(i).padStart(4, "0")}`,
        occurred_at: "2026-06-01T00:00:00+10:00",
        payload: { name: `${tag} ${i}` },
      });
    }
  };
  push("customer", m.counts.customers, "CUST");
  push("lead", m.counts.leads, "LEAD");
  push("job", m.counts.jobs, "JOB");
  push("quote", m.counts.quotes, "QUOTE");
  push("invoice", m.counts.invoices, "INV");
  push("payment", m.counts.payments, "PAY");
  push("photo_evidence", m.counts.photo_evidence, "PHOTO");
  push("message", m.counts.messages, "MSG");
  push("time_entry", m.counts.time_entries, "TIME");
  return out;
}

function payloadFor(fixtureId: string): FixturePayload {
  const m = findManifest(fixtureId)!;
  return {
    fixture_id: m.fixture_id,
    source_name: m.business_name,
    source_seed: m.source_seed,
    period_start: m.period_start,
    period_end: m.period_end,
    synthetic: true,
    business: { slug: m.slug, name: m.business_name },
    records: recordsFor(fixtureId),
  };
}

describe("fixture ingestion contract", () => {
  it("validates a payload against the registered manifest", () => {
    for (const id of ["TBP-90D-2026-05-01", "TFP-90D-2026-05-01", "TBM-90D-2026-05-01"]) {
      expect(validateAgainstManifest(payloadFor(id)).ok).toBe(true);
    }
  });

  it("refuses a payload whose counts or seed disagree with the manifest", () => {
    const p = payloadFor("TBP-90D-2026-05-01");
    p.records = p.records.slice(0, -1);
    const v = validateAgainstManifest(p);
    expect(v.ok).toBe(false);
    expect(v.mismatches.some((m) => m.field === "time_entries")).toBe(true);

    const seeded = { ...payloadFor("TBP-90D-2026-05-01"), source_seed: "999999" };
    expect(validateAgainstManifest(seeded).ok).toBe(false);
  });

  it("refuses an unregistered fixture id", () => {
    const p = { ...payloadFor("TBP-90D-2026-05-01"), fixture_id: "XXX-90D" };
    expect(validateAgainstManifest(p).ok).toBe(false);
  });

  it("plans every record once on a first run", () => {
    const p = payloadFor("TBM-90D-2026-05-01");
    const plan = planFixtureImport(p, []);
    expect(plan.operations).toHaveLength(p.records.length);
    expect(plan.counts.insert).toBe(p.records.length - findManifest(p.fixture_id)!.counts.time_entries);
    expect(plan.counts.skip_idempotent).toBe(0);
  });

  it("is idempotent: a rerun of the same payload inserts nothing", () => {
    const p = payloadFor("TBP-90D-2026-05-01");
    const first = planFixtureImport(p, []);
    const ledger = first.operations
      .filter((o) => o.outcome === "insert")
      .map((o) => ({ source_id: o.source_id, target_table: o.target_table, checksum: o.checksum }));
    const second = planFixtureImport(p, ledger);
    expect(second.counts.insert).toBe(0);
    expect(second.counts.reconcile_required).toBe(0);
    expect(second.counts.skip_idempotent).toBe(ledger.length);
  });

  it("refuses with a recorded reason when a mapped source id changes payload", () => {
    const p = payloadFor("TBP-90D-2026-05-01");
    const target = p.records[0];
    const stale = [{ source_id: target.source_id, target_table: "customers", checksum: checksumOf({ different: true }) }];
    const plan = planFixtureImport(p, stale);
    const op = plan.operations.find((o) => o.source_id === target.source_id)!;
    expect(op.outcome).toBe("reconcile_required");
    expect(op.reason).toMatch(/refusing to create a second entity/);
  });

  it("keeps time entries as a typed absence, not invented truth", () => {
    expect(TARGET_TABLE.time_entry).toBeNull();
    const plan = planFixtureImport(payloadFor("TFP-90D-2026-05-01"), []);
    expect(plan.counts.unsupported).toBe(findManifest("TFP-90D-2026-05-01")!.counts.time_entries);
    expect(plan.absences.some((a) => a.reason === UNSUPPORTED_REASON.time_entry)).toBe(true);
  });

  it("records evidence without bytes as a typed absence rather than a fake upload", () => {
    const plan = planFixtureImport(payloadFor("TBP-90D-2026-05-01"), []);
    expect(plan.absences.some((a) => a.reason === EVIDENCE_BYTES_ABSENCE)).toBe(true);
  });

  it("preserves the original occurrence time on every planned operation", () => {
    const plan = planFixtureImport(payloadFor("TBP-90D-2026-05-01"), []);
    expect(plan.operations.every((o) => o.occurred_at === "2026-06-01T00:00:00+10:00")).toBe(true);
  });

  it("never imports an outbound dispatch path", () => {
    for (const f of ["ingestion/contract.ts", "ingestion/import.server.ts", "ingestion/import.functions.ts"]) {
      const src = readFileSync(`src/modules/tenancy/${f}`, "utf8");
      expect(src).not.toMatch(/from ["'].*(twilio|stripe|resend|sendgrid|ai-gateway)/);
      expect(src).not.toMatch(/\bfetch\(/);
    }
  });
});

describe("fixture import executor", () => {
  function fakeClient() {
    const inserts: { table: string; row: any }[] = [];
    const ledger: any[] = [];
    const client: IngestClient = {
      from(table: string) {
        const api: any = {
          upsert(row: any) {
            if (table === "migration_entity_map") { ledger.push(row); return Promise.resolve({ data: null, error: null }); }
            api._row = row;
            return api;
          },
          insert(row: any) { inserts.push({ table, row }); api._row = row; return api; },
          select() { return api; },
          eq() { return Promise.resolve({ data: [], error: null }); },
          update() { return { eq: () => Promise.resolve({ data: null, error: null }) }; },
          single() { return Promise.resolve({ data: { id: `${table}-id` }, error: null }); },
          maybeSingle() { return Promise.resolve({ data: null, error: null }); },
        };
        return api;
      },
    };
    return { client, inserts, ledger };
  }

  it("fails closed without authorisation", async () => {
    const { client } = fakeClient();
    const res = await importFixture(client, payloadFor("TBP-90D-2026-05-01"), { authorised: false });
    expect(res.ok).toBe(false);
    expect(res.refused).toMatch(/not-authorised/);
  });

  it("refuses a payload not marked synthetic", async () => {
    const { client } = fakeClient();
    const p = { ...payloadFor("TBP-90D-2026-05-01"), synthetic: false as unknown as true };
    const res = await importFixture(client, p, { authorised: true });
    expect(res.ok).toBe(false);
    expect(res.refused).toMatch(/synthetic/);
  });

  it("refuses a manifest mismatch before touching any operational table", async () => {
    const { client, inserts } = fakeClient();
    const p = payloadFor("TBP-90D-2026-05-01");
    p.records = p.records.slice(0, 10);
    const res = await importFixture(client, p, { authorised: true });
    expect(res.ok).toBe(false);
    expect(res.manifest_mismatches?.length).toBeGreaterThan(0);
    expect(inserts).toHaveLength(0);
  });

  it("tags tenant roots with the organisation and records provenance for every record", async () => {
    const { client, inserts, ledger } = fakeClient();
    const p = payloadFor("TBM-90D-2026-05-01");
    const res = await importFixture(client, p, { authorised: true });
    expect(res.organisation_id).toBe("organisations-id");
    expect(inserts.filter((i) => i.table === "customers").every((i) => i.row.organisation_id === "organisations-id")).toBe(true);
    // Every source record, supported or not, leaves a ledger row.
    expect(ledger).toHaveLength(p.records.length);
    expect(ledger.every((l) => l.source_fixture_id === p.fixture_id && l.old_record_id && l.payload_checksum)).toBe(true);
    // Unsupported concepts carry a reason, never a canonical id.
    const unsupported = ledger.filter((l) => l.migration_status === "unsupported");
    expect(unsupported).toHaveLength(findManifest(p.fixture_id)!.counts.time_entries);
    expect(unsupported.every((l) => l.new_record_id === null && l.absence_reason)).toBe(true);
  });
});
