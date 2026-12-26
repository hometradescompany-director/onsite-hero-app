import { describe, expect, it } from "vitest";
import { buildAtlasHome } from "../model.server";
import { projectionFingerprint, sinceLabel } from "../live";

describe("live Atlas Home observation", () => {
  it("is stable across repeated observations of unchanged declarations", () => {
    expect(projectionFingerprint(buildAtlasHome())).toBe(
      projectionFingerprint(buildAtlasHome()),
    );
  });

  it("changes when a standing changes", () => {
    const a = buildAtlasHome();
    const b = buildAtlasHome();
    b.objects[0]!.standing = "known-not-registered";
    expect(projectionFingerprint(b)).not.toBe(projectionFingerprint(a));
  });

  it("changes when a signal tone changes", () => {
    const a = buildAtlasHome();
    const b = buildAtlasHome();
    if (b.signals.length === 0) return;
    b.signals[0]!.tone = b.signals[0]!.tone === "attention" ? "steady" : "attention";
    expect(projectionFingerprint(b)).not.toBe(projectionFingerprint(a));
  });

  it("ignores declaration order", () => {
    const a = buildAtlasHome();
    const b = buildAtlasHome();
    b.objects.reverse();
    b.signals.reverse();
    expect(projectionFingerprint(b)).toBe(projectionFingerprint(a));
  });

  it("labels observation age in human terms", () => {
    const now = 1_000_000;
    expect(sinceLabel(now, now)).toBe("just now");
    expect(sinceLabel(now - 12_000, now)).toBe("12s ago");
    expect(sinceLabel(now - 180_000, now)).toBe("3m ago");
    expect(sinceLabel(now - 7_200_000, now)).toBe("2h ago");
  });
});
