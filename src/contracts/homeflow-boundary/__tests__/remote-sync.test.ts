import { describe, expect, it, vi } from "vitest";

import { ATLAS_KNOWLEDGE_CONTRACT } from "@/contracts/atlas-knowledge/v1";
import { EVENT_INGEST_CONTRACT } from "@/modules/gateway/lib/event-ingest";
import { adaptKnowledgeRequest } from "@/contracts/homeflow-boundary/v1";
import {
  evaluateRemoteSync,
  logDrift,
  logNegotiation,
  logRemoteSyncDecision,
  logResponseViolations,
  negotiateAdapter,
  toUserSafeMessage,
  type BoundaryLogRecord,
  type ConformanceReport,
} from "@/contracts/homeflow-boundary/v1/remote-sync";

const matching = {
  knowledgeContract: ATLAS_KNOWLEDGE_CONTRACT,
  eventContract: EVENT_INGEST_CONTRACT,
  reviewStates: ["approved", "labelled"],
};

const passing: ConformanceReport = {
  suite: "homeflow-boundary/v1 conformance",
  passed: 16,
  failed: 0,
  ranAt: "2026-08-28T00:00:00.000Z",
};

function collector() {
  const records: BoundaryLogRecord[] = [];
  return { records, log: (r: BoundaryLogRecord) => void records.push(r) };
}

describe("adapter version negotiation", () => {
  it("selects the native path when Atlas matches the pinned surface", () => {
    const result = negotiateAdapter(matching);
    expect(result.path).toBe("native-v1");
    expect(result.usable).toBe(true);
    expect(result.divergences).toEqual([]);
    expect(result.acceptedReviewStates).toEqual(["approved", "labelled"]);
  });

  it("narrows accepted review states when Atlas stops exposing one", () => {
    const result = negotiateAdapter({ ...matching, reviewStates: ["approved"] });
    expect(result.path).toBe("v1-reduced-review-states");
    expect(result.usable).toBe(true);
    expect(result.acceptedReviewStates).toEqual(["approved"]);
    expect(result.divergences.join(" ")).toContain("labelled");
  });

  it("refuses a review state this build does not know", () => {
    const result = negotiateAdapter({ ...matching, reviewStates: ["approved", "draft"] });
    expect(result.path).toBe("unsupported");
    expect(result.usable).toBe(false);
  });

  it("refuses a contract outside the pinned major version", () => {
    const result = negotiateAdapter({ ...matching, knowledgeContract: "atlas-knowledge/v2" });
    expect(result.path).toBe("unsupported");
    expect(result.usable).toBe(false);
  });

  it("refuses when Atlas advertises no contract token", () => {
    const result = negotiateAdapter({ ...matching, eventContract: null });
    expect(result.path).toBe("unsupported");
    expect(result.divergences.join(" ")).toContain("event contract token");
  });

  it("treats an unknown review-state advertisement as a compatibility path", () => {
    const result = negotiateAdapter({ ...matching, reviewStates: null });
    expect(result.path).toBe("v1-compatibility");
    expect(result.usable).toBe(true);
  });
});

describe("remote sync feature flag", () => {
  const base = {
    operatorEnabled: true,
    conformance: passing,
    negotiation: negotiateAdapter(matching),
    capabilityIssued: true,
  };

  it("enables sync only when every gate passes", () => {
    const decision = evaluateRemoteSync(base);
    expect(decision.enabled).toBe(true);
    expect(decision.reasons).toEqual([]);
  });

  it("stays off when conformance has never run", () => {
    const decision = evaluateRemoteSync({ ...base, conformance: null });
    expect(decision.enabled).toBe(false);
    expect(decision.reasons).toContain("conformance-missing");
  });

  it("stays off when conformance fails, even with operator intent", () => {
    const decision = evaluateRemoteSync({
      ...base,
      conformance: { ...passing, passed: 15, failed: 1 },
    });
    expect(decision.enabled).toBe(false);
    expect(decision.reasons).toContain("conformance-failing");
  });

  it("stays off when the negotiated contract is unsupported", () => {
    const decision = evaluateRemoteSync({
      ...base,
      negotiation: negotiateAdapter({ ...matching, knowledgeContract: "atlas-knowledge/v2" }),
    });
    expect(decision.enabled).toBe(false);
    expect(decision.reasons).toContain("contract-unsupported");
  });

  it("stays off without an out-of-band capability token", () => {
    const decision = evaluateRemoteSync({ ...base, capabilityIssued: false });
    expect(decision.enabled).toBe(false);
    expect(decision.reasons).toContain("capability-missing");
  });
});

describe("runtime logging and user-safe messaging", () => {
  it("logs matching surfaces at info and diverging surfaces at warning", () => {
    const { records, log } = collector();
    logNegotiation(negotiateAdapter(matching), log);
    logNegotiation(negotiateAdapter({ ...matching, reviewStates: ["approved"] }), log);
    expect(records.map((r) => r.severity)).toEqual(["info", "warning"]);
  });

  it("logs an unsupported surface as an error", () => {
    const { records, log } = collector();
    const record = logNegotiation(
      negotiateAdapter({ ...matching, knowledgeContract: "atlas-knowledge/v2" }),
      log,
    );
    expect(record.severity).toBe("error");
    expect(records).toHaveLength(1);
  });

  it("logs every rename the compatibility path applied", () => {
    const { records, log } = collector();
    const adapted = adaptKnowledgeRequest({
      domain: "feng_shui",
      query: { entity: "dwelling", facing: "north" },
    });
    const record = logDrift("knowledge", adapted.drift, log);
    expect(record?.severity).toBe("warning");
    expect(record?.message).toContain("→");
    expect(records).toHaveLength(1);
  });

  it("returns null when there is no drift to report", () => {
    expect(logDrift("event", [], () => {})).toBeNull();
    expect(logResponseViolations("knowledge", [], () => {})).toBeNull();
  });

  it("logs response violations as errors", () => {
    const record = logResponseViolations("knowledge", ["item x carries an aggregate score"], () => {});
    expect(record?.severity).toBe("error");
    expect(record?.code).toBe("response.knowledge.violation");
  });

  it("logs why remote sync is blocked", () => {
    const record = logRemoteSyncDecision(
      evaluateRemoteSync({
        operatorEnabled: false,
        conformance: null,
        negotiation: negotiateAdapter(matching),
        capabilityIssued: false,
      }),
      () => {},
    );
    expect(record.code).toBe("remote-sync.blocked");
    expect(record.context["reasons"]).toContain("conformance-missing");
  });

  it("never leaks operator detail into the user-safe message", () => {
    const record = logNegotiation(
      negotiateAdapter({ ...matching, knowledgeContract: "atlas-knowledge/v2" }),
      () => {},
    );
    const safe = toUserSafeMessage(record);
    expect(safe.body).not.toContain("atlas-knowledge");
    expect(safe.body).not.toContain("contract");
    expect(safe.retryable).toBe(true);
  });

  it("uses the console logger by default without throwing", () => {
    const spy = vi.spyOn(console, "info").mockImplementation(() => {});
    logNegotiation(negotiateAdapter(matching));
    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
  });
});
