import { describe, expect, it } from "vitest";
import {
  EVIDENCE_LIMITS,
  RELATION_EVIDENCE,
  assertionsMissingEvidence,
  evidenceFor,
  evidenceStrength,
} from "../relation-evidence";
import { RELATION_ASSERTIONS } from "../ontology-audit";

describe("relation evidence · preservation", () => {
  it("leaves prose assertions untouched", () => {
    for (const a of RELATION_ASSERTIONS) {
      expect(a.source.length).toBeGreaterThan(10);
      expect(a.evidence.length).toBeGreaterThan(0);
    }
  });

  it("gives every declared assertion a structured counterpart", () => {
    expect(assertionsMissingEvidence()).toEqual([]);
  });

  it("matches assertion timestamps without collapsing the two dates", () => {
    for (const e of RELATION_EVIDENCE) {
      const a = RELATION_ASSERTIONS.find((x) => x.from === e.from && x.to === e.to && x.kind === e.kind)!;
      expect(e.assertedAt).toBe(a.at);
      if (!e.relationshipBegan.known) {
        expect(e.relationshipBegan.absence.length).toBeGreaterThan(3);
        expect(e.relationshipBegan.note.length).toBeGreaterThan(20);
      } else {
        // A known start date must not simply be the assertion timestamp.
        expect(e.relationshipBegan.at).not.toBe(e.assertedAt);
      }
    }
    expect(EVIDENCE_LIMITS.join(" ")).toMatch(/never read as the date the relationship began/i);
  });
});

describe("relation evidence · no fabrication", () => {
  it("types every unavailable identifier instead of inventing one", () => {
    for (const e of RELATION_EVIDENCE) {
      for (const r of e.refs) {
        if (r.available) {
          expect(r.identifier.trim().length).toBeGreaterThan(0);
        } else {
          expect(r.absence).toBeTruthy();
          expect(r.note.length).toBeGreaterThan(20);
        }
      }
    }
  });

  it("declares no commit SHA, pull request or message id anywhere", () => {
    for (const e of RELATION_EVIDENCE) {
      for (const r of e.refs) {
        if (!r.available) continue;
        expect(["commit-sha", "pull-request", "message-event"]).not.toContain(r.kind);
      }
    }
  });

  it("reports strength as counts of what exists and what is declared absent", () => {
    for (const e of RELATION_EVIDENCE) {
      const s = evidenceStrength(e);
      expect(s.resolvable + s.declaredAbsent).toBe(e.refs.length);
      expect(s.machineAddressable).toBe(s.resolvable > 0);
    }
  });

  it("returns null rather than a guess for an unknown pair", () => {
    expect(evidenceFor("identity.atlas", "person.nobody", "founded-by")).toBeNull();
  });
});
