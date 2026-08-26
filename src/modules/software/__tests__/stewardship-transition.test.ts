// Trusted-boundary transition tests.
//
// The point of every test here is the same: whatever the client believes,
// the boundary decides — and it records the decision either way.

import { describe, expect, it } from "vitest";
import {
  TRANSITION_BOUNDARY_LIMITS,
  createSessionTransitionBoundary,
  requestStewardshipTransition,
  type StewardshipTransitionBoundary,
  type TransitionRequest,
} from "../stewardship-transition";
import { STEWARDSHIP_EPISODES, type StewardshipEpisode } from "../stewardship-lifecycle";
import { isCanonicalEventId } from "../event-identity";

const SUBJECT = "identity.atlas";
const STEWARD = "person.jarrod-cobb";

function req(over: Partial<TransitionRequest> = {}): TransitionRequest {
  return {
    subjectId: SUBJECT,
    stewardId: STEWARD,
    requestedState: "suspended",
    reason: "Steward on leave; responsibility paused rather than withdrawn.",
    source: "test — trusted boundary",
    confidence: "declared",
    ...over,
  };
}

function boundary(roles: string[], seed?: StewardshipEpisode[]) {
  return createSessionTransitionBoundary({ actorId: STEWARD, roles, seed });
}

describe("transition boundary · authority", () => {
  it("refuses an unauthenticated actor before anything else is considered", async () => {
    const b = createSessionTransitionBoundary({ actorId: null, roles: ["owner"] });
    const { audit, episode } = await requestStewardshipTransition(req(), b);
    expect(episode).toBeNull();
    expect(audit.outcome).toBe("refused");
    expect(audit.refusals[0]!.code).toBe("unauthenticated");
    expect(audit.authority).toBeNull();
  });

  it("ignores what the client claims it may do and recomputes authority itself", async () => {
    // A hostile client sends extra fields asserting its own permission.
    const hostile = {
      ...req({ requestedState: "transferred", successorId: "org.endless-technologies" }),
      roles: ["owner"],
      actorId: "person.someone-else",
      allowed: true,
      authority: { allowed: true },
    } as unknown as TransitionRequest;

    const b = boundary(["office"]); // real roles: office cannot transfer
    const { audit, episode } = await requestStewardshipTransition(hostile, b);
    expect(episode).toBeNull();
    expect(audit.outcome).toBe("refused");
    expect(audit.refusals[0]!.code).toBe("not-authorised");
    expect(audit.actorRoles).toEqual(["office"]);
    expect(audit.actorId).toBe(STEWARD);
  });

  it("refuses an actor holding no recognised role", async () => {
    const { audit } = await requestStewardshipTransition(req(), boundary([]));
    expect(audit.outcome).toBe("refused");
    expect(audit.refusals[0]!.code).toBe("not-authorised");
  });

  it("never lets a researcher record an episode", async () => {
    const { audit } = await requestStewardshipTransition(req(), boundary(["researcher"]));
    expect(audit.outcome).toBe("refused");
    expect(audit.refusals[0]!.code).toBe("not-authorised");
  });

  it("never lets a customer record an episode", async () => {
    const { audit } = await requestStewardshipTransition(req(), boundary(["customer"]));
    expect(audit.outcome).toBe("refused");
  });

  it("keeps transfer execution owner-only at the boundary", async () => {
    const transfer = req({ requestedState: "transferred", successorId: "org.endless-technologies" });
    expect((await requestStewardshipTransition(transfer, boundary(["admin"]))).audit.outcome).toBe(
      "refused",
    );
    expect((await requestStewardshipTransition(transfer, boundary(["owner"]))).audit.outcome).toBe(
      "accepted",
    );
  });
});

describe("transition boundary · lifecycle validation", () => {
  it("refuses an illegal transition even from an owner", async () => {
    // Current declared standing is `active`; `proposed` may not follow it.
    const { audit, episode } = await requestStewardshipTransition(
      req({ requestedState: "proposed" }),
      boundary(["owner"]),
    );
    expect(episode).toBeNull();
    expect(audit.refusals.some((r) => r.code === "illegal-transition")).toBe(true);
    expect(audit.lifecycleViolations.length).toBeGreaterThan(0);
  });

  it("refuses a request composed against a stale current state", async () => {
    const { audit } = await requestStewardshipTransition(
      req({ observedCurrentState: "proposed" }),
      boundary(["owner"]),
    );
    expect(audit.outcome).toBe("refused");
    expect(audit.refusals[0]!.code).toBe("stale-current-state");
    expect(audit.clientObservedState).toBe("proposed");
    expect(audit.requestedTransition.from).toBe("active");
  });

  it("accepts a request whose observed state agrees with the ledger", async () => {
    const { audit } = await requestStewardshipTransition(
      req({ observedCurrentState: "active" }),
      boundary(["owner"]),
    );
    expect(audit.outcome).toBe("accepted");
  });

  it("refuses a self-transfer", async () => {
    const { audit } = await requestStewardshipTransition(
      req({ requestedState: "transferred", successorId: STEWARD }),
      boundary(["owner"]),
    );
    expect(audit.outcome).toBe("refused");
    expect(audit.refusals[0]!.code).toBe("successor-invalid");
  });

  it("refuses a transfer with no successor named", async () => {
    const { audit } = await requestStewardshipTransition(
      req({ requestedState: "transferred" }),
      boundary(["owner"]),
    );
    expect(audit.outcome).toBe("refused");
    expect(audit.refusals[0]!.code).toBe("successor-invalid");
  });

  it("refuses a successor named on a non-transfer episode", async () => {
    const { audit } = await requestStewardshipTransition(
      req({ successorId: "org.endless-technologies" }),
      boundary(["owner"]),
    );
    expect(audit.refusals[0]!.code).toBe("successor-invalid");
  });

  it("refuses an empty reason or missing source; provenance is never inferred", async () => {
    const noReason = await requestStewardshipTransition(req({ reason: "   " }), boundary(["owner"]));
    expect(noReason.audit.refusals[0]!.code).toBe("provenance-incomplete");
    const noSource = await requestStewardshipTransition(req({ source: "" }), boundary(["owner"]));
    expect(noSource.audit.refusals[0]!.code).toBe("provenance-incomplete");
  });
});

describe("transition boundary · append-only behaviour", () => {
  it("appends rather than rewrites, and chains to its predecessor", async () => {
    const b = boundary(["owner"]);
    const before = (await b.readLedger()).length;
    const { episode } = await requestStewardshipTransition(req(), b);
    const after = await b.readLedger();
    expect(after.length).toBe(before + 1);
    expect(episode!.supersedes).toBe("stw.atlas.jarrod.2");
    // Nothing prior changed.
    expect(after.slice(0, before)).toEqual(STEWARDSHIP_EPISODES);
  });

  it("mints canonical, unique ids for accepted episodes", async () => {
    const b = boundary(["owner"]);
    const first = await requestStewardshipTransition(req(), b);
    expect(isCanonicalEventId(first.episode!.id)).toBe(true);
    // A second, legal episode after suspension.
    const second = await requestStewardshipTransition(
      req({ requestedState: "active", reason: "Steward returned; responsibility resumed." }),
      b,
    );
    expect(second.audit.outcome).toBe("accepted");
    expect(second.episode!.id).not.toBe(first.episode!.id);
    expect(second.episode!.supersedes).toBe(first.episode!.id);
  });

  it("refuses to accept an append that would invalidate the ledger", async () => {
    // A boundary whose ledger read omits the newest episode would produce a
    // broken chain. It must be refused, not written.
    let appended: StewardshipEpisode | null = null;
    const broken: StewardshipTransitionBoundary = {
      mode: "non-persistent-mock",
      persistenceNote: "test",
      async resolveActor() {
        return { authenticated: true, actorId: STEWARD, roles: ["owner"], resolvedFrom: "test" };
      },
      async readLedger() {
        // Predecessor referenced by a declared episode is missing.
        return [STEWARDSHIP_EPISODES[1]!];
      },
      async appendEpisode(e) {
        appended = e;
      },
      async recordAudit() {},
    };
    const { audit } = await requestStewardshipTransition(req(), broken);
    expect(audit.outcome).toBe("refused");
    expect(audit.refusals[0]!.code).toBe("append-only-violation");
    expect(appended).toBeNull();
  });
});

describe("transition boundary · auditability", () => {
  it("records every attempt, refused ones included", async () => {
    const b = boundary(["office"]);
    await requestStewardshipTransition(req({ requestedState: "transferred" }), b);
    await requestStewardshipTransition(req(), b);
    const trail = b.auditTrail();
    expect(trail.length).toBe(2);
    expect(trail[0]!.outcome).toBe("refused");
    expect(trail[1]!.outcome).toBe("accepted");
  });

  it("gives every audit record a canonical request id, timestamp and decision", async () => {
    const b = boundary(["owner"]);
    const { audit } = await requestStewardshipTransition(req(), b);
    expect(isCanonicalEventId(audit.requestId)).toBe(true);
    expect(Number.isNaN(Date.parse(audit.at))).toBe(false);
    expect(audit.requestedTransition).toEqual({
      from: "active",
      to: "suspended",
      action: "stewardship.suspend",
    });
    expect(audit.authority!.allowed).toBe(true);
    expect(audit.episodeId).toBe(audit.episodeId && b.appended()[0]!.id);
  });

  it("carries the refusal reasons and no episode id when refused", async () => {
    const { audit } = await requestStewardshipTransition(req(), boundary(["installer"]));
    expect(audit.episodeId).toBeNull();
    expect(audit.refusals.length).toBeGreaterThan(0);
    expect(audit.refusals[0]!.message.length).toBeGreaterThan(10);
  });

  it("labels its persistence honestly on every record", async () => {
    const b = boundary(["owner"]);
    const { audit } = await requestStewardshipTransition(req(), b);
    expect(audit.persistence).toBe("non-persistent-mock");
    expect(audit.persistenceNote).toMatch(/nothing is written to durable storage/i);
    expect(TRANSITION_BOUNDARY_LIMITS.join(" ")).toMatch(/only the boundary may authorise/i);
  });

  it("correlates a client-supplied reference without trusting it for authority", async () => {
    const { audit } = await requestStewardshipTransition(
      req({ clientRequestRef: "ui-42" }),
      boundary(["owner"]),
    );
    expect(audit.clientRequestRef).toBe("ui-42");
    expect(audit.actorResolvedFrom).toContain("session adapter");
  });
});
