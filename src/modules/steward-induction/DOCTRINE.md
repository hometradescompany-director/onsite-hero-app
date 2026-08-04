# Steward Indoctrination — Doctrine

A threshold ritual, not a role upgrade.

## Purpose

Atlas recognises users whose observed conduct demonstrates stewardship: they keep their word under pressure, protect what is fragile, and do not confuse representation with reality. Steward Indoctrination records that recognition as a **standing** — a public badge of trust, not a key to permissions.

## What steward standing is

- A living record attached to a user profile.
- A signal to other Atlas systems and humans that this person has been witnessed acting as a steward.
- Reversible. Standing can be revoked if conduct changes.
- Non-hierarchical among itself. `elder` simply means "has stewarded long enough to be asked to witness others."

## What steward standing is NOT

- A role in the permission system. It grants no `can()` rights.
- A cult, loyalty test, or ideological gate. The oath is a poem about composure and proportion, not dogma.
- A permanent rank. Revocation is ordinary, not scandalous.
- An automated promotion. Atlas **suggests** candidates; a human **confirms** induction.

## Standing ladder

| Standing | Meaning |
|---|---|
| `candidate` | Atlas has computed readiness evidence above the observation threshold. |
| `aspirant` | Acknowledged the oath; awaiting human induction. |
| `steward` | Inducted by an owner/admin. |
| `elder` | Long-tenured steward; may witness aspirant inductions if configured. |
| `renounced` | Standing voluntarily or administratively ended. |

## Evidence philosophy

Readiness is computed from `steward_observations`, which are derived from `system_events` (or entered manually by admins). Each observation kind carries a weight. The sum produces a score; `steward_thresholds` map score bands to standing recommendations.

Examples of observation-worthy events:

- `job.completed` — delivered work.
- `quote.accepted` — made and kept a commitment.
- `constitution.check_passed` — exercised restraint.
- `permission.approval_granted` — reviewed someone else's high-impact action.
- `customer.respected` — de-escalated a conflict.

No single event is sufficient. The score is cumulative and revisable.

## The oath

The active oath version is stored in `steward_oath_versions`. The default seed is Rudyard Kipling's "If—", read in full. An optional external media link (e.g. a public Michael Caine reading) may be attached but never hosted by Atlas.

Acknowledgement is explicit and timestamped. It does not, by itself, grant standing.

## Revocation

Standing may be revoked by an owner/admin with a reason. Revocation emits `steward.induction.revoked` and resets the user's standing to `renounced`. Evidence history is preserved; a revoked user may re-qualify.

## Constitutional alignment

- C16: dignity is unconditional; standing is a domain-scoped assessment of steward conduct, not a human worth score.
- C11: identity coherence. A user may decline induction if their attention budget cannot sustain the visibility.
- Steward's First Law: induction is not improvement; it is recognition that the person already understands the system well enough not to damage it.
