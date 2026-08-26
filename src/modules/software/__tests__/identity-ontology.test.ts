import { describe, expect, it } from "vitest";
import {
  ONTOLOGY_ACTORS,
  ONTOLOGY_INVARIANTS,
  ONTOLOGY_LIMITS,
  ONTOLOGY_RELATIONS,
  ONTOLOGY_ROLES,
  ONTOLOGY_WITHHELD,
} from "../identity-ontology";
import { QUESTIONS, RELATIONS, nodeLabel } from "../registry";
import { CHANNELS } from "../transmission";

const ONTOLOGY_KINDS = ["founded-by", "parent-provenance", "stewarded-by", "legal-owner-of-asset"] as const;

describe("separated ontology relations", () => {
  it("declares each of the four kinds exactly once and independently", () => {
    for (const kind of ONTOLOGY_KINDS) {
      expect(ONTOLOGY_RELATIONS.filter((r) => r.kind === kind)).toHaveLength(1);
    }
  });

  it("surfaces them in the Software Hub relationship register with resolvable labels", () => {
    for (const r of ONTOLOGY_RELATIONS) {
      expect(RELATIONS).toContainEqual(r);
      expect(nodeLabel(r.from)).not.toBe(r.from);
    }
  });

  it("never asserts ownership of an identity", () => {
    const identityOwnership = RELATIONS.filter(
      (r) => r.kind === "legal-owner-of-asset" && r.to.startsWith("identity."),
    );
    expect(identityOwnership).toHaveLength(0);
    expect(ONTOLOGY_WITHHELD.every((w) => w.wouldBe === "owner-of-identity")).toBe(true);
  });

  it("treats provenance, responsibility and legal ownership as non-transmitting", () => {
    for (const r of ONTOLOGY_RELATIONS) {
      const asChannel = CHANNELS.some(
        (c) =>
          c.substrate === "relation" &&
          ((c.fromId === r.from && c.toId === r.to) || (c.fromId === r.to && c.toId === r.from)),
      );
      expect(asChannel).toBe(false);
    }
  });

  it("keeps the roles, invariants, limits and actors declared", () => {
    expect(ONTOLOGY_ROLES).toHaveLength(5);
    expect(ONTOLOGY_INVARIANTS.length).toBeGreaterThan(0);
    expect(ONTOLOGY_LIMITS.length).toBeGreaterThan(0);
    expect(ONTOLOGY_ACTORS.map((a) => a.id)).toContain("identity.atlas");
  });
});

describe("ownership-versus-stewardship question", () => {
  const q = QUESTIONS.find((x) => x.id === "q.ownership-stewardship")!;

  it("still exists under its original identity", () => {
    expect(q).toBeTruthy();
    expect(q.question).toContain("Ownership differ fundamentally from Stewardship");
  });

  it("preserves the original OPEN state as the first history entry", () => {
    expect(q.stateHistory?.[0]?.status).toBe("open");
    expect(q.stateHistory?.[0]?.relationToPrior).toBe("initial");
    expect(q.stateHistory?.[0]?.evidence).toBeTruthy();
  });

  it("appends the candidate state with timestamp, source, relation and evidence", () => {
    const latest = q.stateHistory![q.stateHistory!.length - 1];
    expect(latest.relationToPrior).toBe("answer-candidate");
    expect(Number.isNaN(Date.parse(latest.at))).toBe(false);
    expect(latest.source).toMatch(/Jarrod Cobb/);
    expect(latest.evidence).toMatch(/identity-ontology/);
    expect(q.status).toBe("under-test");
  });

  it("carries the candidate answer without declaring it settled", () => {
    expect(q.status).not.toBe("answered");
    expect(q.answerCandidate?.invariants).toEqual(ONTOLOGY_INVARIANTS);
    expect(q.answerCandidate!.unresolved.length).toBeGreaterThan(0);
  });
});
