---
name: Conversation-as-Graph — Incubation Candidate
description: Proposed communication doctrine — conversations are living event graphs, not message sequences. Under Stage Two Five-Gate Gauntlet review; not yet doctrine.
type: feature
---

# Conversation-as-Graph (Stage Two candidate — NOT doctrine)

## Proposition

> «Conversations are not sequences of messages. They are living event graphs
> where participants subscribe according to identity, responsibility, interest,
> and relationship. This scales beyond SMS/email to team discussions,
> apprentice training, design reviews, and AI collaboration — ideas propagate
> through relationships, not threads.»

## Why this is interesting

The current `communications` cell models one row per real-world message
(SMS, email, WhatsApp, call) with optional `customer_id / property_id /
job_id` foreign keys. That is a **thread projection** — a linear
sequence keyed by channel + participants. It works for SMS history import.
It does not naturally explain:

- an apprentice observing a design review without being addressed,
- an AI agent subscribing to every message mentioning a supplier,
- an idea that first appears in a voice note, resurfaces in a quote
  revision, and gets ratified in a job debrief,
- responsibility-based routing ("notify whoever owns roofing").

Those all want a graph with typed edges and subscription policy, not a thread.

## Five-Gate Gauntlet — first pass (needs work, not a verdict)

1. **Removability** — If we remove the Conversation-as-Graph frame, can the
   eight primitives still explain the phenomena above? Partially. Each message
   is already an `Event`; participants are `Registry` entities; addressing is
   a `Relationship`; subscription is a `Capability` (or Policy) scoped by
   `Purpose`. The graph appears to be a **Projection** over
   Event × Relationship × Capability, not a new primitive. ⚠️ Provisional
   answer: removable — it is a projection, not Reality.

2. **Regeneration** — Can Event + Registry + Relationship + Capability +
   Purpose regenerate "conversation as graph" naturally? Yes: any
   subscription rule ("agent X listens to events where relation=mentions
   and target=supplier Y") produces the graph on read. Regeneration passes.

3. **Independent Rediscovery** — Would a blank-slate designer, given the
   eight primitives, arrive at "thread" or at "subscription graph"?
   Unclear. Trades culture arrives at threads (SMS, group chats). AI-native
   design arrives at subscription graphs (pub/sub, feeds). Not universal
   across observers. ⚠️ Fails as Reality; passes as Policy/Projection.

4. **Universality** — Does it apply outside communications? Partially — the
   same shape describes event streams, PR reviews, alert routing. But that
   universality is exactly the universality of pub/sub over an event log,
   which the eight primitives already carry.

5. **Irreducible Responsibility** — Is there a responsibility here that no
   existing primitive owns? Candidate: **subscription** — who listens to
   what, and why. Today this is scattered (Steward events, registry
   `subscribes`, permissions, notification prefs). It may want consolidation
   under `Capability` + `Purpose`, or it may be a Policy-layer concept in
   its own right ("Subscription" / "Interest"). This is the only gate that
   is not obviously closed.

## Verdict (provisional)

**Not a Reality primitive.** Conversation-as-graph is a **Projection**
over the existing substrate. The genuinely open question it exposes is
whether **Subscription / Interest** deserves to be named as a first-class
Policy concept alongside Capability, Trust, Governance, Permissions — or
whether Capability + Purpose already covers it.

## What this does NOT authorise

- No schema changes to `communications`.
- No new "conversation" table.
- No refactor of the SMS import path.
- No Console/Domain changes.

## What this DOES authorise (Stage Two: let reality vote)

- Log the candidate here and in `open-contradictions.md`.
- When we next extend Communications (team chat, AI collaboration, apprentice
  observation), *observe* whether the thread projection breaks. If it does,
  and Subscription-as-Policy is the shape that resolves it, that is
  evidence — not proof — for a doctrinal amendment.
- Re-run the Gauntlet with that evidence in hand.

## Related open contradictions

- AI Memory (open) — same subscription question at a different scale.
- Attention / Salience (under ratification) — "who listens" is adjacent to
  "what matters now."
- Domain vs Console (open) — Communications is one of the five Domains;
  its internal shape is exactly what this candidate would reshape.
