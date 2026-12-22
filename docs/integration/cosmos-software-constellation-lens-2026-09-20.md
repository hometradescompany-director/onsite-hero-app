# Cosmos software constellation lens - 2026-09-20

## Intent

Make the already-reconciled software circumference visible inside the existing Atlas Map without creating a second software registry, graph, repository truth store, or runtime authority surface.

This extends the existing Cosmos projection and Core Constellation. It does not create a new canonical system.

## System Architect gate

### What it owns

Nothing canonical.

The lens owns only spatial presentation of existing Core Constellation identities and their evidence standing.

### What it knows

- Core Constellation software identities;
- repository embodiment observations already retained by Core Constellation;
- Product Federation declaration standing;
- canonical truth-owner and Atlas-edge metadata already projected there.

### What events it emits

None.

Changing map lenses, selecting a star, or rendering a star is not a state transition.

### What relationships it maintains

None persistently.

It projects the existing identity -> repository embodiment -> Atlas edge -> truth owner chain. No new cross-product edges are drawn because Core Constellation does not yet expose a canonical software relationship graph.

## Semantic boundary

The software lens maps reconciliation standing to luminosity:

- reconciled -> bright;
- repository-only -> lit;
- federation-only -> dark.

This luminosity is evidence/reconciliation standing, not runtime health. The normal Cosmos health overlays fail closed to Structure while the software-star lens is active because no canonical runtime telemetry contract for software identities exists yet.

## Why this extends Cosmos

Cosmos already owns geometry and legibility for real Atlas objects. Core Constellation already owns the derived reconciliation projection. Creating a second graph renderer or software map would duplicate both responsibilities.

The adapter therefore consumes Core Constellation and feeds the existing Cosmos renderer.

## Current non-claims

- no live GitHub ingestion has been added;
- no repository polling has been added;
- no new event stream exists;
- no software runtime health is inferred;
- no product-to-product relationship line is invented;
- no repository custody is promoted into authority;
- no World Weaver dependency is introduced.

## Next pressure

The next valid step is a bounded observation adapter that can refresh repository evidence into the existing Core Constellation contract. Only after a canonical relationship source exists should software-to-software constellation lines be drawn.
