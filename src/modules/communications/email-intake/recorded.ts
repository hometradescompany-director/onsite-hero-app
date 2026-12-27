// Recorded engineering reports — the browser-safe shape and its strict parser.
// A stored row that does not match the expected facts is dropped, never guessed at.
import type { EngineeringSignal } from "./policy";

export const RECORDED_PAGE = 50;
export const RECORDED_REPORTS_KEY = ["email-intake", "recorded-reports"] as const;

export interface RecordedReport {
  id: string;
  kind: EngineeringSignal["kind"];
  repository: string | null;
  reference: number | null;
  outcome: EngineeringSignal["outcome"];
  /** When the email says it happened; the sender line can be forged, so this is unverified. */
  occurredAt: string | null;
  recordedAt: string | null;
}

const KINDS = new Set(["ci", "dependabot", "github"]);
const OUTCOMES = new Set(["failed", "cancelled", "succeeded"]);
const REPOSITORY = /^[A-Za-z0-9_.-]{1,100}\/[A-Za-z0-9_.-]{1,100}$/;
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const text = (v: unknown) => (typeof v === "string" && v ? v : null);

export function toRecordedReport(row: unknown): RecordedReport | null {
  if (!isObject(row)) return null;
  const id = text(row["id"]);
  const p = row["payload"];
  if (!id || !isObject(p)) return null;
  const kind = p["kind"];
  if (typeof kind !== "string" || !KINDS.has(kind)) return null;
  const repository = p["repository"] ?? null;
  if (repository !== null && (typeof repository !== "string" || !REPOSITORY.test(repository))) return null;
  const reference = p["reference"] ?? null;
  if (reference !== null && (typeof reference !== "number" || !Number.isSafeInteger(reference) || reference < 1)) return null;
  const outcome = p["outcome"] ?? null;
  if (outcome !== null && (typeof outcome !== "string" || !OUTCOMES.has(outcome))) return null;
  return {
    id,
    kind: kind as RecordedReport["kind"],
    repository,
    reference,
    outcome: outcome as RecordedReport["outcome"],
    occurredAt: text(row["occurred_at"]),
    recordedAt: text(row["created_at"]),
  };
}

export type RecordedResult =
  | { ok: false; title: string }
  | { ok: true; reports: RecordedReport[]; total: number; unreadable: number; nextOffset: number | null };
