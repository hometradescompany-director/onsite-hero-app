# Atlas direct GitHub and shared Google identity

## Ownership and architectural fit

- Owns: no new domain truth, tables, user registry or transport. Extends Software Hub's GitHub observations and the existing secret descriptor catalog.
- Knows: the verified Atlas platform owner/admin, the caller's active-organisation stewardship, a fixed Secret Manager credential and GitHub repository observations.
- Emits: credential saves use the existing `secret.provider_key.saved` event on the Stewardship spine, with actor/reference/time only. Observation receipts are request-local and do not write during inspection.
- Relationships: the canonical Atlas repository remains the software source, not a new runtime identity. Google identity, organisation membership and repository permissions remain independent.

## Direct GitHub scope

The owner/admin configuration is at `/more/cloud`. The credential is held at `atlas-github-api-token` in the configured Google Secret Manager project. This is a platform-owned connection, not a tenant credential: the deployed `provider_credential_bindings` constraints permit only OpenAI and Gemini. No schema change is made to circumvent that boundary.

The direct client never reads the linked workspace `GITHUB_API_KEY`; it is not a GitHub personal token. It also never falls back to environment values or another provider. Only an explicit, error-free `owner=true` or `admin=true`, active organisation and credential-steward check reach secret access. This preserves the existing Cloud Console owner/admin setup model; errors and malformed role results deny access.

Only `hometradescompany-director/atlas` is reachable. Repository metadata, commit/tree identity and workflow counts are supported. Responses are bounded, redirects rejected, and no provider error body or private repository text is returned. Truncated trees are explicitly incomplete. Commit equality, tree equality, ancestry, CI success, deployed version and runtime health are distinct: these observations do not pass exact-HEAD reconciliation by themselves.

Credential setup previews validation without writes; the confirmed handler repeats validation for the exact submitted token before adding a Secret Manager version. This is not a repository dry-run. The event acknowledgement is reported separately from save success. Do not retry a committed save for a missing audit acknowledgement.

No GitHub mutation method exists. Iris v1 approval cannot enable an executor. Sync, merge, dispatch and publication remain disabled; future execution requires separately authorized gates, durable approvals and duplicate prevention.

## Google identity evidence captured 10 December 2026

The managed Google provider was already enabled when inspected. The hosted auth Site URL was `https://hometradesco.com.au`. The trusted return list includes all four current Atlas custom domains:

- `https://endless-technologies.tech/**`
- `https://hometradesco.com.au/**`
- `https://www.endless-technologies.tech/**`
- `https://www.swarm.enterprises/**`

The source Google button uses the managed broker and `window.location.origin`. Those deployments belong to this same Atlas project and Lovable Cloud instance, so they do not require four user databases. Browser sessions remain isolated across root domains. These settings are evidence of configuration, not an exercised four-domain Google handshake.

Independent Lovable projects do not share identity merely because they share a workspace or because their owner uses passwordless Google. Their managed broker, backend and authorization must be inspected individually before a federation rollout. A separate app sharing this backend needs a domain outside Lovable's, per the platform auth guide. Do not swap a sibling's entire backend, copy `auth.users`, broadcast tokens, widen RLS, or duplicate roles merely to enable shared login.

Next gate: identify the intended sibling products and domains, inspect their current identities and existing federation/host contracts, then define one reviewed identity trust boundary with product-specific authorization. This editor cannot modify the other projects' snapshots. No sibling backend or user data was changed in this request.

## Verification limits

No real GitHub personal token was supplied or retrieved, no Google handshake was performed on the four live domains, and no sibling federation was installed. Owner setup and observation policies have synthetic tests; preview evidence must be distinguished from a real token verification.

Verified in this editor: authenticated admin plus active-organisation stewardship completed the synthetic credential preview without storing it; changing the entry invalidated confirmation; repository-write controls remained disabled; mobile controls rendered; an anonymous context remained behind the existing sign-in screen. The initial owner-only implementation denied this account, whose real role is admin; the final policy preserves the approved existing owner/admin setup model without changing roles or permissions.

Regression evidence: focused GitHub/secrets/Iris tests passed, full unit suite passed 3,912 tests with 49 skipped, protected migration checks passed 2/2, and the latest platform build/typecheck reported `build OK`. No real GitHub probe, token-save round trip, fresh deep security scan, cross-domain Google handshake, source reconciliation or publication was performed. The managed Google setup tool refreshed its generated helper and SDK; provider status confirmed Google was already enabled.