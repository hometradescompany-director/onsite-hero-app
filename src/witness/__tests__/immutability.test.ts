import { describe, expect, it } from "vitest";
import { Recorder } from "../sdk";
import { MemoryStore } from "../storage/memory-store";
import { captureOriginal, deriveFromOriginal, refuseOriginalMutation, verifyOriginalBytes } from "../core/artifact";
import { isAbsent } from "../protocol/absence";

const bytes = (s: string) => new TextEncoder().encode(s);

const capture = () =>
  captureOriginal({
    kind: "photo",
    mimeType: "image/jpeg",
    bytes: bytes("raw"),
    capturedAt: "2026-08-26T01:00:00.000Z",
    capturedBy: "wdev_test",
  });

describe("Witness immutability of originals", () => {
  it("hashes bytes at capture and detects any later byte change", async () => {
    const original = await capture();
    expect(await verifyOriginalBytes(original, bytes("raw"))).toBe(true);
    expect(await verifyOriginalBytes(original, bytes("rew"))).toBe(false);
  });

  it("refuses in-place mutation of an original", async () => {
    expect(() => refuseOriginalMutation("wart_1")).toThrow(/ORIGINAL_IMMUTABLE/);
  });

  it("refuses to store bytes twice under the same original id", async () => {
    const store = new MemoryStore();
    await store.putBlob({ artifactId: "wart_1", mimeType: "image/jpeg", bytes: bytes("a") });
    await expect(store.putBlob({ artifactId: "wart_1", mimeType: "image/jpeg", bytes: bytes("b") })).rejects.toThrow(
      /ORIGINAL_IMMUTABLE/,
    );
  });

  it("provenances a derivative separately and points it at the original", async () => {
    const original = await capture();
    const derivative = await deriveFromOriginal({
      parent: original,
      transform: "face-blur",
      transformParameters: { radius: 12 },
      producedBy: "wdev_test",
      producedAt: "2026-08-26T01:10:00.000Z",
      mimeType: "image/jpeg",
      bytes: bytes("blurred"),
    });
    expect(derivative.parentArtifactId).toBe(original.artifactId);
    expect(derivative.relation).toBe("DERIVED_FROM_ORIGINAL");
    expect(derivative.immutable).toBe(false);
    expect(isAbsent(derivative.contentHash)).toBe(false);
  });

  it("types the absence of a derivative that was never produced", async () => {
    const original = await capture();
    const derivative = await deriveFromOriginal({
      parent: original,
      transform: "transcribe",
      producedBy: "wdev_test",
      producedAt: "2026-08-26T01:10:00.000Z",
      mimeType: "text/plain",
      unproducedReason: { type: "NEVER_EXISTED", reason: "Transcription was queued but the device stayed offline." },
    });
    expect(isAbsent(derivative.contentHash)).toBe(true);
  });

  it("discards derivative bytes while preserving the record, and refuses originals", async () => {
    const recorder = await Recorder.open(new MemoryStore());
    const original = await recorder.capture({
      kind: "photo",
      mimeType: "image/jpeg",
      bytes: bytes("raw"),
      capturedAt: "2026-08-26T01:00:00.000Z",
    });
    const entry = await recorder.recordObservation({ subject: "Meter box", artifacts: [original] });
    expect(entry.type).toBe("OBSERVATION");

    const derivativeEntry = await recorder.recordDerivative({
      parent: original,
      transform: "thumbnail",
      mimeType: "image/jpeg",
      bytes: bytes("thumb"),
    });
    const derivativeId = derivativeEntry.type === "DERIVATIVE" ? derivativeEntry.derivative.derivativeId : "";
    await recorder.discardDerivativeBytes(derivativeId, "Redacted copy no longer required after report issue.");

    await expect(recorder.discardDerivativeBytes(original.artifactId, "nope")).rejects.toThrow(/ORIGINAL_IMMUTABLE/);
    expect(await recorder.store.getBlob(derivativeId)).toBeNull();
    const check = await recorder.verifyArtifactBytes(original);
    expect(check.absent === false && check.value).toBe(true);
    expect((await recorder.verify()).intact).toBe(true);
  });

  it("reports missing bytes as a typed absence, not false", async () => {
    const recorder = await Recorder.open(new MemoryStore());
    const original = await capture();
    const check = await recorder.verifyArtifactBytes(original);
    expect(check.absent).toBe(true);
    if (check.absent) expect(check.type).toBe("NOT_LOCATED");
  });
});
