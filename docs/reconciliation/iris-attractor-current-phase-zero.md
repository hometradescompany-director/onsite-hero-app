# Iris Attractor Current reconciliation review

## Decision and scope

Initiated 7 December 2026. Use canonical Atlas as the review base. The next implementation slice is the migration and caller compatibility review. Phase 1 navigation requires an editor at the exact canonical commit after reconciliation. Commercial endorsement and publication remain Jarrod's separate “Doors open” decision.

| Source | Comparison commit | Root tree |
|---|---|---|
| hometradescompany-director/atlas | `0eb4818fc90882ef74ea210bb73626ef4adbcba1` | `f7b9c48dfa3ba42f68dac0e4a74c1bc01638e9a3` |
| hometradescompany-director/onsite-hero-app and Lovable editor at capture | `01f0c31920c78da5fa074ee9168c8865666435c3` | `aa84a8387b089a59e70e9212b18553ff3c7b8759` |

Lovable compared both complete trees and counted 1,554 matching paths and blobs, 123 differing shared paths, 70 canonical-only paths and 129 editor-only paths. GitHub subsequently showed the editor-linked main at `577687fa45fedf25beecc95ac793567023a8c2bf`. A GitHub compare against the editor comparison commit returned two commits with one net path change, `.lovable/plan.md`. Lovable independently reported its editor clean at the newer pin. The inventory below uses the original comparison commit. Recheck both branch tips before applying any decision.

## Decisions by change set

| Change set | Proposed treatment | Acceptance evidence for implementation |
|---|---|---|
| Portal OTP | Review the editor's 0007 and 0008 migrations, journal, parser, server functions, audit and quote UI as a unit. Keep the caller's staff and active-organization checks before service-role lookup. Preserve the distinction between transport success and quote acceptance. | Record the applied migration ledger for the target environment and a compatible deployment order. Run the PostgreSQL-backed lockout and concurrency cases, report executed and skipped counts, check durable failure counters, successful acceptance and tenant isolation. |
| Property and device guards | Compare editor Drizzle 0006 with the canonical Supabase property and device guard migrations. Map overlapping functions, triggers and grants against the applied schema before choosing which changes to carry forward. | One reviewed forward migration path with historical checksums intact. Verify both guard behaviors after applying to a disposable database. |
| Navigation | Both generated trees include all 164 canonical route imports. The editor adds seven. Preserve existing direct links and the shared signed-out, staff, customer and researcher access behavior in `src/routes/_app.tsx`. Review Codex links and targets together. Regenerate the route tree after source changes. | Exercise old URLs and all affected roles, including unauthorized direct links, on desktop and mobile. Preserve canonical error disclosure in the root and Diamond views. |
| Home capabilities | Entity has underlying source. The agents view is a static registry and Native CRUD operations still need evidence. Reality Generator has no dedicated route in this comparison. Cloud links credential cards and Steward Pilot in the editor. Diamond has existing subroutes. Holonada has a lens. Skills Foundry has diagnostics. More has divergent navigation. | Trace each proposed home to an existing route or contract and demonstrate the behavior before describing it as operational. |
| CI | Retain the canonical versions of the 14 shared workflows while reviewing code. Ten differ only in action revisions. Campaign retained baseline, cohesion baseline, GitHub mirror, and Holons gate also differ in evidence capture, memory settings, Node version, or Chromium coverage. Keep canonical Chromium coverage while evaluating editor harness changes. | Record toolchain versions, browser results, failures and skips. The protected migrations workflow names the quote-decision security test. Collect separate evidence for the OTP suite. |
| Remaining paths | Start from canonical. Review editor-only functionality with its dependencies, shared changes by hunk, generated outputs from their sources, and historical reports as evidence. Inventory membership alone does not establish behavior or justify copying a file. | Attach a disposition and verification result to each path selected for an implementation PR. Recount the remaining delta after each slice. |

## Ohana handoff

Jarrod identified the authenticated GitHub session and authorized initiation. Lovable supplied the pinned inventory. Three read-only reviews covered migration and caller coupling, route compatibility, and all 14 shared workflows. The next steward can begin with the ledger comparison and the OTP caller contract. No database run, compatibility test, deployment, or commercial acceptance is claimed by this review.

## Pinned path inventory

Grouped by Lovable from the two original pins. Prefixes and brace notation compact repeated paths. For exact paths and object IDs, run `git ls-tree -r --full-tree <comparison-commit>` in each respective checkout and join on the full path.

**DIFFERING SHARED (123)**
- `.env.example`
- `.github/workflows/`: campaign1-retained-baseline, cloud-coverage-gate, cohesion-baseline, eyes-doctrine-gate, full-suite-certification, github-mirror, holons-gate, homeflow-boundary-gate, model-commons-guard, normalization-gate, protected-migrations, provenance-docs-gate, security-regression, steward-research-tests (all .yml)
- `.lovable/`: design-system.json, rules/components.md
- root: bun.lock, package-lock.json, package.json, roadmap.md, vitest.config.ts, vitest.e2e.config.ts
- `docs/cohesion-baseline-dashboard.md`
- `e2e/`: atlas-map.spec.ts, fixtures/auth.ts, harness/{global-setup, inpage, locator, page, puppeteer-engine, runner}.ts, permissions.spec.ts, public-entry.spec.ts, route-resolution.spec.ts, shell-navigation.spec.ts
- `mem/doctrine/regulatory-transformation-representation.md`
- `scripts/cohesion/`: validate.mjs, validate.test.ts
- `src/atlas/`: __tests__/subsystems.test.ts, generated/module-inventory.ts, home/__tests__/atlas-home-reconciliation.test.ts, home/model.ts, subsystems.ts
- `src/components/`: AppShell.tsx, PageHeader.tsx, StatusBadge.tsx, htc/EventStream.tsx
- `src/contracts/`: forge-media-handoff/__tests__/federation-boundary.test.ts, product-federation/v0/index.ts
- `src/cropzero/`: adapters/index.ts, index.ts
- `src/`: index.ts, router.tsx, routeTree.gen.ts
- `src/integrations/supabase/`: previewAuthStorage.ts, types.ts
- `src/lib/`: error-page.ts, mcp/index.ts
- `src/library/boundary.ts`
- `src/modules/cloud/providers/google/gateway.server.ts`
- `src/modules/cosmos/components/CosmosConsole.tsx`
- `src/modules/council/lib/council.functions.ts`
- `src/modules/customer-portal/`: hooks/usePropertyHero.ts, lib/portal-audit.ts, lib/quote-portal.functions.ts, lib/street-view.functions.ts
- `src/modules/document-intake/lib/extract.functions.ts`
- `src/modules/gateway/lib/`: admin.functions.ts, capability.ts, event-ingest.ts
- `src/modules/homeflow-sync/audit-export.ts`
- `src/modules/ip-archive/components/`: IpArchiveCard, IpArchiveDashboard, IpArchiveDetailView (.tsx)
- `src/modules/properties/lib/`: __tests__/property-link-auth.test.ts, properties.functions.ts, property-link-auth.ts
- `src/modules/secrets/`: __tests__/secret-bootstrap.test.ts, registry.ts, resolver.server.ts, root.server.ts, types.ts
- `src/modules/security/__tests__/portal-server-function-isolation.test.ts`
- `src/modules/skill-diagnostics/index.ts`
- `src/modules/software/`: __tests__/{attribution-lineage, compass-status, evidence-intake, federation-registry, homeflow-evidence}.test.ts, compass-status.ts, evidence-intake.ts, federation-repository-declarations.ts, federation.ts, github-watch.functions.ts, homeflow-evidence.ts, registry.ts, saved-searches.ts
- `src/modules/steward-induction/lib/induction.functions.ts`
- `src/modules/steward/lib/`: admin-emit.ts, registry.ts
- `src/modules/tenancy/`: __tests__/fixture-ingestion.test.ts, __tests__/security-remediation.test.ts, ingestion/contract.ts, ingestion/import.functions.ts, ingestion/import.server.ts
- `src/modules/trade-assistant/tools/improve-quote-wording/server.functions.ts`
- `src/routes/`: __root.tsx, _app.more.architecture.campaign-identities.tsx, _app.more.cloud.tsx, _app.more.diamond.tsx, _app.more.document-intake.$id.tsx, _app.more.index.tsx, _app.more.module-builder.tsx, _app.more.software.evidence.tsx, _app.more.software.federation.tsx, _app.more.software.index.tsx, _app.more.software.tsx, api/chat.ts, api/public/v1/events.ts, api/public/v1/github-watch-run.ts, index.tsx, portal.quote.$publicToken.tsx

**CANONICAL-ONLY (70)**
- `.lovable/plan.md`
- `docs/`: governance/COLLABORATIVE_PLAN_FIDELITY.md, guardian/DOCTRINE-G-ST-001.md, integration/{atlas-continuity-conformance-receipts-2026-11-16, atlas-v2-recovery-rehearsal-2026-09-20, diamond-federation-verification-2026-10-13}.md, recovery/{lineage-checkpoint-2026-11-24.json, lineage-reconciliation-checkpoint-2026-11-24.md, lovable-atlas-path-inventory-2026-11-24.md, pinned-chamber-evidence-2026-11-27.json}, security/audits/{2026-10-atlas-full-audit-findings.json, 2026-10-atlas-full-audit.md, 2026-12-06-dependency-refresh-ts7-compatibility.md}, security/{dependency-audit-shell-quote-2026-10-13, publication-blockers-cutover}.md, seeds/aloha-ohana-third-seed.md
- `e2e/`: federation-directory.spec.ts, harness/{locator.contract.test, navigation-retry.contract.test, navigation-retry, route-manifest.contract.test, route-manifest, supabase-fixture.contract.test, supabase-fixture}.ts
- `experiments/dias/`: README.md, pilot.json, replay.mjs, study.json
- `mem/`: doctrine/intellectual-roots-lineage-candidate-2026-10-11.md, migrations/inventory-continuation-{2026-10-12, 2026-10-13, 2026-12-07}.json
- `playwright-report/index.html`
- `scripts/recovery/verify-lineage.mjs`
- `src/contracts/message-envelope/`: README.md, __tests__/envelope.test.ts, __tests__/receipts.test.ts, v1/index.ts, v1/receipts.ts
- `src/lib/__tests__/error-message.test.ts`
- `src/modules/devices/__tests__/device-owner-guard.test.ts`
- `src/modules/gateway/`: __tests__/forge-event-route.test.ts, __tests__/forge-event.fixture.ts, __tests__/forge-event.test.ts, lib/forge-event.ts
- `src/modules/guardian-transition/`: __tests__/guardian-transition.test.ts, evaluate.ts, index.ts, types.ts
- `src/modules/security/__tests__/`: mcp-security-lockfiles, publication-blockers, shell-quote-advisory (.test.ts)
- `src/modules/skill-diagnostics/`: __tests__/continuity-conformance.test.ts, continuity-conformance.ts, continuity-fixtures.ts
- `src/modules/software/`: __tests__/federation-directory.test.tsx, __tests__/recovery-rehearsal.test.ts, recovery-rehearsal.ts, saved-searches.test.ts
- `src/modules/triadic-registry/`: __tests__/{history, migration, persistence, registry}.test.ts, history.ts, persistence.server.ts, registry.ts
- `supabase/migrations/`: 20261012201500_triadic_registry_history.sql, 20261013061200_triadic_registry_root_guard.sql, 20261207000000_property_transfer_and_device_owner_guard.sql, 20261207010000_device_owner_trust_guard.sql

**EDITOR-ONLY (129)**
- `.lovable/plan/`: finish-openai-gemini-key-saving-2026-11-15, five-part-pass-dry-runs-steward-reads-mcp-manifest-swarm-han-2026-10-04, fix-openai-key-save-via-google-cloud-connector-wif-2026-11-14, fix-the-four-blocking-deep-scan-findings-2026-12-06, gemini-without-a-key-live-openai-chat-publish-and-history-ch-2026-11-15, hub-tech-codex-bounded-first-slice-declarative-only-2026-10-06, hub-tech-codex-interface-slice-documents-provenance-submissi-2026-10-06, pull-request-lovable-only-and-conflicting-files-to-github-ma-2026-10-13, quote-otp-lockout-fix-that-keeps-the-lockout-counter-2026-12-06, reconcile-lovable-atlas-with-github-main-2026-10-13-2026-10-12, reconciliation-pass-atlas-vs-the-compass-era-lineage-2026-09-15, steward-pilot-dashboard-2026-12-05, two-way-github-sync-for-atlas-2026-11-24, zero-write-reconciliation-matrix-canonical-atlas-3bc0a384-vs-2026-12-06 (all .md)
- `.lovable/system.md`, `AGENTS.md`, `drizzle.config.ts`
- `docs/architecture/`: authority-capability-inspection-2026-10-05.md, hub-tech-codex-v1.md
- `docs/integration/`: atlas-swarm-handoff-v1, compass-lineage-reconciliation-2026-09-15, cross-repo-reconciliation-2026-11-14, deep-scan-blockers-remediation-2026-12-06, ecosystem-activation-receipt-2026-10-07, github-pr-dry-run-2026-10-14, github-reconciliation-dry-run-2026-10-13, homeflow-heartbeat-evidence-2026-12-06, openai-companion-chat-2026-11-14, provider-credential-registry-v1-2026-11-15, screenshot-custody-retry-receipt-2026-10-08, steward-pilot-dashboard-2026-12-06, steward-realtime-pilot-2026-11-25 (all .md)
- `docs/reconciliation/security-matrix-2026-12-07.md`
- `drizzle/migrations/`: 0000_steward_reference_reads_admin_owner_only, 0001_create_codex_documents, 0002_provider_credential_bindings_v1, 0003_codex_record_refused_authority_claims, 0004_steward_feed_private_doorbell, 0005_steward_pilot_dashboard_snapshot, 0006_property_transfer_atomic_org_and_device_owner_guard, 0007_harden_portal_otp_and_document_uploads, **0008_durable_portal_otp_lockout** (.sql); meta/0000–0008_snapshot.json (9 files), meta/_journal.json
- `drizzle/schema.ts`
- `fixtures/`: dry-run/{TBM,TBP,TFP}-90D-2026-05-01.json, parsed/{TBM,TBP,TFP}-90D-2026-05-01.json
- `mem/changes/`: LOVABLE-GITHUB-RECONCILIATION-2026-09-25.md, LOVABLE-GITHUB-RECONCILIATION-2026-10-05.md
- `scripts/`: export-cropzero.d.mts, export-cropzero.mjs, fixtures/dry-run-fixtures.mts, fixtures/parse-fixture-books.py
- `src/components/atlas-public/`: AtlasChamberFallback.tsx, AtlasChamberScene.tsx, AtlasPublicHero.tsx, atlas-public.css, model.ts
- `src/components/cloud/`: OpenAiKeyCard.tsx, ProviderCredentialsCard.tsx
- `src/contracts/atlas-swarm-handoff/`: __tests__/handoff.test.ts, v1/index.ts
- `src/contracts/hub-tech-codex/`: __tests__/contract.test.ts, __tests__/validate.test.ts, v1.ts, validate.ts
- `src/cropzero/`: EVALUATION.md, __tests__/evaluation-package.test.ts, adapters/integrate.ts, examples/platform-integration.ts, package.json
- `src/integrations/supabase/cron-auth.ts`
- `src/lib/`: codex.functions.ts, mcp/__tests__/catalog.contract.test.ts, mcp/profiles.ts, query-client.test.ts, query-client.ts
- `src/modules/companions/`: chat/__tests__/provider-select.test.ts, chat/provider-select.server.ts, registry/__tests__/chinese-chamber.test.ts, registry/chinese-chamber.ts
- `src/modules/customer-portal/lib/`: __tests__/portal-otp-lockout.test.ts, __tests__/portal-otp-security.test.ts, portal-otp-response.ts
- `src/modules/document-intake/lib/__tests__/extract-security.test.ts`
- `src/modules/gateway/`: __tests__/event-name-scope.test.ts, lib/swarm-handoff.functions.ts
- `src/modules/secrets/`: __tests__/openai-credential.test.ts, openai-credential.functions.ts, openai-credential.server.ts, provider-credentials/{__tests__/provider-credentials.test.ts, catalog.ts, functions.ts, resolver.server.ts, secret-manager-errors.ts, service.server.ts}
- `src/modules/security/__tests__/device-guard-migration.test.ts`
- `src/modules/software/`: __tests__/codex-campaign.test.ts, codex-campaign.ts
- `src/modules/steward/lib/`: admin-emit.test.ts, feed-notifications.test.ts, feed-notifications.ts, pilot-metrics-input.test.ts, pilot-metrics-input.ts, pilot-metrics.functions.ts, pilot-metrics.test.ts, pilot-metrics.ts, use-feed-notifications.ts
- `src/modules/tenancy/ingestion/__tests__/import-validator.test.ts`
- `src/routes/`: _app.more.codex-corpus.$id.tsx, _app.more.codex-corpus.index.tsx, _app.more.codex-glossary.tsx, _app.more.codex.tsx, _app.more.steward-pilot.tsx, proof.tsx, provenance.tsx
- `src/types/r3f.d.ts`
