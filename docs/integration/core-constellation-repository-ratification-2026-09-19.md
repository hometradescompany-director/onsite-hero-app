# Core constellation repository ratification — 2026-09-19

## Event

Following the Core Constellation merge (PR #47), the derived projection exposed five
repository observations without a matching current federation declaration.

This pass reconciles those observations without promoting repository custody into
runtime capability.

## Identity outcomes

| Observed repository | Governing federation identity | Standing |
| --- | --- | --- |
| `skills-foundry` | `skills-foundry` | standalone research programme; product-owned procedure truth |
| `trade-hubs` | `trade-hubs` | custody shell; declared planned; no implementation inferred |
| `property-hubs` | `property-hubs` | custody shell; declared planned; no implementation inferred |
| `media-forge` | `world-weaver` | one lineage: Media Forge root product, World Weaver first application surface |
| `Swarm-Home-Hub` | `swarm-home-hub` | public tooling identity; purpose and truth boundary unresolved |

## Architectural ownership

- **Owns:** stable federation identity declarations.
- **Knows:** repository custody observations and each repository's self-described boundary.
- **Emits:** no runtime events in this version.
- **Maintains:** identity → repository embodiment → Atlas edge → truth owner → provenance.

The projection remains read-only. No declaration creates a token, endpoint, mount,
database handle, deployment, permission grant or shared mutable store.

## Evidence standing

- Skills Foundry and Media Forge are grounded in their repository README boundary statements.
- Trade Hubs and Property Hubs are observed empty repositories. Their product intent is a
  steward declaration; implementation remains absent.
- Swarm Home Hub has a minimal public README only. Its durable purpose, authority model and
  Atlas relationship stay unresolved.
- A repository lookup miss elsewhere remains `cannot-locate`, never `never-existed`.

## Media Forge reconciliation

Media Forge and World Weaver are not declared as competing software truths. Media Forge is
the root product/repository identity; World Weaver is its first application/interface
surface. The existing `world-weaver` federation identity remains stable and gains the
repository embodiment plus lineage aliases.

## Verification

The federation invariant suite covers the four new declarations, Media Forge/World Weaver
identity mapping, no-authority boundaries, planned empty repositories and the requirement
that every observed repository now resolves to a federation identity.
