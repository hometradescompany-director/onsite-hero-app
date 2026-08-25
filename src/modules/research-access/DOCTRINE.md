# Researcher Access — Doctrine

Researcher is a **read-only actor inside the existing Atlas identity,
permission, provenance and event spine**. It is not a parallel system.

## Rules

1. **Invite-only.** Access begins with a `researcher_invitations` row created
   by an owner/admin, bound to one email address, with an expiry. There is no
   shared password and no self-signup path.
2. **Individually revocable.** Revoking an invitation also deletes that user's
   `researcher` row in `user_roles`, ending access immediately.
3. **Read-only by construction.** Every write policy in the database is gated
   on `is_staff()` (admin/tradie) or ownership; `researcher` satisfies neither.
   Researchers hold only `research.read` and `research.annotate` in the
   permission catalog — never build, deploy, spend, permission or secret keys.
4. **Curated read surface.** Researchers may SELECT the declared architecture
   (registries, provenance, dependencies, knowledge, research records,
   permission catalog) plus two redacted feeds:
   `research_event_feed` (no payloads) and `research_relationship_feed`
   (no entity labels). Customer, property, quote, invoice, message, document,
   gateway-token and cloud tables remain closed.
5. **Route gating mirrors the data gating.** `RESEARCHER_SUBTREES` and
   `RESEARCHER_ATLAS_SUBTREES` in `types.ts` are the only paths a researcher
   may open; everything else redirects.
6. **Always labelled.** `ResearcherModeBanner` shows
   "Researcher Mode · Read Only" on every shell while a researcher is signed in.
7. **Annotations are non-canonical.** `researcher_annotations` rows are
   `proposed` until an owner/admin reviews them. Nothing merges into canon
   automatically.
8. **Auditable.** Invitation, grant and revoke each emit Steward events
   (`research.invite.created`, `research.access.granted`,
   `research.access.revoked`).

## Do not

- Do not add `researcher` to `is_staff()` or to any write policy.
- Do not widen the read allowlist to tables holding personal data.
- Do not create a second researcher login mechanism.
