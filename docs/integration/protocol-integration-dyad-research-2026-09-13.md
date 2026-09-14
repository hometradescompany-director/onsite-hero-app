# Protocol-Integration Dyad — Research Receipt

**Date:** 2026-09-13  
**Branch:** `research/protocol-integration-dyad`  
**Standing:** research / incubation; no runtime authority  
**Source candidate:** `mem/doctrine/protocol-integration-dyad-incubation.md`

## Question

Does the observed complementarity between a protocol / semantic role and a
systems-integration / execution role reveal a reusable Atlas architectural
invariant, or is it merely a memorable analogy for responsibilities Atlas
already expresses?

## Repository-first recovery

The live Atlas repository was inspected before external research.

Existing evidence already provided most of the pieces:

- `mem/doctrine/arc-2-incubation.md` holds Communication Observer, Language
  Architect, Protocol Designer, Translation Agent, Clarification Agent and
  Context Broker as **candidates**, with an explicit `do not build` boundary.
- `src/modules/companions/registry/seeds.ts` gives Aaron a faithful translation
  role and explicitly prevents companions from claiming action.
- `src/contracts/homeflow-boundary/v1/index.ts` performs visible consumer-side
  translation while refusing to invent identity, timestamps, claims or review
  state and refusing to relax Atlas validation.
- `src/modules/gateway/lib/capability.ts` is exact and deny-by-default. A `read`
  grant does not imply `observe` or `propose`; sealed subjects are structurally
  excluded.
- `src/modules/holonarchy/types.ts` already distinguishes capability from
  service expression and already includes `semantic_surface` and `integration`
  as embodiment types.
- `mem/doctrine/open-contradictions.md` keeps Intent unresolved. No new design
  may assume a canonical Intent primitive merely because a request contains an
  intent claim.
- `mem/doctrine/a1-a1-perspective-lock.md` keeps A1-A1 active but unresolved and
  forbids product / implementation topology from silently resolving it.

### First restriction

A new `Protocol Agent` plus `Integration Agent` subsystem would be duplication.
The live architecture already has protocol, translation, capability and
integration machinery. The research target was narrowed from **two agents** to
**one responsibility-separation invariant and its handoff**.

## External research

### Intent systems

IETF RFC 9315 distinguishes declarative intent from the operations required to
realize it. Its Intent Translation functions bridge user space and operations
space; operations orchestrate, configure, monitor and measure; assurance feeds
observed results back toward the original intent.

Source: https://www.rfc-editor.org/info/rfc9315/

Cisco's long-running IBN formulation expresses the same loop as
**Translation → Activation → Assurance**.

Source: https://www.cisco.com/site/us/en/solutions/intent-based-networking/index.html

**Atlas relevance:** strong structural convergence, but Atlas Intent remains an
open doctrinal question. The candidate therefore carries a *declared intent
claim* rather than asserting canonical Intent.

### Security architecture

NIST SP 800-207 separates policy decision from policy administration and
policy enforcement. A policy engine decides; a policy administrator executes
the decision through enforcement points. Some deployments may combine them in
one service, which directly supports treating separation as a logical boundary
rather than mandatory process multiplication.

Source: https://doi.org/10.6028/NIST.SP.800-207

Saltzer and Schroeder's classic protection principles reinforce fail-safe
defaults, complete mediation, separation of privilege and least privilege.

Source: https://web.mit.edu/saltzer/www/publications/protection/Basic.html

**Atlas relevance:** semantic interpretation must not silently become an
authority grant, and the executor must be limited to explicit capability.
Separation of privilege does not imply mandatory two-person / two-agent approval
for every action.

### Agent communication

FIPA's Request and Propose interaction protocols distinguish a communicative act
from acceptance / refusal, subsequent action, and completion / failure status.
Conversations carry identifiers, and `not-understood` is a legitimate terminating
outcome.

Sources:
- https://www.fipa.org/specs/fipa00026/SC00026H.html
- https://www.fipa.org/specs/fipa00036/XC00036G.html
- https://www.fipa.org/specs/fipa00061/XC00061E.html

**Atlas relevance:** a protocol-aware request needs explicit conversation /
correlation identity and a receipted outcome. Understanding a message is not the
same event as performing its requested work.

### Compiler architecture

LLVM front ends communicate with the optimizer / back end by creating LLVM IR;
back ends then lower that IR to target-specific output.

Sources:
- https://llvm.org/docs/FAQ.html
- https://llvm.org/docs/WritingAnLLVMBackend.html

**Atlas relevance:** the seam should resemble a stable intermediate
representation rather than shared mutable context. The analogy is bounded:
Atlas requests carry authority, provenance and uncertainty that compiler IR does
not normally model.

### Ports and adapters

Hexagonal Architecture treats a port as a purposeful conversation and an
adapter as the technology-specific translator between an outside mechanism and
the application.

Source: https://alistair.cockburn.us/hexagonal-architecture/

**Atlas relevance:** transports and providers are embodiments. They should not
own the meaning of the request or the truth of the domain.

### Modern AI tool / agent architecture

The 2026-07-28 MCP revision makes requests self-describing and strengthens
routing, authorization and traceability. MCP's broader architecture keeps
focused capability providers behind explicit client / host boundaries rather
than one shared undifferentiated execution context.

Sources:
- https://blog.modelcontextprotocol.io/posts/2026-07-28/
- https://modelcontextprotocol.io/specification/2025-06-18/architecture

The A2A project provides a distinct interoperability layer for agent-to-agent
communication, reinforcing that agent communication and tool / resource access
can be separate protocol concerns.

Source: https://www.linuxfoundation.org/press/a2a-protocol-surpasses-150-organizations-lands-in-major-cloud-platforms-and-sees-enterprise-production-use-in-first-year

Recent plan-then-execute work separates strategic reasoning from tactical
execution and couples the split with least privilege, task-scoped tool access,
sandboxing and human verification where consequences justify it.

Source: https://arxiv.org/abs/2509.08646

KAIJU goes further with an executive kernel and Intent-Gated Execution,
authorizing tools against scope, intent, impact and clearance while decoupling
LLM reasoning from execution mechanics. It also reports a latency penalty on
simple tasks, which is important counter-evidence against ceremonial
multi-agent decomposition.

Source: https://arxiv.org/abs/2604.02375

## Second restriction

After external research, the candidate was narrowed again.

It is **not**:

- two mandatory agents;
- two mandatory models or services;
- a new Atlas control plane;
- a new transport competing with MCP / A2A / HTTP / SDKs;
- a second permission system;
- a canonical Intent schema;
- a shadow truth registry;
- an A1-A1 classification decision;
- a requirement for two-key approval on every action.

It is a candidate rule that consequential meaning-to-action paths preserve a
recoverable boundary between:

1. **protocol / semantic interpretation**, and
2. **integration / execution**,

with a typed request handoff and evidenced result returned across that boundary.

## System Architect gate

### What owns?

Nothing new. Domain truth remains with its existing registry or sovereign
product. The candidate owns no data.

### What knows?

The protocol side knows the request, translation contract and declared
ambiguities. The integration side knows the requested capability, authority
boundary, selected embodiment and observed execution result. Neither receives a
license to know the other's full world.

### What events?

No new event spine. Existing truth owners emit their registered events. The
handoff may later carry correlation identifiers and event references, but this
receipt does not authorize new event types.

### What relationships?

No new relationship primitive. Existing capability, federation, embodiment and
provenance relationships are sufficient for the candidate test.

## Pressure-test verdict

The abstraction survived research only after losing most of its theatrical
surface area.

**Survives:** separation of semantic interpretation from bounded execution;
explicit handoff; fail-closed capability binding; drift visibility; execution
receipt; assurance / refinement loop.

**Does not survive:** "build C-3PO and R2-D2 as two Atlas agents."

The surviving form is smaller, more reusable and more compatible with existing
Atlas architecture than the initial analogy.

## A1-A1 consequence

The candidate provides a possible future **regeneration probe** for A1-A1's
perspective inversion:

- macro: many outward protocol / semantic entity interfaces;
- micro: inward integration / execution substrate beneath an entity's
  interaction.

This is not evidence that A1-A1 *is* the dyad. It establishes no runtime, schema,
count, authority or architectural layer. It only creates a falsifiable route for
future classification work.

## Changes authorized by this pass

1. Add the incubation candidate document.
2. Add this research receipt.
3. Add a non-resolving A1-A1 cross-reference recording the regeneration probe.

No runtime, schema, module, registry, route, capability, relationship type or
product change is authorized.

## Future falsification test

Use one or more existing live seams, preferably HomeFlow and the public gateway,
to compare paths with and without an explicit handoff / receipt contract.
Measure at least:

- silent semantic widening;
- capability / authority ambiguity;
- attributable translation drift;
- stale-request refusal;
- ability to explain exactly what executed;
- ability to correlate requested outcome with observed result;
- latency and coordination cost.

If the boundary adds ceremony without improving any of those measures, demote
or discard the candidate.
