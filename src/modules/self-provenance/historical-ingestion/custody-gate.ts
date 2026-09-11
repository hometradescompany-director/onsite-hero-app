// Custody gate — nothing reaches interpretation without verified custody.
//
// Part One produces the manifest; Part Two refuses to look at anything that
// manifest does not vouch for. This is the single chokepoint.

import type { CustodyEntry } from "@/modules/provenance-intake/types";
import type { CustodySourceRef } from "./types";

export type CustodyVerdict =
  | { verified: true; ref: CustodySourceRef }
  | { verified: false; reason: string };

/**
 * Verified means: the bytes were actually taken into custody AND both hashes
 * exist and agree. Anything else — including "the workspace connector can
 * read the file" — is unverified.
 */
export function verifyCustodyEntry(entry: CustodyEntry): CustodyVerdict {
  if (entry.status !== "copied" && entry.status !== "already_present") {
    return { verified: false, reason: `custody status is '${entry.status}'` };
  }
  if (entry.status === "already_present" && !entry.copiedAt) {
    // "already present" is a claim about the custody store. Without a recorded
    // observation it is an assumption, and a dry run may not make it.
    return {
      verified: false,
      reason: "custody status is 'already_present' but no observation time is recorded; presence was assumed, not observed",
    };
  }
  if (!entry.hashMatch) return { verified: false, reason: "hashMatch is false" };
  if (!entry.sourceSha256 || !entry.custodySha256) {
    return { verified: false, reason: "a custody hash is missing" };
  }
  if (entry.sourceSha256 !== entry.custodySha256) {
    return { verified: false, reason: "source and custody hashes differ" };
  }
  if (!entry.custodyObjectPath) {
    return { verified: false, reason: "custody object path is missing" };
  }
  return {
    verified: true,
    ref: {
      sourceProvider: entry.sourceProvider,
      sourceFileId: entry.sourceFileId,
      originalName: entry.originalName,
      custodyObjectPath: entry.custodyObjectPath,
      sourceSha256: entry.sourceSha256,
      custodySha256: entry.custodySha256,
    },
  };
}

export function verifiedCustodyEntries(entries: CustodyEntry[]): CustodyEntry[] {
  return entries.filter((e) => verifyCustodyEntry(e).verified);
}
