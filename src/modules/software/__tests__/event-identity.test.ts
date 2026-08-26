import { describe, expect, it } from "vitest";
import {
  EVENT_IDENTITY_LIMITS,
  classifyEventId,
  eventIdMintedAt,
  humanEventReference,
  isCanonicalEventId,
  mintEventId,
} from "../event-identity";
import { STEWARDSHIP_EPISODES, nextEpisodeId } from "../stewardship-lifecycle";

describe("event identity · uniqueness", () => {
  it("mints distinct ids for concurrent creation at the same instant", () => {
    const now = Date.now();
    const ids = new Set(Array.from({ length: 5000 }, () => mintEventId(now)));
    expect(ids.size).toBe(5000);
  });

  it("does not derive the id from ledger length", () => {
    const a = mintEventId();
    const b = mintEventId();
    expect(a).not.toBe(b);
    // The count-derived scheme collides for two writers on one pair.
    const counterA = nextEpisodeId("identity.atlas", "person.jarrod-cobb");
    const counterB = nextEpisodeId("identity.atlas", "person.jarrod-cobb");
    expect(counterA).toBe(counterB);
  });

  it("sorts lexicographically by mint time", () => {
    const early = mintEventId(1_700_000_000_000);
    const late = mintEventId(1_800_000_000_000);
    expect([late, early].sort()).toEqual([early, late]);
  });

  it("recovers its own mint time", () => {
    const at = 1_770_000_000_000;
    expect(eventIdMintedAt(mintEventId(at))).toBe(new Date(at).toISOString());
    expect(eventIdMintedAt("stw.atlas.jarrod.1")).toBeNull();
  });
});

describe("event identity · legacy preservation", () => {
  it("leaves declared historical episode ids exactly as they were", () => {
    expect(STEWARDSHIP_EPISODES.map((e) => e.id)).toEqual([
      "stw.atlas.jarrod.1",
      "stw.atlas.jarrod.2",
    ]);
  });

  it("types legacy ids rather than rewriting or rejecting them", () => {
    for (const e of STEWARDSHIP_EPISODES) {
      const c = classifyEventId(e.id);
      expect(c.scheme).toBe("legacy-counter");
      expect(c.mintedAt).toBeNull();
      expect(c.note).toMatch(/preserved unchanged/i);
    }
    expect(classifyEventId(mintEventId()).scheme).toBe("canonical");
  });

  it("keeps the human reference separate from the canonical identity", () => {
    const ref = humanEventReference("identity.atlas", "person.jarrod-cobb", 3);
    expect(ref).toBe("atlas/jarrod-cobb#3");
    expect(isCanonicalEventId(ref)).toBe(false);
    expect(EVENT_IDENTITY_LIMITS.join(" ")).toMatch(/label, not a key/i);
  });

  it("rejects malformed ids rather than accepting them as canonical", () => {
    for (const bad of ["", "stwe_", "stwe_ZZZ", "stwe_" + "I".repeat(26), mintEventId().toLowerCase()]) {
      expect(isCanonicalEventId(bad)).toBe(false);
    }
  });
});
