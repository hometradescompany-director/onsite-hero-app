import { describe, expect, it } from "vitest";

import {
  COUNCIL_SEATS,
  COUNCIL_SEAT_IDS,
  MODEL_COMMONS_INVARIANTS,
  MODEL_RESIDENCES,
  MODEL_ADAPTER_CONTRACT,
  MODEL_OFFERINGS,
  MODEL_PROVIDER_ADAPTERS,
  MODEL_ROADS,
  MODEL_ROAD_FAILURE_STAGES,
  MODEL_ROAD_FAILURE_SURFACES,
  MODEL_ROAD_INVARIANTS,
  appendTurn,
  buildFanOut,
  compareModelRoadFailures,
  councilViolations,
  createSession,
  getSeat,
  modelCommonsSnapshot,
  modelCommonsViolations,
  modelRoadAdmission,
  modelRoadFailureSurfaceViolations,
  modelRoadRuntimeHandoffGate,
  modelRoadSnapshot,
  modelRoadViolations,
  orderedTurns,
  previewModelRoad,
  resolveSeatStatus,
  roundOutcome,
  seatTurn,
  stewardTurn,
  turnsBySeat,
  type CouncilSeatId,
  type ModelRoadFailureReceipt,
} from "../index";

const NOW = "2026-09-14T06:00:00.000Z";
const ALL: CouncilSeatId[] = [...COUNCIL_SEAT_IDS];

function session() {
  return createSession({ id: "s1", topic: "Should Atlas push to GitHub?", seatIds: ALL, createdAt: NOW });
}

function status(id: CouncilSeatId, env: Record<string, boolean>) {
  return resolveSeatStatus(getSeat(id)!, env);
}

function failure(
  id: string,
  severity: ModelRoadFailureReceipt["severity"],
  stage: ModelRoadFailureReceipt["stage"] = "transport",
): ModelRoadFailureReceipt {
  return {
    id,
    roadId: "road.gemini.via-lovable-gateway",
    stage,
    severity,
    disposition: severity === "containment" ? "quarantine" : severity === "blocked" ? "repair" : "retry",
    at: NOW,
    observed: `${stage} fixture`,
    evidence: ["fixture"],
    retryable: severity === "degraded",
  };
}

describe("Council/v0 — seats", () => {
  it("declares every seat exactly once", () => {
    expect(COUNCIL_SEATS).toHaveLength(COUNCIL_SEAT_IDS.length);
    expect(COUNCIL_SEATS.map((s) => s.id).sort()).toEqual([...ALL].sort());
    expect(councilViolations()).toHaveLength(0);
  });

  it("grants no authority from any seat", () => {
    for (const seat of COUNCIL_SEATS) {
      expect(seat.authority.grantsAuthority).toBe(false);
      expect(seat.authority.withheld.length).toBeGreaterThan(0);
      expect(seat.capabilities).toEqual(["respond_text"]);
    }
  });

  it("keeps unbound seat names as typed absences rather than guessing a vendor", () => {
    for (const id of ["sol", "astra", "sam", "luna", "terra", "victor"] as CouncilSeatId[]) {
      const seat = getSeat(id)!;
      expect(seat.binding.provider.kind).toBe("unknown");
      expect(seat.binding.model.kind).toBe("unknown");
      expect(resolveSeatStatus(seat, {}).state).toBe("declared");
    }
  });

  it("keeps Sam distinct from the Lovable platform and gateway", () => {
    expect(getSeat("sam")!.id).toBe("sam");
    expect(getSeat("lovable")!.id).toBe("lovable");
    expect(resolveSeatStatus(getSeat("sam")!, { LOVABLE_API_KEY: true }).state).toBe("declared");
    expect(resolveSeatStatus(getSeat("lovable")!, { LOVABLE_API_KEY: true }).state).toBe("declared");
  });

  it("resolves the one evidenced transport from configuration presence only", () => {
    expect(status("gemini", { LOVABLE_API_KEY: true }).state).toBe("connected");
    const off = status("gemini", { LOVABLE_API_KEY: false });
    expect(off.state).toBe("unavailable");
    expect(off.blockers.join(" ")).toContain("LOVABLE_API_KEY");
  });
});

describe("Model Commons / Rivendell", () => {
  it("gives every council seat exactly one residence without creating authority", () => {
    expect(MODEL_RESIDENCES).toHaveLength(COUNCIL_SEAT_IDS.length);
    expect(modelCommonsViolations()).toHaveLength(0);
    expect(MODEL_COMMONS_INVARIANTS.some((x) => x.includes("never grants authority"))).toBe(true);
  });

  it("keeps residence class separate from runtime connectivity", () => {
    const snapshot = modelCommonsSnapshot({ LOVABLE_API_KEY: true });
    const gemini = snapshot.find((x) => x.seatId === "gemini")!;
    const sol = snapshot.find((x) => x.seatId === "sol")!;
    const astra = snapshot.find((x) => x.seatId === "astra")!;
    const sam = snapshot.find((x) => x.seatId === "sam")!;

    expect(gemini.residenceClass).toBe("council-tier");
    expect(gemini.state).toBe("connected");
    for (const resident of [sol, astra, sam]) {
      expect(resident.residenceClass).toBe("council-tier");
      expect(resident.state).toBe("declared");
      expect(resident.transportKnown).toBe(false);
    }
  });
});

describe("Model roads", () => {
  it("defines a scalable adapter manifest without manufacturing council identities", () => {
    expect(MODEL_ADAPTER_CONTRACT).toBe("ModelAdapterManifest/v0");
    expect(modelRoadViolations()).toHaveLength(0);
    expect(MODEL_PROVIDER_ADAPTERS.length).toBeGreaterThan(0);
    expect(MODEL_OFFERINGS.length).toBeGreaterThan(0);
    expect(MODEL_ROADS.length).toBeGreaterThan(0);
    expect(MODEL_ROAD_INVARIANTS.some((x) => x.includes("thousands of offerings"))).toBe(true);
  });

  it("normalizes the existing Gemini path as the first road", () => {
    const snapshot = modelRoadSnapshot();
    const gemini = snapshot.find((entry) => entry.road.seatId === "gemini")!;
    expect(gemini.adapter.id).toBe("adapter.lovable-ai-gateway.chat");
    expect(gemini.offering.providerModelId).toBe("google/gemini-3-flash-preview");
    expect(gemini.road.roadClass).toBe("gateway");
  });

  it("allows offerings with no council seat at all", () => {
    const violations = modelRoadViolations(
      [
        {
          id: "adapter.example",
          providerId: "example",
          protocol: "http-json",
          endpoint: "https://example.invalid/v1",
          requiredEnvNames: ["EXAMPLE_API_KEY"],
          standing: "declared",
          evidence: ["fixture"],
        },
      ],
      [
        {
          id: "offering.example.worker",
          adapterId: "adapter.example",
          providerModelId: "worker-1",
          kind: "agent",
          capabilities: ["agentic_task"],
          standing: "declared",
          evidence: ["fixture"],
        },
      ],
      [
        {
          id: "road.example.worker",
          offeringId: "offering.example.worker",
          roadClass: "direct",
          ingress: "json",
          egress: "json",
          standing: "declared",
          evidence: ["fixture"],
        },
      ],
    );
    expect(violations).toHaveLength(0);
  });

  it("enumerates every failure stage exactly once", () => {
    expect(modelRoadFailureSurfaceViolations()).toHaveLength(0);
    expect(MODEL_ROAD_FAILURE_SURFACES).toHaveLength(MODEL_ROAD_FAILURE_STAGES.length);
    expect(new Set(MODEL_ROAD_FAILURE_SURFACES.map((x) => x.stage)).size).toBe(MODEL_ROAD_FAILURE_STAGES.length);
    expect(MODEL_ROAD_FAILURE_SURFACES.find((x) => x.stage === "authority")).toMatchObject({
      failClosed: true,
      defaultSeverity: "containment",
      defaultDisposition: "deny",
    });
    expect(MODEL_ROAD_FAILURE_SURFACES.find((x) => x.stage === "provenance")).toMatchObject({
      failClosed: true,
      defaultSeverity: "containment",
      defaultDisposition: "quarantine",
    });
  });

  it("models failure trend without erasing the receipts", () => {
    const degraded = failure("f1", "degraded", "transport");
    const blocked = { ...failure("f2", "blocked", "semantic"), previousFailureId: "f1" };
    const contained = { ...failure("f3", "containment", "authority"), previousFailureId: "f2" };
    expect(compareModelRoadFailures(undefined, degraded)).toBe("first-observation");
    expect(compareModelRoadFailures(blocked, degraded)).toBe("better");
    expect(compareModelRoadFailures(degraded, blocked)).toBe("worse");
    expect(compareModelRoadFailures(contained, contained)).toBe("same");
  });

  it("keeps declared or unverified roads inspect-only", () => {
    const snapshot = modelRoadSnapshot(
      [{
        id: "adapter.example",
        providerId: "example",
        protocol: "http-json",
        endpoint: "https://example.invalid/v1",
        requiredEnvNames: ["EXAMPLE_API_KEY"],
        standing: "declared",
        evidence: ["fixture"],
      }],
      [{
        id: "offering.example",
        adapterId: "adapter.example",
        providerModelId: "example-1",
        kind: "agent",
        capabilities: ["agentic_task"],
        standing: "unverified",
        evidence: ["fixture"],
      }],
      [{
        id: "road.example",
        offeringId: "offering.example",
        roadClass: "direct",
        ingress: "json",
        egress: "json",
        standing: "declared",
        evidence: ["fixture"],
      }],
    );
    expect(modelRoadAdmission(snapshot[0]!)).toMatchObject({ state: "inspect-only" });
  });

  it("manifests a road without executing it or granting authority", () => {
    const preview = previewModelRoad("road.gemini.via-lovable-gateway")!;
    expect(preview.contract).toBe("ModelRoadPreview/v0");
    expect(preview.admission.state).toBe("eligible-for-test");
    expect(preview.requiredEnvNames).toEqual(["LOVABLE_API_KEY"]);
    expect(preview.executionOccurred).toBe(false);
    expect(preview.authorityGranted).toBe(false);
    expect(preview.runtimeHandoffAllowed).toBe(false);
  });

  it("quarantines containment failures before any runtime handoff", () => {
    const entry = modelRoadSnapshot()[0]!;
    const admission = modelRoadAdmission(entry, [failure("f-contain", "containment", "provenance")]);
    expect(admission.state).toBe("quarantined");
    expect(modelRoadRuntimeHandoffGate(admission, {
      authority: "allowed",
      provenance: "known",
      sourceSafety: "safe",
    }).allowed).toBe(false);
  });

  it("fails closed on unknown authority provenance or source safety", () => {
    const admission = modelRoadAdmission(modelRoadSnapshot()[0]!);
    expect(admission.state).toBe("eligible-for-test");

    expect(modelRoadRuntimeHandoffGate(admission, {
      authority: "unknown",
      provenance: "known",
      sourceSafety: "safe",
    }).allowed).toBe(false);
    expect(modelRoadRuntimeHandoffGate(admission, {
      authority: "allowed",
      provenance: "unknown",
      sourceSafety: "safe",
    }).allowed).toBe(false);
    expect(modelRoadRuntimeHandoffGate(admission, {
      authority: "allowed",
      provenance: "known",
      sourceSafety: "unknown",
    }).allowed).toBe(false);
  });

  it("allows the guard to hand off only when every explicit condition is satisfied", () => {
    const admission = modelRoadAdmission(modelRoadSnapshot()[0]!);
    const decision = modelRoadRuntimeHandoffGate(admission, {
      authority: "allowed",
      provenance: "known",
      sourceSafety: "safe",
    });
    expect(decision).toEqual({ allowed: true, reasons: [] });
  });
});

describe("Council/v0 — transcript", () => {
  it("refuses a reply from a seat that is not connected", () => {
    let s = session();
    const st = stewardTurn(s, { id: "t0", round: 1, text: "Opinions?", at: NOW });
    s = appendTurn(s, st);

    const turn = seatTurn(s, {
      id: "t1",
      round: 1,
      seatId: "astra",
      parentTurnId: st.id,
      at: NOW,
      status: status("astra", {}),
      text: "A confident answer that must never survive.",
      outcome: "spoken",
      evidence: ["fabricated"],
    });

    expect(turn.outcome).toBe("refused");
    expect(turn.text).not.toContain("confident answer");
    expect(turn.bindingAtTime).toBe("declared");
    expect(turn.evidence.join(" ")).toContain("not connected");
  });

  it("preserves provenance, ordering and parentage for every turn", () => {
    let s = session();
    const st = stewardTurn(s, { id: "t0", round: 1, text: "Opinions?", at: NOW });
    s = appendTurn(s, st);
    const g = seatTurn(s, {
      id: "t1", round: 1, seatId: "gemini", parentTurnId: st.id, at: NOW,
      status: status("gemini", { LOVABLE_API_KEY: true }),
      text: "One view.", outcome: "spoken", evidence: ["gateway google/gemini-3-flash-preview"], latencyMs: 120,
    });
    s = appendTurn(s, g);

    const ordered = orderedTurns(s);
    expect(ordered.map((t) => t.id)).toEqual(["t0", "t1"]);
    expect(ordered[1]!.parentTurnId).toBe("t0");
    expect(ordered[1]!.sessionId).toBe("s1");
    expect(ordered[1]!.modelAtTime).toMatchObject({ kind: "known", value: "google/gemini-3-flash-preview" });
    expect(turnsBySeat(s).get("gemini")).toHaveLength(1);
  });

  it("keeps partial results on provider failure and never synthesises consensus", () => {
    let s = session();
    const st = stewardTurn(s, { id: "t0", round: 1, text: "Opinions?", at: NOW });
    s = appendTurn(s, st);
    s = appendTurn(s, seatTurn(s, {
      id: "t1", round: 1, seatId: "gemini", parentTurnId: st.id, at: NOW,
      status: status("gemini", { LOVABLE_API_KEY: true }),
      text: "A real answer.", outcome: "spoken", evidence: ["gateway"],
    }));
    s = appendTurn(s, seatTurn(s, {
      id: "t2", round: 1, seatId: "codex", parentTurnId: st.id, at: NOW,
      status: status("codex", {}), text: "", outcome: "failed", evidence: [],
    }));

    const outcome = roundOutcome(s, 1);
    expect(outcome).toMatchObject({ spoken: 1, refused: 1, failed: 0, consensus: null });
    expect(orderedTurns(s).find((t) => t.id === "t1")!.text).toBe("A real answer.");
  });

  it("bounds and exposes the fan-out, and only shows round 1 to round 2", () => {
    let s = session();
    const st = stewardTurn(s, { id: "t0", round: 1, text: "Opinions?", at: NOW });
    s = appendTurn(s, st);
    s = appendTurn(s, seatTurn(s, {
      id: "t1", round: 1, seatId: "gemini", parentTurnId: st.id, at: NOW,
      status: status("gemini", { LOVABLE_API_KEY: true }),
      text: "First round view.", outcome: "spoken", evidence: ["gateway"],
    }));

    const r1 = buildFanOut(s, "gemini", 1);
    expect(r1.blocks.some((b) => b.text.includes("First round view."))).toBe(false);

    const r2 = buildFanOut(s, "gemini", 2);
    expect(r2.blocks.some((b) => b.text.includes("First round view."))).toBe(true);

    const tiny = buildFanOut(s, "gemini", 2, 40);
    expect(tiny.truncated).toBe(true);
    expect(tiny.totalChars).toBeLessThanOrEqual(40);
  });
});
