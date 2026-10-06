# Hub Tech Codex — Bounded First Slice (Declarative Only)

## What this is

Hub Tech Codex becomes Atlas's canonical codex layer: the compressed vocabulary any external system must speak to be treated as *potential source* without becoming *potential danger*. It is the format layer under the "new-age interface for any and everything" — the shared invariant Atlas can recognise from any source.

This slice is **declarative only**: schema, doctrine, tests. No runtime, no database writes, no imports executed, no authority granted.

## Standing constraints honored

- Trades Hub stays deferred; no HTC-scoped content is built here.
- Everything is both potential source and potential danger — the codex encodes a fail-closed intake posture, not an open door.
- Atlas spine unchanged: Identity · Events · Relationships · Evidence · Stewardship. The codex is a vocabulary *over* the spine, never a sixth layer.
- No push to GitHub; no publish; no migration.

## What it is not

Not a new registry, not a UI surface, not an ingest path, not federation authority. No project is remixed; no other Lovable project is touched.

## Slice contents

1. **`src/contracts/hub-tech-codex/v1.ts`** — Zod-typed codex primitives:
   - Typed spine references (identity / event / relationship / evidence / stewardship handles — opaque, never PII).
   - A provenance envelope (origin system, captured-at, attributed-by) required on every codex unit.
   - Typed absence as first-class (never-existed / cannot-locate / superseded / unresolvable).
   - A **danger gate** on every unit: declared source kind, trust tier, and explicit refuse conditions — unknown source kinds are rejected by construction, not by convention.
   - Versioned and additive-only; breaking changes become v2, never edits to v1.
2. **`docs/architecture/hub-tech-codex-v1.md`** — doctrine document answering the four registry questions (what it owns, knows, emits, maintains) and stating plainly: the codex conveys vocabulary and provenance, never authority.
3. **Contract tests** (`src/contracts/hub-tech-codex/__tests__/`) — valid/invalid envelope cases, typed-absence round trip, and fail-closed rejection of unknown source kinds.
4. **Typecheck + focused tests only.** No server functions, no routes, no schema changes.

## Explicitly deferred (named, not silent)

- Any ingest execution or converter adapters.
- MCP/MCP-manifest surfacing of codex tools.
- Any authority or permission widening.
- Any trades-domain vocabulary content (deferred with the Hub).

## Verification

- Focused vitest run for the new contract tests.
- `tsgo` typecheck.
- Report exactly what was implemented and what remains deferred.
