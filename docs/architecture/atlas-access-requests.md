# Atlas access requests

## Boundary and zero-write review

The existing trade leads belong to HTC workflows; existing approval_requests require an authenticated requester and govern execution authority. Neither represents public Atlas interest. This branch of Communication owns only access-request submissions in atlas_access_requests; it reads no customer, account or product data. It emits atlas.access_requested through an atomic trigger on the existing system_events spine, containing only the opaque submission ID. It maintains that event-to-request relationship, not a duplicate lead or user. A request never creates an account or grants authority.

The storage SQL preflight checks additive-only changes, explicit service grants, RLS, operator-only reads and a data-free event. No writes occur during preflight. No public table-read, update or delete is allowed. Server-side input validation precedes the privileged insert; a honeypot suppresses owner emails while preserving the submission. The owner inbox is a bounded, newest-first projection with pagination and no polling. Email failure does not undo a saved request. Publication and ad spending are separate approvals.

## Preview verification — 15 December 2026

Six focused tests passed: validation before writes, insert-before-email, storage-failure refusal, honeypot suppression, notification-failure durability and explicit/error-free operator checks. A synthetic signed-out visitor submitted through the desktop form; the row was confirmed through a read query and the owner notification was recorded sent at 19:49:34 UTC. The existing owner opened the private inbox from More and refreshed the saved test request. Signed-out inbox entry was refused. Mobile at 390px fits without horizontal page overflow. The test submission ID was e3ed140f-27d8-4d27-a450-c80c347acbd5; cleanup removes only that row. Its data-free event is retained as test provenance, not a customer or conversion.

The browser emitted an existing root dark-class hydration warning, outside this form. No other roles were impersonated; non-operator checks are covered by the focused test and RLS, not a live signed-in negative test. Nothing published or activated.
