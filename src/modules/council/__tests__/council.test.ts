import { describe, expect, it } from "vitest";

import {
  COUNCIL_SEATS,
  COUNCIL_SEAT_IDS,
  appendTurn,
  buildFanOut,
  councilViolations,
  createSession,
  getSeat,
  orderedTurns,
  resolveSeatStatus,
  roundOutcome,
  seatTurn,
  stewardTurn,
  turnsBySeat,
  type CouncilSeatId,
} from "../index";

const NOW = "2026-09-14T06:00:00.000Z";
const ALL: CouncilSeatId[] = [...COUNCIL_SEAT_IDS];

function session() {
  return createSession({ id: "s1", topic: "Should Atlas push to GitHub?", seatIds: ALL, createdAt: NOW });
}

function status(id: CouncilSeatId, env: Record<string, boolean>) {
  return resolveSeatStatus(getSeat(id)!, env);
}

describe("Council/v0 — seats", () => {
  it("declares exactly the eight seats, each once", () => {
    expect(COUNCIL_SEATS).toHaveLength(8);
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
    for (const id of ["astra", "luna", "terra", "victor"] as CouncilSeatId[]) {
      const seat = getSeat(id)!;
      expect(seat.binding.provider.kind).toBe("unknown");
      expect(seat.binding.model.kind).toBe("unknown");
      expect(resolveSeatStatus(seat, {}).state).toBe("declared");
    }
  });

  it("marks Lovable declared: a model gateway is not the build agent", () => {
    expect(resolveSeatStatus(getSeat("lovable")!, { LOVABLE_API_KEY: true }).state).toBe("declared");
  });

  it("resolves the one evidenced transport from configuration presence only", () => {
    expect(status("gemini", { LOVABLE_API_KEY: true }).state).toBe("connected");
    const off = status("gemini", { LOVABLE_API_KEY: false });
    expect(off.state).toBe("unavailable");
    expect(off.blockers.join(" ")).toContain("LOVABLE_API_KEY");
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
