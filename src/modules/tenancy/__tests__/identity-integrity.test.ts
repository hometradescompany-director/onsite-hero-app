// P0 identity-integrity hardening (2026-09-15).
//
// The fault these tests pin: the importer treated "absent from the ledger" as
// "absent from the database", and trusted ledger rows whose target was null or
// deleted. That produced a duplicate canonical customer per source identity on
// the TestBrush book.

import { describe, it, expect } from "vitest";
import {
  resolveCustomer,
  resolveProperty,
  resolveCustomerProperty,
  addressHashOf,
  normalizeAddress,
} from "../ingestion/resolve";
import { importFixture, verifyLedger, ADOPTED_STATUS, type IngestClient } from "../ingestion/import.server";
import type { FixturePayload, FixtureRecord } from "../ingestion/contract";
import { findManifest } from "../fixtures";

// ---------------------------------------------------------------- helpers

const ORG_A = "org-a";

function payloadOf(records: FixtureRecord[]): FixturePayload {
  const m = findManifest("TBP-90D-2026-05-01")!;
  return {
    fixture_id: m.fixture_id,
    source_name: m.business_name,
    source_seed: m.source_seed,
    period_start: m.period_start,
    period_end: m.period_end,
    synthetic: true,
    business: { slug: m.slug, name: m.business_name },
    records,
  };
}

interface FakeState {
  tables: Record<string, any[]>;
  ledger: any[];
  organisationId?: string | null;
}

/**
 * A fake that answers the shapes the executor actually uses. Every write is
 * recorded so a dry run can be proven to write nothing.
 */
function fakeClient(state: FakeState) {
  const writes: { table: string; op: string; row: any }[] = [];
  const tables = state.tables;
  const client: IngestClient = {
    from(table: string) {
      let rows: any[] = table === "migration_entity_map" ? state.ledger : (tables[table] ?? []);
      const api: any = {
        _filtered: null as any[] | null,
        select() { return api; },
        eq(col: string, val: any) {
          if (table === "organisations") {
            const hit = state.organisationId ? [{ id: state.organisationId }] : [];
            api._filtered = hit;
            return api;
          }
          api._filtered = rows.filter((r) => r[col] === val);
          return Object.assign(Promise.resolve({ data: api._filtered, error: null }), api);
        },
        in(col: string, vals: any[]) {
          const out = rows.filter((r) => vals.includes(r[col]));
          return Promise.resolve({ data: out, error: null });
        },
        maybeSingle() { return Promise.resolve({ data: (api._filtered ?? rows)[0] ?? null, error: null }); },
        single() {
          const src = api._filtered ?? rows;
          return Promise.resolve({ data: src[0] ?? { id: `${table}-id` }, error: null });
        },
        upsert(row: any) {
          writes.push({ table, op: "upsert", row });
          if (table === "migration_entity_map") { state.ledger.push(row); return Promise.resolve({ data: null, error: null }); }
          api._filtered = [{ id: state.organisationId ?? `${table}-id` }];
          return api;
        },
        insert(row: any) {
          writes.push({ table, op: "insert", row });
          const created = { id: `${table}-new-${writes.length}`, ...row };
          tables[table] = [...(tables[table] ?? []), created];
          rows = tables[table];
          api._filtered = [created];
          return api;
        },
        update(row: any) {
          writes.push({ table, op: "update", row });
          return { eq: () => Promise.resolve({ data: null, error: null }) };
        },
      };
      return api;
    },
  };
  return { client, writes };
}

const cust = (source: string, payload: Record<string, unknown>): FixtureRecord => ({
  type: "customer", source_id: source, occurred_at: null, payload,
});

// ------------------------------------------------------------ pure resolver

describe("natural-key resolution", () => {
  const candidates = [
    { id: "c1", name: "Wyatt Bennett", email: "wyatt@example.com", phone: "0400 000 002", address: "1 Smith St" },
    { id: "c2", name: "Other Person", email: "other@example.com", phone: "0400 000 003", address: "2 Smith St" },
  ];

  it("adopts an existing customer on exact normalised email", () => {
    const r = resolveCustomer({ name: "W Bennett", email: "WYATT@Example.com " }, candidates);
    expect(r).toMatchObject({ kind: "adopt", canonical_id: "c1", matched_on: "email" });
  });

  it("falls through to phone, then name+address", () => {
    expect(resolveCustomer({ phone: "0400-000-003" }, candidates)).toMatchObject({ kind: "adopt", canonical_id: "c2", matched_on: "phone" });
    expect(resolveCustomer({ name: "wyatt  bennett", address: "1 Smith St" }, candidates))
      .toMatchObject({ kind: "adopt", canonical_id: "c1", matched_on: "name+address" });
  });

  it("refuses when several candidates are equally plausible", () => {
    const twins = [
      { id: "x1", email: "same@example.com" },
      { id: "x2", email: "same@example.com" },
    ];
    const r = resolveCustomer({ email: "same@example.com" }, twins);
    expect(r.kind).toBe("ambiguous");
    expect(r.candidates).toEqual(["x1", "x2"]);
  });

  it("returns none when nothing matches", () => {
    expect(resolveCustomer({ email: "nobody@example.com" }, candidates).kind).toBe("none");
  });

  it("mirrors the database address_hash expression", () => {
    // normalize_address(address_line1 || suburb || postcode)
    expect(normalizeAddress("12 Smith St.")).toBe("12smithst");
    expect(addressHashOf({ address_line1: "12 Smith St", suburb: "Ipswich", postcode: "4305" }))
      .toBe("12smithstipswich4305");
    expect(addressHashOf({ address_line1: "  " })).toBeNull();
  });

  it("adopts an existing property by org-scoped address identity", () => {
    const props = [{ id: "p1", address_hash: "12smithstipswich4305" }];
    expect(resolveProperty({ address_line1: "12 Smith St", suburb: "Ipswich", postcode: "4305" }, props))
      .toMatchObject({ kind: "adopt", canonical_id: "p1" });
  });

  it("adopts an existing customer-property edge from both resolved ends", () => {
    const edges = [{ id: "e1", customer_id: "c1", property_id: "p1" }];
    expect(resolveCustomerProperty("c1", "p1", edges)).toMatchObject({ kind: "adopt", canonical_id: "e1" });
    expect(resolveCustomerProperty("c1", "p2", edges).kind).toBe("none");
    expect(resolveCustomerProperty(null, "p1", edges).kind).toBe("none");
  });
});

// ------------------------------------------------------------- ledger truth

describe("ledger truth verification", () => {
  it("never counts a null target as an imported record", async () => {
    const { client } = fakeClient({ tables: { customers: [] }, ledger: [] });
    const v = await verifyLedger(client, [
      { old_record_id: "TBP-C001", new_table_name: "customers", new_record_id: null, migration_status: "needs_review" },
    ]);
    expect(v.valid).toHaveLength(0);
    expect(v.stale[0]!.reason).toMatch(/stale_mapping/);
  });

  it("keeps a typed-absence (unsupported) row out of the stale set", async () => {
    const { client } = fakeClient({ tables: {}, ledger: [] });
    const v = await verifyLedger(client, [
      { old_record_id: "TBP-T001", new_table_name: "unsupported", new_record_id: null, migration_status: "unsupported" },
    ]);
    expect(v.valid).toHaveLength(0);
    expect(v.stale).toHaveLength(0);
  });

  it("marks a mapping whose target row no longer exists as stale", async () => {
    const { client } = fakeClient({ tables: { customers: [{ id: "alive" }] }, ledger: [] });
    const v = await verifyLedger(client, [
      { old_record_id: "A", new_table_name: "customers", new_record_id: "alive", payload_checksum: "h" },
      { old_record_id: "B", new_table_name: "customers", new_record_id: "deleted", payload_checksum: "h" },
    ]);
    expect(v.valid.map((r) => r.old_record_id)).toEqual(["A"]);
    expect(v.stale[0]).toMatchObject({ source_id: "B" });
    expect(v.stale[0]!.reason).toMatch(/no longer exists/);
  });
});

// --------------------------------------------------------------- executor

// A one-customer payload can never satisfy the real manifest, so these
// executor tests use the manifest-shaped payload from the shared helper and
// override only what they need. Manifest validation is covered elsewhere; here
// we bypass it by using the real counts with minimal payloads.
function manifestPayload(customerPayloads: Record<string, unknown>[]): FixturePayload {
  const m = findManifest("TBP-90D-2026-05-01")!;
  const records: FixtureRecord[] = [];
  for (let i = 0; i < m.counts.customers; i++) {
    records.push(cust(`TBP-C${String(i).padStart(3, "0")}`, customerPayloads[i] ?? { name: `filler ${i}` }));
  }
  const filler = (type: FixtureRecord["type"], n: number, tag: string) => {
    for (let i = 0; i < n; i++) records.push({ type, source_id: `${tag}${i}`, occurred_at: null, payload: {} });
  };
  filler("lead", m.counts.leads, "L");
  filler("job", m.counts.jobs, "J");
  filler("quote", m.counts.quotes, "Q");
  filler("invoice", m.counts.invoices, "I");
  filler("payment", m.counts.payments, "P");
  filler("photo_evidence", m.counts.photo_evidence, "PH");
  filler("message", m.counts.messages, "M");
  filler("time_entry", m.counts.time_entries, "T");
  return payloadOf(records);
}

describe("resolve-before-create in the executor", () => {
  it("adopts an existing canonical customer instead of inserting a duplicate", async () => {
    const existing = { id: "canon-1", name: "Wyatt Bennett", email: "wyatt@example.com", phone: "0400000002", organisation_id: ORG_A };
    const state: FakeState = { tables: { customers: [existing], properties: [], customer_properties: [] }, ledger: [], organisationId: ORG_A };
    const { client, writes } = fakeClient(state);

    const res = await importFixture(client, manifestPayload([{ name: "Wyatt Bennett", email: "wyatt@example.com" }]), { authorised: true });

    const decision = res.decisions.find((d) => d.source_id === "TBP-C000")!;
    expect(decision.decision).toBe("adopt_existing");
    expect(decision.canonical_id).toBe("canon-1");
    expect(res.adopted).toBe(1);
    expect(writes.some((w) => w.table === "customers" && w.op === "insert" && w.row.email === "wyatt@example.com")).toBe(false);
    expect(state.ledger.find((l) => l.old_record_id === "TBP-C000")!.migration_status).toBe(ADOPTED_STATUS);
  });

  it("refuses ambiguous candidates rather than inserting or guessing", async () => {
    const state: FakeState = {
      tables: {
        customers: [
          { id: "t1", email: "same@example.com", organisation_id: ORG_A },
          { id: "t2", email: "same@example.com", organisation_id: ORG_A },
        ],
        properties: [], customer_properties: [],
      },
      ledger: [], organisationId: ORG_A,
    };
    const { client, writes } = fakeClient(state);
    const res = await importFixture(client, manifestPayload([{ name: "Twin", email: "same@example.com" }]), { authorised: true });
    const d = res.decisions.find((x) => x.source_id === "TBP-C000")!;
    expect(d.decision).toBe("ambiguous_match");
    expect(d.candidates).toEqual(["t1", "t2"]);
    expect(res.ok).toBe(false);
    expect(writes.some((w) => w.table === "customers" && w.op === "insert" && w.row.email === "same@example.com")).toBe(false);
  });

  it("never adopts a candidate from another organisation", async () => {
    const state: FakeState = {
      tables: {
        customers: [{ id: "other-org", email: "wyatt@example.com", organisation_id: "org-b" }],
        properties: [], customer_properties: [],
      },
      ledger: [], organisationId: ORG_A,
    };
    const { client } = fakeClient(state);
    const res = await importFixture(client, manifestPayload([{ name: "Wyatt", email: "wyatt@example.com" }]), { authorised: true });
    const d = res.decisions.find((x) => x.source_id === "TBP-C000")!;
    expect(d.decision).toBe("insert");
    expect(d.canonical_id).not.toBe("other-org");
  });

  it("makes adopted ids available to downstream relationship resolution", async () => {
    const state: FakeState = {
      tables: { customers: [{ id: "canon-1", email: "w@example.com", organisation_id: ORG_A }], properties: [], customer_properties: [] },
      ledger: [], organisationId: ORG_A,
    };
    const { client } = fakeClient(state);
    const p = manifestPayload([{ name: "W", email: "w@example.com" }]);
    p.records.push({ type: "lead", source_id: "LEAD-X", occurred_at: null, payload: { title: "x" }, relationships: { customer_id: "TBP-C000" } });
    // keep manifest counts honest by dropping one filler lead
    const i = p.records.findIndex((r) => r.type === "lead" && r.source_id === "L0");
    p.records.splice(i, 1);

    const res = await importFixture(client, p, { authorised: true });
    const lead = res.decisions.find((d) => d.source_id === "LEAD-X")!;
    expect(lead.decision).toBe("insert");
    const inserted = state.tables["leads"]!.find((r: any) => r.title === "x");
    expect(inserted.customer_id).toBe("canon-1");
  });

  it("still runs a clean first import when nothing exists yet", async () => {
    const state: FakeState = { tables: { customers: [], properties: [], customer_properties: [] }, ledger: [], organisationId: ORG_A };
    const { client } = fakeClient(state);
    const res = await importFixture(client, manifestPayload([]), { authorised: true });
    expect(res.adopted).toBe(0);
    expect(res.inserted).toBeGreaterThan(0);
    expect(res.stale_mappings).toHaveLength(0);
  });
});

describe("dry run", () => {
  it("performs no writes of any kind and reports decisions", async () => {
    const state: FakeState = {
      tables: { customers: [{ id: "canon-1", email: "w@example.com", organisation_id: ORG_A }], properties: [], customer_properties: [] },
      ledger: [], organisationId: ORG_A,
    };
    const { client, writes } = fakeClient(state);
    const res = await importFixture(client, manifestPayload([{ name: "W", email: "w@example.com" }]), { authorised: true, dryRun: true });

    expect(res.dry_run).toBe(true);
    expect(writes).toHaveLength(0);
    expect(state.ledger).toHaveLength(0);
    expect(res.batch_id).toBeUndefined();
    expect(res.decisions.find((d) => d.source_id === "TBP-C000")!.decision).toBe("adopt_existing");
  });

  it("reports ok=false when anything is unresolved", async () => {
    const state: FakeState = {
      tables: {
        customers: [
          { id: "t1", email: "same@example.com", organisation_id: ORG_A },
          { id: "t2", email: "same@example.com", organisation_id: ORG_A },
        ],
        properties: [], customer_properties: [],
      },
      ledger: [], organisationId: ORG_A,
    };
    const { client } = fakeClient(state);
    const res = await importFixture(client, manifestPayload([{ email: "same@example.com" }]), { authorised: true, dryRun: true });
    expect(res.ok).toBe(false);
  });
});
