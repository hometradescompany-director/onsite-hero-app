// Holon Genome — fingerprint. A 64-bit non-cryptographic digest over the
// existing Witness canonical JSON (key-order independent). It detects
// accidental divergence and careless forgery; it is not tamper-proof.

import { canonicalJson } from "@/witness/protocol/hash";
import { GENOME_SCHEMA } from "./types";

function fnv32(text: string, offset: number, prime: number): number {
  let h = offset >>> 0;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, prime) >>> 0;
  }
  // final avalanche so short inputs spread across all bits
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  return h >>> 0;
}

const hex8 = (n: number): string => n.toString(16).padStart(8, "0");

/**
 * Fingerprint of any value. For a genome snapshot the `headDigest` field is
 * left out, so a snapshot's own digest can be recomputed from the snapshot.
 */
export function canonicalGenomeDigest(value: unknown): string {
  let subject = value;
  if (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    (value as { schema?: unknown }).schema === GENOME_SCHEMA &&
    "headDigest" in value
  ) {
    const { headDigest: _omit, ...rest } = value as Record<string, unknown>;
    void _omit;
    subject = rest;
  }
  const text = canonicalJson(subject) ?? "undefined";
  return `hg1-${hex8(fnv32(text, 0x811c9dc5, 0x01000193))}${hex8(fnv32(text, 0x9747b28c, 0x01000197))}`;
}
