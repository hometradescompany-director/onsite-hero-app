// Atlas provenance intake — offline Markdown custody manifest.
//
// This accepts bytes supplied by an explicitly authorised caller. It performs no
// network or storage I/O; custody copying remains a separate, gated operation.

import { digestBytes } from "@/witness/protocol/hash";

export const MARKDOWN_CUSTODY_MANIFEST_KIND = "AtlasMarkdownCustodyManifest/v1" as const;

export type MarkdownSourceProvider = "github" | "google_drive";
export type MarkdownEvidenceLevel = "source_bytes" | "source_metadata";

export interface MarkdownSourceIdentity {
  provider: MarkdownSourceProvider;
  /** Opaque repository or Drive-account reference; never an account name/email. */
  containerRef: string;
  path: string;
  /** Immutable Git commit/blob revision or Drive version reference. */
  versionRef: string;
  /** Drive-native Google Docs are not raw Markdown and must not be passed here. */
  mimeType: string;
}

export interface MarkdownSourceTimes {
  authoredAt: string | null;
  modifiedAt: string | null;
  /** Source-provided capture time, never inferred from import time. */
  capturedAt: string | null;
  /** When this offline manifest was made from the supplied bytes. */
  importedAt: string;
}

export interface MarkdownAuthorisation {
  /** Caller must affirm a bounded source authorisation before bytes are accepted. */
  explicitlyAuthorised: true;
  authorisationRef: string;
  authorisedAt: string;
}

export interface MarkdownManifestInput {
  source: MarkdownSourceIdentity;
  times: MarkdownSourceTimes;
  authorisation: MarkdownAuthorisation;
  /** Exact raw bytes fetched by the caller; copied unchanged into the manifest. */
  originalBytes: Uint8Array;
}

export interface MarkdownCustodyManifest {
  kind: typeof MARKDOWN_CUSTODY_MANIFEST_KIND;
  mode: "dry_run";
  source: MarkdownSourceIdentity;
  times: MarkdownSourceTimes;
  authorisation: MarkdownAuthorisation;
  originalBytes: Uint8Array;
  sourceSha256: string;
  byteLength: number;
  evidenceLevel: MarkdownEvidenceLevel;
  /** A non-empty heading when present; no content claims are derived. */
  heading: string | null;
  custodyObjectPath: null;
  custodyState: "not_copied";
}

const GOOGLE_NATIVE_MIME = "application/vnd.google-apps.";
const MARKDOWN_MIME_TYPES = new Set(["text/markdown", "text/x-markdown", "text/plain"]);
const MARKDOWN_SOURCE_PROVIDERS = new Set<MarkdownSourceProvider>(["github", "google_drive"]);

function requireValue(value: unknown, field: string): asserts value is string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`${field} is required`);
  }
}

function requireOptionalTime(value: unknown, field: string): void {
  if (value !== null && (typeof value !== "string" || !Number.isFinite(Date.parse(value)))) {
    throw new Error(`${field} must be ISO-8601 or null`);
  }
}

function requireTime(value: unknown, field: string): void {
  if (typeof value !== "string" || !Number.isFinite(Date.parse(value))) {
    throw new Error(`${field} must be ISO-8601`);
  }
}

function isMarkdownSource(source: MarkdownSourceIdentity): boolean {
  return (
    MARKDOWN_MIME_TYPES.has(source.mimeType) || /\.(md|markdown|mdown|mkdn)$/i.test(source.path)
  );
}

function headingFrom(bytes: Uint8Array): string | null {
  const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  const match = text.match(/^#{1,6}\s+(.+?)\s*#?\s*$/m);
  return match?.[1] ?? null;
}

/** Creates a dry-run custody manifest only; it never writes or promotes content. */
export async function parseMarkdownCustodyManifest(
  input: MarkdownManifestInput,
): Promise<MarkdownCustodyManifest> {
  if (input.authorisation.explicitlyAuthorised !== true) {
    throw new Error("Markdown source must be explicitly authorised");
  }
  for (const [value, field] of [
    [input.source.containerRef, "source.containerRef"],
    [input.source.path, "source.path"],
    [input.source.versionRef, "source.versionRef"],
    [input.source.mimeType, "source.mimeType"],
    [input.authorisation.authorisationRef, "authorisation.authorisationRef"],
  ] as const)
    requireValue(value, field);
  if (!MARKDOWN_SOURCE_PROVIDERS.has(input.source.provider)) {
    throw new Error("source.provider must be github or google_drive");
  }
  if (input.source.mimeType.startsWith(GOOGLE_NATIVE_MIME)) {
    throw new Error("Drive-native Google Docs are not raw Markdown sources");
  }
  if (!isMarkdownSource(input.source)) throw new Error("source must be a Markdown document");
  for (const [value, field] of [
    [input.times.authoredAt, "times.authoredAt"],
    [input.times.modifiedAt, "times.modifiedAt"],
    [input.times.capturedAt, "times.capturedAt"],
  ] as const)
    requireOptionalTime(value, field);
  requireTime(input.times.importedAt, "times.importedAt");
  requireTime(input.authorisation.authorisedAt, "authorisation.authorisedAt");
  if (!(input.originalBytes instanceof Uint8Array)) {
    throw new Error("originalBytes must be a Uint8Array");
  }

  const originalBytes = input.originalBytes.slice();
  return {
    kind: MARKDOWN_CUSTODY_MANIFEST_KIND,
    mode: "dry_run",
    source: { ...input.source },
    times: { ...input.times },
    authorisation: { ...input.authorisation },
    originalBytes,
    sourceSha256: await digestBytes(originalBytes),
    byteLength: originalBytes.byteLength,
    evidenceLevel: "source_bytes",
    heading: headingFrom(originalBytes),
    custodyObjectPath: null,
    custodyState: "not_copied",
  };
}
