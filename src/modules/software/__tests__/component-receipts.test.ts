import { describe, expect, it } from "vitest";
import { FEDERATION_REGISTRY } from "../federation";
import {
  expectedReceiptComponents,
  projectComponentReceipts,
  type SpineEventRow,
} from "../component-receipts";

const row = (over: Partial<SpineEventRow> & { slug?: string; src?: string }): SpineEventRow => ({
  id: over.id ?? crypto.randomUUID(),
  name: over.name ?? "world_weaver.media.handoff",
  cell_kind: over.cell_kind ?? "gateway_client",
  cell_id: over.slug ?? "world-weaver",
  occurred_at: over.occurred_at ?? "2026-12-01T00:00:00.000Z",
  created_at: "2026-12-01T00:00:01.000Z",
  payload: over.payload ?? {
    contract: "atlas-event/v1",
    source_event_id: over.src ?? "AAAA",
    body: { secret: "x" },
  },
});

describe("component handoff receipts", () => {
  it("binds a slug to identity by exact softwareId only", () => {
    const ledger = projectComponentReceipts(
      [row({ slug: "world-weaver" }), row({ slug: "World Weaver Prime", src: "b" })],
      FEDERATION_REGISTRY,
    );
    const bound = ledger.components.find((c) => c.clientSlug === "world-weaver")!;
    expect(bound.identity).toMatchObject({ kind: "bound", softwareId: "world-weaver" });
    const unbound = ledger.components.find((c) => c.clientSlug === "World Weaver Prime")!;
    expect(unbound.identity.kind).toBe("unbound");
  });

  it("never exposes the event body", () => {
    const ledger = projectComponentReceipts([row({})], FEDERATION_REGISTRY);
    expect(JSON.stringify(ledger)).not.toContain("secret");
  });

  it("ignores non-gateway and administrative events, and rejects malformed receipts", () => {
    const ledger = projectComponentReceipts(
      [
        row({ cell_kind: "steward" }),
        row({ name: "gateway.client.registered", payload: { slug: "x", kind: "model" } }),
        row({ id: "bad", payload: { contract: "atlas-event/v1" } }),
      ],
      FEDERATION_REGISTRY,
    );
    expect(ledger.rejectedRows).toEqual([{ id: "bad", reason: "payload.source_event_id missing" }]);
    expect(ledger.components.find((c) => c.clientSlug === "world-weaver")?.acceptedCount ?? 0).toBe(
      0,
    );
  });

  it("types silence as no receipt and flags duplicate source ids as anomalous", () => {
    const silent = projectComponentReceipts([], FEDERATION_REGISTRY);
    expect(silent.components.length).toBe(expectedReceiptComponents(FEDERATION_REGISTRY).length);
    expect(silent.components.every((c) => c.standing === "no_receipt_recorded")).toBe(true);
    const dup = projectComponentReceipts(
      [row({ src: "same" }), row({ src: "SAME" })],
      FEDERATION_REGISTRY,
    );
    expect(dup.components.find((c) => c.clientSlug === "world-weaver")?.standing).toBe("anomalous");
  });

  it("is order-independent and limits listed receipts", () => {
    const rows = Array.from({ length: 8 }, (_, i) =>
      row({ id: `id-${i}`, src: `s${i}`, occurred_at: `2026-12-0${i + 1}T00:00:00.000Z` }),
    );
    const a = projectComponentReceipts(rows, FEDERATION_REGISTRY);
    const b = projectComponentReceipts([...rows].reverse(), FEDERATION_REGISTRY);
    expect(a).toEqual(b);
    const c = a.components.find((x) => x.clientSlug === "world-weaver")!;
    expect(c.acceptedCount).toBe(8);
    expect(c.receipts).toHaveLength(5);
    expect(c.latestOccurredAt).toBe("2026-12-08T00:00:00.000Z");
  });
});
