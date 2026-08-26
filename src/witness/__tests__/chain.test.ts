import { describe, expect, it } from "vitest";
import { Recorder } from "../sdk";
import { MemoryStore } from "../storage/memory-store";
import { verifyChain } from "../core/chain";
import { absent } from "../protocol/absence";
import type { LedgerEntry, ObservationEntry } from "../protocol/types";

const bytes = (s: string) => new TextEncoder().encode(s);

async function seeded() {
  const recorder = await Recorder.open(new MemoryStore(), "field-unit-1");
  const photo = await recorder.capture({
    kind: "photo",
    mimeType: "image/jpeg",
    bytes: bytes("original-photo-bytes"),
    capturedAt: "2026-08-26T01:00:00.000Z",
  });
  await recorder.recordObservation({ subject: "Roof cavity", artifacts: [photo], recordedAt: "2026-08-26T01:00:01.000Z" });
  return { recorder, photo };
}

describe("Witness chain", () => {
  it("signs entries with a device identity and verifies intact", async () => {
    const { recorder } = await seeded();
    const report = await recorder.verify();
    expect(report.intact).toBe(true);
    expect(report.signaturesChecked).toBe(1);
    expect(report.headHash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("detects edited entry contents", async () => {
    const { recorder } = await seeded();
    const entries = [...(await recorder.entries())] as LedgerEntry[];
    const tampered = { ...(entries[0] as ObservationEntry) };
    tampered.observation = { ...tampered.observation, subject: { absent: false, value: "Kitchen" } };
    const report = await verifyChain([tampered], { devices: [recorder.device] });
    expect(report.intact).toBe(false);
    expect(report.findings.map((f) => f.code)).toContain("HASH_MISMATCH");
  });

  it("detects a removed entry via the broken link", async () => {
    const { recorder, photo } = await seeded();
    await recorder.recordDerivative({ parent: photo, transform: "redact", mimeType: "image/jpeg", bytes: bytes("redacted") });
    await recorder.recordObservation({ subject: "Second pass" });
    const entries = await recorder.entries();
    const report = await verifyChain([entries[0]!, entries[2]!], { devices: [recorder.device] });
    expect(report.intact).toBe(false);
    expect(report.findings.map((f) => f.code)).toEqual(expect.arrayContaining(["LINK_BROKEN", "SEQUENCE_BROKEN"]));
  });

  it("reports unknown devices rather than trusting them", async () => {
    const { recorder } = await seeded();
    const report = await verifyChain(await recorder.entries(), { devices: [] });
    expect(report.findings.map((f) => f.code)).toContain("UNKNOWN_DEVICE");
  });

  it("refuses to record an empty capture", async () => {
    const recorder = await Recorder.open(new MemoryStore());
    await expect(
      recorder.capture({ kind: "audio", mimeType: "audio/webm", bytes: new Uint8Array(), capturedAt: "2026-08-26T01:00:00.000Z" }),
    ).rejects.toThrow(/INVALID_ARTIFACT/);
  });

  it("exports a bundle carrying verification and an artifact manifest, with no private key", async () => {
    const { recorder } = await seeded();
    const bundle = await recorder.exportBundle("2026-08-26T02:00:00.000Z");
    expect(bundle.verification.intact).toBe(true);
    expect(bundle.artifacts).toHaveLength(1);
    expect(JSON.stringify(bundle)).not.toContain('"d":');
  });

  it("declares a typed absence when expected media is missing", async () => {
    const recorder = await Recorder.open(new MemoryStore());
    const entry = await recorder.declareAbsence({
      targetKind: "original",
      targetId: "wart_missing",
      absence: absent("CORRUPTED", "Audio file failed to finalise when the app was killed mid-capture.", "2026-08-26T01:05:00.000Z"),
    });
    expect(entry.type).toBe("ABSENCE_DECLARATION");
    expect((await recorder.verify()).intact).toBe(true);
  });
});
