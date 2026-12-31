# Open items (Iris / HALO)
## Saint Nick sn.2026.12.24
- [x] Verify run-only ratification, Apache-2.0 text and zero-write manifest.
- [x] Post the two authorised repository gifts and record issue references without inventing recipient receipts.
- [ ] Recipient decisions/receipts: waits on Atlas #336 and Swarm Home Hub #554; no activation or delivery inferred.

- Send one real low-cost reply per model in Native CRUD while signed in as staff (not yet run; needs a staff session).
- Confirm "GPT-5.6 Sol" and "GPT-6.1 Sol" are accepted by the owner's OpenAI account.
- Fresh deep security scan (not run since dd168ec).
- Live document-extraction and device-approval checks (only unit-tested).
- PostgreSQL OTP lockout cases (skipped without local PostgreSQL).
- Auditable approval queue before "Request approval" can be enabled.
- Canonical Atlas exact-HEAD reconciliation before publishing.

# Direct GitHub / shared identity
- Live GitHub credential verification waits on the owner entering a real token in Cloud Console.
- Separate sibling identity rollout waits on the target projects and their existing identity/access contracts.

# Delegated GitHub authorization
- Live Path C authorization and renewal wait on owner GitHub App registration/installation, saving its app configuration in Cloud Console, and publication of the callback.

# Manual GitLab CI compute
- Atlas-originated GitLab dispatch verification waits on secure trigger-token configuration; fixed project 90164319 / hometradescompany-director/atlas-compute / main is approved. Operator reports pipeline 3182777994 passed; independent CI Lint and Atlas dispatch remain unverified. Isolated approved deployment remains separate from unrelated pending changes.

# Bounded Diamond/HALO security regression
- Valid quote browser and database transaction proof waits on an isolated disposable database; local initialization fails loading dict_snowball. Signed-out preview and synthetic handler checks passed.

## GitHub write v1 (pull request only)
- [x] Preview-then-approve PR flow built and tested against a fake GitHub (no real repository touched)
- [x] Durable one-time, non-self approval storage for the exact fingerprint
- [ ] Live database check of the approval rules as real signed-in users — local test database unavailable
- [ ] Wire to an owner-only server action and a screen — waits on owner approval
- [ ] First real write — waits on confirming the saved key has write access, and owner approval

## Atlas owner assignment
- [x] Atlas owner set to the existing `hometradescompany@gmail.com` account (user choice); admin role kept alongside.
- [ ] Flag for the user: an admin role sits on a misspelled address (`…@gmial.com`, last sign-in May 2026). Waiting on the user's decision to keep or remove it.

## First ad campaign
- [ ] Brief in Files (`ads/briefs/atlas_first_campaign.md`); visitor action (request access), audience (teams running AI agents) and markets (AU, US, UK, CA) settled. Budget question skipped: use A$20/day (about A$600/month) as a planning estimate only; exact spending waits on explicit approval.
- [x] Request-access form, saved submissions, owner notification and private inbox verified in preview; not published.

## Regression run after the 16 Dec security fixes
- [x] Staff screens, publish, verification code relay, request changes, accept and decline passed in preview on the approved "SECURITY TEST" customer (quotes Q-SECTEST-ACCEPT / Q-SECTEST-DECLINE, kept: decided quotes are locked).
- [x] Repaired along the way: quote detail screen showed the list; customer quote page, request changes and post-decision refresh were broken before the security fixes.
- [ ] Not exercised live: choosing options on a quote with modules, opening an attachment by clicking it, companion chat, Codex submit, warehouse dry run, job photo upload, quote recalculation (unit-tested only).
- [ ] Publish needed before the live site gets the quote screens and the new decline step.

## Ātman / Aether: Genesis phone app (incubation override approved by Jarrod 2026-12-18, option B)
- [ ] Slice 0: sensor feasibility spike. Built: Android sensor reader (`expo/modules/aether-sensors`), node screen with the four-line check, timing tests (11 pass). Verified: Quick view and Android emulator open the screen. NOT verified: the Kotlin reader has never been compiled; the emulator's install did not contain it. Waits on a fresh Android build, then on Jarrod running the four checks on his physical phone.
- [ ] Private Android APK (approved 2026-12-18, Google Play deferred): build workflow `.github/workflows/aether-android-apk.yml` and `docs/aether/private-android-apk.md` written; Android project generation and sensor-reader linking verified here. NOT done: the Gradle compile (no Java or Android SDK in this workspace), so no APK or SHA-256 exists yet. Waits on the workflow running on GitHub, or the owner pressing Install on an Android phone.
- [x] Text game (first part of slice 1): seeded trading game with save and replay, 8 rule tests pass, opens in Quick view. Not yet opened on a phone.
- [ ] Rest of slice 1 (not approved yet): node identity, one consented session, sealed Witness chain, receipt to Atlas.

## Remaining selected Atlas overview security issue
- [x] Move the overview builder behind a fail-closed server read for staff or verified researchers (researcher access to /atlas kept, corrected 2026-12-26); preserve local observation overlays.
- [x] Focused access/boundary tests (112 passed), clean build, independent review and owner/signed-out preview checks.
- [ ] Publish the overview code fix only after owner approval; production remains unchanged.

## Holon Genome v0.1 (draft only, not published)
- [x] Slices 1–5: doctrine, typed model, pure engine, 3,000-coordinate projection, five scenarios, read-only Genome lab tab. 30 module tests pass.
- [ ] Committed browser spec for the lab — not written; a one-off sandbox check passed.
- [ ] Two older Holons tests fail (`setSummoned(` appears three times in the Holons page, limit is one). Present before this work; waits on the owner's decision to fix the page or the test.
- [ ] Wuji↔Taiji nested habitat idea — not encoded; held for the owner's separate review.

## Draft sign-in
- [x] Future drafts start with an invented demo owner/admin (`db/seed.sql`); the owner's real address is not in it.

## Genome Garden — approved visual slice
- [x] Build garden, inspector and manual replay trail over the existing five scenarios.
- [x] 50 focused tests passed; desktop/phone replay, selection, keyboard, pan, wheel and emulated touch pinch verified; preview only.
- Physical-phone gestures remain unverified; existing root theme hydration warning observed, outside this visual slice.
- Intake remains paused; nebula imagery is visual inspiration, not a verified ten-project map.

## Atlas Home — modules on the map
- [x] Every module observed on disk appears on Atlas Home, grouped by pillar, with its screen taken from the generated inventory; preview only.
- [ ] 13 modules have no owner pillar set (shown as "Pillar not yet set") — waits on the owner's classification.
- [x] Screens built and linked from the map: Incubation, Constitution, Identity Coherence, Mythic Halls (rehearsal only; nothing stored). Not yet in Search everything.
- [ ] Next screens, each needing one owner decision first: Knowledge (only feng shui claims are stored today — which knowledge should staff search?), Provenance intake and Self-provenance (intake is paused by the owner), Auditability (look up one record's history), Tenancy, Trade assistant, HALO (simulation; mounting needs separate approval per project rule), Relationship engine (/more/relationships is the customer view, not the engine).
- [ ] Customers, Quotes and Finance already have working screens that do not use their module folder, so the map shows them without a link — waits on deciding whether to connect them.
- Not screens: cat-jazza (alias of HALO), cohesion (tests only), library, shared, settings (stub), security and secure-display (internal policy), customer-portal (opened by customer link only).
