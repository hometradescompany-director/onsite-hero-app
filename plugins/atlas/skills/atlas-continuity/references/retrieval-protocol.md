# Atlas Continuity Retrieval Protocol

Use this protocol when the answer materially depends on prior context that is not already present. Its purpose is to recover a bounded, evidence-aware context packet without turning search results, memory summaries, or filenames into authority.

## 1. Define the retrieval target

Before searching, state internally:

- the identity or identity family in scope;
- the event, decision, correction, action, or outcome being sought;
- the relationship that makes it relevant now;
- the likely time window, if any;
- the consequence of choosing the wrong candidate;
- whether the task needs historical reconstruction, current live state, or both.

Do not begin with an account-wide sweep when a narrower identity or event neighborhood is available.

## 2. Build a search key set

Construct search terms across four dimensions:

| Dimension | Examples of useful keys |
| --- | --- |
| Identity | exact name, codename, person, project, artifact, repository, system, strong alias |
| Event / verb | decided, corrected, uploaded, implemented, deferred, rejected, renamed, sent, failed |
| Relationship / outcome | predecessor, successor, depends on, replaced by, handed to, approved, blocked |
| Time | exact date, approximate period, before/after another event, release or project phase |

Add only plausible variants:

- voice-dictation or phonetic variants;
- known autocorrections;
- prior and current names;
- singular/plural or common spelling variants;
- filename fragments when the user remembers the artifact shape but not its title.

Preserve exact strong codenames. Do not broaden them into generic concepts until the exact search has been attempted.

## 3. Search the narrowest authorized sources

Use the narrowest source capable of answering the question:

1. current conversation and supplied context;
2. authorized prior-interaction or personal-context retrieval;
3. Files or Library search for conversation artifacts, documents, screenshots, exports, and generated reports;
4. the relevant connected system when canonical live external state matters;
5. public sources only for public/current facts, never to replace private history.

Search by identity plus at least one other dimension when possible. Title-only search is a navigation aid, not proof of content or standing.

## 4. Rank candidates using multiple signals

Prefer candidates that combine several of these signals:

- exact identity or strong-alias match;
- matching event or verb;
- matching relationship or outcome;
- compatible time window;
- direct surrounding context;
- authoritative or source-near provenance;
- explicit correction, successor, or supersession relationship;
- recurrence across independent relevant records.

Lower the standing of candidates that are:

- title-only matches with unrelated contents;
- assistant summaries without a recoverable source;
- plans, drafts, mocks, or prompts presented as implementation evidence;
- stale UI projections when a more authoritative live source exists;
- semantically similar but from an unrelated project or account.

Do not use a numeric score as a substitute for judgment. Ranking selects what to inspect; it does not establish truth.

## 5. Inspect the event neighborhood

For each serious candidate, inspect enough surrounding context to determine:

- what happened;
- who stated, observed, generated, or performed it;
- whether it was a proposal, decision, action, observation, correction, or outcome;
- what came immediately before and after;
- whether a later event corrected or superseded it;
- whether the record describes event time, render time, capture time, or retrieval time;
- whether the artifact is a source, derivative, projection, or index.

A match without its neighborhood is a lead, not a governing record.

## 6. Classify evidence and standing

Keep these classes distinct:

- **direct observation**: a current tool or authoritative system directly exposed the state;
- **source record**: a document, message, commit, capture, or other retained artifact records the event;
- **user-reported event**: the user states that something happened;
- **assistant-generated interpretation**: an earlier answer, summary, plan, or synthesis;
- **supported inference**: a conclusion drawn from identified evidence;
- **hypothesis / candidate**: a plausible but unestablished interpretation;
- **unknown**: the available evidence does not establish the matter.

A fluent assistant statement does not become a user decision. A screenshot does not automatically become canonical backend state. A generated implementation prompt does not prove that code shipped.

## 7. Reconcile conflicts without erasure

When sources conflict:

1. preserve each event and its local standing;
2. determine whether one is a later correction or explicit successor;
3. determine which source has authority for the present task;
4. distinguish historical truth from the current governing projection;
5. preserve unresolved contradictions when no source clearly governs.

Do not invent a transition between contradictory records. If the sequence appears temporally impossible, record the gap and consider stale rendering, asynchronous processing, clock semantics, missing events, or incomplete capture.

## 8. Record typed absence

When recovery fails, use the narrowest accurate state:

- not searched;
- searched with no adequate match;
- inaccessible in the current tool surface;
- not retained or unavailable;
- cannot be located from the available identifiers;
- outside the searched scope;
- deliberately deleted, when evidenced;
- superseded;
- corrupted;
- contradictory;
- provenance lost;
- status unknown.

Never convert a retrieval miss into `never happened`.

## 9. Stop or ask

Continue without asking when one candidate clearly dominates, consequences are bounded, and uncertainty can be preserved in the answer.

Ask the smallest useful clarifying question only when:

- materially incompatible identities remain;
- the wrong choice would cause a consequential mutation or disclosure;
- present authority cannot be established;
- the canonical live source is required but unavailable;
- a missing identifier prevents a bounded retrieval pass.

Stop searching when the smallest context sufficient for the task has been recovered. More transcript is not automatically more continuity.

## 10. Hand off to the continuity packet

For non-trivial reconstruction, transfer only the selected identities, events, relationships, evidence, corrections, authority boundaries, contradictions, and typed absences into `continuity-packet.md`. Keep discarded candidates out unless their rejection materially affects confidence.
