# P1 Interaction Capture — implementation brief

**Baseline:** `main@6b8f903188d55e159da7203028791eb76ea7ed17`

**Lane intent:** turn real human work conversations and field observations into attributable Atlas events/evidence without inventing a second communications system. This branch launches in parallel with the Witnessed Transition Envelope branch. They may later reconcile, but neither depends on the other to exist.

## Existing architecture found before implementation

- `src/features/integrations/twilio.ts` exists as a Twilio integration stub.
- `src/routes/api/public/twilio-sms.ts` already verifies inbound Twilio SMS and feeds the communications path.
- `src/modules/communications/lib/import.functions.ts` is the established shared intake path for backfill and live Twilio messages so dedup/event emission remain centralized.
- Communication Intake UI already exists.
- The communications schema already carries `occurred_at`, source identity/dedup concepts and supports communication channels including call/voicemail in the wider module contract.
- `src/witness/*` already exists as a separate tamper-evident field observation protocol. This lane may consume Witness but must not reimplement its hashing/signing/provenance machinery.

## System Architect gate

### What does it own?

A bounded human interaction capture envelope: the session-level identity and intake choreography needed to relate communications, observations, evidence, commitments and resulting actions that belong to one real-world interaction.

It does **not** own canonical customer/job/property truth, the communications store, the Witness protocol, the event spine, or AI interpretations.

### What does it know?

Existing canonical identities (customer/property/job/user), communication records, source timestamps, Witness evidence references, jurisdiction/consent metadata, and resulting Atlas events/actions.

### What events does it emit?

Reuse existing communication/event emitters wherever possible. A session state transition may emit a narrowly named event only if no existing event family can represent it after repository search. AI extraction results are observations/candidates, never source truth.

### What relationships does it maintain?

Session → participants; session → communications; session → witnessed evidence; session → customer/property/job; session → commitments/questions/decisions/actions. Relationships reference canonical IDs rather than copying domain fields.

## Registry test

Before creating persistent `InteractionSession` storage, prove it earns identity:

- unique identity across a bounded real-world interaction;
- start/end lifecycle and event history;
- relationships to participants/evidence/actions;
- provenance and auditability;
- useful reasoning boundary independent of one communication row.

If that test fails, implement the same behavior as an envelope/projection over existing communications + events + relationships instead of adding a registry/table.

## Required first implementation

1. **Search and extend first.** Inspect communications types, routes, schema, events, Witness SDK and relationship APIs before adding storage.
2. **Bounded session contract.** Model at minimum: opaque session id, interaction kind (`call`, `site_visit`, `quote_discussion`, `handover`, `support`, extensible), participant refs, started/ended time, source/provider refs, consent/jurisdiction standing, related communication/evidence refs, and lifecycle standing.
3. **Twilio Voice seam.** Add inbound voice/call metadata and transcript intake through the existing communications intake path rather than a parallel Twilio subsystem. Preserve provider event IDs and dedup.
4. **Transcript standing.** Transcript is a derivative/evidence artifact with source/provider provenance, not the canonical event itself. Audio retention must be policy/authority-driven and may be typed unavailable or deliberately not retained.
5. **Field Witness seam.** Provide a phone/field capture path where a human can deliberately promote selected observations/photos/audio snippets into Witness evidence. Continuous sensor stream is transient unless deliberately retained.
6. **Extraction layer.** From an interaction, derive candidate relationships, education/explanations, commitments, decisions, questions and actions. These are interpretations with confidence/provenance and must not overwrite source truth.
7. **Consent/jurisdiction.** Carry jurisdiction, notice/consent status, retention authority and permitted-use standing. Do not encode one legal assumption as universal policy.
8. **No duplicate admin.** A communication captured once must flow through relationships/projections. Do not make users re-enter the same conversation into another registry.

## Required tests

- inbound provider retries deduplicate;
- one communication cannot silently become two sessions;
- participant/customer/property/job references remain canonical IDs;
- transcript retains derivative/source provenance;
- AI extraction cannot mutate canonical truth without a separate authorized transition;
- ambiguity in participant/entity resolution stays unresolved rather than guessed;
- evidence promotion is deliberate and source-linked;
- transient stream data is not retained accidentally;
- consent/jurisdiction/retention standing is explicit or typed unknown;
- deleting the UI route does not break core capture contracts;
- existing SMS intake remains backward-compatible;
- typecheck and focused communications/Witness/event tests pass.

## Scope exclusions

- No Customer Identity Reconciliation changes.
- No Temporal Contract changes beyond consuming whatever time contract exists on the branch baseline.
- No Capability Binding work.
- No duplication of `src/witness`.
- No global surveillance/continuous recording default.
- No second communications/event store.
- No product-specific HomeFlow/Trade Hub UI beyond a minimal Atlas integration surface needed to exercise the contract.

## Review output expected

Leave the PR open. Report whether `InteractionSession` earned a registry or remained a projection, exact reused modules, any schema/migration, events reused/added, tests, privacy/authority assumptions, and any cross-PR dependency discovered with the Witnessed Transition Envelope lane.
