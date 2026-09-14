---
name: Protocol-Integration Dyad
description: Incubation candidate for the paired responsibilities that translate declared meaning into bounded executable work and return evidenced outcomes without collapsing semantics into execution.
type: feature
---

# Protocol-Integration Dyad — Incubation Candidate

**Status:** candidate / incubation only. No new primitive, module, registry, table,
route, transport, agent, capability or authority is created by this document.

## Seed

A 2026-09-13 analogy separated two complementary roles: a **protocol** role that
can faithfully interpret and communicate meaning, and a **systems-integration**
role that can make bounded things happen across machinery. The useful claim is
not that Atlas needs two character-agents. The useful claim is that semantic
interpretation and operational execution are distinct responsibilities whose
handoff must remain inspectable whenever consequences justify the overhead.

The analogy is provenance, not nomenclature. The architecture term used here is
**Protocol-Integration Dyad**.

## Candidate invariant

> A system that turns declared meaning into consequential effects should keep
> semantic/protocol interpretation distinguishable from integration/execution,
> join them through a typed and versioned handoff, and return an evidenced
> outcome across the same seam.

This is a **dyad of responsibilities**, not a required deployment topology. A
single process may perform both roles for low-consequence work if the boundary
remains logically recoverable. Separate models, agents or services are justified
only when capability, consequence, scale, trust or observability requires them.

## The two responsibilities

### 1. Protocol / semantic responsibility

Owns **faithful interpretation**, not domain truth and not execution.

May:

- clarify a request;
- identify the declared purpose or intent claim;
- translate vocabulary and protocol versions;
- normalize a request into an agreed contract;
- expose ambiguity, uncertainty, incompatibility and drift;
- select or propose a capability by reference;
- translate the returned receipt for the requesting observer.

Must not:

- invent identity, permission, evidence, state or authority;
- silently widen scope while translating;
- turn an unresolved intent claim into canonical Intent;
- mutate the target system merely because it understood the request;
- rewrite an execution result to make the original interpretation look correct.

Atlas already demonstrates part of this posture in
`homeflow-boundary/v1`: consumer drift is translated by explicit renames, every
translation is reported, and forbidden fields or privacy refusals are never
rewritten away.

### 2. Integration / execution responsibility

Owns **bounded realization**, not semantic authorship and not domain truth.

May:

- resolve an explicitly requested capability;
- validate identity, permission, scope, time and other envelopes;
- choose an allowed implementation or adapter;
- schedule and dispatch bounded work;
- observe execution state;
- emit the events and evidence required by the owning system;
- return success, refusal, failure, partial completion or typed absence.

Must not:

- reinterpret an inconvenient request into an easier one;
- widen capability because a nearby capability exists;
- infer permission from connection, identity or usefulness;
- manufacture success when the target state is unobserved;
- acquire truth ownership merely because it carried out the work.

Atlas already demonstrates part of this posture in the gateway's exact,
deny-by-default capability matching: `read` does not imply `observe` or
`propose`, and sealed subjects are structurally excluded.

## The seam: a handoff, not shared magic

The dyad only becomes useful if the seam is explicit. A future embodiment may
use a typed **Protocol Handoff Envelope** (name provisional). This document does
not ratify a schema. The minimum information that must remain recoverable is:

- request / conversation correlation identifier;
- requester and subject identity references where known;
- the request as received plus any declared purpose or intent claim;
- protocol / contract version;
- requested capability and verb, if resolved;
- scope and consequence boundary;
- permission / authority reference, never an inferred grant;
- time, expiry and idempotency constraints where applicable;
- provenance and evidence references;
- explicit ambiguity, uncertainty, translation drift and typed absence;
- expected completion evidence or receipt shape.

The execution side returns across the same seam with a **receipt** containing,
where applicable:

- accepted / refused / failed / completed / partial standing;
- capability and implementation actually used;
- events emitted or state transitions observed;
- evidence / provenance references;
- translation or execution drift;
- refusals and their reasons;
- unresolved or unobserved outcomes;
- correlation to the originating request.

The receipt is not proof that the user's higher-level goal was wise or that an
unobserved outcome occurred. It is proof of what the integration side can stand
behind.

## Closed loop

The candidate loop is:

**expression → protocol translation → bounded handoff → capability / permission
adjudication → integration / execution → event + evidence receipt → semantic
report → refine or stop**

The final step matters. Execution without assurance makes the seam a one-way
compiler. The pair becomes a useful control loop only when actual outcomes can
be compared with what was declared without rewriting either history.

## Why this is not another Atlas subsystem

The System Architect gate rejects a new subsystem here.

- **Truth owner:** unchanged. Registries and sovereign products keep their own
  truth.
- **Knowledge:** the protocol side knows the request and translation contract;
  the integration side knows the executable capability and observed result.
  Neither gains universal knowledge.
- **Events:** no new event spine. Existing owners emit existing registered events.
- **Relationships:** no new relationship primitive is required. Existing
  `PROVIDES_CAPABILITY`, `CONSUMES_CAPABILITY`, `DELEGATES_CAPABILITY`,
  `FEDERATES_WITH`, `EMBODIES` and provenance relationships are sufficient for
  the candidate.
- **Storage:** none.
- **Transport:** none. MCP, A2A, HTTP, SDKs, local calls and future transports can
  all be embodiments of the same logical seam.

The strongest implementation is therefore initially an **invariant over
existing contracts and service expressions**, not a new module.

## Atlas evidence already pointing at the pattern

1. `src/contracts/homeflow-boundary/v1` separates visible translation from Atlas
   validation and refuses silent semantic drift.
2. `src/modules/gateway/lib/capability.ts` performs exact, fail-closed capability
   matching and structurally seals subjects.
3. `src/modules/holonarchy/types.ts` already distinguishes capabilities from
   service expressions and already names both `semantic_surface` and
   `integration` embodiments.
4. `mem/doctrine/arc-2-incubation.md` already holds Communication Observer,
   Protocol Designer, Translation Agent, Clarification Agent and Context Broker
   as candidates. This dyad does **not** promote them. It explains why a future
   communication role must not also become the unbounded executor.
5. Aaron's companion seed already encodes faithful translation of intent without
   claiming action. That is representational evidence, not runtime authority.

## External convergence

The pattern was pressure-tested against several independent architectural
families:

- **IETF RFC 9315, Intent-Based Networking:** intent is declarative outcome, while
  translation bridges user space to operations space; operations orchestrate,
  configure and measure; assurance closes the loop.
  https://www.rfc-editor.org/info/rfc9315/
- **NIST SP 800-207, Zero Trust Architecture:** policy decision and policy
  administration / enforcement are separable logical responsibilities; access
  fails through explicit authorization rather than implicit trust.
  https://doi.org/10.6028/NIST.SP.800-207
- **FIPA interaction protocols:** requests and proposals have explicit protocol
  state, accept/refuse paths, conversation identifiers, completion status and
  `not-understood` failure semantics rather than assuming communication equals
  execution.
  https://www.fipa.org/specs/fipa00026/SC00026H.html
- **LLVM:** front ends communicate through an intermediate representation to
  target-specific back ends, allowing meaning-producing and target-producing
  concerns to evolve independently.
  https://llvm.org/docs/FAQ.html
- **Hexagonal / Ports and Adapters:** technology-specific adapters translate
  outside events at explicit ports instead of leaking outside machinery into
  application meaning.
  https://alistair.cockburn.us/hexagonal-architecture/
- **MCP:** current protocol evolution makes requests self-describing and routes
  / authorizes them at explicit boundaries; focused servers expose bounded
  capabilities rather than sharing one undifferentiated runtime.
  https://blog.modelcontextprotocol.io/posts/2026-07-28/
- **Plan-then-Execute agent architectures:** recent work separates strategic
  reasoning from tactical execution and pairs that split with least privilege,
  task-scoped tools and human verification for higher-consequence work.
  https://arxiv.org/abs/2509.08646
- **KAIJU Intent-Gated Execution:** an executive kernel decouples LLM reasoning
  from execution mechanics and authorizes tools against scope, intent, impact
  and clearance.
  https://arxiv.org/abs/2604.02375

The convergence supports the separation. It does **not** prove that Atlas needs
another agent, transport, primitive or control plane.

## Counter-pressure and failure modes

A dyad can make a system worse when applied ceremonially.

- **Coordination tax:** plan / execute separation adds latency and representation
  overhead to simple work. KAIJU reports this penalty on simple queries.
- **Semantic drift:** a handoff can become a lossy retelling. The original request
  and every translation delta must remain attributable.
- **Stale planning:** execution state may change after interpretation. The
  integration side must refuse or revalidate rather than obey a stale envelope.
- **Double authority:** the semantic side must not approve its own widened
  request; the execution side must not manufacture approval because it can act.
- **Shadow truth:** the handoff and receipt are transit / evidence artefacts, not
  rival registries.
- **Bureaucratic decomposition:** two named agents are not inherently safer than
  one process. Separation is valuable only when it produces a measurable
  boundary in authority, verification, portability or failure containment.
- **Central-broker fragility:** the dyad does not require one universal broker.
  The same invariant should regenerate locally at product and federation edges.

## A1-A1 regeneration probe

This pattern is relevant to A1-A1 only as a **test**, not a resolution.

A1-A1's locked geometry says that at macro scale it may appear as many
front-edge entity interfaces, while at micro scale the geometry can invert into
a backend / denominator process layer. The dyad offers one possible way that
shape could regenerate from existing responsibilities:

- protocol / semantic surfaces form the outward numerator where entities express
  meaning;
- integration / execution surfaces form the inward denominator that binds those
  expressions to capabilities and observed effects.

If this explanation survives independently across domains, it may help classify
A1-A1 later. Today it establishes **no** A1-A1 runtime, count, schema, authority,
primitive or promotion.

## Five-Gate posture

- **Removability:** removing the distinction should predict a concrete failure,
  such as silent semantic widening or execution without attributable authority.
  Not yet demonstrated across Atlas as a whole.
- **Regeneration:** strong independent regeneration across networking, security,
  agent protocols, compilers and Atlas's own boundaries. Promising.
- **Independent Rediscovery:** strong. Multiple unrelated fields rediscover a
  translation / decision / execution seam.
- **Universality:** plausible across consequential integrations, but explicitly
  false as a mandate for every trivial local function.
- **Irreducible Responsibility:** unresolved. The responsibilities are distinct;
  whether the dyad itself deserves Policy status remains unproven.

## Verdict

**Strong candidate invariant; no runtime promotion.**

Keep the Protocol-Integration Dyad in incubation as a cross-cutting design test.
Use existing HomeFlow, gateway, MCP/plugin and future federation work to measure
whether explicit handoff + receipt boundaries reduce semantic drift, authority
confusion and unverifiable execution. Promote only if repeated implementations
regenerate the same responsibility split without requiring a new truth store or
parallel authority system.

## Developmental provenance

**2026-09-13 — candidate captured after research / restriction / re-research.**

- **Seed:** protocol-droid / systems-integration-droid complementarity analogy.
- **First expansion:** considered as a possible paired agent architecture.
- **Restriction:** existing Atlas already contains translation candidates,
  adapters, capability gates and integration services; adding two agents or a
  new subsystem would duplicate architecture.
- **Second research pass:** independent standards and systems repeatedly separate
  semantic declaration / decision from bounded realization / enforcement and
  pair it with feedback or receipts.
- **Current standing:** candidate invariant over existing machinery only.
- **Reversal condition:** demote or discard if real Atlas integrations show the
  seam adds ceremony without reducing drift, authority ambiguity, failure blast
  radius or observability loss.
