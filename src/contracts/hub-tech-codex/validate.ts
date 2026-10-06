/**
 * Pure validation of a submitted Codex document against hub-tech-codex/v1.
 * Shared by the browser (convenience preview) and the server (authoritative
 * re-check). Never throws; every problem is returned in plain words so a
 * refused document can be stored with its reasons.
 */
import { codexUnitSchema, parseDangerGate, UnknownSourceKindError, HUB_TECH_CODEX_CONTRACT, type CodexUnit } from "./v1";

export type CodexValidationResult =
  | { ok: true; unit: CodexUnit; reasons: [] }
  | { ok: false; unit: null; reasons: string[] };

export function validateCodexDocumentBody(input: unknown): CodexValidationResult {
  if (input === null || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, unit: null, reasons: ["Document must be a single JSON object (one Codex unit)."] };
  }
  const record = input as Record<string, unknown>;
  const reasons: string[] = [];
  if (record["grants_authority"] !== false) {
    reasons.push("grants_authority must be exactly false — the Codex never grants authority.");
  }
  if (record["danger_gate"] !== undefined) {
    try {
      parseDangerGate(record["danger_gate"]);
    } catch (error) {
      if (error instanceof UnknownSourceKindError) reasons.push(error.message);
    }
  }
  const parsed = codexUnitSchema.safeParse(input);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const path = issue.path.length ? issue.path.join(".") : "document";
      const message = `${path}: ${issue.message}`;
      if (!reasons.includes(message)) reasons.push(message);
    }
  }
  if (parsed.success && reasons.length === 0) return { ok: true, unit: parsed.data, reasons: [] };
  return { ok: false, unit: null, reasons: reasons.length ? reasons : ["Document is malformed."] };
}

/** Stable key-sorted JSON so identical documents hash identically. */
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (value && typeof value === "object") {
    const entries = Object.keys(value as object)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canonicalJson((value as Record<string, unknown>)[k])}`);
    return `{${entries.join(",")}}`;
  }
  return JSON.stringify(value);
}

export async function contentHash(value: unknown): Promise<string> {
  const bytes = new TextEncoder().encode(canonicalJson(value));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export const CODEX_DOCUMENT_TEMPLATE = {
  contract: HUB_TECH_CODEX_CONTRACT,
  unit_id: "codex.example-term-001",
  kind: "vocabulary_term",
  subject_refs: ["event.example-subject"],
  definition: "Describe the term here. Plain words, no personal information.",
  provenance: {
    origin_system: "atlas-codex-console",
    captured_at: "2026-10-06T00:00:00Z",
    attributed_by: "identity.steward-01",
    channel: "manual-submission",
  },
  danger_gate: {
    source_kind: "human_declaration",
    trust_tier: "attested",
    refuse: { conditions: ["payload carries PII"], action: "refuse_and_record" },
  },
  grants_authority: false,
};
