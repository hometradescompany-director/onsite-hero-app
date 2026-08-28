# Atlas architecture guide

Atlas is the **federation host and constitutional orchestration layer**. Its
permanent spine is:

**Identity · Events · Relationships · Evidence · Stewardship**

Everything else is a projection over that spine. Interfaces are windows, never
additional truth stores.

> **Historical note.** An earlier version of this file described Atlas as a CRM
> app organised into `dashboard / jobs / customers / quotes / pricing` modules.
> That map is preserved below under *Historical: the CRM-era map* because it
> still accurately describes the HTC code that is physically inside this
> repository today. It is no longer a description of what Atlas *is*.

## Layers

| Layer | What lives there |
| --- | --- |
| Atlas shared substrate | Spine layers, registries (`src/modules/registry`), gateway, contracts (`src/contracts`), auditability, event spine |
| Industry / domain hubs | HTC Hub, Cosmos, Diamond — domain projections over the substrate |
| Deep standalone product holons | HomeFlow, Alice Chess, World Weaver — their own repos, releases and domain models |
| Nested projections | Bounded Atlas mounts of a deep product; a door into a sovereign room, never furniture copied into the lobby |
| Federation contracts | `ProductFederationContract/v0` (declaration), `AtlasHostContract/v1` (narrow guest capability seam), `atlas-entity/v1`, `atlas-event/v1`, `atlas-knowledge/v1`, `homeflow-boundary/v1` |
| Historical / prototype / tooling | Atlas Harmony Hub, Mythic Companions, Hub Architect Helper — provenance artifacts, never live products |

## Federation

Account-level topology is declared once, in the Software Hub:

- Contract: `src/contracts/product-federation/v0/index.ts`
- Registry: `src/modules/software/federation.ts`
- Surface: `/more/software/federation`

Rules the contract makes executable:

- one identity may hold two embodiments, but never two truths;
- a connection is a channel, not an authority grant;
- standalone absence is valid for `nested_only`, `fused_pending_extraction`,
  `declared_planned`, `historical`, `prototype` and `tooling`;
- a live Atlas mount must name a product identity, a truth owner and evidence;
- unknown stays unknown; it is never inferred from intent;
- `historical` / `prototype` / `tooling` cannot present as live deep products.

## HTC: a still-fused evolutionary state

HTC (Home Trades Hub) is a domain hub whose runtime is **still fused inside
Atlas**. Its embodiment state is `fused_pending_extraction`. Product-specific
HTC code remaining physically in `src/modules/{jobs,quotes,customers,pricing,…}`
and `src/components/htc/` is an evolutionary state, not a design endpoint.
Extraction is not authorised; do not treat the fusion as permission to add new
product-layer features to Atlas.

## Repository layout

```
src/
  contracts/            – versioned boundary contracts (host, federation, HomeFlow, knowledge)
  atlas/                – Atlas shell, spatial home, manifest
  modules/
    registry/           – Universal Registry Framework (DOCTRINE.md, KERNEL.md)
    software/           – Software Hub: products, repos, modules, federation topology
    integration/        – HomeFlow bridge (inbound, outbox, drain, metrics)
    eyes/               – read-only observation layer (Chippy)
    holons/             – 187 template identities (no advisory capability)
    saint-nick/         – wisdom distribution projection
    <htc domain>/       – jobs, quotes, customers, pricing, services, settings (fused)
  routes/               – TanStack file-based routes
  shared/               – cross-module components, config, types, utils
mem/                    – doctrine, protocols, features, changes
docs/integration/       – dated implementation and reconciliation records
```

## Adding something new

Run `.agents/skills/system-architect/SKILL.md` as a gate first, then answer, in
writing: what does it own, what does it know, what events does it emit, what
relationships does it maintain. Decision order: extend an existing registry →
generalise it → add a branch under a spine layer → new registry as last resort.

---

## Historical: the CRM-era map

Kept verbatim in substance because it still describes the fused HTC code.

The app was organised into **modules** (vertical slices per business area) and
**shared** code. Route files stay in `src/routes/` because TanStack Router uses
file-based routing; each route file is a thin page importing its logic from the
matching module.

- `dashboard/` – today view
- `jobs/` – jobs list + detail
- `customers/` – staff customer pages + customer portal
- `quotes/` – quote DB access, types, helpers
- `business-rules/` – operating rules + status lifecycles
- `pricing/` – formula calculator + pricing config re-exports
- `services/` – pricebook / library / templates
- `settings/` – "more" hub + sub-pages

Still-binding rules from that era:

- **Pricing is the single source of truth.** Labour rates, margins, GST,
  minimum charges, quoting allowances and pay bands live in
  `src/shared/config/pricing.ts`; the calculator is
  `src/modules/pricing/formula.ts` (`calculatePricing`). Never duplicate these
  numbers inside a page.
- **Modules own their domain logic.** Route files import from
  `@/modules/<area>` or `@/shared/*` rather than redefining constants.
- **Shared components stay shared** (`src/shared/components/`, `@/components/ui/*`).
- **Routing is unchanged.** Files in `src/routes/` drive URLs.
