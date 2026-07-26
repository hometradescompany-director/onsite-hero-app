# Atlas Sibling Comparison Report

**Instrument:** Home Trades Hub (live) · Healthcare Operations Hub (declared) · Property Stewardship Hub (declared)
**Purpose:** expose which parts of the stack belong to Atlas and which are construction-shaped assumptions.
**Status:** observations only. Nothing here amends doctrine until it survives the Five-Gate Gauntlet.

The machine-readable form of this report lives in `src/atlas/comparison.ts` and renders at
`/more/hubs/comparison`.

---

## Method

1. Declare each industry as a hub: continuity spine, registries, consoles, lexicon, governance stressors.
2. Classify every existing HTC component into one of four tiers (`src/atlas/classification.ts`):
   Atlas primitive · Reusable cross-industry · Industry projection · HTC-specific.
3. Extract **only** where the contract is already clear. Everything else stays `hold` or forks.
4. Record what survived, what forked, what failed, what became necessary, what stays incubating.

No tables were created. No permissions were granted. No events were emitted. The siblings are
declarative test instruments; they earn runtime surface one registry at a time through the
existing birth pattern.

---

## 1. HTC assumptions that survived both siblings

- **Event as substrate.** Immutable clinical observations and multi-decade property timelines both
  reduce to timestamped, attributed events. Neither sibling needed a second history mechanism.
- **The seven registry duties.** All 24 sibling registries were declarable without adding a duty.
- **Relationship engine over bespoke join tables.** Property → Building → Space → Asset nests as
  edges with attributes; no tree table required.
- **Place as first-class identity.** Facility/Room and Property/Space are the same primitive.
  Property-as-first-class was not a trade artefact.
- **Procedure as a generative record.** Clinical protocol and maintenance standard both generate
  work, evidence requirements and acceptance criteria — exactly as SOPs do in HTC.
- **Finance as a module, never a Domain.** Confirmed twice.

## 2. Components that required industry-specific forks

- **Today / home console** — salience horizons differ by orders of magnitude.
- **Bottom navigation tab set** — the clearest coupling in the codebase: tabs are hard-coded in
  `AppShell.tsx` but are a projection of the active hub's spine.
- **Pricing, assemblies, supplier hub** — no clinical analogue; Stewardship substitutes budget
  envelopes and approval thresholds.
- **Continuity spine** — intentional fork. Convergence here would mean the hubs are skins.
- **Domain-resident specialists** — Trade Assistant does not transfer.

## 3. Supposed universals that failed

- **Customer.** A customer is a role in a relationship, not a kind of identity. Stewardship needs
  Party (owner/occupant/contractor/regulator, each with term and authority). Healthcare needs
  Patient plus payer plus next-of-kin. *Customer is an HTC projection masquerading as a primitive.*
- **Operator-granted Capability.** Consent inverts the grantor — the governed party grants access,
  revocably, with expiry. The permission layer has no vocabulary for this.
- **"Reversible where appropriate."** An administered medication has no compensating event. The
  Kernel needs an explicit irreversibility class.
- **One steward per domain (C12).** A care team is many concurrent stewards over one identity.
- **Quote / Job / Invoice / Project as four identities.** Encounter is one identity with lifecycle
  states and still carries proposal, execution and billing. Strong evidence that contradiction #2
  resolves toward a single Engagement identity.
- **Time as timestamp.** Degradation needs intervals, recurrence and trend.

## 4. New Atlas-level abstractions that became necessary

| Candidate | Layer | Evidence |
|---|---|---|
| **Party / role-in-relationship** | Reality | Both siblings; replaces Customer |
| **Obligation** | Policy | Statutory compliance, escalation deadlines — duties no identity intended |
| **Observation** (distinct from Event) | Reality | Clinical observation ≡ property inspection: witnessed fact, author, instrument, confidence, supersedable, never mutable |
| **Salience with consequence** | Policy | Escalation: selection with a deadline where silence is a failure event |
| **Recurrence** | Unclear | Likely a projection of Time + Obligation; must fail Removability before being taken seriously |

## 5. Decisions that should remain incubating

- **Domain vs Console (contradiction #1).** Both siblings mapped on without protest — weak
  evidence, not resolution. Do not extract the console layer into shared runtime.
- **AI Memory (contradiction #3).** Clinical continuity makes it urgent; urgency is not resolution.
- **Registry overload (Thing vs Catalog).** Asset identity surviving physical replacement sharpens
  the split. Stage Two research.
- **Customer portal → external party portal.** Same pattern, no extraction contract yet.
- **Document intake as universal relationship resolver.** Generalising now would freeze a
  construction-shaped schema.
- **C11 fragile band.** Care-team overload is the clearest discontinuity example available; the
  evaluator stays unchanged.

---

## Standing conclusion

The substrate held. The **naming** did not.

Every failure in section 3 is a case where HTC named a *role* or a *projection* as if it were an
identity. The eight ratified primitives were not contradicted by either sibling; five of the
things built on top of them were. That is the expected result of a first comparison, and it is
the reason siblings exist.

Next pressure worth applying: a fourth industry with no physical place at all (software
operations, or education) to test whether **Place** is genuinely substrate or merely
present in every industry examined so far.
