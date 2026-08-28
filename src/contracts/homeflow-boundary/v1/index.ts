/**
 * homeflow-boundary/v1 — the consumer-side compatibility path.
 *
 * HomeFlow vendored its own hand-authored boundary shapes before Atlas
 * published `atlas-knowledge/v1` and `atlas-event/v1`. Where those vendored
 * shapes differ, the difference is consumer-side contract drift. This adapter
 * reconciles the consumer up to the current Atlas contracts. It never mutates
 * an Atlas v1 contract and never relaxes an Atlas rule.
 *
 * Properties this file must keep:
 *  - Pure and dependency-free apart from the published Atlas contracts, so
 *    HomeFlow can copy it verbatim and compile against the same shapes.
 *  - Renames only. It never invents an identity, a timestamp, a claim or a
 *    review state, and never removes or rewrites a forbidden field to make a
 *    privacy refusal go away — refusal stays Atlas's job.
 *  - Every translation it applies is reported, so drift stays visible rather
 *    than being silently absorbed.
 *  - Versioned. A breaking consumer change becomes homeflow-boundary/v2; it
 *    never becomes a change to an Atlas v1 contract.
 */

import {
  ATLAS_KNOWLEDGE_CONTRACT,
  EXPOSED_REVIEW_STATES,
  KnowledgeContractError,
  parseKnowledgeRequest,
  type ExposedReviewState,
  type KnowledgeRequest,
  type KnowledgeResponse,
} from "@/contracts/atlas-knowledge/v1";
import {
  EVENT_INGEST_CONTRACT,
  parseEventIngest,
  type EventIngestRequest,
} from "@/modules/gateway/lib/event-ingest";

export const HOMEFLOW_BOUNDARY_VERSION = "homeflow-boundary/v1" as const;
export type HomeflowBoundaryVersion = typeof HOMEFLOW_BOUNDARY_VERSION;

/** One rename the compatibility path had to apply. Visible, never silent. */
export interface DriftNote {
  from: string;
  to: string;
  note: string;
}

export interface Adapted<T> {
  boundary: HomeflowBoundaryVersion;
  request: T;
  drift: DriftNote[];
}

type Bag = Record<string, unknown>;

function bag(input: unknown, what: string): Bag {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new KnowledgeContractError(`${what} must be a JSON object`, 400);
  }
  return { ...(input as Bag) };
}

/** Move `from` onto `to` when `to` is absent. Returns a note when it acted. */
function rename(target: Bag, from: string, to: string, note: string): DriftNote | null {
  if (target[from] === undefined) return null;
  if (target[to] !== undefined) {
    delete target[from];
    return { from, to, note: `${note} (ignored: ${to} already supplied)` };
  }
  target[to] = target[from];
  delete target[from];
  return { from, to, note };
}

/** Historical HomeFlow knowledge-query field names → current Atlas names. */
const KNOWLEDGE_QUERY_ALIASES: Array<[string, string, string]> = [
  ["entity", "spatial_entity", "HomeFlow named the queried shape `entity`"],
  ["space", "spatial_entity", "HomeFlow named the queried shape `space`"],
  ["room", "spatial_entity", "HomeFlow named the queried shape `room`"],
  ["facing", "orientation", "HomeFlow named orientation `facing`"],
  ["context", "environment", "HomeFlow named environment `context`"],
  ["goal", "intended_outcome", "HomeFlow named intent `goal`"],
];

const KNOWLEDGE_QUERY_FIELDS = [
  "spatial_entity",
  "orientation",
  "environment",
  "intended_outcome",
];

const KNOWLEDGE_ROOT_ALIASES: Array<[string, string, string]> = [
  ["min_state", "min_review_state", "HomeFlow abbreviated the review-state floor"],
  ["schools", "traditions", "HomeFlow named traditions `schools`"],
  ["ref", "subject_ref", "HomeFlow abbreviated the pseudonymous subject reference"],
];

/**
 * Adapt a vendored HomeFlow knowledge request to `atlas-knowledge/v1`.
 * Validation stays with the Atlas parser, so privacy refusals are unchanged.
 */
export function adaptKnowledgeRequest(input: unknown): Adapted<KnowledgeRequest> {
  const raw = bag(input, "knowledge request");
  const drift: DriftNote[] = [];

  for (const [from, to, note] of KNOWLEDGE_ROOT_ALIASES) {
    const applied = rename(raw, from, to, note);
    if (applied) drift.push(applied);
  }

  const hasNestedQuery = raw["query"] !== undefined;
  const flatKeys = [
    ...KNOWLEDGE_QUERY_FIELDS,
    ...KNOWLEDGE_QUERY_ALIASES.map(([from]) => from),
  ].filter((k) => raw[k] !== undefined);

  const query: Bag = hasNestedQuery ? bag(raw["query"], "knowledge request query") : {};

  if (!hasNestedQuery && flatKeys.length > 0) {
    // Oldest HomeFlow shape sent the query fields flat on the request root.
    for (const key of flatKeys) {
      query[key] = raw[key];
      delete raw[key];
    }
    drift.push({
      from: "<root>",
      to: "query",
      note: "HomeFlow sent query fields flat on the request root",
    });
  }

  for (const [from, to, note] of KNOWLEDGE_QUERY_ALIASES) {
    const applied = rename(query, from, to, note);
    if (applied) {
      drift.push({ from: `query.${applied.from}`, to: `query.${applied.to}`, note: applied.note });
    }
  }

  if (hasNestedQuery || flatKeys.length > 0) raw["query"] = query;

  if (raw["contract"] === undefined) {
    raw["contract"] = ATLAS_KNOWLEDGE_CONTRACT;
    drift.push({
      from: "<absent>",
      to: "contract",
      note: `HomeFlow omitted the contract token; defaulted to ${ATLAS_KNOWLEDGE_CONTRACT}`,
    });
  }

  return { boundary: HOMEFLOW_BOUNDARY_VERSION, request: parseKnowledgeRequest(raw), drift };
}

const EVENT_ALIASES: Array<[string, string, string]> = [
  ["id", "event_id", "HomeFlow named the idempotency key `id`"],
  ["uuid", "event_id", "HomeFlow named the idempotency key `uuid`"],
  ["event_name", "name", "HomeFlow named the event `event_name`"],
  ["type", "name", "HomeFlow named the event `type`"],
  ["timestamp", "occurred_at", "HomeFlow named occurrence time `timestamp`"],
  ["occurred", "occurred_at", "HomeFlow named occurrence time `occurred`"],
  ["seq", "source_sequence", "HomeFlow abbreviated its own sequence counter"],
  ["sequence", "source_sequence", "HomeFlow named its own sequence counter `sequence`"],
  ["data", "payload", "HomeFlow named the payload `data`"],
  ["entity_id", "atlas_entity_id", "HomeFlow omitted the `atlas_` qualifier"],
  ["ref", "subject_ref", "HomeFlow abbreviated the pseudonymous subject reference"],
];

/** Adapt a vendored HomeFlow event to `atlas-event/v1`. */
export function adaptEventIngest(input: unknown): Adapted<EventIngestRequest> {
  const raw = bag(input, "event");
  const drift: DriftNote[] = [];

  for (const [from, to, note] of EVENT_ALIASES) {
    const applied = rename(raw, from, to, note);
    if (applied) drift.push(applied);
  }

  if (raw["contract"] === undefined) {
    raw["contract"] = EVENT_INGEST_CONTRACT;
    drift.push({
      from: "<absent>",
      to: "contract",
      note: `HomeFlow omitted the contract token; defaulted to ${EVENT_INGEST_CONTRACT}`,
    });
  }

  return { boundary: HOMEFLOW_BOUNDARY_VERSION, request: parseEventIngest(raw), drift };
}

export interface ResponseCheck {
  ok: boolean;
  violations: string[];
}

/**
 * Consumer-side guard on an Atlas knowledge response. HomeFlow must refuse to
 * present anything Atlas would not stand behind. It reports; it never rewrites.
 */
export function checkKnowledgeResponse(response: KnowledgeResponse): ResponseCheck {
  const violations: string[] = [];

  if (response.contract !== ATLAS_KNOWLEDGE_CONTRACT) {
    violations.push(`contract is "${response.contract}", expected "${ATLAS_KNOWLEDGE_CONTRACT}"`);
  }
  if (response.items.length === 0 && response.unavailable.length === 0) {
    violations.push("absence must be stated in `unavailable`, never returned as an empty success");
  }
  for (const item of response.items) {
    if (!EXPOSED_REVIEW_STATES.includes(item.review_state as ExposedReviewState)) {
      violations.push(`item ${item.id} carries unexposed review_state "${item.review_state}"`);
    }
    if ((item as unknown as Bag)["score"] !== undefined) {
      violations.push(`item ${item.id} carries an aggregate score; no such score exists in Atlas`);
    }
  }
  if ((response as unknown as Bag)["score"] !== undefined) {
    violations.push("response carries an aggregate score; no such score exists in Atlas");
  }

  return { ok: violations.length === 0, violations };
}
