# Google Cloud promotional-credit incubation harness — 2026-09-15

## Purpose

Turn expiring promotional credit into durable Atlas capability rather than idle
infrastructure or disposable prose. This document prepares a campaign; it does
not authorise execution or spending.

It implements the planning shape required by the accepted 2026-08-18 Google
Cloud seed-incubation directive: verify the envelope first, build the seed
inventory, preserve provenance, attempt falsification, rerun consequential
results, export everything, and shut temporary resources down.

## Recommended workload

The highest-value temporary spend is a **Seed Evidence Foundry sprint**:

1. recover and deduplicate repository, provenance, seed and research artifacts;
2. build portable embeddings/fingerprints and retrieval evaluation sets;
3. run bounded structured research over unresolved seeds and architecture claims;
4. deliberately search for counterevidence, alternative explanations and failure
   modes rather than asking a model to agree;
5. rerun consequential tasks with changed prompts/models/samples to measure
   stability;
6. export evidence ledgers, challenge reports, promotion packets, hashes and cost
   receipts before the promotion expires.

This leaves behind retrieval infrastructure, evidence corpora, evaluation data,
reproducible manifests and contradiction/failure sets that remain useful after
the credit disappears.

## Illustrative A$420 envelope

The planner is parameterised; **A$420 is only an example until the billing
account balance and expiry are verified**.

| Stage | Weight | A$420 example | Durable output |
| --- | ---: | ---: | --- |
| Controls + provenance | 5% | 21 | verified envelope, cutoffs, run template |
| Recovery + deduplication | 15% | 63 | canonical recovery inventory, source manifest |
| Embeddings + indexing | 20% | 84 | portable index, fingerprints, retrieval eval set |
| Adversarial research | 30% | 126 | evidence ledgers, challenge reports, promotion packets |
| Reproducibility reruns | 20% | 84 | variance, contradiction and failure corpus |
| Export + shutdown | 10% | 42 | portable export, hashes, cost/shutdown receipt |

If exactly A$420 remained with 17 days to expiry, the deliberate average burn
would be about A$24.71/day. `buildIncubationCampaign()` computes this from the
verified balance and timestamp rather than baking those numbers into runtime.

## Five linked research records

`makeResearchRunManifest()` requires every bounded task to produce or link:

1. seed record;
2. run manifest;
3. evidence ledger;
4. challenge report;
5. promotion packet.

Promotion packets are always `human_review_only`. Model output never changes
constitutional, doctrinal or deployment standing by itself.

## Retained activation gates

`canRequestExecution()` returns true only when all of the following are true:

- promotional-credit balance is positive and verified;
- expiry is future and exact;
- payment fallback/post-credit billing behaviour is verified;
- service eligibility/exclusions are verified;
- quotas, per-job ceilings, scheduled shutdown and independent cutoff are
  configured;
- a human explicitly authorises the cloud run.

This helper is planning evidence, not a provider call. Existing runtime budget
and per-service gates remain authoritative.

## What not to spend the credit on

- idle always-on Cloud Run;
- GPUs or accelerators with no bounded research question;
- duplicate static prose generation;
- premature production hosting;
- repeated tests whose source state and retained evidence have not changed;
- private-data ingestion without explicit consent and minimisation;
- any workload that cannot be exported before expiry.

## Candidate first research queue

The deferred-seed reconciliation identifies a useful first queue:

- North Star: native-definition recovery, not reconstruction;
- Mythic Registry: recover authoritative identity/provenance behind the existing
  integration seam;
- Saint Nick Protocol: challenge the candidate doctrine against the implemented
  pure-function planning boundary;
- Atlas Knowledge Contract: reconcile the historical seed record with the live
  bounded contract and knowledge projection;
- Skill Garden / Skills Foundry: determine lineage and non-equivalence without
  silently merging identities;
- Conversation-as-Graph: adversarially test the incubation candidate while
  preserving its current non-doctrine standing.

## Non-goals

This PR does not enable a Google API, raise Atlas budget ceilings, submit a Vertex
job, create a bucket/dataset, deploy Cloud Run, ingest private data, or spend a
cent. Those remain separately gated actions.
