# Developmental provenance — governed knowledge

Major transitions only, recorded where the decision lives.

## 2026-08-07 — Atlas-side knowledge slice

**What changed.** Added the governed-knowledge read layer and the first bounded
research domain.

- New contract `src/contracts/atlas-knowledge/v1` — the only shape that crosses
  the Atlas boundary. Pure and copyable so a consumer compiles against it
  without importing Atlas.
- New module `src/modules/knowledge` — pure shaping (`lib/contract.ts`) plus
  server reads (`lib/query.server.ts`). Read-only by construction.
- New routes `/api/public/v1/knowledge` and `/api/public/v1/knowledge-outcomes`,
  both through the existing gateway pipeline.
- New tables: `knowledge_domains`, `fengshui_traditions`, `fengshui_claims`,
  `fengshui_claim_sources`, `fengshui_claim_contradictions`,
  `fengshui_claim_observations`. Additive; the only seeded row is the
  `feng_shui` domain itself. **No claim content was fabricated.**
- `RefusalStage` gained `privacy`. `GATEWAY_SUBJECT_KINDS` gained
  `knowledge.feng_shui`. Registry manifest gained `knowledge_domain` and
  `fengshui_claim`.

**What it replaced.** Nothing. Before this, Atlas had research intake and
promotion but no way to *publish* reviewed knowledge; consumers could only send
events, observations and proposals.

**Why.** HomeFlow was beginning to need governed knowledge and had no interface
to ask for it. Without this boundary it would have grown its own research and
confidence machinery — the duplication the architecture exists to prevent.

**What was deliberately not done.** HomeFlow was not modified (its `heartbeat4`
naming stands). Saint Nick, proposition scoring and specialist hubs remain
deferred and untouched. No feng shui claims were populated; the schema is a
vessel awaiting reviewed research.

**Rollback.** Set `knowledge_domains.enabled = false` for `feng_shui` — the
endpoint then answers `domain_disabled` and serves nothing. Tables are never
dropped; data is never replaced.
