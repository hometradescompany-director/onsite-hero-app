/**
 * AtlasSnapshotAdapter/v1 — read-only bounded projection contract.
 *
 * Ownership: Atlas owns the federation topology this snapshot projects. A
 * snapshot is a DERIVATIVE. It confers no authority, carries no raw handles,
 * and cannot be written back. Founder's Compass (Lovable project 2429f7fa) is
 * the intended first consumer; no consumer has been observed yet, so the edge
 * is recorded as host-side `implemented`, not `tested`.
 *
 * Invariants:
 *  - declared scopes only; an undeclared scope fails closed
 *  - no PII, no tenant payloads, no secrets, no tokens, no raw DB ids
 *  - typed absence is preserved rather than flattened to null
 *  - deterministic content hash so a consumer can detect drift
 *  - snapshots expire; a stale snapshot is not silently trusted
 */

export const ATLAS_SNAPSHOT_CONTRACT = "AtlasSnapshotAdapter/v1" as const;

/** Every scope a v1 snapshot may ever contain. Anything else fails closed. */
export const SNAPSHOT_SCOPES = [
  "federation.topology",
  "federation.edge_health",
  "federation.open_uncertainty",
] as const;

export type SnapshotScope = (typeof SNAPSHOT_SCOPES)[number];

export const DEFAULT_SNAPSHOT_TTL_SECONDS = 3600;

export type AbsenceKind =
  | "never-existed"
  | "not-yet-declared"
  | "cannot-locate"
  | "deliberately-withheld";

export type SnapshotValue<T> = { kind: "known"; value: T } | { kind: "absent"; reason: AbsenceKind; note?: string };

export interface SnapshotTopologyEntry {
  readonly softwareId: string;
  readonly classification: string;
  readonly embodimentState: string;
  readonly canonicalTruthOwner: string;
  readonly grantsAuthority: false;
}

export interface SnapshotEdgeHealthEntry {
  readonly softwareId: string;
  readonly atlasMountState: string;
  readonly standaloneState: string;
}

export interface SnapshotUncertaintyEntry {
  readonly softwareId: string;
  readonly statements: readonly string[];
}

export interface AtlasSnapshot {
  readonly contract: typeof ATLAS_SNAPSHOT_CONTRACT;
  readonly generatedAt: string;
  readonly expiresAt: string;
  /** Scopes actually granted AND produced. */
  readonly scopes: readonly SnapshotScope[];
  readonly sections: {
    readonly topology?: readonly SnapshotTopologyEntry[];
    readonly edgeHealth?: readonly SnapshotEdgeHealthEntry[];
    readonly openUncertainty?: readonly SnapshotUncertaintyEntry[];
  };
  readonly provenance: {
    readonly truthOwner: "atlas";
    readonly sourcePath: string;
    readonly derivative: true;
  };
  /** Deterministic over contract + scopes + sections. Excludes timestamps. */
  readonly contentHash: string;
  readonly grantsAuthority: false;
}

export type SnapshotResult =
  | { ok: true; snapshot: AtlasSnapshot }
  | { ok: false; error: "undeclared-scope"; scope: string }
  | { ok: false; error: "no-scopes" };

export function isSnapshotScope(value: string): value is SnapshotScope {
  return (SNAPSHOT_SCOPES as readonly string[]).includes(value);
}

/** Stable stringify: object keys sorted, so hashing is order-independent. */
export function canonicalize(input: unknown): string {
  if (input === null || typeof input !== "object") return JSON.stringify(input) ?? "null";
  if (Array.isArray(input)) return `[${input.map(canonicalize).join(",")}]`;
  const entries = Object.entries(input as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalize(v)}`).join(",")}}`;
}

/** FNV-1a 32-bit, hex. Dependency-free and deterministic across runtimes. */
export function fnv1a(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

export function snapshotIsExpired(snapshot: AtlasSnapshot, now: Date = new Date()): boolean {
  return now.getTime() >= Date.parse(snapshot.expiresAt);
}

/** A consumer must be able to detect tampering/drift without trusting the sender. */
export function verifySnapshotHash(snapshot: AtlasSnapshot): boolean {
  return (
    snapshot.contentHash ===
    fnv1a(canonicalize({ contract: snapshot.contract, scopes: snapshot.scopes, sections: snapshot.sections }))
  );
}
