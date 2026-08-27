// ObservationAdapter/v1 — the provider-neutral boundary between Eyes and a
// foreign system.
//
// THE CENTRAL INVARIANT OF EYES:
//
//   This interface has no write verb. Not `update`, not `click`, not `submit`,
//   not `sync`. V0 Eyes cannot mutate a source system because the type it
//   speaks through offers no way to express the request. Any future write
//   authority is a NEW contract version behind a NEW capability, approval and
//   permission — never a quiet addition here.
//
// The source system remains the authority over its own operational state.
// Eyes adds an intelligence, provenance and learning layer around it.

import type { AbsenceKind, EyesStanding } from "./standing";

export const OBSERVATION_ADAPTER_CONTRACT = "ObservationAdapter/v1" as const;

/**
 * How the adapter is permitted to look. Every member is an *authorised*
 * method. Covert capture, credential replay, auth bypass and scraping against
 * access controls or terms are not members of this union and therefore cannot
 * be declared by a conforming adapter.
 */
export type ObservationMethod =
  | "official_api"
  | "webhook_feed"
  | "structured_export"
  | "browser_dom_accessibility"
  | "desktop_accessibility_bridge"
  | "user_selected_file"
  | "manual_annotation"
  | "synthetic_fixture";

export const OBSERVATION_METHOD_LABEL: Readonly<Record<ObservationMethod, string>> = {
  official_api: "Official API",
  webhook_feed: "Webhook / event feed",
  structured_export: "Structured export",
  browser_dom_accessibility: "Browser accessibility tree",
  desktop_accessibility_bridge: "Desktop accessibility bridge",
  user_selected_file: "User-selected file",
  manual_annotation: "Manual annotation",
  synthetic_fixture: "Synthetic fixture (demo)",
};

/** What an adapter is able to see. Read-only by construction. */
export type ObservationCapability =
  | "read:records"
  | "read:record_history"
  | "read:workflow_steps"
  | "read:accounts"
  | "read:roles"
  | "read:permission_outcomes"
  | "read:timings"
  | "read:ui_surfaces"
  | "read:links_between_systems"
  | "read:field_metadata";

/** Why the adapter is allowed to look at all. Recorded, never assumed. */
export interface AuthorisationBasis {
  /** e.g. "customer-granted OAuth", "operator-supplied export", "demo data". */
  kind:
    | "account_holder_oauth"
    | "operator_supplied_export"
    | "operator_present_session"
    | "explicit_user_annotation"
    | "no_external_source";
  /** Who granted it, as a pseudonymous reference, never a name. */
  grantedByRef: string | null;
  grantedAt: string | null;
  /** What the grant explicitly does NOT cover. */
  excludes: readonly string[];
  /** Human-readable statement shown in the adapter list. */
  statement: string;
}

/** Honest limits. An adapter that claims none is treated as unreliable. */
export interface ReliabilityLimits {
  /** Known reasons this source can be wrong or incomplete. */
  knownLimitations: readonly string[];
  /** Fields this adapter deliberately never collects (privacy by contract). */
  notCollected: readonly string[];
  /** Coarse expected lag between reality and observation. */
  expectedLagMinutes: number | null;
  /** True when the source can silently drop records without signalling. */
  silentGapsPossible: boolean;
}

export interface SourceSystemDescriptor {
  /** Stable slug for the foreign system, e.g. "acme-jobs-console". */
  system: string;
  /** Vendor-neutral category, e.g. "job management", "accounting". */
  category: string;
  /**
   * Tenant / account context. This is a routing key, NOT the ontology of the
   * person or business. Atlas identity stays in the entity registry; this is
   * only "which foreign account did this come from".
   */
  tenantRef: string;
  /** Optional non-identifying display label. */
  label?: string;
}

/** A pointer back into the source system. Never a shadow copy of its row. */
export interface SourceRef {
  system: string;
  /** Foreign object kind as the source names it, e.g. "job", "ticket". */
  kind: string;
  /** Pseudonymous external id. Must not encode PII. */
  externalId: string;
  /** Optional deep link the operator can follow in their own system. */
  href?: string;
}

export type ObservationSubject =
  | "record"
  | "record_transition"
  | "workflow_step"
  | "handoff"
  | "account"
  | "permission_outcome"
  | "timing"
  | "ui_surface"
  | "cross_system_link"
  | "field";

export interface ObservationWindow {
  from: string;
  to: string;
}

/** Anything the adapter could not see is typed, never silently dropped. */
export interface TypedAbsence {
  field: string;
  absence: AbsenceKind;
  note?: string;
}

export type FactValue = string | number | boolean | null;

/**
 * One thing Eyes saw. Append-only in spirit: an observation is never edited,
 * only superseded by a later one carrying its own timestamp.
 */
export interface EyesObservation {
  id: string;
  adapterId: string;
  adapterVersion: string;
  sourceRef: SourceRef;
  subject: ObservationSubject;
  observedAt: string;
  window: ObservationWindow;
  standing: EyesStanding;
  /** Non-identifying, structured facts only. See `PII_FORBIDDEN_KEYS`. */
  facts: Readonly<Record<string, FactValue>>;
  absent: readonly TypedAbsence[];
  /** True when the observation came from demo data and must be labelled. */
  synthetic: boolean;
}

export interface AdapterFreshness {
  lastObservedAt: string | null;
  /** `connected` · `stale` · `disconnected` · `never_connected`. */
  state: "connected" | "stale" | "disconnected" | "never_connected";
  reason: string;
}

export interface AdapterReadResult {
  adapterId: string;
  window: ObservationWindow;
  observations: readonly EyesObservation[];
  /** Coverage the adapter knows it did NOT achieve in this window. */
  coverageGaps: readonly TypedAbsence[];
  freshness: AdapterFreshness;
}

/**
 * The adapter contract. READ ONLY BY TYPE.
 *
 * Note the shape: every member is either metadata or one of two read methods.
 * `EnforceReadOnly` below makes that structural, so a future adapter cannot add
 * `submitCorrection()` without a compile error.
 */
export interface ObservationAdapterV1 {
  readonly contract: typeof OBSERVATION_ADAPTER_CONTRACT;
  readonly id: string;
  readonly version: string;
  readonly name: string;
  readonly purpose: string;
  readonly sourceSystem: SourceSystemDescriptor;
  readonly method: ObservationMethod;
  readonly capabilities: readonly ObservationCapability[];
  readonly authorisation: AuthorisationBasis;
  readonly reliability: ReliabilityLimits;
  /** True for demo/fixture adapters. Drives the visible synthetic label. */
  readonly synthetic: boolean;

  /** Read a time window. The ONLY data-bearing operation in the contract. */
  observe(window: ObservationWindow): Promise<AdapterReadResult>;
  /** Cheap liveness read. */
  freshness(): AdapterFreshness;
}

/**
 * Structural read-only guard.
 *
 * Any adapter passed through `defineAdapter` must have exactly the members of
 * `ObservationAdapterV1`. Excess-property checking on the object literal means
 * an extra `write`, `click` or `mutate` member is a TYPE ERROR at the point of
 * definition, not a runtime discovery.
 */
export function defineAdapter<T extends ObservationAdapterV1>(
  adapter: T & Record<Exclude<keyof T, keyof ObservationAdapterV1>, never>,
): ObservationAdapterV1 {
  return adapter;
}

/** Verb prefixes that must never appear as an adapter member. Runtime guard. */
export const FORBIDDEN_ADAPTER_VERBS = [
  "write", "create", "insert", "update", "upsert", "delete", "remove", "destroy",
  "mutate", "patch", "post", "put", "submit", "send", "click", "type", "fill",
  "execute", "run", "apply", "sync", "push", "set", "save", "commit",
] as const;

/** Field names an observation must never carry. Enforced by `assertNoPii`. */
export const PII_FORBIDDEN_KEYS = [
  "email", "phone", "mobile", "address", "street", "postcode", "latitude",
  "longitude", "lat", "lng", "name", "first_name", "last_name", "full_name",
  "dob", "date_of_birth", "abn", "tfn", "password", "token", "secret",
] as const;

const PII_VALUE_PATTERNS: readonly RegExp[] = [
  /[\w.+-]+@[\w-]+\.[\w.]+/, // email
  /\+?\d[\d ()-]{7,}\d/,      // phone-ish
];

export interface PiiViolation {
  path: string;
  reason: "forbidden_key" | "value_looks_like_pii";
}

/** Returns every PII violation in an observation's facts. Empty = clean. */
export function findPii(facts: Readonly<Record<string, FactValue>>): PiiViolation[] {
  const out: PiiViolation[] = [];
  for (const [key, value] of Object.entries(facts)) {
    const lower = key.toLowerCase();
    if (PII_FORBIDDEN_KEYS.some((k) => lower === k || lower.endsWith(`_${k}`))) {
      out.push({ path: key, reason: "forbidden_key" });
      continue;
    }
    if (typeof value === "string" && PII_VALUE_PATTERNS.some((re) => re.test(value))) {
      out.push({ path: key, reason: "value_looks_like_pii" });
    }
  }
  return out;
}

/** Throws rather than silently stripping — a refusal is evidence. */
export function assertNoPii(observation: EyesObservation): void {
  const violations = findPii(observation.facts);
  if (violations.length > 0) {
    throw new Error(
      `Eyes refused observation ${observation.id}: personal data at ${violations
        .map((v) => `${v.path} (${v.reason})`)
        .join(", ")}`,
    );
  }
}

/** Runtime confirmation that an adapter exposes no mutation member. */
export function adapterMutationMembers(adapter: object): string[] {
  const members = new Set<string>();
  let cursor: object | null = adapter;
  while (cursor && cursor !== Object.prototype) {
    for (const key of Object.getOwnPropertyNames(cursor)) members.add(key);
    cursor = Object.getPrototypeOf(cursor) as object | null;
  }
  return [...members].filter((key) => {
    const lower = key.toLowerCase();
    return FORBIDDEN_ADAPTER_VERBS.some((verb) => lower.startsWith(verb));
  });
}
