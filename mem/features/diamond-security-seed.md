---
name: Diamond — Deferred Security Validation Seed
description: Future governed security-validation / penetration-testing environment under mutual human-machine accountability. Seed only — no implementation, no schema, no tooling, no agents.
type: constraint
---

Recorded 2026-08-08. **Status: SEED / DEFERRED / NOT AUTHORIZED FOR IMPLEMENTATION.**
HomeFlow and the bounded Atlas foundation remain the immediate priority.

## Purpose

Diamond is a future governed security-validation and penetration-testing
environment for authorised operators to discover weaknesses in systems they
own or are explicitly permitted to test. Its objective is not maximum
offensive capability but:

> Maximum useful security capability under mutual accountability.

## What is genuinely new (not yet in Atlas doctrine)

- **Mutual human-machine constraint as a product posture.** The human
  constrains the machine, the machine constrains the human, the governing
  system constrains both. Neither party possesses unrestricted unilateral
  authority over consequential actions. This extends C16's "no authority
  without liability" from *individuals and organisations* to the *machine
  itself as a governed actor* and to the operator's authority over the
  machine. It is a dual-control extension, not a new primitive.
- **Stage-gated escalation with a discovery ≠ authorisation rule.**
  `Observe → Model → Hypothesise → Simulate → Validate → Demonstrate →
  Report`. Crossing into a more consequential stage requires stronger
  evidence and authority. **Discovery of a possible weakness does not itself
  authorise exploitation.** This is a specialisation of the C18 epistemic
  ladder and the Preserve-the-Path observation-vs-hypothesis distinction,
  but the "discovery does not authorise action" boundary is a new security
  rule.
- **Separation of observation, validation, and exploitation** as distinct
  governed phases, each with its own permission threshold.
- **A Diamond finding shape:**
  `Target → Authorization → Observation → Hypothesis → Evidence →
  Reproduction → Impact → Confidence → Remediation`.
  Unknowns and failed hypotheses stay distinguishable from confirmed
  vulnerabilities (Preserve-the-Path absence kinds apply). Where safe
  validation is impossible, Diamond prefers reporting uncertainty over
  escalating merely to obtain certainty.

## Already expressed by existing doctrine (compressed, not re-authored)

- Capability-based permissions, least privilege, revocable authority →
  Atlas permission model (C16 §21, capability primitive).
- Transparent event logging, immutable/strongly protected audit evidence,
  provenance, attributable reconstructable action → C17 Recursive
  Auditability + events primitive.
- "No authority without liability; no knowledge without duty" → C16 §8.
- Rate, resource and boundary constraints; automatic halt conditions →
  Constitutional restraint posture (restraint fails closed; C16 hard
  prohibitions).
- Legal and ethical scope declarations → accountability chain (C16 §§8–10,
  20).
- Evidence-graded staging → C18 Epistemic Middleware twelve-stage pipeline.

## Relationship to Atlas

Atlas may eventually provide Diamond with bounded services: identity,
permissions, events, provenance, evidence governance, registries,
auditability, knowledge review, controlled interoperability. Diamond
remains a **separate security product/domain** — do not reshape Atlas
around Diamond before Diamond exists (consistent with the Atlas–HomeFlow
separate-repository boundary and fractal sovereignty).

## Explicit prohibitions for this seed

- No implementation, no scaffolding, no tooling installation.
- No agents, no runtime, no schema, no production permission changes.
- No security testing as part of recording this seed.
- Diamond can wait until Atlas has said Hello, World.

---

## STATE TRANSITION — 2026-08-25: SEED → IMPLEMENTED (bounded)

The seed above is preserved verbatim as the deferred record. This section
records the transition; it does not rewrite the history.

- **Status now:** implemented as `src/modules/diamond/` — the security
  specialisation of the Threshold Guardian (C16 §25), not a standalone
  security product.
- **Ceiling:** `MAX_PERMITTED_TIER = simulated_exploit`. Active exploitation,
  destructive action, persistence, credential capture, exfiltration,
  privilege expansion, DoS behaviour and scope widening are categorically
  refused at every approval level.
- **Mutual constraint:** the operator cannot test an unattested or
  over-broad target; the agent cannot exceed its envelope, escalate tier,
  follow discovered targets, or act while the emergency stop is engaged.
- **Provenance:** every run, probe result, finding and refusal is stored and
  evented. Blocked actions are recorded as security events, never discarded.
- **Epistemic discipline:** observation → suspected → confirmed →
  remediation_pending → remediated → verified, with severity and confidence
  ceilings below confirmation (C18).
- **Surfaces:** `/more/diamond` console; registered in the Software Hub as
  `module.diamond` under `product.atlas`.
- **Still deferred:** authenticated testing, third-party targets, any tier
  above `simulated_exploit`, and autonomous scheduling.
