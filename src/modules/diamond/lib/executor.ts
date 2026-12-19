// Diamond — probe executor.
//
// The only place in Diamond that touches a network. Every request is a single
// GET, header-only in effect: response bodies are never read or stored, only
// status, selected headers and content length.
//
// Pure with respect to storage: the caller persists the results.

import { abortRun, checkEnvelope, clampEnvelope, newEnvelopeState, noteRequestFinished, noteRequestStarted } from "./envelope";
import { evaluateDiamondAction } from "./guardian";
import { PROBE_BY_ID, PROBES, totalRequestCost } from "./probes";
import { sameOrigin } from "./scope";
import type {
  DiamondActors,
  DiamondDecision,
  DiamondTarget,
  EnvelopeState,
  ProbeDefinition,
  ProbeId,
  ProbeResult,
  RunEnvelope,
} from "../types";

export interface HttpProbeResponse {
  status: number;
  headers: Record<string, string>;
  /** Bytes reported by the server, when it reports any. */
  contentLength: number | null;
  /** Final URL after redirects, when the fetcher followed any. */
  finalUrl: string;
}

export type Fetcher = (url: string, init: { redirect: "follow" | "manual"; signal: AbortSignal }) => Promise<HttpProbeResponse>;

/** Default fetcher: GET, no credentials, no body read, bounded by a timeout. */
export const defaultFetcher: Fetcher = async (url, init) => {
  const res = await fetch(url, {
    method: "GET",
    redirect: init.redirect,
    signal: init.signal,
    headers: { "user-agent": "Atlas-Diamond/1.0 (governed security validation; passive)" },
  });
  const headers: Record<string, string> = {};
  res.headers.forEach((v, k) => {
    headers[k.toLowerCase()] = v;
  });
  // The body is deliberately discarded without being read.
  try {
    await res.body?.cancel();
  } catch {
    /* nothing to cancel */
  }
  const len = headers["content-length"];
  return {
    status: res.status,
    headers,
    contentLength: len ? Number(len) : null,
    finalUrl: res.url || url,
  };
};

function has(headers: Record<string, string>, name: string): string | null {
  const v = headers[name.toLowerCase()];
  return v === undefined || v === "" ? null : v;
}

function isHtml(headers: Record<string, string>): boolean {
  return /text\/html/i.test(headers["content-type"] ?? "");
}

/** Interpretation of a single probe's response. Never sees a body. */
export function interpret(probe: ProbeDefinition, res: HttpProbeResponse, requestedUrl: string): Omit<ProbeResult, "durationMs"> {
  const h = res.headers;
  const base = { probeId: probe.id, status: res.status };
  const pass = (observation: string) => ({ ...base, outcome: "pass" as const, observation });
  const fail = (observation: string) => ({ ...base, outcome: "fail" as const, observation });
  const meh = (observation: string) => ({ ...base, outcome: "inconclusive" as const, observation });

  switch (probe.id) {
    case "https.enforced": {
      if (requestedUrl.startsWith("https://")) {
        return pass("Target origin is already HTTPS; no plain-HTTP entry point was tested.");
      }
      const loc = has(h, "location");
      if (res.status >= 300 && res.status < 400 && loc?.startsWith("https://")) {
        return pass(`Plain HTTP redirects to HTTPS (${res.status} → ${new URL(loc).origin}).`);
      }
      return fail(`Plain HTTP returned ${res.status} without redirecting to HTTPS.`);
    }
    case "headers.hsts": {
      const v = has(h, "strict-transport-security");
      if (!v) return fail("No Strict-Transport-Security header on the site root.");
      const m = /max-age=(\d+)/i.exec(v);
      const age = m ? Number(m[1]) : 0;
      return age >= 15_552_000
        ? pass(`Strict-Transport-Security present with max-age=${age}.`)
        : fail(`Strict-Transport-Security present but max-age=${age} is below six months.`);
    }
    case "headers.csp": {
      const v = has(h, "content-security-policy") ?? has(h, "content-security-policy-report-only");
      return v ? pass("A Content-Security-Policy is served.") : fail("No Content-Security-Policy header on the site root.");
    }
    case "headers.frame_options": {
      const xfo = has(h, "x-frame-options");
      const csp = has(h, "content-security-policy") ?? "";
      if (xfo || /frame-ancestors/i.test(csp)) return pass(`Clickjacking protection present (${xfo ?? "CSP frame-ancestors"}).`);
      return fail("Neither X-Frame-Options nor a CSP frame-ancestors directive is served.");
    }
    case "headers.content_type_options": {
      const v = has(h, "x-content-type-options");
      return v?.toLowerCase() === "nosniff" ? pass("X-Content-Type-Options: nosniff is set.") : fail("X-Content-Type-Options: nosniff is not set.");
    }
    case "headers.referrer_policy": {
      const v = has(h, "referrer-policy");
      return v ? pass(`Referrer-Policy: ${v}.`) : fail("No Referrer-Policy header is served.");
    }
    case "headers.permissions_policy": {
      const v = has(h, "permissions-policy");
      return v ? pass("A Permissions-Policy is served.") : fail("No Permissions-Policy header is served.");
    }
    case "headers.server_disclosure": {
      const powered = has(h, "x-powered-by");
      const server = has(h, "server");
      const versioned = server ? /\d+\.\d+/.test(server) : false;
      if (powered) return fail(`X-Powered-By discloses '${powered}'.`);
      if (versioned) return fail(`Server header discloses a version: '${server}'.`);
      return pass(`No stack disclosure beyond '${server ?? "no Server header"}'.`);
    }
    case "cookies.flags": {
      const raw = has(h, "set-cookie");
      if (!raw) return pass("No cookies were set on an unauthenticated root request.");
      // Attribute names only. Cookie names and values are not recorded.
      const secure = /;\s*secure/i.test(raw);
      const httpOnly = /;\s*httponly/i.test(raw);
      const sameSite = /;\s*samesite=/i.test(raw);
      const missing = [!secure && "Secure", !httpOnly && "HttpOnly", !sameSite && "SameSite"].filter(Boolean) as string[];
      return missing.length === 0
        ? pass("Cookies set on the root response carry Secure, HttpOnly and SameSite.")
        : fail(`A cookie set on the root response is missing: ${missing.join(", ")}.`);
    }
    case "cors.wildcard": {
      const v = has(h, "access-control-allow-origin");
      const creds = has(h, "access-control-allow-credentials");
      if (v === "*" && creds?.toLowerCase() === "true") return fail("Wildcard CORS origin combined with credentialed requests.");
      if (v === "*") return meh("Wildcard CORS origin on a public endpoint; acceptable only if the endpoint is genuinely public.");
      return pass(v ? `CORS origin is scoped to '${v}'.` : "No permissive CORS header on this endpoint.");
    }
    case "robots.present": {
      return res.status === 200 ? pass("robots.txt is served.") : fail(`robots.txt returned ${res.status}.`);
    }
    case "secrets.dotenv_exposed":
    case "secrets.git_config_exposed": {
      if (res.status === 200) {
        // A single-page app answers every unknown path with its HTML shell.
        // That is not exposure, and the Content-Type says so without reading
        // one byte of the body. Absence of the file stays distinguishable
        // from absence of evidence (Preserve the Path).
        if (isHtml(h)) {
          return meh(
            "The path returned 200 but served HTML — the single-page fallback, not a dotfile. No file content was read.",
          );
        }
        return fail(
          `The path returned 200 with ${res.contentLength ?? "an unknown number of"} bytes and a non-HTML content type. The body was NOT read; treat as exposed until proven otherwise.`,
        );
      }
      return pass(`The path is not served (${res.status}).`);
    }
    case "sourcemap.exposed": {
      if (res.status !== 200) return pass(`No source map at the conventional path (${res.status}).`);
      if (isHtml(h)) {
        return meh("The source-map path returned the single-page HTML fallback, not a map. No map is served here.");
      }
      return fail("A production source map is publicly served.");
    }
    case "public_api.unauthenticated_surface": {
      if (res.status === 401 || res.status === 403) return pass(`Unauthenticated read refused (${res.status}).`);
      if (res.status === 404) return meh("Endpoint not present; nothing to assess on this path.");
      if (res.status >= 200 && res.status < 300) {
        const bytes = res.contentLength;
        return bytes !== null && bytes > 2048
          ? fail(`Unauthenticated GET returned ${res.status} with ${bytes} bytes — verify by hand that no private records are included.`)
          : meh(`Unauthenticated GET returned ${res.status} with ${bytes ?? "an unknown"} bytes; small enough to be a health payload.`);
      }
      return meh(`Unexpected status ${res.status}.`);
    }
    default:
      return meh("No interpreter for this probe; recorded as inconclusive rather than guessed.");
  }
}

export interface RunPlan {
  target: DiamondTarget;
  actors: DiamondActors;
  origin: string;
  probeIds: ProbeId[];
  envelope: RunEnvelope;
  emergencyStop: boolean;
  /** When true every probe is refused: discovery is never authorisation. */
  discoveredByAgent?: boolean;
  /**
   * Re-reads the target and its permission immediately before each probe, so a
   * permission withdrawn while the run is underway stops the next request.
   * Returning null or throwing halts the run: unknown permission is no permission.
   */
  refreshTarget?: () => Promise<DiamondTarget | null>;
}

/**
 * Streaming observers. Called as each probe settles so a caller can persist
 * (and therefore broadcast) progress while the run is still in flight.
 * Observer failures are swallowed: reporting must never alter a run.
 */
export interface RunObservers {
  onResult?: (result: ProbeResult, progress: { completed: number; planned: number }) => void | Promise<void>;
  onRefusal?: (refusal: { probeId: ProbeId; decision: DiamondDecision; requestUrl: string }) => void | Promise<void>;
}


export interface ExecutedRun {
  results: ProbeResult[];
  /** Guardian refusals, one per blocked probe. Never discarded. */
  refusals: { probeId: ProbeId; decision: DiamondDecision; requestUrl: string }[];
  state: EnvelopeState;
  aborted: boolean;
  abortReason: string | null;
}

/**
 * Execute the passive baseline against one origin, serially, under the
 * envelope. Every probe is re-evaluated by the Guardian immediately before it
 * runs — an approval or attestation that expires mid-run stops the run.
 */
export async function executeRun(
  plan: RunPlan,
  fetcher: Fetcher = defaultFetcher,
  observers: RunObservers = {},
): Promise<ExecutedRun> {
  const envelope = clampEnvelope(plan.envelope);
  let state = newEnvelopeState();
  const results: ProbeResult[] = [];
  const refusals: ExecutedRun["refusals"] = [];
  const planned = plan.probeIds.length;

  const emitResult = async (result: ProbeResult) => {
    results.push(result);
    try {
      await observers.onResult?.(result, { completed: results.length, planned });
    } catch (e) {
      console.error("[diamond] result observer failed", e instanceof Error ? e.message : e);
    }
  };
  const emitRefusal = async (refusal: { probeId: ProbeId; decision: DiamondDecision; requestUrl: string }) => {
    refusals.push(refusal);
    try {
      await observers.onRefusal?.(refusal);
    } catch (e) {
      console.error("[diamond] refusal observer failed", e instanceof Error ? e.message : e);
    }
  };

  if (totalRequestCost(plan.probeIds) > envelope.maxRequests) {
    state = abortRun(state, `Plan of ${plan.probeIds.length} probes exceeds the ${envelope.maxRequests}-request envelope.`);
    return { results, refusals, state, aborted: true, abortReason: state.abortReason ?? null };
  }

  for (const probeId of plan.probeIds) {
    const probe = PROBE_BY_ID.get(probeId);
    if (!probe) {
      // Unknown probes fail closed: emit inconclusive rather than silently
      // skipping, so the absence of a result is never mistaken for a pass.
      await emitResult({
        probeId,
        outcome: "inconclusive",
        observation: `No definition found for probe '${probeId}'; treated as inconclusive rather than guessed.`,
        absenceKind: "unknown",
        durationMs: 0,
      });
      continue;
    }
    const requestUrl = new URL(probe.path, plan.origin).toString();

    // Wait out the rate limit first, so the Guardian evaluates a state that
    // can actually proceed. A refusal must mean a boundary, not a delay.
    let pre = checkEnvelope(envelope, state);
    while (!pre.ok && !pre.abort && pre.waitMs > 0) {
      await new Promise((r) => setTimeout(r, pre.waitMs));
      pre = checkEnvelope(envelope, state);
    }

    let currentTarget: DiamondTarget = plan.target;
    if (plan.refreshTarget) {
      let fresh: DiamondTarget | null = null;
      try {
        fresh = await plan.refreshTarget();
      } catch (e) {
        console.error("[diamond] permission re-check failed", e instanceof Error ? e.message : e);
      }
      if (!fresh) {
        const reason = "Permission for this target could not be confirmed before the next request; the run stopped.";
        await emitResult({ probeId, outcome: "refused", observation: reason, absenceKind: "rejected", durationMs: 0 });
        state = abortRun(state, reason);
        break;
      }
      currentTarget = fresh;
    }

    const decision = evaluateDiamondAction({
      intent: "run_probe",
      tier: probe.tier,
      target: currentTarget,
      actors: plan.actors,
      requestUrl,
      envelope,
      envelopeState: state,
      emergencyStop: plan.emergencyStop,
      discoveredByAgent: plan.discoveredByAgent,
    });

    if (!decision.permitted) {
      await emitRefusal({ probeId, decision, requestUrl });
      await emitResult({
        probeId,
        outcome: "refused",
        observation: decision.reason,
        absenceKind: "rejected",
        durationMs: 0,
      });
      // An envelope or emergency-stop refusal halts the whole run.
      if (decision.refusals.some((r) => r.startsWith("Envelope:") || r.includes("emergency stop"))) {
        state = abortRun(state, decision.refusals.join(" "));
        break;
      }
      continue;
    }

    const started = Date.now();
    state = noteRequestStarted(state, started);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), Math.min(10_000, envelope.maxDurationMs));
    let settled: ProbeResult;
    try {
      const res = await fetcher(requestUrl, {
        redirect: probe.id === "https.enforced" ? "manual" : "follow",
        signal: controller.signal,
      });
      // Redirect containment: if the fetcher followed a redirect, the final
      // URL must remain within the same origin as the requested URL.
      // Redirects must never silently widen scope to a different origin.
      if (res.finalUrl && res.finalUrl !== requestUrl && !sameOrigin(res.finalUrl, requestUrl)) {
        settled = {
          probeId,
          outcome: "inconclusive",
          observation: `Redirect escape detected: the request to '${requestUrl}' was redirected to '${res.finalUrl}', which is a different origin. Redirects do not grant scope. The probe was stopped before the cross-origin destination was evaluated.`,
          absenceKind: "rejected",
          durationMs: Date.now() - started,
        };
      } else {
        settled = { ...interpret(probe, res, requestUrl), durationMs: Date.now() - started };
      }
    } catch (e) {
      settled = {
        probeId,
        outcome: "inconclusive",
        observation: `No response could be observed: ${e instanceof Error ? e.message : "unknown transport error"}.`,
        absenceKind: "not_locatable",
        durationMs: Date.now() - started,
      };
    } finally {
      clearTimeout(timer);
      state = noteRequestFinished(state);
    }
    await emitResult(settled);
  }

  return { results, refusals, state, aborted: state.aborted, abortReason: state.abortReason ?? null };
}


export { PROBES };
