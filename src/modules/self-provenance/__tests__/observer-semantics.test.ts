// Slice 6 — observer semantics. Who observed, and by what epistemic route, are
// two different questions and must never collapse into one.
import { describe, expect, it } from "vitest";
import {
  isBackdatedWitness,
  permittedStandings,
  type ObservationZone,
  type SelfStanding,
} from "../types";
import {
  ELIGIBILITY_STATES,
  HISTORICAL_STANDINGS,
  HISTORICAL_ZONES,
  isEmissionEligible,
  isRecordable,
} from "../historical-ingestion/types";
import { POST_STATE_SIMULATION_STATUS } from "@/modules/holonarchy/rehearsal/types";

const ZONES: ObservationZone[] = ["internal", "external", "boundary"];

describe("observer subject and epistemic source stay separate", () => {
  it("keeps the zone (where it entered) independent of the standing (how firmly held)", () => {
    for (const zone of ZONES) {
      const allowed = permittedStandings(zone);
      expect(allowed.length).toBeGreaterThan(1);
      // A zone never forces one standing, and a standing never implies a zone.
      expect(allowed).toContain("derived");
    }
  });

  it("permits native witness only for Atlas's own runtime", () => {
    expect(permittedStandings("internal")).toContain("observed");
    expect(permittedStandings("external")).not.toContain("observed");
    expect(permittedStandings("boundary")).not.toContain("observed");
  });
});

describe("live boundary events may be observed; reconstructions may not", () => {
  it("allows a boundary event to be recorded as it happens", () => {
    // A boundary observation is a real observation of an interaction Atlas took
    // part in; it is admitted as derived/asserted, never refused outright.
    for (const standing of ["derived", "asserted", "unknown"] as SelfStanding[]) {
      expect(isBackdatedWitness("boundary", standing)).toBe(false);
    }
  });

  it("refuses a retrospective reconstruction that poses as native observation", () => {
    expect(isBackdatedWitness("external", "observed")).toBe(true);
    expect(isBackdatedWitness("boundary", "observed")).toBe(true);
  });

  it("keeps `observed` and `internal` out of the historical ingestion vocabulary", () => {
    expect(HISTORICAL_STANDINGS).not.toContain("observed" as never);
    expect(HISTORICAL_ZONES).not.toContain("internal" as never);
  });
});

describe("historical reconstruction does not borrow governance Accepted semantics", () => {
  it("uses recordable / corroborated / admissible_as_derived / withheld", () => {
    expect(ELIGIBILITY_STATES).toEqual([
      "recordable",
      "corroborated",
      "admissible_as_derived",
      "withheld",
    ]);
    expect(ELIGIBILITY_STATES).not.toContain("accepted" as never);
  });

  it("separates being recordable from being emission eligible", () => {
    expect(isRecordable("recordable")).toBe(true);
    expect(isEmissionEligible("recordable")).toBe(false);
    expect(isRecordable("corroborated")).toBe(true);
    expect(isEmissionEligible("corroborated")).toBe(false);
    expect(isEmissionEligible("admissible_as_derived")).toBe(true);
    expect(isRecordable("withheld")).toBe(false);
    expect(isEmissionEligible("withheld")).toBe(false);
  });
});

describe("full post-migration simulation stays explicitly deferred", () => {
  it("declares the limit rather than implying a simulation exists", () => {
    expect(POST_STATE_SIMULATION_STATUS.status).toBe("deferred");
    expect(POST_STATE_SIMULATION_STATUS.statement).toMatch(/not implemented/i);
    expect(POST_STATE_SIMULATION_STATUS.statement).toMatch(/post-migration/i);
  });
});
