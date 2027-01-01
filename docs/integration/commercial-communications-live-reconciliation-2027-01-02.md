# Commercial communications: source reconciliation Witness

Date: 2027-01-02 (Australia/Brisbane).

## Source provenance

- Canonical Atlas integration: hometradescompany-director/atlas#363, corrected head `7f5b2923f67481b45511517697c26afdbab1b388`. This is a separate Git history; no cross-repository merge or wholesale tree replacement.
- Live Lovable project's connected GitHub repository: hometradescompany-director/onsite-hero-app. Its GitHub main and Lovable editor revision both read back as `c07110fccb98165bb813c36126ee94d5790c4845` at inspection. The existing native Gmail client from #55 is preserved.
- Lovable's published revision was older: `ef09278c5b742f384e2c417d5f6d26a7a7870770`. This change does not trigger publication or spend Lovable build credits.
- The separately listed commercial-pilot draft revision `e8aaa2d425db86ad95354984b1d1779b88fe5575` was not a commit in the connected GitHub lineage. Its wider diff included removals of Gmail/client and community surfaces and other persistence changes. It has not been applied, overwritten, or merged.

## Scope and commissioning

- Existing Communications entry opens the native Gmail inbox/client, and a native Outlook inbox/detail reader is added. Outlook is pinned to the expected Microsoft principal and the existing owner/admin organisation boundary. The managed Microsoft connector path and key naming must be confirmed on the real runtime before a live read is claimed. Graph text bodies only; no attachments, reply, compose or send through this new Outlook surface.
- Explee and Brevo list campaigns if correctly configured; Apollo and Telnyx perform read-only account checks. Explee live campaign API and payment remain unverified. No campaign start or SMS sending surface is exposed. No credential, role, scope, grant, database migration, approval or paid dispatch is created.
- Gateway POST /api/public/v1/messages accepts a bounded JSON-RPC 2.0 request `atlas.message.submit` with the exact serialized canonical envelope in params.envelope. Existing Gateway authentication, exact recipient/purpose grant and verifier apply; external RPC targets only the existing Swarm recipient. The existing canonical message ledger and unique dedup constraint own admission. The response is nested under the Gateway response's data member; a spine_event_id is an admission reference, not a delivery or action receipt.
- Existing receipt authority, expiry/replay semantics, database schema and GET inbox unchanged. No new grants are provisioned.

## Evidence

Focused isolated tests against files read from the pinned live GitHub tree and the proposed changes: 5 files, 29 tests passed (Vitest 4.1.10). Includes existing Gmail mock acceptance, existing durable ledger tests, new JSON-RPC framing/admission/restart/scope and Outlook provider mock tests. These are source-level tests, not live provider or database acceptance. Exact head CI is required separately.

Live Outlook authentication, actual provider calls, live RPC admission and recipient-side receipt, and deployment readback: not yet observed. No live system_events Witness row is claimed. No real mail, SMS, or campaign dispatch. No Lovable build or privilege change performed.
