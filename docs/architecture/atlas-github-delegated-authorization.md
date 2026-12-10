# Atlas GitHub delegated authorization

## Ownership and relationships

Extend Software Hub and the existing Secret Manager adapter. Path A owns the manually provisioned platform token; Path B observes the linked workspace connector; Path C owns a delegated GitHub App credential bound to the verified Atlas owner/admin who connected it. No automatic fallback between paths.

The extension knows the existing Atlas caller, role and active-organisation stewardship, the fixed canonical repository, and GitHub's verified numeric identity. Credential commits emit the existing `secret.provider_key.saved` event with typed path metadata, never credentials. An authorization attempt relates to one Atlas owner UUID; credential ownership never follows the next visitor.

## Selected mechanism

GitHub App browser flow with state, PKCE S256, expiring access tokens and rotating refresh tokens. OAuth Apps are broader scope-based grants; device flow is supported by GitHub Apps but intended for headless/CLI clients and requires polling. Neither is silently substituted. GitHub controls the sign-in options; Atlas neither supplies a password nor asserts Google login grants repository authority.

Two server-only operational tables hold short-lived encrypted verifier/code attempts and an atomic credential lifecycle lease. They are not a second identity registry. All token material and app configuration live at fixed Secret Manager names. Callback validates a browser-bound, hashed, expiring state and atomically stages the encrypted code. An authenticated completion checks the original Atlas owner again before exchange, identity verification and storage. Tokens never travel through the callback redirect or browser storage. Expired attempts are removed only during user-triggered operations; no cron or background polling.

All repository observations reuse the existing bounded GET-only receipt parser. Repository writes, sync and dispatch remain disabled. Permission registration must grant only Metadata/Contents/Actions read, install on canonical Atlas only, and retain expiring user tokens.

## Setup and verification boundary

The owner setup surface supplies registration URLs and exact callback URLs, validates setup in a zero-write preview, and requires explicit confirmation before saving the GitHub App client ID/secret. This is an app registration secret, not a personal access token. Live authorization requires the owner to register and install the app, publish the callback, then authorize on GitHub. Mocked lifecycle tests cannot establish live identity or installation permissions.

Sources: GitHub docs, generating a user access token for a GitHub App; refreshing user access tokens; building a Login with GitHub button; building a CLI with a GitHub App.

## Verification receipt — 10 December 2026

Path B: existing Jarrod GitHub API connector returned expected account identity; authenticated Cloud Console repository inspection returned HTTP 200 for canonical Atlas. Path A remains unchanged except shared UI path selection. Path C: owner-bound flow, mismatched/replayed state denial, encrypted staging, exact-plan server preview, identity/repository checks, lease-controlled renewal and secret containment are exercised with synthetic fixtures. Authenticated browser exercised configuration dry-run only; no synthetic app configuration or GitHub credentials were stored. Anonymous Cloud Console and malformed public callback were denied.

Both new operational tables have RLS enabled and no anon/authenticated SELECT grants, confirmed against live catalog. No actual Path C GitHub authorization, installation verification or token renewal has happened; those require external app registration and a published callback. Repository writes remain disabled. Existing Software Hub connector inspector now requires the same owner/admin plus organisation stewardship as new probes and suppresses credential-bearing error bodies.

The registry `rotatable` flag is reserved for internally derived secrets. Delegated credentials retain `rotatable: false` in that registry; GitHub-issued refresh rotation belongs exclusively to the Path C server lifecycle, not the internal secret bootstrap.
