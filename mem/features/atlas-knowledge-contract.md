---
name: Atlas–HomeFlow Knowledge Contract
description: The versioned atlas-knowledge/v1 boundary, its privacy rule, and the feng shui research domain that first sits behind it.
type: feature
---

Recorded 2026-08-07. Approved Phase 2, Atlas side only.

## Boundary

Atlas publishes governed knowledge through **`atlas-knowledge/v1`**
(`src/contracts/atlas-knowledge/v1`). HomeFlow consumes it; HomeFlow does not
reproduce research, incubation, heartbeat, evidence or promotion.

- Read: `POST /api/public/v1/knowledge`, capability `read:knowledge.<domain>`.
- Feedback: `POST /api/public/v1/knowledge-outcomes`, capability
  `observe:knowledge.<domain>`.
- Both are deny-by-default through the existing Atlas Gateway and are audited
  on every path, served or refused.

## Privacy rule (amended by the user)

Only an **opaque pseudonymous `subject_ref`** may cross the boundary
(`^[a-z0-9_:-]{8,128}$`). Address, coordinates, photograph, property id, owner,
email, phone and name are **refused with a `privacy` refusal stage**, not
stripped silently.

## Non-negotiables encoded in code, not just prose

- Only `approved` / `labelled` claims serialise. `draft`, `under_review`,
  `rejected`, `retired` never leave.
- `enabled = false` withdraws a claim or a whole domain. **Rollback is
  disabling, never dropping** — no additive table is ever dropped to roll back.
- Traditions and schools are never merged; a school with no reviewed material
  is named in `unavailable`, not silently absorbed.
- Evidence type stays explicit; only `empirical_finding` may be presented as
  evidenced.
- No aggregate "feng shui score" exists anywhere in the contract.
- Outcomes land with `promoted = false`; only human review changes review state
  or confidence.

## HomeFlow

Untouched in this slice by explicit instruction. `heartbeat4` keeps its name.
HomeFlow's consumption of the contract is a later, separately approved slice.
