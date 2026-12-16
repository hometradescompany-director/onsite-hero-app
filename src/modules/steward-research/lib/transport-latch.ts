// Steward Research — the transport freeze latch. SERVER ONLY.
//
// Every proof we have written about refusal so far ("no bytes after abortion",
// "the wire stays frozen") has lived in test instruments. This module moves
// the latch into the adapter itself, so the invariant is enforced at runtime
// on real retrievals rather than merely observed under test.
//
// The latch is a one-way device. It starts open, and a refusal freezes it.
// There is deliberately no thaw, reopen, reset or unfreeze method: the only
// way to get an open latch is to construct a new one for a new operation. Any
// attempt to advance a counter, dial the transport, or re-freeze with a
// different reason after the freeze is a programming error, and is recorded as
// an invariant violation rather than being silently tolerated.
//
// Two things are proven at runtime:
//   1. The latch cannot be re-enabled. State transitions strictly follow
//      open → frozen, and the freeze reason is written exactly once.
//   2. Byte and frame counters never advance after the freeze. Every counter
//      mutation is stamped with the freeze state at the time it was recorded,
//      and any mutation attempted while frozen is refused and logged.

import {
  isRetrievalRefusal,
  RetrievalRefusedError,
} from "./fetch-adapter-errors";

/** What kind of wire activity a ledger entry represents. */
export type FrameKind =
  | "dial"
  | "request_headers"
  | "request_body"
  | "response_headers"
  | "response_body"
  | "trailers";

/** A single accepted wire event, in order. */
export interface LatchLedgerEntry {
  seq: number;
  kind: FrameKind;
  bytes: number;
  /** Target the activity was directed at, when known. */
  url: string | null;
  at: number;
}

/** Immutable view of the latch at a point in time. */
export interface LatchSnapshot {
  operationId: string;
  state: "open" | "frozen";
  /** Monotonic sequence of the last accepted ledger entry. */
  seq: number;
  bytes: number;
  frames: number;
  dials: number;
  /** Sequence number the latch was frozen at; null while open. */
  frozenAtSeq: number | null;
  frozenAtMs: number | null;
  frozenReason: string | null;
  frozenCode: string | null;
  /** Counter mutations refused because the latch was already frozen. */
  blockedMutations: number;
  /** Dials refused because the latch was already frozen. */
  blockedDials: number;
  /** Attempts to freeze an already-frozen latch (a second refusal arriving). */
  refreezeAttempts: number;
  violations: readonly LatchViolation[];
}

/** A broken runtime invariant, recorded rather than swallowed. */
export interface LatchViolation {
  invariant:
    | "no_counter_advance_after_freeze"
    | "no_reopen"
    | "reason_immutable"
    | "monotonic_sequence"
    | "no_dial_after_freeze"
    | "negative_bytes";
  detail: string;
  at: number;
  /** Latch sequence at the moment the violation was detected. */
  seq: number;
}

/** Thrown when the latch is asked to do something its contract forbids. */
export class LatchInvariantViolation extends Error {
  override readonly name = "LatchInvariantViolation";
  readonly invariant: LatchViolation["invariant"];
  readonly operationId: string;
  constructor(invariant: LatchViolation["invariant"], operationId: string, detail: string) {
    super(`Latch invariant violated (${invariant}): ${detail}`);
    this.invariant = invariant;
    this.operationId = operationId;
  }
}

// ------------------------------------------------------------- debug logging
//
// Latch activity is high-signal and low-volume — a handful of lines per
// retrieval — but it is still off by default so ordinary operation stays
// quiet. It can be turned on by env (`STEWARD_LATCH_DEBUG=1`) or by installing
// a sink, which is how tests read the trace without touching stdout.

export interface LatchLogEntry {
  operationId: string;
  event:
    | "opened"
    | "dial"
    | "frame"
    | "freeze"
    | "blocked_dial"
    | "blocked_frame"
    | "refreeze_attempt"
    | "violation";
  detail: string;
  snapshot: Pick<LatchSnapshot, "state" | "seq" | "bytes" | "frames" | "dials">;
  at: number;
}

type LatchLogSink = (entry: LatchLogEntry) => void;

/** Bounded in-process trace, always retained so a violation can be explained. */
const TRACE_LIMIT = 500;
const trace: LatchLogEntry[] = [];
let sink: LatchLogSink | null = null;

/** Install a log sink (tests, structured logging). Returns a disposer. */
export function setLatchDebugSink(next: LatchLogSink | null): () => void {
  const previous = sink;
  sink = next;
  return () => {
    sink = previous;
  };
}

/** The retained latch trace, oldest first. */
export function readLatchTrace(operationId?: string): readonly LatchLogEntry[] {
  return operationId ? trace.filter((e) => e.operationId === operationId) : [...trace];
}

export function clearLatchTrace(): void {
  trace.length = 0;
}

function debugEnabled(): boolean {
  try {
    return process.env["STEWARD_LATCH_DEBUG"] === "1";
  } catch {
    return false;
  }
}

/**
 * Console lines never carry a link's sign-in part, query string or fragment:
 * source links can hold access tokens there.
 */
export function redactUrlsForLog(line: string): string {
  return line.replace(/\bhttps?:\/\/[^\s"'<>]+/gi, (raw) => {
    try {
      const u = new URL(raw);
      return `${u.protocol}//${u.host}${u.pathname}${u.search || u.hash ? "?[redacted]" : ""}`;
    } catch {
      return "[unparseable-url]";
    }
  });
}

function log(entry: LatchLogEntry): void {
  trace.push(entry);
  if (trace.length > TRACE_LIMIT) trace.splice(0, trace.length - TRACE_LIMIT);
  try {
    sink?.(entry);
  } catch {
    // A broken sink must never affect retrieval.
  }
  if (debugEnabled() || entry.event === "violation") {
    const { state, seq, bytes, frames, dials } = entry.snapshot;
    const line = `[latch ${entry.operationId}] ${entry.event} ${redactUrlsForLog(entry.detail)} · ${state} seq=${seq} bytes=${bytes} frames=${frames} dials=${dials}`;
    if (entry.event === "violation") console.error(line);
    else console.debug(line);
  }
}

// -------------------------------------------------------------------- latch

let operationCounter = 0;

export class TransportLatch {
  readonly operationId: string;

  #state: "open" | "frozen" = "open";
  #seq = 0;
  #bytes = 0;
  #frames = 0;
  #dials = 0;
  #frozenAtSeq: number | null = null;
  #frozenAtMs: number | null = null;
  #frozenCause: RetrievalRefusedError | null = null;
  #blockedMutations = 0;
  #blockedDials = 0;
  #refreezeAttempts = 0;
  readonly #violations: LatchViolation[] = [];
  readonly #ledger: LatchLedgerEntry[] = [];

  constructor(operationId?: string) {
    this.operationId = operationId ?? `op-${++operationCounter}-${Date.now().toString(36)}`;
    log({
      operationId: this.operationId,
      event: "opened",
      detail: "latch open",
      snapshot: this.#counters(),
      at: Date.now(),
    });
  }

  get frozen(): boolean {
    return this.#state === "frozen";
  }

  /** The refusal that froze the latch, if any. Never overwritten. */
  get cause(): RetrievalRefusedError | null {
    return this.#frozenCause;
  }

  get ledger(): readonly LatchLedgerEntry[] {
    return this.#ledger;
  }

  get violations(): readonly LatchViolation[] {
    return this.#violations;
  }

  #counters(): Pick<LatchSnapshot, "state" | "seq" | "bytes" | "frames" | "dials"> {
    return {
      state: this.#state,
      seq: this.#seq,
      bytes: this.#bytes,
      frames: this.#frames,
      dials: this.#dials,
    };
  }

  #violate(invariant: LatchViolation["invariant"], detail: string): LatchInvariantViolation {
    const violation: LatchViolation = { invariant, detail, at: Date.now(), seq: this.#seq };
    this.#violations.push(violation);
    log({
      operationId: this.operationId,
      event: "violation",
      detail: `${invariant}: ${detail}`,
      snapshot: this.#counters(),
      at: violation.at,
    });
    return new LatchInvariantViolation(invariant, this.operationId, detail);
  }

  /**
   * Record accepted wire activity. Refused while frozen: the counters are the
   * evidence that nothing moved after abortion, so a post-freeze write is
   * recorded as a violation and the caller is told to stop, rather than the
   * ledger being quietly corrupted.
   */
  record(kind: FrameKind, bytes: number, url: string | null = null): LatchLedgerEntry | null {
    if (!Number.isFinite(bytes) || bytes < 0) {
      throw this.#violate("negative_bytes", `${kind} reported ${bytes} bytes`);
    }
    if (this.#state === "frozen") {
      this.#blockedMutations += 1;
      log({
        operationId: this.operationId,
        event: "blocked_frame",
        detail: `${kind} (${bytes}B) refused after freeze`,
        snapshot: this.#counters(),
        at: Date.now(),
      });
      throw this.#violate(
        "no_counter_advance_after_freeze",
        `${kind} of ${bytes} bytes attempted after freeze at seq ${this.#frozenAtSeq}`,
      );
    }
    const entry: LatchLedgerEntry = {
      seq: ++this.#seq,
      kind,
      bytes,
      url,
      at: Date.now(),
    };
    this.#ledger.push(entry);
    this.#bytes += bytes;
    this.#frames += 1;
    if (kind === "dial") this.#dials += 1;
    log({
      operationId: this.operationId,
      event: kind === "dial" ? "dial" : "frame",
      detail: `${kind} ${bytes}B ${url ?? ""}`.trim(),
      snapshot: this.#counters(),
      at: entry.at,
    });
    return entry;
  }

  /**
   * Gate a transport dial. Throws the original refusal — not a latch error —
   * when frozen, so callers and tests see one consistent error identity for
   * "this operation already refused".
   */
  assertDialable(url: string): void {
    if (this.#state === "frozen") {
      this.#blockedDials += 1;
      log({
        operationId: this.operationId,
        event: "blocked_dial",
        detail: `dial to ${url} refused after freeze`,
        snapshot: this.#counters(),
        at: Date.now(),
      });
      this.#violate("no_dial_after_freeze", `dial to ${url} attempted after freeze`);
      throw this.#frozenCause ??
        new LatchInvariantViolation("no_dial_after_freeze", this.operationId, url);
    }
    this.record("dial", 0, url);
  }

  /**
   * Freeze the latch. The first call wins permanently. A later freeze — a
   * second refusal racing in, or a retry path trying to re-arm the latch with
   * a new reason — is counted and logged but changes nothing.
   */
  freeze(cause: RetrievalRefusedError): void {
    if (this.#state === "frozen") {
      this.#refreezeAttempts += 1;
      const changed = this.#frozenCause?.reason !== cause.reason;
      log({
        operationId: this.operationId,
        event: "refreeze_attempt",
        detail: changed
          ? `ignored second reason "${cause.reason}"; original stands`
          : "ignored duplicate freeze",
        snapshot: this.#counters(),
        at: Date.now(),
      });
      if (changed) {
        this.#violate(
          "reason_immutable",
          `freeze reason "${this.#frozenCause?.reason}" cannot be replaced by "${cause.reason}"`,
        );
      }
      return;
    }
    this.#state = "frozen";
    this.#frozenAtSeq = this.#seq;
    this.#frozenAtMs = Date.now();
    this.#frozenCause = cause;
    log({
      operationId: this.operationId,
      event: "freeze",
      detail: `${cause.code}@${cause.stage} — ${cause.reason}`,
      snapshot: this.#counters(),
      at: this.#frozenAtMs,
    });
  }

  snapshot(): LatchSnapshot {
    return Object.freeze({
      operationId: this.operationId,
      state: this.#state,
      seq: this.#seq,
      bytes: this.#bytes,
      frames: this.#frames,
      dials: this.#dials,
      frozenAtSeq: this.#frozenAtSeq,
      frozenAtMs: this.#frozenAtMs,
      frozenReason: this.#frozenCause?.reason ?? null,
      frozenCode: this.#frozenCause?.code ?? null,
      blockedMutations: this.#blockedMutations,
      blockedDials: this.#blockedDials,
      refreezeAttempts: this.#refreezeAttempts,
      violations: Object.freeze([...this.#violations]),
    });
  }

  /**
   * Full audit of the latch against its own contract. Returns the violations
   * found rather than throwing, so a caller can decide whether a violation is
   * fatal (tests: always) or merely reportable (production: log and continue).
   */
  audit(): readonly LatchViolation[] {
    const found: LatchViolation[] = [...this.#violations];
    const push = (invariant: LatchViolation["invariant"], detail: string) =>
      found.push({ invariant, detail, at: Date.now(), seq: this.#seq });

    // Sequence is strictly increasing, with no gaps.
    this.#ledger.forEach((entry, i) => {
      if (entry.seq !== i + 1) {
        push("monotonic_sequence", `entry ${i} carries seq ${entry.seq}`);
      }
    });
    // Nothing was accepted at or past the freeze point.
    if (this.#frozenAtSeq !== null) {
      const late = this.#ledger.filter((e) => e.seq > this.#frozenAtSeq!);
      if (late.length) {
        push(
          "no_counter_advance_after_freeze",
          `${late.length} ledger entries recorded after freeze at seq ${this.#frozenAtSeq}`,
        );
      }
      if (this.#state !== "frozen") {
        push("no_reopen", "latch has a freeze point but reports state open");
      }
      if (!this.#frozenCause) {
        push("reason_immutable", "latch frozen without a recorded cause");
      } else if (!isRetrievalRefusal(this.#frozenCause)) {
        push("reason_immutable", "freeze cause is not a RetrievalRefusedError");
      }
    }
    // Derived counters agree with the ledger.
    const ledgerBytes = this.#ledger.reduce((sum, e) => sum + e.bytes, 0);
    if (ledgerBytes !== this.#bytes) {
      push("negative_bytes", `byte counter ${this.#bytes} disagrees with ledger ${ledgerBytes}`);
    }
    if (this.#ledger.length !== this.#frames) {
      push(
        "monotonic_sequence",
        `frame counter ${this.#frames} disagrees with ledger length ${this.#ledger.length}`,
      );
    }
    return found;
  }

  /** Audit and throw on the first violation. Used at the end of a retrieval. */
  assertInvariants(): void {
    const violations = this.audit();
    if (violations.length) {
      const first = violations[0]!;
      throw new LatchInvariantViolation(first.invariant, this.operationId, first.detail);
    }
  }
}

export function createTransportLatch(operationId?: string): TransportLatch {
  return new TransportLatch(operationId);
}
