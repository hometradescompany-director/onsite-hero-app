# Media provider lifecycle federation pass — 2026-09-20

## Pre-write ownership gate

- **Owns:** Media Forge owns provider/model lifecycle and media execution truth.
  Atlas owns only the bounded evidence/federation projection.
- **Knows:** Forge knows provider/model IDs, lifecycle standing, service-health
  observations and replacement relationships. Atlas knows only typed
  observations and opaque references crossing the seam.
- **Emits:** Forge may emit lifecycle/health observations. Atlas may record the
  receipt as evidence but does not become provider truth.
- **Maintains:** Forge maintains provider -> model -> capability -> lifecycle
  observation relationships. Atlas maintains Forge identity -> contract ->
  bounded observation/evidence relationships.

## Duplicate-system search

The existing `ForgeMediaHandoff/v1` contract owns artifact/derivative evidence,
not provider lifecycle. `ProductFederationContract/v0` declares product
topology but does not encode model-level lifecycle observations. This pass adds
one narrow evidence contract rather than a registry or provider executor.

## Boundary

`ForgeProviderObservation/v1` is evidence only. It structurally refuses raw
media, prompt text, PII, credentials and authority. Provider/model execution
remains in Media Forge.

## Current trigger

OpenAI's first-party video documentation was observed on 20 September 2026 as
marking the Videos API and listed Sora 2 models deprecated with shutdown on
24 September 2026. The cited notice names no successor, so replacement remains
typed unknown.

Revalidate this external claim before future migration work. The contract itself
is provider-neutral and remains valid independently of this specific incident.
