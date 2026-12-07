# Roadmap

## Active

- [x] Verify document extraction caller ownership and device-approval blockers; caller-only storage, strict verified approval roles, focused/full regressions and basic scan passed. Device table confirmed absent; both findings marked fixed. No publication or deployed writes; deep rescan and live authenticated regressions not run.

- [x] Native CRUD saved-thread discovery/resume connected to existing owner-scoped companion lifecycle; authenticated synthetic save/deduplication/reload, mobile restoration and foreign-owner denials verified. Unsupported actions disabled; synthetic data removed; no model call or publication.

- [x] Native CRUD conversational slice: generated inventory/classification repaired; authenticated companion transport reused; no-cost mock streaming/session/mobile/anonymous route checks passed. Unsupported lifecycle/providers/tools disabled; saved history round-trip unverified. Canonical exact-HEAD publication gate remains held.

- [x] Bounded HomeFlow Heartbeat correction: same repository observation, dated public-publication evidence, production release version still unwitnessed; no HomeFlow changes or publication.

- [x] Steward pilot dashboard: connection/recovery telemetry, authenticated measurement history, activity/Run charts, dry-run-first snapshot recording, Chromium owner/anonymous checks, no polling; no publish. Existing shared-header mobile overflow remains outside this dashboard.

- [x] Steward mini-feed notification pilot: authenticated query, coalesced private doorbell, real socket recovery, visibility-emulated focus/hidden checks; global background interval guard; baseline/activity/Run receipt recorded, no publication.
- [ ] Steward rollout expansion — held: needs authorized publication and comparable deployed database/Realtime/Run measurement windows; no savings established yet.

- [~] Replace Playwright with Puppeteer browser harness (Chromium-only, WebdriverIO-ready adapter); migrate e2e suites, scripts, workflow (revert PR #248 runner pin), lockfiles; PR #252 stays open untouched.

- [ ] Swarm live hand-off — blocked: no deployed Swarm Home Hub ingress (POST /swarm-home/events) exists to point SWARM_HANDOFF_URL at.
- [x] Codex corpus pages, glossary, campaign-lens projection (2026-10-06).
- [x] Submit example Codex document and confirm it lands in Documents.

- Enable Google Cloud for Atlas (Vertex, BigQuery, Cloud Storage, Cloud Run, Secret Manager, Drive, Maps) using existing connectors/secrets where possible.


## This pass (2026-09-09, corrected scope)

- [x] Keep `seed.wearable-hud` promoted (desktop + mobile views); keep `seed.wearable-hud-ar` deferred.
- [x] Report the Diamond identity conflict; split the bounded Atlas interface onto its own
      seed identity with an append-only corrective receipt; return
      `seed.diamond-runtime-expansion` to deferred. Historical receipt preserved.
- [x] Registry mapping of the manifest definitions to owner modules — inspection only,
      drift reported separately. No manifest, database or mirror write.
- [x] HomeFlow evidence-intake surface inside Atlas. Typed absences preserved; nothing
      recorded as canonical.
- [x] Publication held. Historical September Home state was `Evidence needed · 2`; December evidence reconciliation leaves one production release-version gap.

## Held / requires authority

- Publishing the Home page.
- Applying any registry manifest correction from the dry-run report.
- Promoting any HomeFlow intake draft into canonical declarations.
- AR glasses embodiment, Threshold Guardian runtime, Diamond runtime/commercial expansion.

## P0 polymorphic scope hardening (2026-09-15)

- [x] Make entity scope resolution fail closed: unknown/unsupported/missing/unresolved
      must never be equivalent to Atlas-global.
- [x] Preserve `legacy_customer` lineage by resolving through the canonical customer id.
- [x] Relationship write guard must refuse unresolved endpoints, service-role included.
- [x] Focused regression coverage + live verification of the nine stated cases.
- [ ] (Paused, next turn) Finish the three synthetic fixture book loads.

## P0 identity-integrity hardening (2026-09-15)

- [x] Ledger truth verification: null or dangling targets are typed stale, never success.
- [x] Resolve-before-create for customer / property / customer↔property, org-scoped only.
- [x] `adopted_existing` decision recorded with evidence in the existing ledger fields.
- [x] Dry-run mode with zero writes and per-record decisions.
- [x] Focused tests (17) + typecheck.
- [ ] (Held, requires authority) TestBrush dry-run report — parsed payload not present in
      this environment; recorded as a typed absence.
- [ ] (Held, requires authority) Live reconciliation of the 42 customer pairs.

## Compass lineage reconciliation (2026-09-15)

- [x] Declare the three unregistered workspace projects with typed unknowns.
- [x] Correct the Diamond Shield Suite project id; prior claim preserved as superseded.
- [x] Record the Reaction Studio / Skills Foundry display-name drift by id.
- [x] Compass maturity ladder mapped to federation edge states (derivation one-way).
- [x] Federation + compass-status tests (245 in the software suite) and typecheck.
- [ ] (Held, requires authority) Inspect Diamond Shield Suite and Causal Trajectory.
- [ ] (Held, requires authority) Correct the Compass-side claims (Property Hubs BUILT,
      Tradie Onboarding BUILT, Stewardship PLANNED) at their source.
- [ ] (Held, requires authority) GitHub push of this reconciliation pass.

## Five-part pass + authority architecture (2026-10-05)

- [x] Parse TestBrush / TestFlow / TestBuilt books; zero-write dry-run (TFP 1,070 and TBM 807 would insert cleanly; TBP blocked by 556 stale mappings + 2 changed customers).
- [ ] Live fixture loads — blocked: needs user approval after dry-run reports; TBP needs reconciliation first.
- [x] Steward reference tables locked to admin/owner reads; induction reads narrowed server-side.
- [x] MCP manifest regenerated from registered tools (29).
- [x] Atlas -> Swarm hand-off contract + server functions (fail closed).
- [x] Align Atlas hand-off with Swarm PR #416 ingress (top-level fields, 202 ack + correlation check)
- [x] Canonical spec docs/integration/atlas-swarm-handoff-v1.md (#416 merged; distinct from #417 peer handshake)
- [x] Gateway client swarm-home-hub + observe:event narrowed to swarm.work.result (enforced in events route)
- [x] Swarm return reporter (swarm.work.result) written + tested locally; pushed to PR #417 branch with CI typecheck fix
- [x] Swarm Atlas gateway token issued (hash in DB; raw in Atlas secret SWARM_ATLAS_GATEWAY_TOKEN, prefixed atlas_gw_); authenticated result delivery verified
- [ ] Swarm live round trip — blocked: no deployed Swarm host; SWARM_HANDOFF_URL/SWARM_HANDOFF_TOKEN unset.
- [x] Branch checkpoint dry-run vs GitHub main (39 new, 18 changed, 1 GitHub-only).
- [ ] Push checkpoint branch — blocked: user approval of dry-run.
- [x] Authority/identity/capability inspection + staged plan written.
- [ ] Authority stages 1–6 — blocked: user approval per stage.

## Bounded declaration reconciliation (2026-11-14 Australia/Brisbane)

- [x] Correct existing Trade/Property/HomeFlow/Diamond evidence and store native ten-repository receipt; operational federation remains separately scoped.
- [ ] OpenAI companion chat: key saved to Secret Manager 2026-11-15T09:28Z (atlas-openai-api-key); live chat reply not yet tested

## Provider credential registry V1 (2026-11-15)

- [x] OpenAI/Gemini provider catalog, tenant-scoped bindings (owner, purpose, 90-day default expiry), references + fingerprints only, owner/admin + active-organisation steward checks, revoke, server-side check.
- [x] First real save — atlas-openai-api-key created 2026-11-15T09:28Z. Save-history audit was silently failing (system_events upsert vs partial index); fixed in adminEmitEvents, today’s 3 records not backfilled.
- [ ] Companion chat reading tenant bindings — not wired (declared runtimeConsumers: []); needs its own approval.
- [ ] Deferred, unchanged: MTP execution route; Gemini chat model selector.
