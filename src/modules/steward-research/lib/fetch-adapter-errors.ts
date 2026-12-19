// Steward Research — refusal error vocabulary.
//
// Extracted from the fetch adapter so the transport latch (and anything else
// that needs to recognise a refusal) can depend on the error contract without
// importing the adapter itself. The adapter re-exports everything here, so
// existing imports from `fetch-adapter.server` keep working unchanged.

/**
 * Machine-stable refusal codes. The human-readable `reason` may be reworded at
 * any time; the code is the contract that tests, logs and alert rules assert
 * against, so codes are only ever added, never repurposed.
 */
export type RefusalCode =
  | "invalid_url"
  | "unsupported_scheme"
  | "private_host"
  | "host_not_allowed"
  | "dns_private_address"
  | "redirect_no_location"
  | "redirect_invalid_location"
  | "redirect_downgrade"
  | "redirect_loop"
  | "redirect_limit"
  | "caller_aborted"
  | "transport_error";

/** Where in the retrieval lifecycle the refusal was decided. */
export type RefusalStage =
  | "url_admission"
  | "dns_resolution"
  | "redirect_resolution"
  | "redirect_admission"
  | "final_admission"
  | "transport";

/** The full structured record of a refusal, safe to log verbatim. */
export interface RefusalDiagnostics {
  code: RefusalCode;
  stage: RefusalStage;
  reason: string;
  url: string | null;
  /**
   * Zero-based index of the redirect hop the refusal was decided at: 0 is the
   * first redirect response received, 1 the second, and so on. Null when the
   * refusal happened outside a redirect hop (origin admission, origin DNS,
   * final admission, or a transport failure).
   */
  hopIndex: number | null;
  /**
   * How many redirect hops were successfully followed before the refusal. A
   * refusal at hop 0 has depth 0; a chain that followed two hops and then
   * refused the third has hopIndex 2 and chainDepth 2.
   */
  chainDepth: number;
  /** Stable identity for this refusal, for deduping repeated log lines. */
  dedupKey: string;
}

/**
 * Stable dedup identity: code, stage and the coarse target (origin + path).
 * Query strings and fragments are dropped deliberately — a thousand refusals
 * of the same endpoint with different query params are one operational fact,
 * not a thousand. Unparseable URLs fall back to the raw string.
 */
export function refusalDedupKey(
  code: RefusalCode,
  stage: RefusalStage,
  url: string | null,
): string {
  let target = "unknown";
  if (url) {
    try {
      const u = new URL(url);
      target = `${u.origin}${u.pathname}`.replace(/\/+$/, "") || u.origin;
    } catch {
      target = url;
    }
  }
  return `${code}@${stage}#${target}`;
}

/**
 * The single error type every refusal uses. A refusal is always a
 * `RetrievalRefusedError` whose `reason` is the human-readable refusal string,
 * and that same instance is used as the AbortController's abort reason, so a
 * downstream caller can identify a refusal by type rather than by string
 * matching, and the aborted signal carries the same reason as the result.
 *
 * Alongside the prose it carries structured diagnostics — `code`, `stage` and
 * `dedupKey` — so a test or log can assert exactly why a request was refused
 * without parsing the message.
 */
export class RetrievalRefusedError extends Error {
  override readonly name = "RetrievalRefusedError";
  readonly reason: string;
  /** The hop URL the refusal is attributable to, when known. */
  readonly url: string | null;
  readonly code: RefusalCode;
  readonly stage: RefusalStage;
  /** Redirect hop the refusal was decided at; null outside a hop. */
  readonly hopIndex: number | null;
  /** Redirect hops successfully followed before the refusal. */
  readonly chainDepth: number;
  readonly dedupKey: string;
  constructor(
    reason: string,
    url: string | null = null,
    code: RefusalCode = "transport_error",
    stage: RefusalStage = "transport",
    hopIndex: number | null = null,
    chainDepth = 0,
  ) {
    super(reason);
    this.reason = reason;
    this.url = url;
    this.code = code;
    this.stage = stage;
    this.hopIndex = hopIndex;
    this.chainDepth = chainDepth;
    this.dedupKey = refusalDedupKey(code, stage, url);
  }

  /** The structured record, as a plain serialisable object. */
  get diagnostics(): RefusalDiagnostics {
    return {
      code: this.code,
      stage: this.stage,
      reason: this.reason,
      url: this.url,
      hopIndex: this.hopIndex,
      chainDepth: this.chainDepth,
      dedupKey: this.dedupKey,
    };
  }

  /** Same error, re-attributed to a more specific hop URL. */
  withUrl(url: string | null): RetrievalRefusedError {
    if (url === this.url) return this;
    return new RetrievalRefusedError(
      this.reason,
      url,
      this.code,
      this.stage,
      this.hopIndex,
      this.chainDepth,
    );
  }

  /**
   * Same error, positioned in the redirect chain. Called once, at the point
   * the chain knows where it stands; an already-positioned error keeps its
   * original position so the deepest decision wins.
   */
  withChainPosition(hopIndex: number | null, chainDepth: number): RetrievalRefusedError {
    if (this.hopIndex !== null) return this;
    return new RetrievalRefusedError(
      this.reason,
      this.url,
      this.code,
      this.stage,
      hopIndex,
      chainDepth,
    );
  }
}

/** True when a thrown value or abort reason is an adapter refusal. */
export function isRetrievalRefusal(value: unknown): value is RetrievalRefusedError {
  return value instanceof RetrievalRefusedError;
}

export function refusal(
  reason: string,
  url: string | null = null,
  code: RefusalCode = "transport_error",
  stage: RefusalStage = "transport",
): RetrievalRefusedError {
  return new RetrievalRefusedError(reason, url, code, stage);
}
