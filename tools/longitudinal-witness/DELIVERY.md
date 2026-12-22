# Live-source delivery seam (bounded)
This companion transports explicitly supplied, authorized, exact
`AtlasChatTurnCapture/v0` JSONL envelopes into the existing Atlas receiver.
It is not a ChatGPT account listener, does not discover accounts or
credentials, does not scrape, and does not promise account-wide completeness.

Run `python3 deliver.py --queue /private/delivery.sqlite3 enqueue reviewed-outbox.jsonl`
to enqueue. For an already-authorized source producer, `enqueue -` reads
a stream supplied on standard input. Repeated inputs with the same
source identity and content hash are deduplicated. The queue is plaintext;
protect it with owner-only access, encrypted disk storage and appropriate
retention. Never place it in Git or a shared folder.

A deployment operator must configure the existing server's
CHATGPT_PROVENANCE_INGEST_SECRET in its secret manager and provide a matching
ATLAS_PROVENANCE_SECRET to the delivery process using approved secret
injection. Never paste a secret into chat, repository files, frontend code,
command lines, or log output. No credentials are created by this utility.
Use only a verified, owner-controlled HTTPS receiver URL with the exact
/api/public/hooks/chatgpt-provenance path.

With a securely configured environment, begin with one synthetic,
non-sensitive approved test envelope:
`python3 deliver.py --queue /private/delivery.sqlite3 deliver --endpoint https://YOUR-VERIFIED-HOST/api/public/hooks/chatgpt-provenance --limit 1`

The command requires HTTP 202 and a matching Atlas event confirmation:
kind, event name, exact source identity, role, content hash, byte size,
custody path and recorded_or_duplicate standing. It rejects redirects,
retains pending events if the response is unconfirmed, and stops on a
failed attempt. The receipt validates the receiver's report; an authorized
database readback is required for end-to-end deployment certification.
Status is available via `status`. An operator may rerun bounded delivery
after addressing errors. No automatic retry loop or cloud resources are
created. Test with `python3 -m unittest -v test_deliver`.

The existing receiver previously stored an embedded not_confirmed receipt
before event insertion, so duplicate retries could return an unconfirmed
receipt despite an existing event. The bounded server patch confirms only
when a matching event is observed or insertion succeeds. When best-effort
insertion reports zero, it reads back the matching event rather than
mistaking a failure for a duplicate.

Live source availability, receiver deployment, owner-scoped raw custody,
server secret configuration, storage policy, first synthetic receipt,
and actual provider coverage remain separate acceptance gates.
