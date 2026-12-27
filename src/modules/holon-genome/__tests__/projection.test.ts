import { describe, expect, it } from "vitest";
import {
  COORDINATE_COUNT,
  GENOME_SCENARIOS,
  ICHINEN_SANZEN,
  SCENARIO_EXPECTED_DIGESTS,
  canonicalGenomeDigest,
  coordinateAt,
  indexOfCoordinate,
  replayScenario,
} from "../index";

describe("Ichinen Sanzen projection", () => {
  it("indexes exactly 3,000 coordinates as a bijection", () => {
    expect(COORDINATE_COUNT).toBe(3000);
    const seen = new Set<string>();
    for (let i = 0; i < COORDINATE_COUNT; i++) {
      const c = coordinateAt(i);
      expect(c).not.toBeNull();
      if (!c) continue;
      seen.add(`${c.world}|${c.possessedWorld}|${c.factor}|${c.realm}`);
      expect(indexOfCoordinate(c)).toBe(i);
    }
    expect(seen.size).toBe(3000);
    expect(coordinateAt(-1)).toBeNull();
    expect(coordinateAt(3000)).toBeNull();
    expect(coordinateAt(1.5)).toBeNull();
  });

  it("is labelled as an interpretive projection with a tradition note", () => {
    expect(ICHINEN_SANZEN.standing).toBe("projection");
    expect(ICHINEN_SANZEN.claimsExternalOntology).toBe(false);
    expect(ICHINEN_SANZEN.traditionNote).toMatch(/Tiantai|Tendai/);
    expect(ICHINEN_SANZEN.traditionNote).toMatch(/mutual possession/i);
  });

  it("reads a moment as holding all 3,000 and leaves the world axes unassessed", () => {
    const first = GENOME_SCENARIOS[0];
    expect(first).toBeDefined();
    if (!first) return;
    const run = replayScenario(first);
    const reading = ICHINEN_SANZEN.project(run.snapshots[run.snapshots.length - 1]!);
    expect(reading.momentHolds).toBe(3000);
    expect(reading.emphasisedCoordinateCount).toBe(100);
    expect(reading.worldAxes).toEqual({ kind: "unassessed", absence: "status-unknown" });
    expect(reading.externalOntologyEstablished).toBe(false);
    const idx = reading.emphasisedIndexRange;
    expect(idx.count).toBe(100);
    const c = coordinateAt(idx.sample);
    expect(c?.factor).toBe(reading.emphasis.factor);
    expect(c?.realm).toBe(reading.emphasis.realm);
  });
});

describe("seeded scenarios", () => {
  it("provides the five required scenarios", () => {
    expect(GENOME_SCENARIOS.map((s) => s.id)).toEqual([
      "unnamed-orientation",
      "encounter-without-naming",
      "name-held",
      "name-layered",
      "return-resonance",
    ]);
  });

  it.each(GENOME_SCENARIOS.map((s) => [s.id, s] as const))(
    "%s replays without refusal to its pinned digest and receipt",
    (id, scenario) => {
      const a = replayScenario(scenario);
      const b = replayScenario(scenario);
      expect(a.refusals).toEqual([]);
      expect(a).toEqual(b);
      expect(a.snapshots).toHaveLength(scenario.steps.length + 1);
      const last = a.snapshots[a.snapshots.length - 1]!;
      expect(canonicalGenomeDigest(last)).toBe(last.headDigest);
      const pinned = SCENARIO_EXPECTED_DIGESTS[id];
      expect(pinned).toMatch(/^hg1-[0-9a-f]{16}$/);
      expect(a.receipt.finalDigest).toBe(pinned);
      expect(a.receipt).toMatchObject({
        scenarioId: id,
        schema: "holon-genome/v0.1",
        eventCount: scenario.steps.length + 1,
        authority: "none",
        simulated: true,
      });
      for (const s of a.snapshots) {
        expect(s.authority).toEqual({ kind: "none" });
        expect(s.externalOntologyEstablished).toBe(false);
      }
    },
  );

  it("scenario shapes match their descriptions", () => {
    const final = (i: number) => {
      const sc = GENOME_SCENARIOS[i]!;
      const run = replayScenario(sc);
      return run.snapshots[run.snapshots.length - 1]!;
    };
    const s1 = final(0);
    expect(s1.orientations.length).toBeGreaterThan(0);
    expect(s1.focus.kind).toBe("unallocated");
    expect(s1.names).toHaveLength(0);

    const s2 = final(1);
    expect(s2.encounters.length).toBeGreaterThan(0);
    expect(s2.relationships.length).toBeGreaterThan(0);
    expect(s2.names).toHaveLength(0);

    const s3 = final(2);
    expect(s3.names.map((n) => n.disposition)).toEqual(["held"]);

    const s4 = final(3);
    expect(s4.names.map((n) => n.disposition)).toEqual(["accepted", "layered"]);
    expect(s4.names[0]?.history.length).toBeGreaterThanOrEqual(2);

    const s5 = final(4);
    expect(s5.returnRecord?.cause).toBe("dissolution");
    expect(s5.returnRecord?.semanticResonance.kind).toBe("recorded");
    expect(s5.returnRecord?.assertedSameness.standing).toBe("unknown");
    expect(replayScenario(GENOME_SCENARIOS[4]!).receipt.samenessStanding).toBe("unknown");
  });
});
