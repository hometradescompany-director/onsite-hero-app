import { describe, expect, it } from "vitest";
import type { CustodyEntry } from "@/modules/provenance-intake/types";
import {
  CALIBRATION_MAX_IMAGES,
  HISTORICAL_TRANSITION_EVENT,
  accountCalibration,
  applyEmissionDecision,
  buildCandidate,
  buildHistoricalEvent,
  classifyByFilename,
  decideEmission,
  dedupKeyFor,
  projectSelfProvenanceLine,
  reconcile,
  screenText,
  selectCalibrationSample,
  validateInterpretation,
  verifyCustodyEntry,
  type HistoricalTransitionCandidate,
  type RawInterpretation,
} from "@/modules/self-provenance/historical-ingestion";
import { standingForEvent } from "@/modules/auditability/lib/event-standing";
import { deriveHeartbeat } from "@/modules/auditability/lib/heartbeat";
import { isKnownEventName } from "@/modules/steward/lib/registry";

const SHA = "a".repeat(64);

function entry(over: Partial<CustodyEntry> = {}): CustodyEntry {
  return {
    sourceProvider: "google_drive",
    sourceFolderId: "folder",
    sourceFileId: "file-1",
    originalName: "Screenshot_20260610_101500_Lovable.jpg",
    mimeType: "image/jpeg",
    sourceSizeBytes: 100,
    sourceCreatedTime: "2026-08-31T00:00:00.000Z",
    sourceModifiedTime: "2026-08-31T00:00:00.000Z",
    captureTimeCandidate: {
      value: "2026-06-10T10:15:00.000Z",
      basis: "filename",
      standing: "derived",
    },
    sourceSha256: SHA,
    custodyObjectPath: "raw/2026/06/10/file-1__shot.jpg",
    custodySha256: SHA,
    hashMatch: true,
    copiedAt: "2026-08-31T00:00:00.000Z",
    status: "copied",
    absence: null,
    duplicateOfSourceFileId: null,
    ...over,
  };
}

const interpretation: RawInterpretation = {
  summary: "Atlas holons route displays 187 template cards with the receipts tab visible.",
  identifiers: ["/atlas/holons", "187"],
  visibleStatus: "passing",
  visibleTimestamp: null,
  confidence: 0.8,
};

function candidate(over: Partial<HistoricalTransitionCandidate> = {}): HistoricalTransitionCandidate {
  const built = buildCandidate({
    entry: entry(),
    interpretation,
    usage: null,
    interpretationSource: "image_model",
    recordedAt: "2026-08-31T01:00:00.000Z",
  });
  if (!built.ok) throw new Error("fixture failed custody gate");
  return { ...built.candidate, ...over };
}

describe("custody gate", () => {
  it("refuses an unverified entry before any model call", () => {
    expect(verifyCustodyEntry(entry({ hashMatch: false })).verified).toBe(false);
    expect(verifyCustodyEntry(entry({ status: "failed" })).verified).toBe(false);
    expect(verifyCustodyEntry(entry({ custodySha256: "b".repeat(64) })).verified).toBe(false);
    expect(verifyCustodyEntry(entry({ sourceSha256: null })).verified).toBe(false);
    expect(verifyCustodyEntry(entry()).verified).toBe(true);
  });

  it("build refuses unverified custody without producing a candidate", () => {
    const res = buildCandidate({
      entry: entry({ hashMatch: false }),
      interpretation,
      usage: null,
      interpretationSource: "image_model",
      recordedAt: "2026-08-31T01:00:00.000Z",
    });
    expect(res).toMatchObject({ ok: false, reason: "custody_unverified" });
  });
});

describe("epistemic invariants", () => {
  it("historical zone cannot be internal and standing cannot be observed", () => {
    const c = candidate();
    expect(c.zone).toBe("external");
    expect(c.standing).toBe("derived");
    expect(decideEmission({ ...c, zone: "internal" as never }).emit).toBe(false);
    expect(decideEmission({ ...c, standing: "observed" as never }).emit).toBe(false);
  });

  it("keeps occurredAt and recordedAt distinct", () => {
    const c = candidate();
    expect(c.occurredAt).toBe("2026-06-10T10:15:00.000Z");
    expect(c.recordedAt).toBe("2026-08-31T01:00:00.000Z");
    expect(c.occurredAt).not.toBe(c.recordedAt);
  });

  it("never substitutes custody, upload or model time for unknown occurrence", () => {
    const built = buildCandidate({
      entry: entry({ captureTimeCandidate: null, originalName: "IMG.jpg" }),
      interpretation,
      usage: null,
      interpretationSource: "image_model",
      recordedAt: "2026-08-31T01:00:00.000Z",
    });
    expect(built.ok).toBe(true);
    if (!built.ok) return;
    expect(built.candidate.occurredAt).toBeNull();
    expect(built.candidate.occurredAtAbsence).toBeTruthy();
    expect(built.candidate.eligibility).toBe("withheld");
    expect(built.candidate.ineligibilityReason).toBe("occurrence_time_unknown");
  });
});

describe("classifier", () => {
  it("is deterministic and creates no facts", () => {
    expect(classifyByFilename("Screenshot_20260610_101500_Lovable.jpg")).toBe("lovable");
    expect(classifyByFilename("Screenshot_20260610_101500_GitHub.jpg")).toBe("github");
    expect(classifyByFilename("Screenshot_1.jpg")).toBe("other");
    expect(classifyByFilename("")).toBe("unknown");
    expect(classifyByFilename("a_ChatGPT.png")).toBe(classifyByFilename("a_ChatGPT.png"));
  });
});

describe("interpretation schema", () => {
  it("rejects speculative or invalid output", () => {
    expect(validateInterpretation({ ...interpretation, summary: "It probably failed" }).ok).toBe(false);
    expect(validateInterpretation({ ...interpretation, confidence: 3 }).ok).toBe(false);
    expect(validateInterpretation({ ...interpretation, visibleTimestamp: "not-a-date" }).ok).toBe(false);
    expect(validateInterpretation({ ...interpretation, extra: 1 }).ok).toBe(false);
    expect(validateInterpretation(interpretation).ok).toBe(true);
  });
});

describe("privacy filter", () => {
  it("withholds obvious sensitive payloads and never claims absence proof", () => {
    const v = screenText("token sk-abcdefghijklmnop visible");
    expect(v.withhold).toBe(true);
    expect(v.sanitized).not.toContain("abcdefghijklmnop");
    expect(v.provesAbsence).toBe(false);

    const c = candidate();
    const built = buildCandidate({
      entry: entry(),
      interpretation: { ...interpretation, summary: "password: hunter2 shown on screen" },
      usage: null,
      interpretationSource: "image_model",
      recordedAt: c.recordedAt,
    });
    expect(built.ok).toBe(true);
    if (!built.ok) return;
    expect(built.candidate.sensitiveWithheld).toBe(true);
    expect(built.candidate.ineligibilityReason).toBe("sensitive_content_withheld");
    expect(buildHistoricalEvent(built.candidate)).toBeNull();
  });
});

describe("reconciliation", () => {
  it("withholds on a material contradiction and preserves it", () => {
    const res = reconcile({
      candidate: { summary: "x", occurredAt: null },
      evidence: [{ surface: "git", ref: "abc", state: "available" }],
      contradictions: [
        {
          field: "occurredAt",
          candidateValue: "2026-06-10",
          otherValue: "2026-07-01",
          otherRef: { surface: "git", ref: "abc", state: "available" },
          material: true,
        },
      ],
    });
    expect(res.eligibility).toBe("withheld");
    expect(res.reason).toBe("material_contradiction");
    expect(res.contradictions).toHaveLength(1);
  });

  it("accepts a single uncorroborated derived claim", () => {
    const c = candidate();
    expect(c.corroboratedBy).toHaveLength(0);
    expect(c.eligibility).toBe("admissible_as_derived");
  });
});

describe("emission", () => {
  it("emits a deterministic dedup key retaining source hashes", () => {
    const c = candidate();
    const row = buildHistoricalEvent(c);
    expect(row).not.toBeNull();
    expect(row!.name).toBe(HISTORICAL_TRANSITION_EVENT);
    expect(row!.dedupKey).toBe(dedupKeyFor(c));
    expect(dedupKeyFor(c)).toBe(dedupKeyFor({ ...c }));
    expect(row!.payload["source_ref"]).toMatchObject({
      source_sha256: SHA,
      custody_sha256: SHA,
    });
    expect(row!.payload["historical_reconstruction"]).toBe(true);
    expect(row!.payload["recorded_at"]).toBe(c.recordedAt);
    expect(row!.occurredAt).toBe("2026-06-10T10:15:00.000Z");
  });

  it("rerun produces the identical dedup key so the spine cannot duplicate", () => {
    const a = buildHistoricalEvent(candidate());
    const b = buildHistoricalEvent(candidate());
    expect(a!.dedupKey).toBe(b!.dedupKey);
  });

  it("carries no raw image, base64 or OCR dump", () => {
    const row = buildHistoricalEvent(candidate())!;
    const json = JSON.stringify(row.payload);
    expect(json).not.toMatch(/base64|dataBase64|bytes|ocr/i);
    expect(json.length).toBeLessThan(2000);
  });

  it("registers canonical event names in the steward registry", () => {
    expect(isKnownEventName(HISTORICAL_TRANSITION_EVENT)).toBe(true);
    expect(isKnownEventName("self_provenance.historical_ingestion_run")).toBe(true);
  });

  it("withheld candidates never become emission rows", () => {
    const withheld = applyEmissionDecision({ ...candidate(), occurredAt: null });
    expect(withheld.eligibility).toBe("withheld");
    expect(buildHistoricalEvent(withheld)).toBeNull();
  });
});

describe("auditability standing", () => {
  it("preserves derived standing for historical events", () => {
    const row = buildHistoricalEvent(candidate())!;
    expect(standingForEvent(row.payload).observability).toBe("inferred");
    expect(standingForEvent({ ...row.payload, standing: "asserted" }).observability).toBe("expected");
    expect(standingForEvent({ ...row.payload, standing: "unknown" }).observability).toBe("unobserved");
  });

  it("keeps native runtime events observed but refuses forged external witness", () => {
    expect(standingForEvent({ any: "payload" }).observability).toBe("observed");
    expect(standingForEvent(null).observability).toBe("observed");
    expect(
      standingForEvent({ historical_reconstruction: true, zone: "internal", standing: "observed" })
        .observability,
    ).toBe("unobserved");
  });
});

describe("heartbeat safety", () => {
  it("a 10-June claim recorded on 31-August does not refresh liveness", () => {
    const row = buildHistoricalEvent(candidate())!;
    const reading = deriveHeartbeat({
      lastObservedAt: row.occurredAt,
      policy: { expectedIntervalSeconds: 3600, idleFactor: 3, staleFactor: 12 },
      now: new Date("2026-08-31T01:00:00.000Z"),
    });
    expect(reading.liveness).toBe("silent");
    expect(row.occurredAt.startsWith("2026-06-10")).toBe(true);
  });

  it("a withheld candidate contributes no pulse at all", () => {
    const withheld = applyEmissionDecision({ ...candidate(), sensitiveWithheld: true });
    expect(buildHistoricalEvent(withheld)).toBeNull();
    const reading = deriveHeartbeat({
      lastObservedAt: null,
      policy: { expectedIntervalSeconds: 3600, idleFactor: 3, staleFactor: 12 },
      now: new Date("2026-08-31T01:00:00.000Z"),
    });
    expect(reading.liveness).toBe("never_seen");
  });
});

describe("calibration harness", () => {
  const many: CustodyEntry[] = Array.from({ length: 40 }, (_, i) =>
    entry({
      sourceFileId: `f${i}`,
      originalName:
        i % 3 === 0
          ? `Screenshot_2026061${i % 10}_101500_Lovable.jpg`
          : i % 3 === 1
            ? `Screenshot_2026061${i % 10}_101500_GitHub.jpg`
            : `Screenshot_2026061${i % 10}_101500_Chrome.jpg`,
      custodySha256: SHA,
    }),
  );

  it("caps at 25, balances categories and is deterministic", () => {
    const a = selectCalibrationSample(many);
    const b = selectCalibrationSample(many);
    expect(a.selected).toHaveLength(CALIBRATION_MAX_IMAGES);
    expect(a.selected.map((e) => e.sourceFileId)).toEqual(b.selected.map((e) => e.sourceFileId));
    expect(Object.keys(a.categoryMix).sort()).toEqual(["browser", "github", "lovable"]);
    for (const n of Object.values(a.categoryMix)) expect(n).toBeGreaterThanOrEqual(8);
  });

  it("skips unverified and policy-skipped entries with typed reasons", () => {
    const sel = selectCalibrationSample([
      entry({ sourceFileId: "bad", hashMatch: false }),
      entry({ sourceFileId: "mail", originalName: "Screenshot_Gmail.jpg" }),
      entry({ sourceFileId: "ok" }),
    ]);
    expect(sel.selected.map((e) => e.sourceFileId)).toEqual(["ok"]);
    expect(sel.skipped.map((s) => s.reason.split(":")[0]).sort()).toEqual([
      "custody_unverified",
      "policy_skipped_category",
    ]);
  });

  it("distinguishes actual model usage from the text heuristic", () => {
    const withUsage = candidate({
      usage: { model: "gemini-2.5-flash", actual: true, inputTokens: 900, outputTokens: 120, estimatedCostAud: 0.002 },
    });
    const estimated = candidate({
      candidateId: "est",
      usage: { model: "gemini-2.5-flash", actual: false, inputTokens: 999, outputTokens: 999, estimatedCostAud: 9 },
    });
    const acct = accountCalibration({
      selection: selectCalibrationSample([entry()]),
      candidates: [withUsage, estimated],
      heuristicEstimatedCostAud: 0.5,
    });
    expect(acct.actualInputTokens).toBe(900);
    expect(acct.actualCostAud).toBeCloseTo(0.002);
    expect(acct.heuristicEstimatedCostAud).toBe(0.5);
    expect(acct.heuristicComparable).toBe(false);
    expect(acct.costPerAcceptedClaimAud).toBeCloseTo(0.001);
    expect(acct.duplicateCount).toBe(1);
  });
});

describe("self-provenance projection", () => {
  it("orders known times first and preserves declared unknowns", () => {
    const timed = candidate();
    const untimed = applyEmissionDecision({
      ...candidate({ candidateId: "u", occurredAt: null, occurredAtAbsence: "not established" }),
    });
    const forced = { ...untimed, eligibility: "admissible_as_derived" as const };
    const older = candidate({ candidateId: "old", occurredAt: "2026-05-01T00:00:00.000Z" });

    const line = projectSelfProvenanceLine({
      candidates: [older, forced, timed],
      query: { aspects: ["implementation_state", "governance"] },
      composedAt: "2026-08-31T02:00:00.000Z",
    });

    expect(line.transitions.map((t) => t.occurredAt)).toEqual([
      "2026-06-10T10:15:00.000Z",
      "2026-05-01T00:00:00.000Z",
      null,
    ]);
    expect(line.transitions[2]?.absenceReason).toBeTruthy();
    expect(line.transitions.every((t) => t.standing !== "observed")).toBe(true);
    expect(line.unknownAspects).toEqual(["governance"]);
  });
});
