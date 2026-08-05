import { describe, expect, it } from "vitest";
import {
  DEFAULT_IDLE_FACTOR,
  DEFAULT_STALE_FACTOR,
  deriveHeartbeat,
  formatAge,
  policyForLevel,
  type HeartbeatPolicy,
} from "../lib/heartbeat";
import {
  heartbeatDedupKey,
  planHeartbeatEvents,
  planHeartbeatTransitions,
} from "../lib/heartbeat-transitions";
import { composeAuditableBody } from "../contract";

const NOW = new Date("2026-08-05T12:00:00.000Z");
const policy: HeartbeatPolicy = {
  expectedIntervalSeconds: 100,
  idleFactor: DEFAULT_IDLE_FACTOR,
  staleFactor: DEFAULT_STALE_FACTOR,
};

function at(secondsAgo: number): string {
  return new Date(NOW.getTime() - secondsAgo * 1000).toISOString();
}

describe("deriveHeartbeat — the universal ladder", () => {
  it.each([
    [50, "live"],
    [100, "live"],
    [101, "idle"],
    [300, "idle"],
    [301, "stale"],
    [1_200, "stale"],
    [1_201, "silent"],
  ])("%is ago is %s", (age, expected) => {
    expect(deriveHeartbeat({ lastObservedAt: at(age), policy, now: NOW }).liveness).toBe(expected);
  });

  it("never observed is never_seen, not healthy", () => {
    const r = deriveHeartbeat({ lastObservedAt: null, policy, now: NOW });
    expect(r.liveness).toBe("never_seen");
    expect(r.ageSeconds).toBeNull();
    expect(r.overdueFactor).toBeNull();
  });

  it("an unparseable timestamp is never_seen, not now", () => {
    expect(deriveHeartbeat({ lastObservedAt: "not-a-date", policy, now: NOW }).liveness).toBe(
      "never_seen",
    );
  });

  it("a pulse from the future is clamped to zero age, never negative", () => {
    const r = deriveHeartbeat({ lastObservedAt: at(-500), policy, now: NOW });
    expect(r.ageSeconds).toBe(0);
    expect(r.liveness).toBe("live");
  });

  it("steward identities declare no interval — silence is not decay", () => {
    expect(policyForLevel("steward")).toBeNull();
    expect(policyForLevel("registry")).not.toBeNull();
  });

  it("formats age for humans", () => {
    expect(formatAge(null)).toBe("never");
    expect(formatAge(45)).toBe("45s ago");
    expect(formatAge(3_600)).toBe("1h ago");
  });
});

describe("heartbeat on the auditable body", () => {
  it("derives the pulse from the newest event in the timeline", () => {
    const body = composeAuditableBody({
      kind: "registry",
      id: "device",
      label: "Devices",
      events: [
        { id: "1", name: "device.seen", pillar: "operations", occurredAt: at(10_000), actorUserId: null },
        { id: "2", name: "device.seen", pillar: "operations", occurredAt: at(60), actorUserId: null },
      ],
      observedAt: NOW.toISOString(),
    });
    expect(body.heartbeat.observed).toBe(true);
    if (body.heartbeat.observed) expect(body.heartbeat.value.liveness).toBe("live");
  });

  it("reports never_seen rather than health when no events are supplied", () => {
    const body = composeAuditableBody({ kind: "registry", id: "x", label: "X", observedAt: NOW.toISOString() });
    expect(body.heartbeat.observed).toBe(true);
    if (body.heartbeat.observed) expect(body.heartbeat.value.liveness).toBe("never_seen");
  });

  it("is unobserved at a level with no declared interval", () => {
    const body = composeAuditableBody({ kind: "steward", id: "s1", label: "Steward", observedAt: NOW.toISOString() });
    expect(body.heartbeat.observed).toBe(false);
    if (!body.heartbeat.observed) expect(body.heartbeat.reason).toContain("steward");
  });
});

describe("heartbeat transitions", () => {
  const subjects = [
    { kind: "registry", id: "a", label: "A", lastObservedAt: at(30), policy },
    { kind: "registry", id: "b", label: "B", lastObservedAt: at(600), policy },
    { kind: "registry", id: "c", label: "C", lastObservedAt: at(90_000), policy },
    { kind: "steward", id: "d", label: "D", lastObservedAt: at(90_000) },
  ];

  it("announces only the degraded rungs", () => {
    const t = planHeartbeatTransitions(subjects, NOW);
    expect(t.map((x) => `${x.id}:${x.to}`)).toEqual(["b:stale", "c:silent"]);
  });

  it("skips bodies whose level declares no interval", () => {
    expect(planHeartbeatTransitions(subjects, NOW).some((t) => t.id === "d")).toBe(false);
  });

  it("dedup keys are stable for an unchanged quiet body", () => {
    const a = planHeartbeatTransitions(subjects, NOW);
    const b = planHeartbeatTransitions(subjects, new Date(NOW.getTime() + 5_000));
    expect(a[0]?.dedupKey).toBe(b[0]?.dedupKey);
    expect(a[0]?.dedupKey).toBe(heartbeatDedupKey("registry", "b", "stale", at(600)));
  });

  it("emits one spine event per transition", () => {
    const events = planHeartbeatEvents(subjects, NOW);
    expect(events).toHaveLength(2);
    expect(events[0]?.name).toBe("system.liveness_changed");
    expect(events[0]?.cellKind).toBe("registry");
  });
});
