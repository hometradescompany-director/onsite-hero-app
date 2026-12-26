import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  canonicalGenomeDigest,
  createGenomeSeed,
  directFocus,
  orientGenome,
  proposeName,
  recordEncounter,
  resolveName,
  returnInheritance,
} from "../index";
import type { GenomeResult, HolonGenomeSnapshot } from "../types";

const FIELD = {
  id: "field.test",
  label: "Test field",
  possibilities: [
    { id: "p.a", label: "A" },
    { id: "p.b", label: "B" },
  ],
} as const;

const PROV = ["test:fixture"] as const;
let tick = 0;
const env = (s: HolonGenomeSnapshot, eventId: string) => ({
  eventId,
  at: `2026-12-20T00:00:${String(++tick).padStart(2, "0")}.000Z`,
  provenanceRefs: PROV,
  previousDigest: s.headDigest,
});

function ok(r: GenomeResult): HolonGenomeSnapshot {
  if (!r.ok) throw new Error(`expected ok, got ${r.refusal.code}: ${r.refusal.reason}`);
  return r.snapshot;
}
function code(r: GenomeResult): string {
  return r.ok ? "ok" : r.refusal.code;
}

function seed(): HolonGenomeSnapshot {
  tick = 0;
  return ok(
    createGenomeSeed({
      genomeId: "genome.test",
      field: FIELD,
      eventId: "e0",
      at: "2026-12-20T00:00:00.000Z",
      provenanceRefs: PROV,
    }),
  );
}

function encountered(): HolonGenomeSnapshot {
  let s = seed();
  s = ok(directFocus(s, { ...env(s, "e1"), intent: { kind: "allocate", possibilityId: "p.a" } }));
  return ok(
    recordEncounter(s, {
      ...env(s, "e2"),
      encounterId: "enc.1",
      withRef: "other.1",
      description: "met",
      relation: "RELATES_TO",
      standing: "provisional",
    }),
  );
}

describe("seed and digest", () => {
  it("seeds with no authority, no ontology claim and a self-consistent digest", () => {
    const s = seed();
    expect(s.authority).toEqual({ kind: "none" });
    expect(s.externalOntologyEstablished).toBe(false);
    expect(s.implementationAuthority).toBe("inspection_only");
    expect(s.focus.kind).toBe("unallocated");
    expect(canonicalGenomeDigest(s)).toBe(s.headDigest);
    expect(s.headDigest).toMatch(/^hg1-[0-9a-f]{16}$/);
  });

  it("digest ignores object key insertion order but not content", () => {
    const a = { x: 1, y: { p: "q", r: [1, 2] } };
    const b = { y: { r: [1, 2], p: "q" }, x: 1 };
    expect(canonicalGenomeDigest(a)).toBe(canonicalGenomeDigest(b));
    expect(canonicalGenomeDigest({ ...a, x: 2 })).not.toBe(canonicalGenomeDigest(a));
    expect(canonicalGenomeDigest({ y: { p: "q", r: [2, 1] }, x: 1 })).not.toBe(
      canonicalGenomeDigest(a),
    );
  });

  it("refuses a seed whose field offers nothing", () => {
    const r = createGenomeSeed({
      genomeId: "g",
      field: { id: "f", label: "f", possibilities: [] },
      eventId: "e0",
      at: "t",
      provenanceRefs: PROV,
    });
    expect(code(r)).toBe("field_has_no_possibilities");
  });
});

describe("orientation and focus", () => {
  it("allows inherited orientation before any focus", () => {
    const s0 = seed();
    const s = ok(
      orientGenome(s0, {
        ...env(s0, "e1"),
        orientationId: "o.1",
        attractor: "toward craft",
        register: "symbolic",
        standing: "candidate",
        inheritedFromRefs: ["ancestor.1"],
      }),
    );
    expect(s.orientations).toHaveLength(1);
    expect(s.orientations[0]?.grantsPermission).toBe(false);
    expect(s.focus.kind).toBe("unallocated");
  });

  it("refuses focus beyond the declared field", () => {
    const s = seed();
    const r = directFocus(s, {
      ...env(s, "e1"),
      intent: { kind: "allocate", possibilityId: "p.elsewhere" },
    });
    expect(code(r)).toBe("possibility_outside_field");
  });

  it("moves and releases focus; nothing is permanent", () => {
    let s = seed();
    s = ok(directFocus(s, { ...env(s, "e1"), intent: { kind: "allocate", possibilityId: "p.a" } }));
    expect(
      code(directFocus(s, { ...env(s, "x"), intent: { kind: "allocate", possibilityId: "p.b" } })),
    ).toBe("focus_already_allocated");
    s = ok(directFocus(s, { ...env(s, "e2"), intent: { kind: "move", possibilityId: "p.b" } }));
    s = ok(directFocus(s, { ...env(s, "e3"), intent: { kind: "release" } }));
    expect(s.focus).toEqual({ kind: "released", lastPossibilityId: "p.b", byEventId: "e3" });
    expect(code(directFocus(s, { ...env(s, "x"), intent: { kind: "release" } }))).toBe(
      "focus_not_allocated",
    );
  });

  it("refuses an encounter without allocated focus", () => {
    const s = seed();
    const r = recordEncounter(s, {
      ...env(s, "e1"),
      encounterId: "enc",
      withRef: "o",
      description: "d",
      relation: "OBSERVES",
      standing: "unknown",
    });
    expect(code(r)).toBe("focus_not_allocated");
  });
});

describe("naming", () => {
  it("pre-naming state is not relationship-free", () => {
    const s = encountered();
    expect(s.names).toHaveLength(0);
    expect(s.relationships).toHaveLength(1);
    expect(s.relationships[0]?.authorityGrant).toEqual({ kind: "none" });
  });

  it("refuses premature naming (no encounter yet)", () => {
    const s = seed();
    const r = proposeName(s, { ...env(s, "e1"), proposalId: "n.1", name: "Early", proposedByRef: "x" });
    expect(code(r)).toBe("premature_naming");
  });

  it("names are revisable and lineage stays visible", () => {
    let s = encountered();
    s = ok(proposeName(s, { ...env(s, "e3"), proposalId: "n.1", name: "First", proposedByRef: "w" }));
    s = ok(resolveName(s, { ...env(s, "e4"), proposalId: "n.1", disposition: "accepted" }));
    s = ok(
      resolveName(s, { ...env(s, "e5"), proposalId: "n.1", disposition: "revised", revisedName: "Second" }),
    );
    const rec = s.names[0];
    expect(rec?.name).toBe("Second");
    expect(rec?.disposition).toBe("revised");
    expect(rec?.history.map((h) => `${h.disposition}:${h.name}`)).toEqual([
      "proposed:First",
      "accepted:First",
      "revised:Second",
    ]);
    expect(rec?.provesIdentity).toBe(false);
    expect(rec?.grantsAuthority).toBe(false);
    s = ok(resolveName(s, { ...env(s, "e6"), proposalId: "n.1", disposition: "relinquished" }));
    expect(
      code(resolveName(s, { ...env(s, "x"), proposalId: "n.1", disposition: "accepted" })),
    ).toBe("invalid_naming_transition");
    expect(s.names[0]?.history).toHaveLength(4);
  });

  it("revision needs a new name; unknown proposals are refused", () => {
    let s = encountered();
    s = ok(proposeName(s, { ...env(s, "e3"), proposalId: "n.1", name: "First", proposedByRef: "w" }));
    expect(code(resolveName(s, { ...env(s, "x"), proposalId: "n.1", disposition: "revised" }))).toBe(
      "invalid_naming_transition",
    );
    expect(code(resolveName(s, { ...env(s, "x"), proposalId: "n.9", disposition: "held" }))).toBe(
      "unknown_proposal",
    );
    expect(
      code(proposeName(s, { ...env(s, "x"), proposalId: "n.1", name: "Again", proposedByRef: "w" })),
    ).toBe("duplicate_proposal");
  });

  it("layering needs an accepted name and erases nothing; succession needs a live successor", () => {
    let s = encountered();
    s = ok(proposeName(s, { ...env(s, "e3"), proposalId: "n.1", name: "First", proposedByRef: "w" }));
    s = ok(proposeName(s, { ...env(s, "e4"), proposalId: "n.2", name: "Also", proposedByRef: "w" }));
    expect(code(resolveName(s, { ...env(s, "x"), proposalId: "n.2", disposition: "layered" }))).toBe(
      "invalid_naming_transition",
    );
    s = ok(resolveName(s, { ...env(s, "e5"), proposalId: "n.1", disposition: "accepted" }));
    s = ok(resolveName(s, { ...env(s, "e6"), proposalId: "n.2", disposition: "layered" }));
    expect(s.names.map((n) => n.disposition)).toEqual(["accepted", "layered"]);
    expect(
      code(
        resolveName(s, {
          ...env(s, "x"),
          proposalId: "n.1",
          disposition: "succeeded",
          successorProposalId: "n.1",
        }),
      ),
    ).toBe("invalid_naming_transition");
    s = ok(
      resolveName(s, {
        ...env(s, "e7"),
        proposalId: "n.1",
        disposition: "succeeded",
        successorProposalId: "n.2",
      }),
    );
    expect(s.names[0]?.successorProposalId).toBe("n.2");
    expect(s.names[0]?.history[0]?.name).toBe("First");
  });
});

describe("chain integrity and authority", () => {
  it("refuses a forged previous digest and leaves the state untouched", () => {
    const s = seed();
    const before = JSON.stringify(s);
    const r = directFocus(s, {
      eventId: "e1",
      at: "t",
      provenanceRefs: PROV,
      previousDigest: "hg1-0000000000000000",
      intent: { kind: "allocate", possibilityId: "p.a" },
    });
    expect(code(r)).toBe("previous_digest_mismatch");
    expect(JSON.stringify(s)).toBe(before);
  });

  it("refuses duplicate event ids, missing provenance and malformed envelopes", () => {
    const s = seed();
    const intent = { kind: "allocate", possibilityId: "p.a" } as const;
    expect(code(directFocus(s, { ...env(s, "e0"), intent }))).toBe("duplicate_event_id");
    expect(code(directFocus(s, { ...env(s, "e1"), provenanceRefs: [], intent }))).toBe(
      "provenance_required",
    );
    expect(code(directFocus(s, { ...env(s, ""), intent }))).toBe("malformed_envelope");
  });

  it("recursion cannot authorise itself; no claim grants authority", () => {
    const s = encountered();
    const base = { proposalId: "n.1", name: "Sovereign", proposedByRef: "genome.test" };
    for (const basis of ["genome.test", "e2", "enc.1"]) {
      const r = proposeName(s, { ...env(s, "e3"), ...base, authorityClaim: { basisRefs: [basis] } });
      expect(code(r)).toBe("self_authorisation_refused");
    }
    const outside = proposeName(s, {
      ...env(s, "e3"),
      ...base,
      authorityClaim: { basisRefs: ["some.external.grant"] },
    });
    expect(code(outside)).toBe("authority_not_grantable");
    expect(s.authority).toEqual({ kind: "none" });
  });
});

describe("return", () => {
  it("records resonance without sameness", () => {
    const s0 = encountered();
    const s = ok(
      returnInheritance(s0, {
        ...env(s0, "e3"),
        cause: "dissolution",
        returnsToRef: "whole.1",
        inheritance: ["what was learned"],
        resonance: { withRef: "later.form", note: "similar orientation" },
      }),
    );
    const r = s.returnRecord;
    expect(r?.semanticResonance).toEqual({
      kind: "recorded",
      withRef: "later.form",
      note: "similar orientation",
      isCausalEvidence: false,
    });
    expect(r?.assertedSameness).toEqual({ kind: "not_asserted", standing: "unknown" });
    expect(r?.consciousnessClaim).toBe("none");
    expect(r?.lineage.eventIds).toEqual(["e0", "e1", "e2", "e3"]);
    expect(s.continuity.phase).toBe("returned");
    expect(s.focus.kind).toBe("released");
  });

  it("an asserted sameness stays unverified and unknown", () => {
    const s0 = encountered();
    const s = ok(
      returnInheritance(s0, {
        ...env(s0, "e3"),
        cause: "completion",
        returnsToRef: "whole.1",
        inheritance: [],
        assertedSameness: { assertedByRef: "witness.1", withRef: "later.form" },
      }),
    );
    expect(s.returnRecord?.assertedSameness.kind).toBe("asserted_unverified");
    expect(s.returnRecord?.assertedSameness.standing).toBe("unknown");
    expect(s.returnRecord?.semanticResonance).toEqual({ kind: "none_recorded" });
  });

  it("refuses returning to itself and any transition after return", () => {
    const s0 = encountered();
    const ret = { cause: "dissolution", inheritance: [] } as const;
    expect(
      code(returnInheritance(s0, { ...env(s0, "e3"), ...ret, returnsToRef: "genome.test" })),
    ).toBe("self_return");
    const s = ok(returnInheritance(s0, { ...env(s0, "e3"), ...ret, returnsToRef: "whole.1" }));
    expect(
      code(directFocus(s, { ...env(s, "e4"), intent: { kind: "allocate", possibilityId: "p.a" } })),
    ).toBe("genome_returned");
  });
});

describe("determinism", () => {
  it("replays exactly", () => {
    const a = encountered();
    const b = encountered();
    expect(a).toEqual(b);
    expect(a.headDigest).toBe(b.headDigest);
    expect(a.events.map((e) => e.previousDigest)[0]).toBe("genesis");
    expect(a.events[2]?.previousDigest).not.toBe(a.events[1]?.previousDigest);
  });

  it("module source reads no clock, randomness, network or storage", () => {
    const dir = join(process.cwd(), "src/modules/holon-genome");
    const files = [
      ...readdirSync(dir).filter((f) => f.endsWith(".ts")).map((f) => join(dir, f)),
      join(dir, "fixtures/scenarios.ts"),
    ];
    expect(files.length).toBeGreaterThanOrEqual(6);
    for (const f of files) {
      const src = readFileSync(f, "utf8");
      expect(src, f).not.toMatch(
        /Date\.now|new Date\(|Math\.random|crypto\.|fetch\(|localStorage|sessionStorage|process\.env|supabase/,
      );
    }
  });
});
