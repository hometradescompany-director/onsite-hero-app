# Media likeness rights federation reconciliation — 2026-09-20

Atlas already had a coarse `rightsStanding` field on `ForgeMediaHandoff/v1`.
The duplicate-system search found no reason to create a new Atlas rights
registry. The missing truth owner was Media Forge, where the media asset and
production workflow live.

This pass therefore keeps the existing coarse field for compatibility and adds
an optional bounded likeness-rights evidence projection to the same v1 handoff.
The detail is additive: existing v1 producers remain valid.

Atlas accepts only standing, opaque evidence reference, subject count and
assessment time. Names, biometric data, media bytes, prompt text and legal
judgement remain outside the contract. `verified` requires known evidence;
`unknown` cannot carry known evidence as though it were established.

Media Forge remains responsible for its product-side evidence record. Atlas
preserves the receipt; it does not create consent or adjudicate likeness rights.
