# Diamond state reconciliation — 2026-09-10

Append-only. No earlier dated document is edited. Statements below supersede
prior current-facing wording; they do not correct past documents, which were
accurate on their own dates.

## Present truth

| Identity | Standing | Runtime ceiling |
| --- | --- | --- |
| `seed.diamond-bounded-interface` | established | bounded defensive implementation (`simulated_exploit`) |
| `seed.diamond-runtime-expansion` | deferred | `no_runtime` |

- The bounded interface is implemented under `src/modules/diamond/`, surfaced at
  `/more/diamond`, and tracked by the derived receipt `RC-DIAMOND-001` at
  `/more/diamond/receipt`.
- The deferred successor covers authenticated testing, third-party targets, any
  probe tier above `MAX_PERMITTED_TIER`, autonomous scheduling and comparable
  runtime expansion. It holds no transition receipt.
- Predecessor/successor provenance links the two records in
  `src/modules/holonarchy/seeds/register.ts`.

## Guard derivation

`DEFERRED_SEEDS` in `src/modules/holonarchy/rehearsal/hard-stops.ts` is derived
solely from seed records whose **present** standing is `deferred`. The former
hard-coded literal list is gone. Consequences:

- `diamond-runtime-expansion` is guarded; a migration touching it is withheld
  with `DEFERRED_SEED_WOULD_ACTIVATE`.
- The bounded Diamond identity is not guarded merely because the original
  2026-08-08 seed was once deferred.
- A historical document stating that something used to be deferred can no longer
  make the current guard block it.

Fail-closed rehearsal behaviour is unchanged.

## Architecture identity register

`src/modules/holonarchy/seeds/identities.ts` derives one record per audited
identity directly from `SUBJECTS`. It is inspection/policy data: no storage, no
schema, no runtime authority. Epistemic standing stays distinct from typed
absence.

## Superseded current-facing statements

- `README.md` previously grouped Diamond with "recorded seeds only". Superseded
  by the split above.
- `docs/integration/deferred-seed-register-2026-09-08.md` recorded the Diamond
  divergence as unreconciled. Superseded by the corrective receipt
  `PROM-DIAMOND-IFACE-2026-09-09`; the document stands unedited as history.
- `mem/features/diamond-security-seed.md` preserves the 2026-08-08 seed verbatim
  plus its 2026-08-25 append-only state transition. Unchanged.
- Historical receipt `PROM-DIAMOND-2026-09-08` is preserved unedited; it was
  re-attributed in scope, never deleted.

## Declared future embodiment

The next Lovable project with its own GitHub repository will be named **Diamond
Security Suite**, carrying the existing Diamond code forward and hardening from
there. It is recorded in the federation registry as `diamond-security-suite`,
embodiment state `declared_planned`, with repository, deployment and edge status
as typed absences. Nothing is created, moved, deployed or authorised by that
declaration.

## Not done in this pass

No GitHub sync, push, commit or connection. No schema, migration, permission,
event or runtime change. No transfer of Diamond truth ownership.

---

## Append-only correction — 2026-09-15

The "Declared future embodiment" section above anticipated a project that did
not yet exist. It now does: **Diamond Shield Suite**,
`bec95c8f-0369-45c6-80bb-9dfb0fea11ba`. The section stands unedited as history;
the federation declaration `diamond-security-suite` records the correction with
the prior claim in `provenance.supersedes` and the name divergence (declared
"Diamond Security Suite" vs workspace "Diamond Shield Suite") preserved as
uncertainty rather than one name being erased.

State unchanged by this correction: embodiment `standalone_only` with a
`declared` standalone edge only, Atlas mount `unavailable`, no capabilities, no
truth-ownership transfer, `seed.diamond-runtime-expansion` still deferred, and
the project's contents uninspected.

Evidence: `docs/integration/compass-lineage-reconciliation-2026-09-15.md`.
