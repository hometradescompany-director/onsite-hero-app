/**
 * homeflow-boundary/v1 — remote sync gate, adapter negotiation and diagnostics.
 *
 * Consumer-side only. Nothing here mutates an Atlas v1 contract, relaxes an
 * Atlas rule, or issues/rotates a capability token.
 *
 * Three responsibilities:
 *   1. Remote sync is OFF unless the pinned v1 conformance contract tests pass.
 *   2. Adapter version negotiation picks a compatibility path from the Atlas
 *      contract tokens and exposed review states actually detected at runtime.
 *   3. Divergence between the pinned contract and what Atlas returned is
 *      logged with full detail for operators and reduced to a user-safe
 *      message for end users.
 */

import {
  ATLAS_KNOWLEDGE_CONTRACT,
  EXPOSED_REVIEW_STATES,
  type ExposedReviewState,
} from "@/contracts/atlas-knowledge/v1";
import { EVENT_INGEST_CONTRACT } from "@/modules/gateway/lib/event-ingest";
import { HOMEFLOW_BOUNDARY_VERSION, type DriftNote } from "./index";

/* ------------------------------------------------------------------ pinned */

/** The Atlas surface this HomeFlow build was written and tested against. */
export const PINNED_ATLAS_CONTRACTS = {
  knowledge: ATLAS_KNOWLEDGE_CONTRACT,
  event: EVENT_INGEST_CONTRACT,
  reviewStates: [...EXPOSED_REVIEW_STATES] as ExposedReviewState[],
} as const;

/* ------------------------------------------------------------- negotiation */

/** What Atlas actually advertised, as observed at runtime. */
export interface DetectedAtlasSurface {
  knowledgeContract?: string | null;
  eventContract?: string | null;
  reviewStates?: readonly string[] | null;
}

export type AdapterPath =
  /** Atlas matches the pinned surface exactly; pass through, translate only field names. */
  | "native-v1"
  /** Atlas matches on contract tokens but exposes fewer review states than pinned. */
  | "v1-reduced-review-states"
  /** Atlas is a v1 contract we recognise but the surface differs; adapt and warn. */
  | "v1-compatibility"
  /** Atlas advertises something this build cannot honour; refuse. */
  | "unsupported";

export interface NegotiationResult {
  boundary: typeof HOMEFLOW_BOUNDARY_VERSION;
  path: AdapterPath;
  /** True only when the negotiated path is safe to exchange data over. */
  usable: boolean;
  pinned: typeof PINNED_ATLAS_CONTRACTS;
  detected: DetectedAtlasSurface;
  /** Every divergence found, in operator language. */
  divergences: string[];
  /** Review states this build will present, always a subset of the pinned set. */
  acceptedReviewStates: ExposedReviewState[];
}

function majorOf(token: string): string | null {
  const match = /^([a-z0-9-]+)\/v(\d+)$/.exec(token);
  return match ? `${match[1]}/v${match[2]}` : null;
}

/**
 * Pick the compatibility path from the detected Atlas surface. Pure.
 * Never upgrades trust: an unrecognised token is always `unsupported`.
 */
export function negotiateAdapter(detected: DetectedAtlasSurface): NegotiationResult {
  const divergences: string[] = [];
  let path: AdapterPath = "native-v1";

  const knowledge = detected.knowledgeContract ?? null;
  const event = detected.eventContract ?? null;

  for (const [label, seen, pinned] of [
    ["knowledge", knowledge, PINNED_ATLAS_CONTRACTS.knowledge],
    ["event", event, PINNED_ATLAS_CONTRACTS.event],
  ] as const) {
    if (seen === null) {
      divergences.push(`Atlas did not advertise a ${label} contract token`);
      path = "unsupported";
      continue;
    }
    if (seen === pinned) continue;
    if (majorOf(seen) === majorOf(pinned)) {
      divergences.push(`${label} contract "${seen}" differs from pinned "${pinned}" within v1`);
      if (path !== "unsupported") path = "v1-compatibility";
    } else {
      divergences.push(`${label} contract "${seen}" is outside pinned "${pinned}"`);
      path = "unsupported";
    }
  }

  const seenStates = detected.reviewStates ?? null;
  let acceptedReviewStates = [...PINNED_ATLAS_CONTRACTS.reviewStates];

  if (seenStates === null) {
    divergences.push("Atlas did not advertise its exposed review states");
    if (path !== "unsupported") path = "v1-compatibility";
  } else {
    const unknown = seenStates.filter(
      (s) => !PINNED_ATLAS_CONTRACTS.reviewStates.includes(s as ExposedReviewState),
    );
    if (unknown.length > 0) {
      divergences.push(`Atlas exposes review states this build does not know: ${unknown.join(", ")}`);
      path = "unsupported";
    }
    const missing = PINNED_ATLAS_CONTRACTS.reviewStates.filter((s) => !seenStates.includes(s));
    if (missing.length > 0 && path !== "unsupported") {
      divergences.push(`Atlas no longer exposes review states: ${missing.join(", ")}`);
      if (path === "native-v1") path = "v1-reduced-review-states";
    }
    // Never widen: only present states Atlas itself still exposes.
    acceptedReviewStates = acceptedReviewStates.filter((s) => seenStates.includes(s));
  }

  return {
    boundary: HOMEFLOW_BOUNDARY_VERSION,
    path,
    usable: path !== "unsupported",
    pinned: PINNED_ATLAS_CONTRACTS,
    detected,
    divergences,
    acceptedReviewStates,
  };
}

/* --------------------------------------------------------- remote sync flag */

export interface ConformanceReport {
  /** Identifier of the suite that produced this report. */
  suite: string;
  passed: number;
  failed: number;
  /** ISO timestamp of the run. */
  ranAt: string;
}

export interface RemoteSyncInputs {
  /** Operator intent. Even `true` cannot enable sync on its own. */
  operatorEnabled: boolean;
  /** Result of the pinned v1 conformance contract tests. */
  conformance: ConformanceReport | null;
  /** Negotiated adapter path for the Atlas instance being synced with. */
  negotiation: NegotiationResult;
  /** Whether a capability token has been issued out of band. Never minted here. */
  capabilityIssued: boolean;
}

export type RemoteSyncBlockReason =
  | "operator-disabled"
  | "conformance-missing"
  | "conformance-failing"
  | "contract-unsupported"
  | "capability-missing";

export interface RemoteSyncDecision {
  enabled: boolean;
  reasons: RemoteSyncBlockReason[];
  /** Operator-facing detail. */
  detail: string[];
  path: AdapterPath;
}

/**
 * Remote sync is enabled only when every gate is satisfied. Conformance is
 * mandatory: without a passing pinned-contract run, sync stays off regardless
 * of operator intent.
 */
export function evaluateRemoteSync(inputs: RemoteSyncInputs): RemoteSyncDecision {
  const reasons: RemoteSyncBlockReason[] = [];
  const detail: string[] = [];

  if (!inputs.operatorEnabled) {
    reasons.push("operator-disabled");
    detail.push("Remote sync has not been switched on by an operator.");
  }
  if (!inputs.conformance) {
    reasons.push("conformance-missing");
    detail.push("No v1 conformance run has been recorded for this build.");
  } else if (inputs.conformance.failed > 0 || inputs.conformance.passed === 0) {
    reasons.push("conformance-failing");
    detail.push(
      `Conformance suite "${inputs.conformance.suite}" reported ${inputs.conformance.failed} failing and ${inputs.conformance.passed} passing checks at ${inputs.conformance.ranAt}.`,
    );
  }
  if (!inputs.negotiation.usable) {
    reasons.push("contract-unsupported");
    detail.push(...inputs.negotiation.divergences);
  }
  if (!inputs.capabilityIssued) {
    reasons.push("capability-missing");
    detail.push("No capability token has been issued out of band for this integration.");
  }

  return {
    enabled: reasons.length === 0,
    reasons,
    detail,
    path: inputs.negotiation.path,
  };
}

/* ------------------------------------------------------------- diagnostics */

export type DivergenceSeverity = "info" | "warning" | "error";

export interface BoundaryLogRecord {
  boundary: typeof HOMEFLOW_BOUNDARY_VERSION;
  severity: DivergenceSeverity;
  /** Stable code so operators can grep and alert on it. */
  code: string;
  /** Operator-facing message. May name fields and contract tokens. */
  message: string;
  /** Structured operator detail. Never contains claim content or subject data. */
  context: Record<string, unknown>;
}

export interface UserSafeMessage {
  title: string;
  body: string;
  /** True when retrying could plausibly succeed without an operator change. */
  retryable: boolean;
}

const USER_SAFE_BY_SEVERITY: Record<DivergenceSeverity, UserSafeMessage> = {
  info: {
    title: "Connected",
    body: "HomeFlow is reading Atlas information normally.",
    retryable: false,
  },
  warning: {
    title: "Showing limited information",
    body: "Some Atlas information is being held back because it does not match what this version of HomeFlow can safely display.",
    retryable: true,
  },
  error: {
    title: "Atlas information unavailable",
    body: "HomeFlow cannot show Atlas information right now. Nothing has been changed or sent. Please try again later.",
    retryable: true,
  },
};

/** Reduce an operator record to a message safe to show an end user. */
export function toUserSafeMessage(record: BoundaryLogRecord): UserSafeMessage {
  return { ...USER_SAFE_BY_SEVERITY[record.severity] };
}

export interface BoundaryLogger {
  (record: BoundaryLogRecord): void;
}

/** Default logger: console, one line per record, no claim content. */
export const consoleBoundaryLogger: BoundaryLogger = (record) => {
  const line = `[${record.boundary}] ${record.code}: ${record.message}`;
  if (record.severity === "error") console.error(line, record.context);
  else if (record.severity === "warning") console.warn(line, record.context);
  else console.info(line, record.context);
};

/** Log the outcome of adapter negotiation. */
export function logNegotiation(
  negotiation: NegotiationResult,
  log: BoundaryLogger = consoleBoundaryLogger,
): BoundaryLogRecord {
  const severity: DivergenceSeverity = !negotiation.usable
    ? "error"
    : negotiation.divergences.length > 0
      ? "warning"
      : "info";
  const record: BoundaryLogRecord = {
    boundary: HOMEFLOW_BOUNDARY_VERSION,
    severity,
    code: `negotiation.${negotiation.path}`,
    message:
      negotiation.divergences.length > 0
        ? `Atlas surface diverges from the pinned v1 contract: ${negotiation.divergences.join("; ")}`
        : "Atlas surface matches the pinned v1 contract.",
    context: {
      path: negotiation.path,
      pinned: negotiation.pinned,
      detected: negotiation.detected,
      acceptedReviewStates: negotiation.acceptedReviewStates,
    },
  };
  log(record);
  return record;
}

/** Log the renames the compatibility path had to apply on an outbound request. */
export function logDrift(
  operation: "knowledge" | "event",
  drift: readonly DriftNote[],
  log: BoundaryLogger = consoleBoundaryLogger,
): BoundaryLogRecord | null {
  if (drift.length === 0) return null;
  const record: BoundaryLogRecord = {
    boundary: HOMEFLOW_BOUNDARY_VERSION,
    severity: "warning",
    code: `drift.${operation}`,
    message: `Consumer-side contract drift adapted on ${operation}: ${drift
      .map((d) => `${d.from}→${d.to}`)
      .join(", ")}`,
    context: { operation, drift: drift.map((d) => ({ ...d })) },
  };
  log(record);
  return record;
}

/** Log a response that violated the pinned contract's guarantees. */
export function logResponseViolations(
  operation: "knowledge" | "event",
  violations: readonly string[],
  log: BoundaryLogger = consoleBoundaryLogger,
): BoundaryLogRecord | null {
  if (violations.length === 0) return null;
  const record: BoundaryLogRecord = {
    boundary: HOMEFLOW_BOUNDARY_VERSION,
    severity: "error",
    code: `response.${operation}.violation`,
    message: `Atlas ${operation} response does not satisfy the pinned v1 contract: ${violations.join("; ")}`,
    context: { operation, violations: [...violations] },
  };
  log(record);
  return record;
}

/** Log why remote sync is currently off. */
export function logRemoteSyncDecision(
  decision: RemoteSyncDecision,
  log: BoundaryLogger = consoleBoundaryLogger,
): BoundaryLogRecord {
  const record: BoundaryLogRecord = {
    boundary: HOMEFLOW_BOUNDARY_VERSION,
    severity: decision.enabled ? "info" : "warning",
    code: decision.enabled ? "remote-sync.enabled" : "remote-sync.blocked",
    message: decision.enabled
      ? `Remote sync enabled on adapter path "${decision.path}".`
      : `Remote sync blocked: ${decision.reasons.join(", ")}`,
    context: { path: decision.path, reasons: decision.reasons, detail: decision.detail },
  };
  log(record);
  return record;
}
