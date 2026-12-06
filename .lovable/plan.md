# Release blocker triage: 11 critical security findings (read-only)

Source: the latest security scan, read on 2026-12-06. None of these findings has an access basis recorded, so their level comes from each finding's own reason, not from the publish visibility setting. The scanner reported the locations below. I have not re-read the code this turn, so the first step of every fix is to confirm the scanner's description against the source.

## Groups by root cause

### A. Paid or external calls anyone can trigger without signing in (3)
- Quote-writing help: `improveQuoteWording` (trade-assistant). Calls the paid AI gateway.
- Council round: `runCouncilRound`. Calls paid model completions.
- Property imagery: `getPropertyStreetViewHero` (customer-portal). Makes Google Maps/Street View calls for any address.
- Intended access: staff only. Imagery may also need to work for a customer-portal viewer, which only you can decide.
- Fix: add a sign-in (and role) check inside each handler. This is code only.

### B. Public GitHub watch trigger accepts the publishable key (1 critical, plus 1 related warning)
- `POST /api/public/v1/github-watch-run` treats the app's public key as a scheduler credential. It runs the watch with full privileges and returns schedule and account details in the response.
- Intended access: only the scheduler.
- Fix: require a dedicated server-only secret, such as `GITHUB_WATCH_CRON_SECRET`, compared in constant time, and return only a minimal status. This changes the route's public contract, and adding a new secret is a credential change. Whatever calls this route (cron or external) must be updated to send the new secret.

### C. Signed-in users can reach admin or other users' data through functions with no role or ownership check (5)
- Gateway admin reads: `listGatewayProposals`, `listGatewayTraffic`, `listGatewayClients`. They check sign-in only.
- `runGithubWatchNow`: `focusAccount` selects any schedule, with no owner check.
- `linkCustomerToProperty`: checks the global staff role but not the caller's active organization, then calls a privileged function that transfers ownership.
- Intended access: owner/admin for the gateway, the schedule owner (or admin) for the watch, and the same organization for properties.
- Fix: role, owner and organization checks in the handlers. This is code only. Hardening `transfer_property_primary` itself to check the organization would be a database change (optional, for defence in depth).

### D. Admin import passes payload fields through unchecked (1)
- `importSyntheticFixture` copies `record.payload` straight into rows using full privileges.
- Intended access: admin, synthetic fixtures only, behind the dry-run gate.
- Fix: a per-table allowlist of fields in the validator and the importer. This is code only.

### E. Device owners can mark their own device trusted (1)
- The owner update policy on `public.devices` doesn't restrict the `status` or `capabilities` columns.
- Intended access: owners can edit only harmless fields, and only a steward or admin can grant trust.
- Fix: change the live database access policy (a column-restricted policy or trigger, or column grants). This needs a migration, so the dry-run comes first.
- The current data needs a read-only audit for devices that already marked themselves trusted. Any correction would change production data and needs your approval.

## What each fix requires

```text
Group  Code only  Live access policy  Credential  Public contract  Production data
A      yes        no                  no          no               no
B      yes        no                  new secret  yes              no
C      yes        optional (RPC)      no          no               no
D      yes        no                  no          no               no
E      no         yes                 no          no               audit; maybe
```

## Safe in editor code alone
Nine findings: group A (3), group C (5) and group D (1). Neither credentials, live access policies nor production data change.

Group B needs one new server secret and a change to what callers must send. Group E needs a database migration and a read-only audit of the current data.

## Verification steps (once approved)
1. Read each flagged handler to confirm the scanner's description.
2. Add focused tests: signed-out calls are refused, a non-admin is refused, a cross-organization property link is refused, and fields outside the import allowlist are dropped.
3. Run a rescan, then retry the publish check only if you ask for it.

Nothing is suppressed, nothing is exploit-tested, and no credentials are shown.
