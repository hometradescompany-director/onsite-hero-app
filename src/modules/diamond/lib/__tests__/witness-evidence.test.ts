import { describe, expect, it } from "vitest";
import { projectWitnessVerification } from "../witness-evidence";
import { Recorder } from "../../../../witness/sdk";
import { MemoryStore } from "../../../../witness/storage/memory-store";
import { present } from "../../../../witness/protocol/absence";
import { PROTOCOL_VERSION } from "../../../../witness/protocol/version";
import type {
  LedgerEntry,
  ObservationEntry,
  VerificationFinding,
  VerificationReport,
} from "../../../../witness/protocol/types";

const base: VerificationReport = {
  protocolVersion: PROTOCOL_VERSION,
  verifiedAt: "2026-11-04T00:00:00Z",
  entryCount: 1,
  headHash: "a".repeat(64),
  intact: true,
  signaturesChecked: 1,
  findings: [],
};

const brokenLink: VerificationFinding = {
  code: "LINK_BROKEN",
  entryId: "e1",
  sequence: 0,
  message: "broken",
};

async function seeded() {
  const recorder = await Recorder.open(new MemoryStore(), "diamond-test-device");
  const entry = await recorder.recordObservation({
    subject: "Original observation",
    recordedAt: "2026-11-14T00:00:00.000Z",
  });
  if (entry.type !== "OBSERVATION") throw new Error("Expected an observation");
  return { recorder, entry };
}

// Negative fixtures live in separate stores. The source recorder is never edited,
// and the verifier needs only the original public device identity, not its key.
async function verifyCopy(
  recorder: Recorder,
  entries: readonly LedgerEntry[],
): Promise<VerificationReport> {
  const copy = new MemoryStore();
  await copy.saveDevice(recorder.device, null);
  for (const entry of entries) await copy.appendEntry(entry);
  return (await Recorder.open(copy)).verify();
}

describe("Diamond Witness evidence projection", () => {
  it("projects a complete verified chain without granting authority", () => {
    expect(projectWitnessVerification(base)).toEqual({
      standing: "verified",
      reason: "verified_chain",
      headHash: base.headHash,
      entryCount: 1,
      verifiedAt: base.verifiedAt,
      findingCodes: [],
    });
  });

  it("refuses empty evidence", () => {
    expect(
      projectWitnessVerification({
        ...base,
        entryCount: 0,
        headHash: null,
        signaturesChecked: 0,
      }),
    ).toMatchObject({ standing: "unverified", reason: "empty_chain" });
  });

  it("refuses missing signatures even when the summary claims no findings", () => {
    expect(projectWitnessVerification({ ...base, signaturesChecked: 0 })).toMatchObject({
      standing: "unverified",
      reason: "missing_signatures",
    });
  });

  it("preserves integrity findings", () => {
    expect(
      projectWitnessVerification({
        ...base,
        intact: false,
        findings: [brokenLink],
      }),
    ).toMatchObject({
      standing: "unverified",
      reason: "verification_findings",
      findingCodes: ["LINK_BROKEN"],
    });
  });

  it("refuses an intact-false report without findings", () => {
    expect(projectWitnessVerification({ ...base, intact: false })).toMatchObject({
      standing: "unverified",
      reason: "inconsistent_report",
    });
  });

  const inconsistentReports: {
    name: string;
    patch: Partial<VerificationReport>;
  }[] = [
    { name: "negative entry count", patch: { entryCount: -1 } },
    { name: "fractional entry count", patch: { entryCount: 1.5 } },
    {
      name: "unsafe entry count",
      patch: {
        entryCount: Number.MAX_SAFE_INTEGER + 1,
        signaturesChecked: Number.MAX_SAFE_INTEGER + 1,
      },
    },
    { name: "NaN entry count", patch: { entryCount: Number.NaN } },
    { name: "infinite entry count", patch: { entryCount: Infinity } },
    {
      name: "negative signature count",
      patch: { signaturesChecked: -1 },
    },
    {
      name: "fractional signature count",
      patch: { signaturesChecked: 0.5 },
    },
    {
      name: "unsafe signature count",
      patch: { signaturesChecked: Number.MAX_SAFE_INTEGER + 1 },
    },
    { name: "NaN signature count", patch: { signaturesChecked: Number.NaN } },
    { name: "infinite signature count", patch: { signaturesChecked: Infinity } },
    { name: "more signatures than entries", patch: { signaturesChecked: 2 } },
    {
      name: "a signature on an empty chain",
      patch: { entryCount: 0, headHash: null },
    },
    { name: "invalid verification timestamp", patch: { verifiedAt: "not-a-time" } },
    { name: "empty verification timestamp", patch: { verifiedAt: "" } },
    { name: "missing head on a nonempty chain", patch: { headHash: null } },
    { name: "empty head on a nonempty chain", patch: { headHash: "" } },
    {
      name: "a head on an empty chain",
      patch: { entryCount: 0, signaturesChecked: 0 },
    },
    {
      name: "an intact-true report with findings",
      patch: { findings: [brokenLink] },
    },
  ];

  it.each(inconsistentReports)("refuses $name", ({ patch }) => {
    expect(projectWitnessVerification({ ...base, ...patch })).toMatchObject({
      standing: "unverified",
      reason: "inconsistent_report",
    });
  });

  it("preserves a finding when its report contradicts the intact flag", () => {
    expect(projectWitnessVerification({ ...base, findings: [brokenLink] })).toMatchObject({
      standing: "unverified",
      reason: "inconsistent_report",
      findingCodes: ["LINK_BROKEN"],
    });
  });

  it("does not mutate a frozen verification report or its findings", () => {
    const report: VerificationReport = Object.freeze({
      ...base,
      intact: false,
      findings: Object.freeze([Object.freeze({ ...brokenLink })]),
    });
    const before = structuredClone(report);

    expect(projectWitnessVerification(report)).toMatchObject({
      standing: "unverified",
      findingCodes: ["LINK_BROKEN"],
    });
    expect(report).toEqual(before);
  });
});

describe("Witness verification through Diamond projection", () => {
  it("projects a real two-entry signed Recorder report without changing its ledger", async () => {
    const { recorder } = await seeded();
    const last = await recorder.recordObservation({
      subject: "Second observation",
      recordedAt: "2026-11-14T00:00:01.000Z",
    });
    const entriesBefore = structuredClone(await recorder.entries());
    const report = await recorder.verify();

    expect(report).toMatchObject({
      intact: true,
      entryCount: 2,
      signaturesChecked: 2,
      findings: [],
      headHash: last.entryHash,
    });
    expect(projectWitnessVerification(report)).toEqual({
      standing: "verified",
      reason: "verified_chain",
      headHash: last.entryHash,
      entryCount: 2,
      verifiedAt: report.verifiedAt,
      findingCodes: [],
    });
    expect(await recorder.entries()).toEqual(entriesBefore);
  });

  it("refuses an empty Recorder report even though its chain is intact", async () => {
    const recorder = await Recorder.open(new MemoryStore());
    const report = await recorder.verify();

    expect(report).toMatchObject({
      intact: true,
      entryCount: 0,
      headHash: null,
      signaturesChecked: 0,
    });
    expect(projectWitnessVerification(report)).toMatchObject({
      standing: "unverified",
      reason: "empty_chain",
    });
  });

  it("refuses an edited payload after real verification reports a hash mismatch", async () => {
    const { recorder, entry } = await seeded();
    const tampered: ObservationEntry = {
      ...entry,
      observation: { ...entry.observation, subject: present("Edited observation") },
    };
    const report = await verifyCopy(recorder, [tampered]);

    expect(report.signaturesChecked).toBe(1);
    expect(projectWitnessVerification(report)).toMatchObject({
      standing: "unverified",
      reason: "verification_findings",
      findingCodes: ["HASH_MISMATCH"],
    });
    expect((await recorder.verify()).intact).toBe(true);
  });

  it("refuses a missing middle entry while retaining both link and sequence findings", async () => {
    const { recorder, entry } = await seeded();
    await recorder.recordObservation({
      subject: "Middle observation",
      recordedAt: "2026-11-14T00:00:01.000Z",
    });
    const last = await recorder.recordObservation({
      subject: "Last observation",
      recordedAt: "2026-11-14T00:00:02.000Z",
    });
    const report = await verifyCopy(recorder, [entry, last]);

    expect(report).toMatchObject({ entryCount: 2, signaturesChecked: 2 });
    expect(projectWitnessVerification(report)).toMatchObject({
      standing: "unverified",
      reason: "verification_findings",
      findingCodes: expect.arrayContaining(["LINK_BROKEN", "SEQUENCE_BROKEN"]),
    });
    expect(await recorder.entries()).toHaveLength(3);
  });

  it("refuses an invalid device signature even when every signature was checked", async () => {
    const { recorder, entry } = await seeded();
    if (entry.signature.absent) throw new Error("Expected a signed fixture");
    const invalid: ObservationEntry = {
      ...entry,
      signature: present({
        ...entry.signature.value,
        value: "00".repeat(64),
      }),
    };
    const report = await verifyCopy(recorder, [invalid]);

    expect(report).toMatchObject({ entryCount: 1, signaturesChecked: 1 });
    expect(projectWitnessVerification(report)).toMatchObject({
      standing: "unverified",
      reason: "verification_findings",
      findingCodes: ["SIGNATURE_INVALID"],
    });
  });

  it("refuses a report when the signing device is unknown to the verifier", async () => {
    const { entry } = await seeded();
    const copy = new MemoryStore();
    await copy.appendEntry(entry);
    const verifier = await Recorder.open(copy);
    const report = await verifier.verify();

    expect(report.signaturesChecked).toBe(0);
    expect(projectWitnessVerification(report)).toMatchObject({
      standing: "unverified",
      reason: "verification_findings",
      findingCodes: ["UNKNOWN_DEVICE"],
    });
  });

  it("refuses an actual unsigned observation and preserves its typed finding", async () => {
    const { recorder } = await seeded();
    const storeWithoutKey = new MemoryStore();
    await storeWithoutKey.saveDevice(recorder.device, null);
    const unsignedRecorder = await Recorder.open(storeWithoutKey);
    await unsignedRecorder.recordObservation({ subject: "Signing key unavailable" });
    const report = await unsignedRecorder.verify();

    expect(report.signaturesChecked).toBe(0);
    expect(projectWitnessVerification(report)).toMatchObject({
      standing: "unverified",
      reason: "verification_findings",
      findingCodes: ["SIGNATURE_ABSENT"],
    });
  });
});
