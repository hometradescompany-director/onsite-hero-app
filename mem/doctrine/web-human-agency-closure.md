---
name: Web Human Agency Closure
description: Federation doctrine translating documented Web failure modes into bounded Atlas invariants without claiming to replace the Web or Solid.
type: constraint
standing: implemented-in-federation-boundary
recorded: 2026-09-19
---

# Web Human Agency Closure

## Provenance standing

This record deliberately separates historical evidence from Atlas interpretation.

### Direct public evidence

1. CERN records that Tim Berners-Lee invented the World Wide Web at CERN in 1989 to improve information sharing across institutions, and that an essential design point was an open standard that nobody could lock into a proprietary system.
   - https://home.cern/science/computing/the-birth-of-the-web/short-history-web/
   - https://home.cern/science/computing/the-birth-of-the-web/

2. In his 12 March 2024 open letter, Berners-Lee identified two connected problems: concentration of power in dominant platforms and a personal-data market built around deep profiling and attention capture.
   - https://webfoundation.org/2024/03/marking-the-webs-35th-birthday-an-open-letter/

3. Solid describes a direction in which people retain control of personal data, can change applications/providers without losing it, and decide which applications or AI systems may use it and for what purpose.
   - https://solidproject.org/
   - https://solidproject.org/about
   - https://solidproject.org/for_users

### Atlas interpretation

Atlas does **not** claim that Berners-Lee specified this implementation or that these invariants complete his programme. The mapping below is an architectural interpretation:

- open, non-proprietary Web -> federation must not turn connection into captivity;
- concentration of platform power -> federation must preserve provider/application choice;
- personal-data market -> personal-data control must be explicit at the federation boundary;
- behavioural observation / attention capture -> observation must not silently become authority or consent;
- Solid-style application/data separation -> continuity should remain portable across product/provider change;
- AI personalisation -> personalisation must remain purpose-bound rather than inferred from engagement alone.

This is a compatibility direction, not a claim of Solid conformance.

## Architectural placement

**Layer:** Stewardship policy expressed on the existing Product Federation authority boundary.

**Owns:** no user data, no product-domain truth, no new identity, no new registry.

**Knows:** existing software identity, canonical truth owner, authority boundary, provenance contract, event handoff and evidence.

**Emits:** no new runtime event in v1.

**Maintains:** software identity -> federation edge -> truth owner -> evidence -> stewardship constraints.

## HumanAgencyBoundary/v1

A federation edge may declare these additive guarantees:

1. **Personal-data control** — integration must not require surrendering control of personal data.
2. **Portable exit** — continuity must be portable enough that leaving one product/provider is not equivalent to losing the self/history it hosted.
3. **Provider choice** — a connected product is replaceable in principle; federation cannot manufacture monopoly authority.
4. **Observation is not authority** — clicks, dwell time, behavioural traces or inferred preference do not become consent or present-tense execution authority.
5. **Purpose-bound personalisation** — personalisation requires a declared purpose boundary; engagement maximisation alone is not sufficient purpose.

The contract is additive to ProductFederationContract/v0 so existing federation declarations remain readable. The shared default boundary adopts the constraints now; individual declarations inherit them through the existing constant rather than duplicating policy.

## Relationship to Intent-Bound Authority

This doctrine composes with IBA-0:

> CAN != MAY != NOW.

Behavioural observation can provide evidence about likely preference, but it cannot supply MAY or NOW by itself. A prediction about what a person wants is not an authorization event.

## Closure condition

The causal loop is considered **architecturally closed only at the federation-policy level** when:

- the constraints are executable;
- the default federation boundary carries them;
- tests fail when observation becomes authority or portability/control guarantees are weakened;
- no new registry or second source of truth is introduced.

This does **not** mean the wider Web's social/economic problems are solved, nor that every Atlas-connected product presently implements portable export or Solid interoperability. Those implementation claims require product-level evidence and remain typed unknown until observed.

## Product evidence seam

The federation-policy loop is not enough by itself to prove that a particular
product actually honors the guarantees. `HumanAgencyEvidence/v1` therefore
defines an evidence receipt at the existing Product Federation boundary.

A receipt must cover, exactly once:

- personal-data control;
- portable exit;
- provider choice;
- observation not becoming authority;
- purpose-bound personalisation.

Standing is explicit: `unknown`, `declared`, `implemented`, or `tested`.
Unknown claims stay evidence-free and explain the absence; implemented claims
need code/runtime evidence; tested claims need test/runtime evidence.

Open-protocol interoperability is carried separately with a typed protocol
field. Atlas must not infer Solid conformance, or any other protocol
conformance, merely from architectural similarity. Until a named target and
conformance evidence exist, that field remains typed unknown.

This closes the **evidence-shape gap**. It does not retroactively prove portable
export or protocol conformance for every connected product. Those are
product-level observations and remain unknown until receipts are supplied.

## Future seam, not authorised by this change

A later interoperability pass may map Atlas continuity packages to Solid-compatible data shapes or another open protocol. That work requires its own contract, threat model, conformance evidence and authority review. This doctrine does not authorise it merely because the architectural direction aligns.
