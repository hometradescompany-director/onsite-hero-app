# Identity Coherence Budget — Policy Doctrine (candidate C11, provisional)

Layer: **Policy** (governs Reality; does not add a new primitive).

## Principle

An identity's authority to remain coherent is bounded by finite bandwidth
across three measurable dimensions:

- **Scope** — the count and heterogeneity of domains the identity spans.
- **Attention** — salience the identity can sustain per scope unit.
- **Credibility** — trust accumulated through repeated observation
  (downstream of C3 trust-as-measured).

Overextension does not "devalue identity" universally. It degrades the
**trust** placed in an identity when coherence, attention, or credibility
can no longer be maintained across its declared scope.

## Governing question

> Where does continuity create value, and where does distribution create value?

The Coherence Budget makes this question answerable per identity, per moment.

## Decision rule

For any proposed scope extension, the evaluator returns one of:

- `extend` — budget headroom exists; the identity absorbs the new scope.
- `delegate` — headroom insufficient; spawn or hand off to a scoped identity.
- `hold` — evidence is ambiguous; take no structural action this cycle.

Delegation is the coherence-preserving mechanism. Extension is the
coherence-consuming mechanism. The rule prefers delegation whenever
credibility × attention < scope demand.

## Dependencies

- **C3 (trust-as-measured)** — real credibility inputs. Until C3 ratifies,
  callers supply a provisional trust score in [0,1]; the evaluator treats
  absent trust as low-confidence and biases toward `hold`.
- **Salience (under ratification)** — attention inputs. Until ratified,
  callers supply a provisional attention budget.

## What this doctrine does NOT do

- Does not create a `coherence_budget` table.
- Does not mutate identities, capabilities, or the event spine.
- Does not decide *who* the delegate is — only that delegation is warranted.
- Does not claim identity has intrinsic monetary/scarcity value.

## Gauntlet posture

Passes Removability weakly (system functions without it, but overextension
becomes silent). Held as **Policy candidate**, callable as a pure function,
until C3 supplies real trust metrics. No console UI yet.
