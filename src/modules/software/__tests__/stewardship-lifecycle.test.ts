import { describe, expect, it } from "vitest";
import {
  LIFECYCLE_LIMITS,
  STEWARDSHIP_EPISODES,
  STEWARDSHIP_STATES,
  continuityViews,
  currentStanding,
  stateDefinition,
  validateEpisodes,
  type StewardshipEpisode,
} from "../stewardship-lifecycle";
import { ONTOLOGY_RELATIONS } from "../identity-ontology";

describe("stewardship lifecycle", () => {
  it("declares the full state ladder with only `active` carrying responsibility", () => {
    expect(STEWARDSHIP_STATES.map((s) => s.state)).toEqual([
      "proposed",
      "active",
      "suspended",
      "transferred",
      "relinquished",
      "ended",
    ]);
    expect(STEWARDSHIP_STATES.filter((s) => s.carriesResponsibility).map((s) => s.state)).toEqual([
      "active",
    ]);
  });

  it("keeps terminal states terminal", () => {
    for (const s of ["transferred", "relinquished", "ended"] as const) {
      expect(stateDefinition(s).mayBecome).toEqual([]);
    }
  });

  it("preserves the earlier episode when a later one supersedes it", () => {
    const view = currentStanding("identity.atlas", "person.jarrod-cobb");
    expect(view.episodes.map((e) => e.state)).toEqual(["proposed", "active"]);
    expect(view.currentState).toBe("active");
    expect(view.carriesResponsibility).toBe(true);
    expect(view.episodes[1]?.supersedes).toBe(view.episodes[0]?.id);
  });

  it("treats an undeclared stewardship as unknown, never active", () => {
    const view = currentStanding("identity.atlas", "org.endless-technologies");
    expect(view.currentState).toBe("unknown");
    expect(view.carriesResponsibility).toBe(false);
    expect(view.since).toBeNull();
  });

  it("has no violations in the declared ledger", () => {
    expect(validateEpisodes()).toEqual([]);
  });

  it("flags illegal transitions and unnamed successors", () => {
    const bad: StewardshipEpisode[] = [
      {
        id: "a",
        subjectId: "s",
        stewardId: "p",
        state: "transferred",
        at: "2026-01-01T00:00:00.000Z",
        source: "test",
        confidence: "declared",
        reason: "test",
      },
      {
        id: "b",
        subjectId: "s",
        stewardId: "p",
        state: "active",
        at: "2026-02-01T00:00:00.000Z",
        source: "test",
        confidence: "declared",
        reason: "test",
      },
    ];
    const problems = validateEpisodes(bad).map((v) => v.problem).join(" | ");
    expect(problems).toContain("must name a successor");
    expect(problems).toContain("Illegal transition transferred → active");
    expect(problems).toContain("supersede its predecessor");
  });

  it("covers every declared stewarded-by relation with at least one episode", () => {
    const stewardRelations = ONTOLOGY_RELATIONS.filter((r) => r.kind === "stewarded-by");
    expect(stewardRelations.length).toBeGreaterThan(0);
    for (const r of stewardRelations) {
      expect(currentStanding(r.from, r.to).episodes.length).toBeGreaterThan(0);
    }
  });

  it("groups every declared episode into a continuity view", () => {
    const total = continuityViews().reduce((n, v) => n + v.episodes.length, 0);
    expect(total).toBe(STEWARDSHIP_EPISODES.length);
    expect(LIFECYCLE_LIMITS.length).toBeGreaterThan(0);
  });
});
