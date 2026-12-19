// Steward Research — SSRF-guarded direct fetch adapter. SERVER ONLY.
//
// The only retrieval capability that exists. A human supplies a URL; we
// fetch it once, record status + hash, and store a snapshot. There is no
// autonomous search anywhere in this module.

import {
  isRetrievalRefusal,
  refusal,
  RetrievalRefusedError,
  type RefusalDiagnostics,
} from "./fetch-adapter-errors";
import {
  createTransportLatch,
  type LatchSnapshot,
  type TransportLatch,
} from "./transport-latch";
import { HOST_NOT_ALLOWED_MESSAGE } from "./source-host-allowlist";




const MAX_BYTES = 2_000_000;
const TIMEOUT_MS = 15_000;
/** Redirect hops we are willing to follow before refusing the chain. */
export const MAX_REDIRECTS = 5;

const BLOCKED_HOST_PATTERNS = [
  /^localhost$/i,
  /^127\./,
  /^0\./,
  /^10\./,
  /^192\.168\./,
  /^169\.254\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^\[?::1\]?$/,
  /\.internal$/i,
  /\.local$/i,
];

/**
 * One redirect hop, recorded for audit. Every hop the adapter observes is
 * recorded exactly once — whether it was followed or refused — so the reason a
 * chain stopped is always attributable to a specific URL.
 */
export interface RedirectHop {
  /** The URL that returned the redirect response. */
  from: string;
  /** Raw Location header, verbatim. */
  location: string | null;
  /** Absolute resolved target, when it could be resolved and admitted. */
  to: string | null;
  status: number;
  outcome: "followed" | "refused";
  /** Refusal reason; null when the hop was followed. */
  reason: string | null;
}

export interface FetchResult {
  ok: boolean;
  status: number | null;
  contentType: string | null;
  bytes: number;
  hash: string | null;
  text: string | null;
  linkHeader: string | null;
  finalUrl: string | null;
  /** Ordered audit trail of every redirect hop observed. */
  hops: RedirectHop[];
  error?: string;
  /** True when the failure was an adapter refusal rather than a transport error. */
  refused?: boolean;
  /** Structured refusal diagnostics; present whenever the operation stopped. */
  diagnostics?: RefusalDiagnostics;
  /** Final state of the transport freeze latch for this operation. */
  latch?: LatchSnapshot;
}

/**
 * Audit the latch and surface anything it found. Violations are already
 * logged at the point of detection; this is the end-of-operation sweep that
 * catches structural disagreements (counters vs ledger, freeze point vs
 * recorded entries). Never throws: a latch bug must not turn a completed
 * retrieval into a failed one, it must be loud in the logs instead.
 */
function reportLatchViolations(latch: TransportLatch): void {
  const violations = latch.audit();
  if (!violations.length) return;
  for (const v of violations) {
    console.error(
      `[latch ${latch.operationId}] INVARIANT ${v.invariant} at seq ${v.seq}: ${v.detail}`,
    );
  }
}


// The refusal vocabulary lives in ./fetch-adapter-errors so the transport
// latch can recognise refusals without importing the adapter. Re-exported here
// so every existing import site keeps working unchanged.
export {
  refusalDedupKey,
  RetrievalRefusedError,
  isRetrievalRefusal,
} from "./fetch-adapter-errors";
export type { RefusalCode, RefusalStage, RefusalDiagnostics } from "./fetch-adapter-errors";


/**
 * Drop the DNS root label ("example.com." === "example.com"). Without this,
 * a trailing dot is a free bypass of any hostname blocklist.
 */
function stripRootDot(host: string): string {
  return host.replace(/\.+$/, "");
}


export function assertSafeUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw refusal("Not a valid URL.", raw, "invalid_url", "url_admission");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw refusal(
      "Only http and https URLs may be retrieved.",
      raw,
      "unsupported_scheme",
      "url_admission",
    );
  }
  // A fully-qualified name may carry a trailing root dot ("localhost." resolves
  // exactly like "localhost"). Strip it before matching, or the spelling walks
  // straight past the blocklist.
  const host = stripRootDot(url.hostname);
  if (BLOCKED_HOST_PATTERNS.some((p) => p.test(host))) {
    throw refusal(
      "Refused: private or internal hosts cannot be retrieved.",
      raw,
      "private_host",
      "url_admission",
    );
  }
  const literal = stripBrackets(host);
  if (isIpLiteral(literal) && isPrivateAddress(literal)) {
    throw refusal(
      "Refused: private or internal hosts cannot be retrieved.",
      raw,
      "private_host",
      "url_admission",
    );
  }
  return url;
}


// --------------------------------------------------------------- DNS guard
//
// Name-based checks alone do not survive DNS rebinding: `evil.example` can
// answer with a public address while the origin URL is admitted, then answer
// with 127.0.0.1 by the time a later hop is requested. The hostname never
// changes, so every string-level rule still passes.
//
// The Worker runtime has no socket-level resolver and `fetch` gives us no way
// to pin an address, so the guard we can honestly enforce is: resolve the
// hostname over DoH immediately before EACH hop is requested, and refuse the
// hop when any answer is a private address. That closes the rebinding window
// to the gap between our lookup and the runtime's own, rather than leaving it
// open for the whole chain.
//
// Resolver unavailability is fail-open by design: a DoH outage must not turn
// every retrieval into a refusal. A resolver answer containing a private
// address is fail-closed, always.

/** DoH endpoint used for hop-time address checks. */
export const DOH_ENDPOINT = "https://dns.google/resolve";

/** A slow resolver must not consume the retrieval budget. */
const DOH_TIMEOUT_MS = 3_000;

const IPV4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;

function stripBrackets(host: string): string {
  return host.startsWith("[") && host.endsWith("]") ? host.slice(1, -1) : host;
}

export function isIpLiteral(host: string): boolean {
  return IPV4.test(host) || host.includes(":");
}

/** True for loopback, link-local, unique-local, and RFC1918 space. */
export function isPrivateAddress(address: string): boolean {
  const ip = stripBrackets((address ?? "").trim()).toLowerCase();
  const v4 = ip.match(IPV4);
  if (v4) {
    const [a, b] = [Number(v4[1]), Number(v4[2])];
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    return false;
  }
  if (!ip.includes(":")) return false;
  if (ip === "::" || ip === "::1") return true;
  if (/^f[cd]/.test(ip)) return true;      // fc00::/7 unique-local
  if (/^fe[89ab]/.test(ip)) return true;   // fe80::/10 link-local
  if (ip.startsWith("::ffff:")) return isPrivateAddress(ip.slice(7)); // v4-mapped
  return false;
}

export interface HostResolution {
  /** Addresses the resolver returned; empty when the lookup was inconclusive. */
  addresses: string[];
  /** True when the resolver answered at all. */
  resolved: boolean;
}

/** Resolve A and AAAA records for a hostname over DoH. Never throws. */
export async function resolveHostAddresses(host: string): Promise<HostResolution> {
  const addresses: string[] = [];
  let resolved = false;
  for (const type of ["A", "AAAA"]) {
    try {
      const abort = new AbortController();
      const dohTimer = setTimeout(() => abort.abort(), DOH_TIMEOUT_MS);
      let res: Response;
      try {
        res = await fetch(`${DOH_ENDPOINT}?name=${encodeURIComponent(host)}&type=${type}`, {
          headers: { accept: "application/dns-json" },
          signal: abort.signal,
        });
      } finally {
        clearTimeout(dohTimer);
      }
      if (!res.ok) continue;
      const body = (await res.json()) as { Answer?: Array<{ type?: number; data?: string }> };
      if (!body || !Array.isArray(body.Answer)) continue;
      resolved = true;
      for (const answer of body.Answer) {
        // 1 = A, 28 = AAAA. CNAME answers carry names, not addresses.
        if (answer?.data && (answer.type === 1 || answer.type === 28)) {
          addresses.push(String(answer.data).trim());
        }
      }
    } catch {
      // Resolver unreachable — inconclusive, not a refusal.
    }
  }
  return { addresses, resolved };
}

/**
 * Refuse a URL whose hostname currently resolves to a private address.
 * Called immediately before every request, including each redirect hop.
 */
export async function assertHostResolvesPublic(url: URL): Promise<void> {
  const host = stripRootDot(stripBrackets(url.hostname));
  if (isIpLiteral(host)) {
    if (isPrivateAddress(host)) {
      throw refusal(
        "Refused: private or internal hosts cannot be retrieved.",
        url.toString(),
        "private_host",
        "dns_resolution",
      );
    }
    return;
  }
  const { addresses } = await resolveHostAddresses(host);
  const offending = addresses.find(isPrivateAddress);
  if (offending) {
    throw refusal(
      `Refused: ${host} resolves to a private address (${offending}).`,
      url.toString(),
      "dns_private_address",
      "dns_resolution",
    );
  }
}



async function sha256Hex(input: string): Promise<string> {
  const buf = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", buf);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

/**
 * Resolve one redirect hop into an absolute, admissible URL.
 *
 * Every hop is treated as a fresh retrieval target: it must satisfy the same
 * SSRF rules as the origin URL, and a secure origin may never be downgraded to
 * plaintext mid-chain (that would silently weaken the provenance of evidence).
 */
export function resolveRedirectTarget(from: URL, location: string | null): URL {
  if (!location || !location.trim()) {
    throw refusal(
      "Refused: redirect response carried no Location header.",
      from.toString(),
      "redirect_no_location",
      "redirect_resolution",
    );
  }
  let next: URL;
  try {
    next = new URL(location, from);
  } catch {
    throw refusal(
      "Refused: redirect Location is not a valid URL.",
      from.toString(),
      "redirect_invalid_location",
      "redirect_resolution",
    );
  }
  // assertSafeUrl enforces scheme and private-host rules on the hop itself.
  // Its refusal is re-staged: the decision happened while resolving a hop, not
  // while admitting the origin URL. The code is preserved verbatim.
  try {
    assertSafeUrl(next.toString());
  } catch (err) {
    if (isRetrievalRefusal(err)) {
      throw refusal(err.reason, err.url, err.code, "redirect_resolution");
    }
    throw err;
  }
  if (from.protocol === "https:" && next.protocol === "http:") {
    throw refusal(
      "Refused: redirect downgrades https to http.",
      next.toString(),
      "redirect_downgrade",
      "redirect_resolution",
    );
  }
  return next;
}


/**
 * Destroy a response stream we will never read. Cancelling releases the
 * underlying connection immediately; a locked or already-consumed body is
 * left alone. Never throws — teardown must not mask the original reason.
 */
export function closeStream(res: Response | null | undefined): void {
  try {
    const body = res?.body as ReadableStream | null | undefined;
    if (!body || body.locked || res?.bodyUsed) return;
    void body.cancel().catch(() => {});
  } catch {
    // A stream that cannot be cancelled is already gone.
  }
}

/** Approximate wire size of a header set, for the latch byte ledger. */
function headerBytes(headers: Headers): number {
  let total = 0;
  headers.forEach((value, key) => {
    total += key.length + value.length + 4; // ": " + CRLF
  });
  return total;
}

export interface FetchSourceOptions {
  /**
   * Latch to account this retrieval against. One is created per call by
   * default; callers pass their own when they need to inspect the ledger.
   */
  latch?: TransportLatch;
  /**
   * Caller-owned cancellation. A caller abort is treated exactly like an
   * internal refusal: the latch freezes first, the operation's own signal is
   * aborted with a structured refusal, and no further dial can be issued.
   * Whichever side wins the race, the ledger records one freeze reason.
   */
  signal?: AbortSignal;
  /**
   * Server-chosen destination rule. When given, the origin and every redirect
   * hop must satisfy it before any DNS lookup or request is issued for that
   * host; a refused host is never contacted.
   */
  admitHost?: (hostname: string) => boolean;
}

export async function fetchSource(
  raw: string,
  options: FetchSourceOptions = {},
): Promise<FetchResult> {
  const hops: RedirectHop[] = [];
  const latch = options.latch ?? createTransportLatch();
  const origin = assertSafeUrl(raw);
  if (options.admitHost && !options.admitHost(origin.hostname)) {
    throw refusal(HOST_NOT_ALLOWED_MESSAGE, origin.toString(), "host_not_allowed", "url_admission");
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  // Caller abort races internal refusal. Both paths funnel through the same
  // freeze-then-abort ordering, and the latch's one-way contract decides the
  // winner: the first reason recorded is the permanent one.
  const callerSignal = options.signal;
  const callerRefusal = () =>
    refusal("Refused: caller aborted the retrieval.", raw, "caller_aborted", "transport");
  const onCallerAbort = () => {
    const cause = callerRefusal();
    latch.freeze(cause);
    if (!controller.signal.aborted) controller.abort(cause);
  };
  if (callerSignal?.aborted) onCallerAbort();
  else callerSignal?.addEventListener("abort", onCallerAbort, { once: true });

  /** The most recent response, tracked so a refusal can close it. */
  let pending: Response | null = null;
  try {
    let current = origin;
    const seen = new Set<string>([current.toString()]);
    let res: Response | null = null;

    // The origin's own name is checked before the first request; every later
    // hop is checked again at the moment it is admitted, so a name that
    // resolved public on hop 1 cannot be trusted on hop 2.
    await assertHostResolvesPublic(current);

    // Redirects are followed manually so each hop can be re-validated before
    // any request is issued to it. Each hop is recorded either way.
    for (let hop = 0; ; hop++) {
      // The latch gates the dial itself: once frozen, this throws the original
      // refusal before any request object is constructed.
      latch.assertDialable(current.toString());
      res = await fetch(current.toString(), {
        method: "GET",
        redirect: "manual",
        signal: controller.signal,
        headers: { "User-Agent": "AtlasStewardResearch/1.0 (+evidence-retrieval)" },
      });
      pending = res;
      latch.record("response_headers", headerBytes(res.headers), current.toString());
      if (!REDIRECT_STATUSES.has(res.status)) break;


      const from = current.toString();
      const location = res.headers.get("location");
      const status = res.status;
      const redirectRes = res;
      /**
       * Record the hop as refused, destroy its stream, and throw the
       * structured refusal. The cause carries the code and stage already, so
       * a refusal decided deeper in the chain keeps its own diagnostics
       * instead of being flattened into a message string. Attribution stays
       * on the hop that produced the redirect unless a target is named.
       */
      const refuse = (cause: unknown, to: string | null = null): never => {
        const base = isRetrievalRefusal(cause)
          ? cause.withUrl(to ?? from)

          : refusal(
              cause instanceof Error ? cause.message : "Refused: redirect rejected.",
              to ?? from,
              "transport_error",
              "redirect_admission",
            );
        // The hop that produced this redirect response is `hop`; the number of
        // hops already followed to reach it is the same count.
        const err = base.withChainPosition(hop, hop);
        hops.push({ from, location, to, status, outcome: "refused", reason: err.reason });

        // Destroy the in-flight redirect stream explicitly. Aborting the
        // controller is necessary but not sufficient: the response object is
        // already in hand, so its body must be cancelled so no bytes of the
        // refused hop are ever buffered or left open.
        closeStream(redirectRes);
        throw err;
      };


      if (hop >= MAX_REDIRECTS) {
        refuse(
          refusal(
            `Refused: more than ${MAX_REDIRECTS} redirects.`,
            from,
            "redirect_limit",
            "redirect_admission",
          ),
        );
      }
      let next: URL;
      try {
        next = resolveRedirectTarget(current, location);
      } catch (err) {
        return refuse(err);
      }
      const key = next.toString();
      if (seen.has(key)) {
        refuse(
          refusal("Refused: redirect loop detected.", key, "redirect_loop", "redirect_admission"),
          key,
        );
      }
      if (options.admitHost && !options.admitHost(next.hostname)) {
        return refuse(
          refusal(HOST_NOT_ALLOWED_MESSAGE, key, "host_not_allowed", "redirect_admission"),
          key,
        );
      }
      // Re-resolve at admission time: this is the rebinding check.
      try {
        await assertHostResolvesPublic(next);
      } catch (err) {
        return refuse(err, key);
      }

      hops.push({ from, location, to: key, status, outcome: "followed", reason: null });
      // An intermediate redirect body is never evidence — close it before
      // issuing the next hop so nothing is buffered along the chain.
      closeStream(redirectRes);
      seen.add(key);
      current = next;
    }


    // Re-validate whatever the runtime reports as the final URL.
    const finalUrl = res.url || current.toString();
    try {
      assertSafeUrl(finalUrl);
    } catch (err) {
      if (isRetrievalRefusal(err)) {
        throw refusal(err.reason, err.url, err.code, "final_admission");
      }
      throw err;
    }


    const contentType = res.headers.get("content-type");
    const raws = await res.text();
    const text = raws.length > MAX_BYTES ? raws.slice(0, MAX_BYTES) : raws;
    latch.record("response_body", text.length, finalUrl);
    const hash = await sha256Hex(text);
    // A clean retrieval must still satisfy the latch contract; a violation
    // here means the ledger and the counters disagree, which is a bug in the
    // adapter rather than a property of the source.
    reportLatchViolations(latch);
    return {
      ok: res.ok,
      status: res.status,
      contentType,
      bytes: text.length,
      hash,
      text,
      linkHeader: res.headers.get("link"),
      finalUrl,
      hops,
      latch: latch.snapshot(),
    };
  } catch (err) {
    // A refusal must cancel, not merely return. Aborting the shared controller
    // tears down the still-open response stream of the hop that triggered the
    // refusal and guarantees no further request can be issued on this
    // operation — the signal is already aborted before any I/O could start.
    // Abort WITH the refusal as the reason, so the signal and the returned
    // result agree on why the operation stopped.
    const raised = isRetrievalRefusal(err)
      ? err
      : refusal(
          err instanceof Error ? err.message : "Retrieval failed.",
          raw,
          "transport_error",
          "transport",
        );
    // Refusals decided outside a redirect hop still report how deep the chain
    // had travelled when the operation stopped.
    const cause = raised.withChainPosition(
      null,
      hops.filter((h) => h.outcome === "followed").length,
    );

    // Freeze BEFORE aborting: from this instant the latch refuses every dial
    // and every counter advance, so nothing an abort handler or a late
    // continuation attempts can move the ledger. The freeze is permanent —
    // the latch has no reopen path, and a second refusal is recorded as an
    // ignored re-freeze attempt rather than a new reason.
    latch.freeze(cause);
    if (!controller.signal.aborted) controller.abort(cause);
    // Belt and braces: anything still open on this operation is destroyed.
    closeStream(pending);
    reportLatchViolations(latch);
    return {

      ok: false,
      status: null,
      contentType: null,
      bytes: 0,
      hash: null,
      text: null,
      linkHeader: null,
      finalUrl: null,
      hops,
      error: cause.reason,
      refused: isRetrievalRefusal(err),
      diagnostics: cause.diagnostics,
      latch: latch.snapshot(),
    };


  } finally {
    clearTimeout(timer);
    callerSignal?.removeEventListener("abort", onCallerAbort);
  }
}


/** Crude title extraction so a source is identifiable without opening it. */

export function extractTitle(html: string | null): string | null {
  if (!html) return null;
  const m = html.match(/<title[^>]*>([\s\S]{1,300}?)<\/title>/i);
  return m?.[1]?.replace(/\s+/g, " ").trim() || null;
}
