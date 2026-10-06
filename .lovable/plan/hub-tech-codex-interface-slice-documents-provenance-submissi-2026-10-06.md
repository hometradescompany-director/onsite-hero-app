# Hub Tech Codex — interface slice (documents, provenance, submission)

Builds on the existing `hub-tech-codex/v1` contract. The contract stays the single definition of what a valid Codex unit is; the new storage and page only hold and show documents checked against it.

## What you get

- A new page under More → **Hub Tech Codex** (`/more/codex`) with three tabs:
  1. **Submit** — paste or write a Codex document (JSON), click Validate to see every problem listed in plain words, then Submit.
  2. **Documents** — list of stored documents with status (accepted / refused / superseded), origin, and capture time.
  3. **Document detail** — the full document, its provenance, its validation result, and its history of changes.
- Refused documents are kept with their reasons (never silently dropped).
- Corrections create a new version that supersedes the old one; nothing is overwritten or deleted.

## Architecture answers

- **Owns:** Codex documents and their submission history.
- **Knows:** the v1 contract (validation), the active organisation and the signed-in user (attribution).
- **Emits:** `codex.document.submitted`, `codex.document.accepted`, `codex.document.refused`, `codex.document.superseded` on the existing event stream — no new event store.
- **Relationships:** each document links to its organisation, submitter, and (when a correction) the document it supersedes.
- Storing a document grants no authority; a stored unit stays vocabulary + provenance only.

## Technical details

- Migration (shown as a dry-run of the SQL before applying, per the dry-run gate):
  - `codex_documents` (id, organization_id, contract_version, body jsonb, status enum, refusal_reasons jsonb, provenance jsonb, submitted_by, supersedes_id, content_hash, created_at). Append-only: no UPDATE/DELETE grants; status changes are new rows/events.
  - GRANTs + RLS scoped to organisation membership; refused and accepted rows readable by members only.
- Server functions in `src/lib/codex.functions.ts` (auth-protected): `validateCodexDocument` (pure, no write), `submitCodexDocument` (re-validates server-side, writes row + event), `listCodexDocuments`, `getCodexDocument`.
- Server re-validation is mandatory; the browser check is a convenience only.
- Duplicate submissions detected by content hash and returned as the existing row.
- Tests: contract round-trip, refusal reasons preserved, supersession chain, no authority field can be stored.

## Not in this slice (and why)

- **Real Swarm host + `SWARM_HANDOFF_URL` / `SWARM_HANDOFF_TOKEN`:** I cannot deploy a separate Swarm server from here — it lives in another repo/host. Once you deploy Swarm Home Hub (with `SWARM_ATLAS_INGRESS_TOKEN` set there) and give me its public URL, I will store the URL, open the secure form for the token, and run one bounded live hand-off test.
- Codex MCP tools, ingest from external systems, trades-specific vocabulary — remain deferred.

&nbsp;

[https://swarm-hub-control.lovable.app](https://swarm-hub-control.lovable.app)

The swarm hub control project was just made live. You should be able to use its connection to the swam. After generating an appropriate [secret.cl](http://secret.cl) witch you have the permission to work across projects