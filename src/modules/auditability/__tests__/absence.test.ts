import { describe, expect, it } from "vitest";
import { composeAuditableBody } from "../contract";
import {
  ABSENCE_KINDS,
  ABSENCE_LABEL,
  unobserved,
  type Unobserved,
} from "../types";

describe("absence taxonomy — Preserve the Path", () => {
  it("defaults to unknown rather than claiming a kind it did not establish", () => {
    expect(unobserved("no source").absence).toBe("unknown");
  });

  it("labels every declared kind", () => {
    for (const kind of ABSENCE_KINDS) {
      expect(ABSENCE_LABEL[kind]).toBeTruthy();
    }
  });

  it("never collapses distinct absences into one meaning", () => {
    const deleted = unobserved("removed on request", "deleted");
    const missing = unobserved("index unreachable", "not_locatable");
    expect(deleted.absence).not.toBe(missing.absence);
    expect(deleted.state).toBe(missing.state);
  });

  it("classifies each unanswered field of a bare body", () => {
    const body = composeAuditableBody({
      kind: "entity",
      id: "e1",
      label: "Bare entity",
      observedAt: "2026-08-08T00:00:00.000Z",
    });

    const absenceOf = (f: { observed: boolean }) =>
      f.observed ? null : (f as Unobserved).absence;

    expect(absenceOf(body.eventTimeline)).toBe("not_locatable");
    expect(absenceOf(body.edgeTimeline)).toBe("not_locatable");
    expect(absenceOf(body.origin)).toBe("never_existed");
    expect(absenceOf(body.consequence)).toBe("never_existed");
    expect(absenceOf(body.provenance)).toBe("provenance_lost");
  });
});
