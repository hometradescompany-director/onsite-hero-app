# Diamond Shield Hardening Receipt — Agent 2

**Date:** 2026-08-31  
**Agent scope:** Least-reach network containment (Shield Hardening Request v1.1, focused pass)

---

## Files changed

| File | Change |
|------|--------|
| `src/modules/diamond/lib/scope.ts` | Added `parseAndNormalise`, `sameOrigin`, port-aware `urlInScope`, expanded `scopeIsOverBroad` |
| `src/modules/diamond/lib/executor.ts` | Added `discoveredByAgent` to `RunPlan`; redirect-escape detection after every probe fetch |
| `src/modules/diamond/__tests__/scope-hardening.test.ts` | 42 new regression tests (new file) |

---

## What changed

### `scope.ts`

- **`parseAndNormalise(rawUrl)`** — rejects fragment identifiers (silently stripped by WHATWG parser), validates round-trip serialisation to catch percent-encoding / back-slash confusion tricks, refuses non-http(s) schemes and inline credentials before the URL is used anywhere.
- **`sameOrigin(a, b)`** — pure helper comparing WHATWG `origin` of two URL strings. Used by the executor to detect cross-origin redirect escapes.
- **`urlInScope` — port identity** — a URL carrying an explicit non-default port (e.g. `:8443`, `:80` on HTTPS) is now refused. Non-default ports identify distinct services; they require their own scope registration.
- **`scopeIsOverBroad` — expanded public-suffix list** — covers `gov`, `edu`, `mil`, `int`, `biz`, `info`, `co.nz`, `co.za`, `com.br`, `com.ar`, `com.mx`, `org.uk`, `net.au`, `org.au`, `gov.au`, `gov.uk`, `ac.uk`, `me.uk`, `ltd.uk`, `plc.uk`. Also rejects interior wildcards (`sub.*.example.com`) and bare two-label public suffixes (`co.uk` without wildcard).

### `executor.ts`

- **`RunPlan.discoveredByAgent`** — optional field threaded through to `evaluateDiamondAction`. A run on a discovered target is refused at every probe before any network request is issued.
- **Redirect-escape detection** — after every probe fetch, if `res.finalUrl` differs from `requestUrl` and is not same-origin, the result is recorded as `inconclusive` with an explicit redirect-escape observation. No cross-origin redirect is silently accepted.

---

## Tests run

```
npm run test -- src/modules/diamond
```

Result: **5 test files, 113 tests — all pass.**

New tests in `scope-hardening.test.ts`:
- Scope widening (adjacent hosts, parent domain, TLD mismatch, suffix confusion)
- Wildcard / public-suffix escape (10 public-suffix patterns, interior wildcards, single-label depth)
- Redirect escape (cross-origin, same-origin, equal-URL baseline, no foreign requests)
- URL confusion (credentials, fragment, non-default port, javascript:, data:, relative URL)
- `sameOrigin` utility (identical, different host/scheme/port, malformed)
- Discovered-target escalation (zero requests issued)
- Envelope exhaustion (pre-run cost, pre-exhausted state abort)

---

## Residual risks

- **Port-qualified scope entries are not yet supported.** If an operator legitimately needs to test a non-standard port, they currently receive a refusal. A future pass could add `host:port` entries to `TargetScope.includeHosts` with explicit operator attestation.
- **Public-suffix list is a static allowlist.** The WHATWG Public Suffix List has ~9 000 entries. The current guard covers common registries but is not exhaustive. For full coverage, integrate `psl` or `tldts` in a future pass.
- **`redirect: "follow"` is still used for most probes.** The redirect-escape detection fires *after* the follow, so the cross-origin destination receives exactly one request before the result is rejected. A future pass could switch all non-`https.enforced` probes to `redirect: "manual"` and interpret 3xx responses directly, eliminating that one request.

## Deliberate deferrals

- Authenticated-probe path: no credential-handling code added. Deferred as per the hardening request.
- Public-suffix list integration (external library): deferred; static list is sufficient for this pass.
- Full `redirect: "manual"` for all probes: deferred; single-request cost before detection is acceptable given the scope check already refuses the result.
- DNS expansion, crawling, path discovery: confirmed absent; no code touches these paths.
