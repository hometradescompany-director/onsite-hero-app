# CAT/v0 + JAZZA — Constrained Attractor Topology and Phase-State-Field (proposal)

Standing: doctrine + isolated toy simulation only. Not a registry, table, capability or runtime authority.
Source: Jazza engineering witness record, 2026-12-09 (Jarrod Cobb / Atlas).

## CAT — trajectories
- Integer: immutable reference identity. Vector: measured direction of change. Attractor: designated destination for a class of drift.
- Artificial integers are quarantine identities, never competing truths.
- Hard barrier: Reach(C_i) ∩ C_j = ∅ for i ≠ j — no direct or indirect path between quarantine clusters.
- Attraction is not permission. Recovery from quarantine is a separately authorised reconstruction from evidence.
- Growth budget: g_t = g_max · Q_t · R_t · e^(−αD_t − βC_t).

## JAZZA — conditional evolution of fields
- Four operations: entry, exit, harden, soften. Each holds J_o = (P_o potential, I_o eligibility, R_o requirements, W_o witness).
- Capacity is not authority: an operation executes only when eligibility, requirements and witness all hold.
- Recursion is bounded and can never authorise itself or dissolve the hard barrier.

## Relation to the spine
Heals drift inside Identity · Events · Relationships · Evidence · Stewardship; it is not a sixth layer.
Implementation: `src/modules/cat-jazza/simulation.ts` (pure, no I/O). Production wiring requires separate approval.

## Proposed name: HALO (2026-12-09, proposal only)
Jarrod proposes renaming CAT/JAZZA to **HALO**. Atlas-style: an alias, not a replacement. Nothing is deleted or moved; `CAT/JAZZA`, the module path `src/modules/cat-jazza` and existing references stay valid as historical names. Adoption of HALO as the canonical name, and any code/path rename, needs separate approval. Lineage: AuraMind (rejected — did not fit) → CAT/JAZZA (emerged naturally) → HALO (proposed).

HALO's tools as interactive processes:
- **Concurrent cultivation loop** — the five lifecycle phases running over many relationships at once.
- **Crossover coordinate (Z)** — the reference coordinate where different representations of the loop reconcile; starting model is periodic (modular) arithmetic over phase.
- **Phase-state-field measurement** — reading where each relationship sits in the field.

## Application candidate: representation / expression registry (design only)
From the "language rooted in sound" discussion. Not specified, not built, no schema.
- Treat alphabets as historically emergent encodings over a deeper field of expression. Sound is one primary domain, not the universal root (signed, tactile, visual and mathematical expression exist without sound).
- Spine mapping: a sound/glyph/concept has an **identity**; producing it is an **event**; sound↔glyph is a **relationship**; transmission across cultures is **continuity**; pronunciation in a language/period/place is contextual **state**.
- Relationships carry a **class**, kept separate: documented ancestry (e.g. Phoenician yod → Greek iota → Latin I → J), phonetic resemblance without common ancestry (e.g. bazaar ↔ Jehovah), symbolic/theological interpretation (e.g. the divine name as breath), and hypothesis (e.g. yod ↔ inhalation). A hypothesis stays discoverable but is barrier-constrained: it cannot propagate into factual assertions (same rule as cluster quarantine).
- Relationships run the HALO lifecycle: Open (admit) → Harden (gather evidence) → Soften (reconsider on contradiction) → Close (bounded receipt) → Loop (reopen on new evidence). Failing validation constrains what a relationship may assert; it is never deleted.
- DNS as comparative model: borrow root namespace, delegated authority, recursive resolution, multiple record types, TTL/caching and signed records (DNSSEC ≈ witness). Do not borrow its strict hierarchy: language is a temporal many-to-many graph, so a dotted namespace (e.g. `expression.glyph.hebrew.yod`) is only an addressable view over identities, never their ancestry.
- Inversion: DNS resolves names into records; this resolves representations into identities, relationships, histories and evidence, then re-expresses them in other systems. The name is not the thing; the glyph is not the sound; the sound is not necessarily the meaning.
- Candidate components (all must reuse existing Atlas registries/witness/authority before anything new): identity registry, namespace resolver, relationship graph, temporal engine, witness ledger, HALO lifecycle, authority registry, representation adapters.

## Name status (2026-12-09)

HALO is the adopted name, authorised by Jarrod Cobb. CAT/JAZZA remains a recorded former name (lineage: AuraMind → CAT/JAZZA → HALO). Code lives in `src/modules/halo`; `src/modules/cat-jazza` re-exports it. Still simulation only: no I/O, tables or authority.
