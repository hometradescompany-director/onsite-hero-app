# HALO adoption, Iris Phase 1 and hardening sweep

Scope is kept small enough for one economical build run. Anything that turns out heavier stops at its checkpoint and is reported, not forced.

## 1. Hardening sweep (first, cheap, read-only where possible)
Confirm the "said done" items from recent runs actually hold on the current save:
- Saved-conversation commit (e5cb99ee) is in the current history and its owner-only reopen still works.
- Document-extraction and device-approval fixes (de874c4c) are present and their tests pass.
- OTP files and protected migrations are unchanged.
- Background polling is still off; Steward live refresh is still subscribe-only-while-visible.
- Record what was never run: real provider reply, fresh deep scan, live extraction/device test, PostgreSQL OTP cases. Each becomes an explicit open item in roadmap.md rather than a silent gap.

## 2. HALO name change (authorised)
- HALO becomes the official name; CAT/JAZZA stays as a recorded former name so history and old links still resolve.
- Rename the doc and module to HALO, keep a thin CAT/JAZZA re-export alias, update the project rule and memory.
- Still a pure simulation: no tables, no authority, no live wiring.

## 3. Hook HALO into the system (read-only)
- Register HALO in the existing subsystem map as incubation / internal-only / no authority.
- Show its simulation results as an evidence receipt inside Iris (below). It observes; it never approves or writes.

## 4. Iris Phase 1 — three-pane layout on Native CRUD
- Left Workbench: saved sessions (existing owner-scoped history) and status.
- Centre: existing conversation, plus two card types rendered from a small typed message contract: Evidence Receipt and Action Proposal. "Request approval" is shown but disabled until an auditable approval queue exists.
- Right Entity Inspector: read-only view from existing federation/registry data; unknowns stay "unknown".
- Top console strip reuses existing destinations; no new routes removed, no access changes.
- Mobile collapses to tabs.

## 5. Chat with major models
- Add a model picker to the workspace, limited to models the existing setup can really reach: OpenAI (via the owner's stored key, e.g. the current GPT-5 family) and Lovable AI models (Gemini / GPT-5 options).
- "5.6sol" is not a model name I can confirm; I will list only verified model IDs and mark unavailable ones disabled rather than guess.
- Signed-in staff only; no silent fallback to another provider; one real low-cost test reply to prove it works.

## Checkpoints
Stop and report instead of continuing if: model switching needs new keys, the inspector needs new tables, or the sweep finds a broken earlier fix (fix that first).

## Not in this run
Canonical Atlas reconciliation, publishing, sync, the real approval queue, Reality Generator rendering suite.

## Technical details
- Contract: `src/contracts/iris-artifact/v1` (zod) for receipt/proposal payloads, validated client and server.
- Model list: server allowlist in chat route; client sends model id, server rejects unknown ids.
- HALO: `src/modules/halo` with `cat-jazza` alias export; subsystem entry + regenerated inventory.
- Tests: contract validation, model allowlist rejection, HALO alias parity, layout smoke in Puppeteer.
- No migrations, no dependency additions.
