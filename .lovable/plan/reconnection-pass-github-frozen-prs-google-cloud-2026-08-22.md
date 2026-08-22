# Reconnection Pass — GitHub, Frozen PRs, Google Cloud

Goal: restore Atlas's external connections at the organisation level, find out what is actually blocking PRs 8 and 9, and wire the Google Cloud layer that is already built but unconfigured.

## What I can and cannot do

Being straight about the boundaries, because three different things are being conflated:

- **GitHub connector (REST API)** — I can open a connect card for this. Once linked, I can read PRs 8 and 9, their diffs, their check runs, and comment on them. This is the unlock for everything else.
- **Lovable ↔ GitHub two-way code sync** — a button in the Lovable editor, not a tool call. The sandbox `origin` still points at Lovable private storage. You have to flip this one; I verify afterwards.
- **OpenAI / Codex / Copilot access** — lives entirely in your OpenAI org and GitHub org settings. I have no ability to authorise anything there. I will write the exact step list; you execute it.

## Step 1 — Link the GitHub connector

I open the connect card; you pick or create a connection scoped to `Endless-Technologies`. Requirements:

- Organisation-level access to `Endless-Technologies/Atlas`, not personal-account access.
- Read on contents, pull requests, and actions/checks. Write on pull requests if we want to comment or land changes.

If OAuth against the org is blocked by an approval policy, a fine-grained PAT scoped to that single repo is the fallback.

## Step 2 — Diagnose PRs 8 and 9

With the connector live, for each PR I report:

- Title, author, base and head branches, mergeable state.
- Whether it is conflicted against `main`.
- Every check run and its conclusion, with the failing job's log excerpt.
- Which of the repo's gates are involved: security regression (manifest and live), cohesion baseline, normalization, cloud coverage, steward research.
- The diff summary — what the PR actually changes, and whether it collides with the Holonarchy homepage work or the Atlas knowledge slice.

Output is a verdict per PR: land as-is, land after a named fix, or split.

## Step 3 — Land the PRs

Chosen after Step 2, because the right move depends on the blocker:

- Failing checks → I fix the failure locally with the smallest change and hand you a patch, or comment the fix on the PR.
- Conflicts → rebase strategy proposed, executed on the Atlas side.
- Unreviewed → I produce a review with findings against the Registry Spine and C17 auditability rules.

Copilot and Codex are useful here for mechanical conflict resolution, but the doctrine review stays with me — they do not carry the constitution.

## Step 4 — Wire Google Cloud

`src/modules/cloud/` already exists and is unconfigured. Wiring means:

- Add runtime secrets: `GOOGLE_CLOUD_PROJECT`, `GOOGLE_CLOUD_REGION`, `GCS_BUCKET`, and either workload identity or `GOOGLE_CLOUD_SERVICE_ACCOUNT_JSON`.
- Run the existing health checks for Cloud Storage and BigQuery through the Read-Only Inspector at `/more/cloud`.
- Confirm the SQL read-only guard and budget-ceiling refusals still hold against the live project.
- No new cloud surface — only make the built layer actually reachable.

Order note: if PR 8 or 9 already contains the Google Cloud console wiring, Step 4 collapses into Step 3 and I will say so rather than duplicating it.

## Step 5 — Reconnection runbook

A written checklist covering, in order: Lovable→GitHub org sync, OpenAI org project and API key rotation after the personal→org move, Codex repo access, Copilot org seat and repo permissions, and webhook re-registration. Includes the specific settings that break on a personal→org move so you are not hunting.

## Scope

You chose to open the boundary. I have not reactivated anything yet — deferred seeds (Saint Nick, proposition scoring, societal hubs, doctrine expansion, Diamond, Skill Garden) stay parked until you name which ones move. Tell me which at approval and I will fold them in as a follow-up milestone, not into this pass.

## Verification

Full CI-equivalent suite plus build and typecheck at the end. Nothing lands that reddens the gates.
