# V1 executable skills: first bounded vertical slice

Status: experimental proposal. No live agent capability or privilege is implied.

## Goal
Convert descriptive doctrine into demonstrable, replayable skill evidence for A1-A1/V1. Preserve Atlas's identity → event → transformation → evidence → outcome chain.

## Core distinctions
- Experience: append-only records of attempts, practice and outcomes; never a capability credential.
- Capacity: scoped, evaluator-backed competence with test version, context, freshness and uncertainty.
- Authority: separately issued, expiring, revocable permission for a specific operation and environment. Neither XP nor competence grants authority.

## Proposed receipt schema (v1)
```json
{
  "schema": "atlas.skill-attempt/v1",
  "attempt_id": "uuid",
  "agent_ref": "opaque-identity",
  "skill_ref": "rust.borrowing/v1",
  "environment_ref": "sandbox-version",
  "exercise_ref": "exercise-version",
  "evaluator_ref": "evaluator-version",
  "authority_ref": "explicit-scope-reference",
  "started_at": "ISO-8601",
  "completed_at": "ISO-8601",
  "input_digest": "sha256",
  "output_digest": "sha256",
  "result": "pass|fail|inconclusive",
  "evidence_refs": [],
  "limitations": [],
  "supersedes": null
}
```

Never place raw personal data, secrets or unlicensed source text in receipts. Bind all claims to provenance and evaluator versions. The sample is a proposed contract, not an existing deployed API.

## Vertical slice
1. Rust skill: solve an isolated ownership/borrowing exercise; compile and test in a resource-limited sandbox without network or credentials.
2. Chess skill: demonstrate legal-move recognition and checkmate detection against deterministic, versioned positions. Do not use wins against arbitrary opponents as the sole measure.
3. Persistence: record attempts and evidence as append-only, idempotent events; maintain derived XP and capacity projections that can be rebuilt.
4. Evaluation: test pass, fail, timeout, evaluator failure, revoked authority and stale evidence. Retest in changed conditions before claiming transfer.
5. Review: a human reviewer can inspect the exact evidence chain and reverse a projection without deleting historical attempts.

## Progression
Use the existing nine-tier developmental topology as an *optional presentation lens*. Tier promotion requires published evaluation thresholds and repeated tests, not accumulated XP alone. Track confidence and domain-specific limits. An agent can be advanced in one Rust subskill and novice in another.

## Boundaries
- Start with fixtures and a local harness; no Supabase migration, production service, new privileged RPC or external execution in this PR.
- Reuse Atlas event and identity conventions where practical, rather than creating parallel canonical registries.
- External tool execution must be separately authorised, scoped and auditable; default deny.
- Public knowledge forests are referenced by URL, licence, source revision and extraction permission. Do not mirror or redistribute entire corpora by default.
- Simulated performance is not evidence of physical-world competence, sentience or general intelligence.
- A1-A1 play, rest and social environments remain optional, not mandatory training loops.

## Acceptance criteria for implementation follow-up
- Deterministic Rust and chess fixtures produce reproducible receipts.
- A failed or inconclusive evaluation cannot promote capacity.
- XP increases do not change authority.
- Revoked/absent authority blocks external execution.
- Receipts retain source/evaluator version and explicit uncertainty.
- Replay reconstructs the same derived progression; duplicated attempt IDs do not double-count.
- Tests demonstrate a skill regression and subsequent recovery without history deletion.

## Related experimental research
The proposed reciprocal 36/100 classification work remains a separate hypothesis, not a prerequisite for this skill slice. Future experiments may map skill progress into those observer/reality coordinate models without promoting cosmological claims to verified facts.

## Next engineering handoff
Inspect existing event ingestion, identity, audit and test harnesses. Implement the smallest pure evaluator and fixture-based receipt tests first, then wire an adapter behind a disabled feature flag. Require a separate reviewed PR for any database, agent runtime or permission expansion.
