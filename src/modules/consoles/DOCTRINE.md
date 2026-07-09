# HTC HUB — Console Doctrine (v0.1)

This layer sits between the Operating System and the Modules. It is
declarative. It ships no UI in this phase. It exists so that later phases
have something authoritative to render against.

## Hierarchy

```
Kernel Doctrine
  └── Registry Contracts
        └── Registry Entries (Entities)
              └── Modules
                    └── Consoles
                          └── Domains
                                └── Operating System
                                      └── Atlas
```

## Definitions

- **Domain.** A persistent governance system of the Operating System. Owns
  registries, capability scopes, resident specialist AIs, and an event
  interest set. A Domain exists whether or not any human is logged in.
- **Console.** The human projection of a Domain. Not merely UI — it is how
  a Domain becomes perceivable to a mind. A Domain may expose multiple
  Consoles (e.g. Field, Office, Yard) without changing its governance.
- **Module.** A reusable application. Modules are Domain-agnostic. A module
  is *mounted* into a Console via a lightweight descriptor; it never asks
  which Console launched it.
- **Mount.** The binding of a Module into a Console, with presentation
  hint and optional default filters.

## Rules

1. Domains do not duplicate registries. A registry has at most one owning
   Domain; other Domains may subscribe.
2. Consoles do not own data. Consoles are projections; the Registry
   Framework is the source of truth.
3. Modules do not know their Console. A module receives filters and
   context via its mount descriptor, never via ambient globals.
4. Adding a new industry means adding Domains + Consoles + Mounts — never
   forking a module and never adding a navigation tab.
5. Consoles are alive. The intended long-term shape is that a Console
   reflects Domain state continuously — the human does not "refresh," the
   Console changes because the Domain changed.
6. Terminology: **Console** replaces "Workspace". "Workspace" is
   deprecated to avoid collision with IDE/tenancy vocabulary.

## Starting Domains

Drawn from the Hub's original five pillars. This list is a starting
point, not a final ontology.

- `operations` — the doing.
- `intelligence` — the knowing.
- `communications` — the signalling.
- `steward` — the governing.
- `strategy` — the growing.

Notably absent: Finance, Relationships, Scheduling, Inventory. Those are
modules. Every industry has them. They do not define the Operating System.

## Non-Goals for v0.1

- No navigation swap.
- No route changes.
- No component moves.
- No specialist-AI residency wiring.
- No "living Console" runtime.

This file is doctrine. Later phases enact it.
