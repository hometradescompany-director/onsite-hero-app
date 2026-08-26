/** Witness — fail-closed structural validation. An entry that cannot be proven well-formed is rejected. */

import { isAbsenceType, type Known } from "./absence";
import { WitnessError, type WitnessErrorDetail } from "./errors";
import { isDigest } from "./hash";
import { ARTIFACT_KINDS, ENTRY_TYPES, type LedgerEntry, type OriginalArtifact } from "./types";
import { isSupportedProtocolVersion } from "./version";

function isObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function isIsoTime(value: unknown): value is string {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

export function validateKnown<T>(
  value: unknown,
  field: string,
  check: (inner: unknown) => boolean,
  details: WitnessErrorDetail[],
): value is Known<T> {
  if (!isObject(value)) {
    details.push({ field, message: "must be a typed presence or absence, never null" });
    return false;
  }
  if (value.absent === true) {
    if (!isAbsenceType(value.type)) details.push({ field, message: "absence must name a known absence type" });
    if (typeof value.reason !== "string" || !value.reason.trim())
      details.push({ field, message: "absence must state a reason" });
    if (!isIsoTime(value.observedAt)) details.push({ field, message: "absence must record when it was observed" });
    return true;
  }
  if (value.absent !== false) {
    details.push({ field, message: "must declare absent: true or absent: false" });
    return false;
  }
  if (!check(value.value)) details.push({ field, message: "present value failed its type check" });
  return true;
}

export function validateOriginalArtifact(value: unknown, path: string, details: WitnessErrorDetail[]): void {
  if (!isObject(value)) {
    details.push({ field: path, message: "artifact must be an object" });
    return;
  }
  if (typeof value.artifactId !== "string" || !value.artifactId)
    details.push({ field: `${path}.artifactId`, message: "required" });
  if (!(ARTIFACT_KINDS as readonly string[]).includes(String(value.kind)))
    details.push({ field: `${path}.kind`, message: "unknown artifact kind" });
  if (typeof value.mimeType !== "string" || !value.mimeType.includes("/"))
    details.push({ field: `${path}.mimeType`, message: "required" });
  if (typeof value.byteLength !== "number" || value.byteLength <= 0)
    details.push({ field: `${path}.byteLength`, message: "must be a positive byte count" });
  if (!isDigest(value.contentHash))
    details.push({ field: `${path}.contentHash`, message: "must be a hex SHA-256 digest" });
  if (!isIsoTime(value.capturedAt)) details.push({ field: `${path}.capturedAt`, message: "required" });
  if (value.immutable !== true)
    details.push({ field: `${path}.immutable`, message: "an original is immutable by definition" });
  validateKnown(value.location, `${path}.location`, isObject, details);
  validateKnown(value.durationSeconds, `${path}.durationSeconds`, (v) => typeof v === "number", details);
  validateKnown(value.pixelSize, `${path}.pixelSize`, isObject, details);
}

export function validateEntry(value: unknown): asserts value is LedgerEntry {
  const details: WitnessErrorDetail[] = [];
  if (!isObject(value)) throw new WitnessError("INVALID_ENTRY", "Entry must be an object");
  if (!isSupportedProtocolVersion(value.protocolVersion))
    throw new WitnessError("UNSUPPORTED_PROTOCOL_VERSION", `Unknown protocol version: ${String(value.protocolVersion)}`);
  if (!(ENTRY_TYPES as readonly string[]).includes(String(value.type)))
    details.push({ field: "type", message: "unknown entry type" });
  if (typeof value.entryId !== "string" || !value.entryId) details.push({ field: "entryId", message: "required" });
  if (typeof value.sequence !== "number" || value.sequence < 0 || !Number.isInteger(value.sequence))
    details.push({ field: "sequence", message: "must be a non-negative integer" });
  if (value.previousEntryHash !== null && !isDigest(value.previousEntryHash))
    details.push({ field: "previousEntryHash", message: "must be null or a hex SHA-256 digest" });
  if (!isIsoTime(value.recordedAt)) details.push({ field: "recordedAt", message: "required" });
  if (typeof value.deviceId !== "string" || !value.deviceId) details.push({ field: "deviceId", message: "required" });
  if (!isDigest(value.entryHash)) details.push({ field: "entryHash", message: "must be a hex SHA-256 digest" });
  validateKnown(value.signature, "signature", isObject, details);

  if (value.type === "OBSERVATION") {
    const body = value.observation;
    if (!isObject(body)) details.push({ field: "observation", message: "required" });
    else {
      validateKnown(body.subject, "observation.subject", (v) => typeof v === "string", details);
      validateKnown(body.note, "observation.note", (v) => typeof v === "string", details);
      validateKnown(body.location, "observation.location", isObject, details);
      if (!Array.isArray(body.artifacts)) details.push({ field: "observation.artifacts", message: "must be an array" });
      else body.artifacts.forEach((a, i) => validateOriginalArtifact(a, `observation.artifacts[${i}]`, details));
    }
  }

  if (value.type === "DERIVATIVE") {
    const d = value.derivative;
    if (!isObject(d)) details.push({ field: "derivative", message: "required" });
    else {
      if (typeof d.parentArtifactId !== "string" || !d.parentArtifactId)
        details.push({ field: "derivative.parentArtifactId", message: "a derivative must name its parent original" });
      if (d.relation !== "DERIVED_FROM_ORIGINAL")
        details.push({ field: "derivative.relation", message: "a derivative may only descend from an original" });
      if (typeof d.transform !== "string" || !d.transform)
        details.push({ field: "derivative.transform", message: "required" });
      if (d.immutable !== false)
        details.push({ field: "derivative.immutable", message: "a derivative must not claim originality" });
      validateKnown(d.contentHash, "derivative.contentHash", isDigest, details);
    }
  }

  if (value.type === "ABSENCE_DECLARATION") {
    if (!isObject(value.absence) || value.absence.absent !== true)
      details.push({ field: "absence", message: "must carry a typed absence" });
    if (typeof value.targetId !== "string" || !value.targetId)
      details.push({ field: "targetId", message: "required" });
  }

  if (details.length) throw new WitnessError("INVALID_ENTRY", "Entry failed validation", details);
}

export function isValidEntry(value: unknown): value is LedgerEntry {
  try {
    validateEntry(value);
    return true;
  } catch {
    return false;
  }
}

export type { OriginalArtifact };
