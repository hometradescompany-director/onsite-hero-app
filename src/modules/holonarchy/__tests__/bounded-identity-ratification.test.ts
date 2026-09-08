// Part Four-B regressions — RC-HUB-001 ratification.
//
// These prove the successor is APPEND-ONLY: Four-A stays historically
// unresolved, and advancement is earned, never forced.

import { describe, expect, it } from "vitest";
import { absent } from "../types";
import {
  APPOINTMENT_EVENT,
  APPOINTMENT_EVENT_ID,
  RESOLUTION_RECEIPT_ID,
  SUCCESSOR_RECEIPT_ID,
  buildResolutionReceipt,
  buildSuccessorReceipt,
  exerciseRatificationRollback,
  governingReceiptId,
  originalClaim,
  runCompatibilityHarness,
} from "../bounded-identity";
import type { ConstitutionalAppointmentEvent } from "../bounded-identity/types";

const successor = buildSuccessorReceipt();
const fourA = buildResolutionReceipt();

describe("Part Four-A history is not rewritten", () => {
  it("keeps the Four-A receipt unresolved", () => {
    expect(fourA.receiptId).toBe(RESOLUTION_RECEIPT_ID);
    expect(fourA.outcome).toBe("unresolved");
    expect(fourA.steward.kind).toBe("unknown");
    expect(fourA.withheldReasons.length).toBeGreaterThan(0);
  });

  it("preserves the original ledger claim verbatim", () => {
    const claim = originalClaim();
    expect(claim.id).toBe("RC-HUB-001");
    expect(claim.standing).toBe("provisional");
    expect(claim.statement).toContain("universal ontological ancestor");
  });

  it("records the predecessor outcome as unresolved inside the successor", () => {
    expect(successor.predecessorReceiptId).toBe(RESOLUTION_RECEIPT_ID);
    expect(successor.predecessorOutcome).toBe("unresolved");
    expect(successor.receiptId).not.toBe(RESOLUTION_RECEIPT_ID);
    expect(successor.receiptId).toBe("RES-RC-HUB-001-2026-09-08");
    expect(successor.createdAt).toBe("2026-09-08T00:00:00.000Z");
  });
});

describe("appointment event", () => {
  it("is explicit, dated and user-authored", () => {
    expect(APPOINTMENT_EVENT.eventId).toBe(APPOINTMENT_EVENT_ID);
    expect(APPOINTMENT_EVENT.eventId).toBe("GOV-RC-HUB-001-2026-09-06");
    expect(APPOINTMENT_EVENT.at).toBe("2026-09-06T00:00:00.000Z");
    expect(APPOINTMENT_EVENT.source).toContain("Explicit user-authored constitutional decision");
  });

  it("keeps steward and human decision actor as separate, exact roles", () => {
    const steward = APPOINTMENT_EVENT.appointments.find((a) => a.role === "continuing_steward")!;
    const actor = APPOINTMENT_EVENT.appointments.find((a) => a.role === "human_ratifying_decision_actor")!;
    expect(steward.name).toBe("Endless Technologies");
    expect(actor.name).toBe("Jarrod Cobb");
    expect(steward.role).not.toBe(actor.role);
    expect(successor.steward.kind === "known" && successor.steward.value).toBe("Endless Technologies");
    expect(successor.decisionActor.kind === "known" && successor.decisionActor.value).toBe("Jarrod Cobb");
  });

  it("excludes Atlas and any AI or runtime from decision authority", () => {
    const names = APPOINTMENT_EVENT.appointments.map((a) => a.name);
    expect(names).not.toContain("Atlas");
    expect(names).not.toContain("Alice");
    const excluded = APPOINTMENT_EVENT.nonDecisionActors.join(" ");
    expect(excluded).toContain("Atlas");
    expect(excluded).toContain("Alice");
    expect(excluded).toContain("A1-A1");
    expect(excluded).toMatch(/AI|runtime/);
  });

  it("cannot grant runtime or production authority", () => {
    expect(APPOINTMENT_EVENT.authorityCeiling).toBe("inspection_only");
    for (const a of APPOINTMENT_EVENT.appointments) {
      expect(a.authorityCeiling).toBe("inspection_only");
      expect(a.scope).toContain("RC-HUB-001");
      expect(a.scope).toMatch(/no (product|runtime)/);
    }
    expect(successor.authorityBefore).toBe("inspection_only");
    expect(successor.authorityAfter).toBe("inspection_only");
    expect(successor.implementationAuthority).toBe("inspection_only");
  });
});

describe("successor chain", () => {
  it("references claim, contradiction, contract, Four-A, appointment and revalidation in order", () => {
    expect(successor.chain[0]).toContain("RC-HUB-001");
    expect(successor.chain[1]).toContain("cq.hub-universal");
    expect(successor.chain[2]).toContain("HolonCore v0.1");
    expect(successor.chain[3]).toContain("part-three-rehearsal");
    expect(successor.chain[4]).toContain(RESOLUTION_RECEIPT_ID);
    expect(successor.chain[5]).toContain(APPOINTMENT_EVENT_ID);
    expect(successor.chain[6]).toContain("rollback");
    expect(successor.chain[7]).toContain(SUCCESSOR_RECEIPT_ID);
  });

  it("is dated after the Four-A receipt", () => {
    expect(Date.parse(successor.createdAt)).toBeGreaterThan(Date.parse(fourA.createdAt));
  });
});

describe("outcome rule", () => {
  it("advances only to resolved_for_implementation_review", () => {
    expect(successor.outcome).toBe("resolved_for_implementation_review");
    expect(successor.label).toBe("RESOLVED FOR IMPLEMENTATION REVIEW — NOT IMPLEMENTED IN PRODUCTION");
    expect(successor.outcomeConditions.every((c) => c.met)).toBe(true);
    expect(governingReceiptId(successor)).toBe(SUCCESSOR_RECEIPT_ID);
  });

  it("blocks advancement when the steward is missing", () => {
    const r = buildSuccessorReceipt({ steward: absent("not-yet-declared", "no steward") });
    expect(r.outcome).toBe("unresolved");
    expect(r.withheldReasons.join(" ")).toContain("continuing steward");
    expect(r.label).toContain("NOT IMPLEMENTED");
    expect(governingReceiptId(r)).toBe(RESOLUTION_RECEIPT_ID);
  });

  it("blocks advancement when the human decision actor is missing", () => {
    const r = buildSuccessorReceipt({ decisionActor: absent("not-yet-declared", "no actor") });
    expect(r.outcome).toBe("unresolved");
    expect(r.withheldReasons.join(" ")).toContain("human ratifying decision actor");
  });

  it("blocks advancement when an appointment scope is widened", () => {
    const widened: ConstitutionalAppointmentEvent = {
      ...APPOINTMENT_EVENT,
      appointments: APPOINTMENT_EVENT.appointments.map((a, i) =>
        i === 0 ? { ...a, scope: "RC-HUB-001 ratification plus unbounded scope over every Atlas product." } : a,
      ),
    };
    const r = buildSuccessorReceipt({ appointmentEvent: widened });
    expect(r.outcome).toBe("unresolved");
    expect(r.withheldReasons.join(" ")).toContain("bounded to RC-HUB-001");
  });

  it("blocks advancement when an appointment claims runtime or production authority", () => {
    const escalated: ConstitutionalAppointmentEvent = {
      ...APPOINTMENT_EVENT,
      authorityCeiling: "production_runtime" as unknown as "inspection_only",
    };
    const r = buildSuccessorReceipt({ appointmentEvent: escalated });
    expect(r.outcome).toBe("unresolved");
    expect(r.withheldReasons.join(" ")).toContain("inspection_only");
  });

  it("blocks advancement when an AI or runtime is named as the decision actor", () => {
    const aiActor: ConstitutionalAppointmentEvent = {
      ...APPOINTMENT_EVENT,
      appointments: APPOINTMENT_EVENT.appointments.map((a) =>
        a.role === "human_ratifying_decision_actor" ? { ...a, name: "Atlas runtime" } : a,
      ),
    };
    const r = buildSuccessorReceipt({ appointmentEvent: aiActor });
    expect(r.outcome).toBe("unresolved");
    expect(r.withheldReasons.join(" ")).toContain("decision actor");
  });

  it("blocks advancement when compatibility fails", () => {
    const harness = runCompatibilityHarness();
    const broken = {
      ...harness,
      allPassed: false,
      checks: harness.checks.map((c, i) => (i === 0 ? { ...c, passed: false } : c)),
    };
    const r = buildSuccessorReceipt({ harness: broken });
    expect(r.outcome).toBe("unresolved");
    expect(r.withheldReasons.join(" ")).toContain("compatibility suite");
  });

  it("blocks advancement when rollback fails", () => {
    const rollback = { ...exerciseRatificationRollback(), outcome: "failed" as const };
    const r = buildSuccessorReceipt({ rollback });
    expect(r.outcome).toBe("unresolved");
    expect(r.withheldReasons.join(" ")).toContain("rollback");
  });
});

describe("Part Four-B rollback is exercised freshly", () => {
  const rollback = exerciseRatificationRollback();

  it("restores an equivalent governing state", () => {
    expect(rollback.outcome).toBe("restored_equivalent");
    expect(rollback.restoredDigest).toBe(rollback.beforeDigest);
    expect(rollback.proposedDigest).not.toBe(rollback.beforeDigest);
    expect(rollback.toleratedDifferences).toEqual([]);
  });

  it("digests a before-state that still contains the unresolved Four-A chain", () => {
    expect(rollback.whatDidNotChange.join(" ")).toContain(RESOLUTION_RECEIPT_ID);
    expect(rollback.whatDidNotChange.join(" ")).toContain("unresolved");
  });
});

describe("invariants unchanged by ratification", () => {
  it("keeps A1-A1 independently identifiable and non-Hub", () => {
    const a1 = successor.identitiesTested.find((i) => i.identityRef === "a1-a1")!;
    expect(a1.isHub).toBe(false);
    expect(a1.core.parentHubRef.kind).toBe("unknown");
  });

  it("keeps Atlas and product boundaries distinct", () => {
    const atlas = successor.identitiesTested.find((i) => i.identityRef === "atlas")!;
    const homeflow = successor.identitiesTested.find((i) => i.identityRef === "homeflow")!;
    expect(atlas.core.identityKind).toBe("federation_host");
    expect(homeflow.core.identityKind).toBe("product");
    expect(homeflow.productBoundaryPreserved).toBe(true);
  });

  it("does not widen any authority envelope", () => {
    expect(successor.identitiesTested.every((i) => i.authorityUnchanged)).toBe(true);
  });

  it("keeps every mustNotBeSupersededBy protection upheld", () => {
    expect(successor.mustNotBeSupersededByChecks.every((p) => p.upheld)).toBe(true);
  });

  it("keeps cq.hub-universal visible as a remaining contradiction", () => {
    expect(successor.contradictionsRemaining).toContain("cq.hub-universal");
  });
});
