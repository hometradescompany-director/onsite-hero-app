/**
 * HomeFlow remote-sync runtime.
 *
 * Consumer-side only. It never mutates an Atlas v1 contract, never issues or
 * rotates a capability token, and never rewrites an Atlas response.
 *
 * Responsibilities:
 *  - hold the observable sync state the settings panel renders
 *  - fall back to offline compatibility mode the moment runtime drift appears
 *  - queue attempts made while offline and retry them with bounded backoff
 *  - emit structured metrics and alerts so blocked sync is noticed
 *
 * Pure logic lives in exported functions; the store is a tiny subscribe/notify
 * container with no framework dependency.
 */

import {
  evaluateRemoteSync,
  logNegotiation,
  logRemoteSyncDecision,
  negotiateAdapter,
  toUserSafeMessage,
  type AdapterPath,
  type BoundaryLogRecord,
  type BoundaryLogger,
  type ConformanceReport,
  type DetectedAtlasSurface,
  type NegotiationResult,
  type RemoteSyncBlockReason,
  type RemoteSyncDecision,
  type UserSafeMessage,
} from "@/contracts/homeflow-boundary/v1/remote-sync";
import { consoleBoundaryLogger } from "@/contracts/homeflow-boundary/v1/remote-sync";
import {
  SYNC_STORAGE_KEY,
  defaultStorage,
  loadPersisted,
  savePersisted,
  type StoragePort,
} from "./persistence";
import type { AuditEntry, QueuedRequest, SyncAuditReasonCode } from "./types";

export type { AuditEntry, QueuedRequest, SyncAuditReasonCode, StoragePort };
export { SYNC_STORAGE_KEY };

/* ----------------------------------------------------------------- metrics */

export type SyncMetricName =
  | "sync.enabled"
  | "sync.blocked"
  | "sync.negotiation.divergence"
  | "sync.fallback.entered"
  | "sync.fallback.exited"
  | "sync.request.queued"
  | "sync.request.retried"
  | "sync.request.abandoned"
  | "sync.conformance.failed";

export interface SyncMetricSample {
  name: SyncMetricName;
  value: number;
  at: string;
  labels: Record<string, string>;
}

export type AlertSeverity = "warning" | "critical";

export interface SyncAlert {
  code:
    | "remote-sync.blocked.conformance"
    | "remote-sync.blocked.contract"
    | "remote-sync.blocked.capability"
    | "remote-sync.runtime-drift"
    | "remote-sync.retries-exhausted";
  severity: AlertSeverity;
  /** Operator-facing summary. Never contains claim content or subject data. */
  message: string;
  at: string;
  context: Record<string, unknown>;
}

export interface SyncAlertHook {
  (alert: SyncAlert): void;
}

/* ------------------------------------------------------------------- state */

export type SyncMode =
  /** Conformance passed, contracts negotiated, sync may talk to Atlas. */
  | "live"
  /** Every gate not yet satisfied. No traffic; nothing queued is sent. */
  | "blocked"
  /** Drift appeared at runtime. Read from local cache only; retries queued. */
  | "offline-compatibility";

export interface SyncState {
  mode: SyncMode;
  decision: RemoteSyncDecision;
  negotiation: NegotiationResult;
  conformance: ConformanceReport | null;
  adapterPath: AdapterPath;
  /** User-safe message for whatever the current state is. */
  userMessage: UserSafeMessage;
  queue: QueuedRequest[];
  metrics: SyncMetricSample[];
  alerts: SyncAlert[];
  /** Most recent runtime drift detail, operator-facing. */
  lastDrift: string[];
  /** Persisted audit trail of block/unblock transitions. */
  audit: AuditEntry[];
  /** Whether an admin override is currently in force. */
  overrideActive: boolean;
  updatedAt: string;
}

export interface SyncRuntimeOptions {
  operatorEnabled?: boolean;
  capabilityIssued?: boolean;
  conformance?: ConformanceReport | null;
  detected?: DetectedAtlasSurface;
  logger?: BoundaryLogger;
  alertHook?: SyncAlertHook;
  /** Bounded retry policy. */
  maxAttempts?: number;
  baseBackoffMs?: number;
  maxBackoffMs?: number;
  now?: () => number;
  /** Keeps the in-memory metric/alert buffers bounded. */
  bufferLimit?: number;
  /** Durable store for the retry queue and audit trail. */
  storage?: StoragePort;
  storageKey?: string;
  /** Disable hydration/persistence entirely (tests, SSR). */
  persist?: boolean;
  auditLimit?: number;
}

/** An admin-only manual override request. Safety gates still apply. */
export interface ManualOverrideRequest {
  /** Operator identifier for the audit trail. No credentials. */
  actor: string;
  isAdmin: boolean;
  reason: string;
}

export interface ManualOverrideResult {
  applied: boolean;
  /** Non-sensitive refusal codes when the override could not be honoured. */
  refusals: string[];
  state: SyncState;
}

const DEFAULTS = {
  maxAttempts: 5,
  baseBackoffMs: 2_000,
  maxBackoffMs: 5 * 60_000,
  bufferLimit: 100,
};

/** Bounded exponential backoff. Pure. */
export function backoffFor(attempt: number, base: number, max: number): number {
  const raw = base * 2 ** Math.max(0, attempt - 1);
  return Math.min(raw, max);
}

const BLOCK_ALERTS: Record<RemoteSyncBlockReason, SyncAlert["code"] | null> = {
  "operator-disabled": null,
  "conformance-missing": "remote-sync.blocked.conformance",
  "conformance-failing": "remote-sync.blocked.conformance",
  "contract-unsupported": "remote-sync.blocked.contract",
  "capability-missing": "remote-sync.blocked.capability",
};

/* ----------------------------------------------------------------- runtime */

export class HomeflowSyncRuntime {
  private listeners = new Set<(s: SyncState) => void>();
  private state: SyncState;

  private operatorEnabled: boolean;
  private capabilityIssued: boolean;
  private conformance: ConformanceReport | null;
  private detected: DetectedAtlasSurface;

  private readonly logger: BoundaryLogger;
  private readonly alertHook: SyncAlertHook | null;
  private readonly maxAttempts: number;
  private readonly baseBackoffMs: number;
  private readonly maxBackoffMs: number;
  private readonly bufferLimit: number;
  private readonly now: () => number;

  private seq = 0;
  private auditSeq = 0;
  private readonly storage: StoragePort | null;
  private readonly storageKey: string;
  private readonly auditLimit: number;

  constructor(options: SyncRuntimeOptions = {}) {
    this.operatorEnabled = options.operatorEnabled ?? false;
    this.capabilityIssued = options.capabilityIssued ?? false;
    this.conformance = options.conformance ?? null;
    this.detected = options.detected ?? {};
    this.logger = options.logger ?? consoleBoundaryLogger;
    this.alertHook = options.alertHook ?? null;
    this.maxAttempts = options.maxAttempts ?? DEFAULTS.maxAttempts;
    this.baseBackoffMs = options.baseBackoffMs ?? DEFAULTS.baseBackoffMs;
    this.maxBackoffMs = options.maxBackoffMs ?? DEFAULTS.maxBackoffMs;
    this.bufferLimit = options.bufferLimit ?? DEFAULTS.bufferLimit;
    this.now = options.now ?? (() => Date.now());
    this.storageKey = options.storageKey ?? SYNC_STORAGE_KEY;
    this.auditLimit = options.auditLimit ?? 200;
    this.storage =
      options.persist === false ? null : (options.storage ?? defaultStorage());

    const hydrated = this.storage
      ? loadPersisted(this.storage, this.storageKey)
      : { queue: [], audit: [] };
    for (const item of hydrated.queue) {
      const n = Number(item.id.replace(/^hf-/, ""));
      if (Number.isFinite(n) && n > this.seq) this.seq = n;
    }
    this.auditSeq = hydrated.audit.length;

    const negotiation = negotiateAdapter(this.detected);
    const decision = this.decide(negotiation);
    this.state = {
      mode: decision.enabled ? "live" : "blocked",
      decision,
      negotiation,
      conformance: this.conformance,
      adapterPath: negotiation.path,
      userMessage: this.messageFor(decision.enabled ? "live" : "blocked", negotiation),
      queue: hydrated.queue,
      metrics: [],
      alerts: [],
      lastDrift: [],
      audit: hydrated.audit,
      overrideActive: false,
      updatedAt: this.iso(),
    };
  }

  /* ------------------------------------------------------------ observing */

  getState(): SyncState {
    return this.state;
  }

  subscribe(listener: (s: SyncState) => void): () => void {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  }

  /* -------------------------------------------------------------- inputs */

  /** Record a conformance run and re-evaluate the gate. */
  setConformance(report: ConformanceReport | null): SyncState {
    this.conformance = report;
    if (report && (report.failed > 0 || report.passed === 0)) {
      this.metric("sync.conformance.failed", 1, { suite: report.suite });
    }
    return this.reevaluate();
  }

  setOperatorEnabled(enabled: boolean): SyncState {
    this.operatorEnabled = enabled;
    return this.reevaluate();
  }

  setCapabilityIssued(issued: boolean): SyncState {
    this.capabilityIssued = issued;
    return this.reevaluate();
  }

  /** Re-run adapter negotiation against a freshly observed Atlas surface. */
  observeAtlasSurface(detected: DetectedAtlasSurface): SyncState {
    this.detected = detected;
    const negotiation = negotiateAdapter(detected);
    logNegotiation(negotiation, this.logger);
    if (negotiation.divergences.length > 0) {
      this.metric("sync.negotiation.divergence", negotiation.divergences.length, {
        path: negotiation.path,
      });
    }
    return this.reevaluate(negotiation);
  }

  /**
   * Runtime drift: an Atlas request/response shape or review state did not
   * match the pinned v1 contract. Fall back immediately; never present the
   * mismatched data.
   */
  reportRuntimeDrift(
    operation: "knowledge" | "event",
    violations: readonly string[],
    source: AuditEntry["source"] = "runtime",
  ): SyncState {
    if (violations.length === 0) return this.state;
    const record: BoundaryLogRecord = {
      boundary: this.state.negotiation.boundary,
      severity: "error",
      code: `runtime-drift.${operation}`,
      message: `Atlas ${operation} diverged from the pinned v1 contract: ${violations.join("; ")}`,
      context: { operation, violations: [...violations] },
    };
    this.logger(record);

    const wasOffline = this.state.mode === "offline-compatibility";
    if (!wasOffline) this.metric("sync.fallback.entered", 1, { operation });

    this.raise({
      code: "remote-sync.runtime-drift",
      severity: "critical",
      message: record.message,
      at: this.iso(),
      context: { operation, violations: [...violations] },
    });

    this.audit({
      source,
      effect: "blocked",
      reasonCode: operation === "knowledge" ? "runtime-drift.knowledge" : "runtime-drift.event",
      detail: `Atlas ${operation} response diverged from the pinned v1 contract (${violations.length} violation(s)).`,
      fromMode: this.state.mode,
      toMode: "offline-compatibility",
    });

    return this.patch({
      mode: "offline-compatibility",
      lastDrift: [...violations],
      overrideActive: false,
      userMessage: toUserSafeMessage(record),
    });
  }

  /** Clear the fallback once Atlas is observed matching the pinned contract again. */
  clearRuntimeDrift(source: AuditEntry["source"] = "runtime"): SyncState {
    if (this.state.mode !== "offline-compatibility") return this.state;
    this.metric("sync.fallback.exited", 1, {});
    this.audit({
      source,
      effect: "unblocked",
      reasonCode: "drift-cleared",
      detail: "Atlas was re-observed matching the pinned v1 contract; fallback cleared.",
      fromMode: "offline-compatibility",
    });
    return this.reevaluate(undefined, { clearDrift: true });
  }

  /* --------------------------------------------------------- retry queue */

  /** Queue an attempt made while sync is not live. Returns the queued item. */
  queueRequest(operation: "knowledge" | "event", reason: string): QueuedRequest {
    const item: QueuedRequest = {
      id: `hf-${++this.seq}`,
      operation,
      queuedAt: this.iso(),
      attempts: 0,
      nextAttemptAt: this.now(),
      lastError: reason,
    };
    this.metric("sync.request.queued", 1, { operation });
    this.patch({ queue: [...this.state.queue, item] });
    return item;
  }

  /** Items whose backoff has elapsed and which may be retried now. */
  dueRequests(): QueuedRequest[] {
    if (this.state.mode !== "live") return [];
    const t = this.now();
    return this.state.queue.filter((q) => q.nextAttemptAt <= t);
  }

  /** Record a retry outcome. A failure re-arms backoff; exhaustion alerts. */
  recordRetry(id: string, outcome: "success" | "failure", error?: string): SyncState {
    const item = this.state.queue.find((q) => q.id === id);
    if (!item) return this.state;
    this.metric("sync.request.retried", 1, { operation: item.operation, outcome });

    if (outcome === "success") {
      return this.patch({ queue: this.state.queue.filter((q) => q.id !== id) });
    }

    const attempts = item.attempts + 1;
    if (attempts >= this.maxAttempts) {
      this.metric("sync.request.abandoned", 1, { operation: item.operation });
      this.raise({
        code: "remote-sync.retries-exhausted",
        severity: "warning",
        message: `Queued ${item.operation} request abandoned after ${attempts} attempts.`,
        at: this.iso(),
        context: { id, operation: item.operation, attempts, lastError: error ?? null },
      });
      return this.patch({ queue: this.state.queue.filter((q) => q.id !== id) });
    }

    const next: QueuedRequest = {
      ...item,
      attempts,
      lastError: error ?? item.lastError,
      nextAttemptAt: this.now() + backoffFor(attempts, this.baseBackoffMs, this.maxBackoffMs),
    };
    return this.patch({ queue: this.state.queue.map((q) => (q.id === id ? next : q)) });
  }

  /**
   * Re-arm a single queued item so its backoff elapses now.
   *
   * Safety is not bypassed: the item is only re-armed while every gate is
   * satisfied and no drift fallback is in force, so a "retry now" can never
   * push traffic at an Atlas surface that failed the pinned v1 contract.
   */
  retryNow(id: string): { armed: boolean; refusals: string[] } {
    const refusals: string[] = [];
    if (this.state.mode === "offline-compatibility") refusals.push("runtime-drift-active");
    if (this.state.mode === "blocked") {
      refusals.push(...(this.state.decision.reasons.length ? this.state.decision.reasons : ["gate-not-satisfied"]));
    }
    const item = this.state.queue.find((q) => q.id === id);
    if (!item) refusals.push("not-queued");
    if (refusals.length > 0 || !item) return { armed: false, refusals };

    this.patch({
      queue: this.state.queue.map((q) => (q.id === id ? { ...q, nextAttemptAt: this.now() } : q)),
    });
    return { armed: true, refusals: [] };
  }

  /**
   * Periodic drift re-check. Every interval the supplied probe reports the
   * Atlas surface it currently observes; when that surface matches the pinned
   * contract again the fallback clears on its own — no admin override needed.
   *
   * The probe is consumer-side and read-only; nothing here mints a token or
   * mutates an Atlas contract. Returns a stop function.
   */
  startDriftRecheck(options: {
    intervalMs?: number;
    probe: () => DetectedAtlasSurface | null;
    setIntervalFn?: (fn: () => void, ms: number) => unknown;
    clearIntervalFn?: (handle: unknown) => void;
  }): () => void {
    const ms = Math.max(1_000, options.intervalMs ?? 60_000);
    const set = options.setIntervalFn ?? ((fn, t) => setInterval(fn, t));
    const clear = options.clearIntervalFn ?? ((h) => clearInterval(h as ReturnType<typeof setInterval>));
    const handle = set(() => void this.runDriftRecheck(options.probe), ms);
    return () => clear(handle);
  }

  /** One re-check pass. Exposed so the panel (and tests) can trigger it directly. */
  runDriftRecheck(probe: () => DetectedAtlasSurface | null): SyncState {
    const surface = probe();
    if (!surface) return this.state;
    const negotiation = negotiateAdapter(surface);
    this.detected = surface;
    if (this.state.mode === "offline-compatibility" && negotiation.usable) {
      this.metric("sync.fallback.exited", 1, { via: "auto-recheck" });
      this.audit({
        source: "runtime",
        effect: "unblocked",
        reasonCode: "drift-cleared",
        detail: "Scheduled re-check observed Atlas matching the pinned v1 contract; fallback cleared automatically.",
        fromMode: "offline-compatibility",
      });
      return this.reevaluate(negotiation, { clearDrift: true });
    }
    return this.reevaluate(negotiation);
  }

  /* ---------------------------------------------------------- admin override */

  /**
   * Admin-only manual override: clear the drift fallback and re-arm every
   * queued retry for an immediate attempt, once drift is believed resolved.
   *
   * Safety is NOT bypassed. The override is refused unless the caller is an
   * admin, boundary conformance passes, the negotiated adapter is supported and
   * a capability token has been recorded. Every attempt is audited.
   */
  applyManualOverride(request: ManualOverrideRequest): ManualOverrideResult {
    const refusals: string[] = [];
    if (!request.isAdmin) refusals.push("not-admin");
    if (!request.reason || request.reason.trim().length < 4) refusals.push("reason-required");
    if (!this.conformance || this.conformance.failed > 0 || this.conformance.passed === 0) {
      refusals.push("conformance-not-passing");
    }
    if (!this.state.negotiation.usable) refusals.push("contract-unsupported");
    if (!this.capabilityIssued) refusals.push("capability-missing");
    if (!this.operatorEnabled) refusals.push("operator-disabled");

    if (refusals.length > 0) {
      this.audit({
        source: "admin",
        effect: "refused",
        reasonCode: "admin-override.refused",
        detail: `Override refused for ${request.actor}: ${refusals.join(", ")}.`,
        fromMode: this.state.mode,
      });
      return { applied: false, refusals, state: this.patch({}) };
    }

    const t = this.now();
    this.audit({
      source: "admin",
      effect: "unblocked",
      reasonCode: "admin-override.applied",
      detail: `Override applied by ${request.actor}: ${request.reason.trim().slice(0, 160)}`,
      fromMode: this.state.mode,
      toMode: "live",
    });
    if (this.state.mode === "offline-compatibility") this.metric("sync.fallback.exited", 1, {});
    this.patch({
      overrideActive: true,
      queue: this.state.queue.map((q) => ({ ...q, nextAttemptAt: t })),
    });
    const state = this.reevaluate(undefined, { clearDrift: true });
    return { applied: true, refusals: [], state };
  }

  /**
   * Append an audit entry. Timestamped, non-sensitive, persisted on the next
   * patch. Buffered silently so a transition emits a single state notification.
   */
  audit(entry: Omit<AuditEntry, "id" | "at">): AuditEntry {
    const full: AuditEntry = { id: `au-${++this.auditSeq}`, at: this.iso(), ...entry };
    this.state = {
      ...this.state,
      audit: [...this.state.audit, full].slice(-this.auditLimit),
    };
    return full;
  }

  /* ------------------------------------------------------------ internals */

  private decide(negotiation: NegotiationResult): RemoteSyncDecision {
    return evaluateRemoteSync({
      operatorEnabled: this.operatorEnabled,
      conformance: this.conformance,
      negotiation,
      capabilityIssued: this.capabilityIssued,
    });
  }

  private reevaluate(
    negotiation = this.state.negotiation,
    opts: { clearDrift?: boolean } = {},
  ): SyncState {
    const decision = this.decide(negotiation);
    logRemoteSyncDecision(decision, this.logger);
    this.metric(decision.enabled ? "sync.enabled" : "sync.blocked", 1, { path: decision.path });

    for (const reason of decision.reasons) {
      const code = BLOCK_ALERTS[reason];
      if (!code) continue;
      this.raise({
        code,
        severity: reason === "capability-missing" ? "warning" : "critical",
        message: `Remote sync blocked: ${reason}.`,
        at: this.iso(),
        context: { reason, detail: decision.detail, path: decision.path },
      });
    }

    const stayOffline = this.state.mode === "offline-compatibility" && !opts.clearDrift;
    const mode: SyncMode = stayOffline
      ? "offline-compatibility"
      : decision.enabled
        ? "live"
        : "blocked";

    if (mode !== this.state.mode) {
      const reason = decision.reasons[0];
      this.audit({
        source: "runtime",
        effect: mode === "live" ? "unblocked" : "blocked",
        reasonCode: mode === "live" ? "gates-satisfied" : (`gate.${reason ?? "operator-disabled"}` as SyncAuditReasonCode),
        detail:
          mode === "live"
            ? "All remote-sync gates satisfied."
            : `Remote sync blocked: ${decision.reasons.join(", ") || "gate not satisfied"}.`,
        fromMode: this.state.mode,
        toMode: mode,
      });
    }

    return this.patch({
      mode,
      decision,
      negotiation,
      conformance: this.conformance,
      adapterPath: negotiation.path,
      lastDrift: opts.clearDrift ? [] : this.state.lastDrift,
      userMessage: this.messageFor(mode, negotiation),
    });
  }

  private messageFor(mode: SyncMode, negotiation: NegotiationResult): UserSafeMessage {
    if (mode === "offline-compatibility") {
      return {
        title: "Showing saved information",
        body: "HomeFlow is working from information it already had. New Atlas updates are paused and will be retried automatically. Nothing has been changed or sent.",
        retryable: true,
      };
    }
    if (mode === "blocked") {
      return {
        title: "Atlas sync is off",
        body: "HomeFlow is not connected to Atlas right now, so some information may be out of date. Nothing has been changed or sent.",
        retryable: false,
      };
    }
    return negotiation.divergences.length > 0
      ? {
          title: "Showing limited information",
          body: "Some Atlas information is being held back because it does not match what this version of HomeFlow can safely display.",
          retryable: true,
        }
      : { title: "Connected", body: "HomeFlow is reading Atlas information normally.", retryable: false };
  }

  private metric(name: SyncMetricName, value: number, labels: Record<string, string>): void {
    const sample: SyncMetricSample = { name, value, at: this.iso(), labels };
    this.state = {
      ...this.state,
      metrics: [...this.state.metrics, sample].slice(-this.bufferLimit),
    };
  }

  private raise(alert: SyncAlert): void {
    this.state = { ...this.state, alerts: [...this.state.alerts, alert].slice(-this.bufferLimit) };
    this.alertHook?.(alert);
  }

  private patch(next: Partial<SyncState>): SyncState {
    this.state = { ...this.state, ...next, updatedAt: this.iso() };
    if (this.storage) {
      savePersisted(
        this.storage,
        { queue: this.state.queue, audit: this.state.audit, savedAt: this.state.updatedAt },
        this.storageKey,
      );
    }
    for (const listener of this.listeners) listener(this.state);
    return this.state;
  }

  private iso(): string {
    return new Date(this.now()).toISOString();
  }
}

/** Roll the metric buffer up into counters for a dashboard or exporter. */
export function summariseMetrics(samples: readonly SyncMetricSample[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const s of samples) out[s.name] = (out[s.name] ?? 0) + s.value;
  return out;
}
