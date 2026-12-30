# Provenance intake: feed the ChatGPT archive to the spine

## What was confirmed this turn

- The archive is found. Both connected Drive accounts can see it: a 7.14 GB zip uploaded 29 December, two copies owned by hometradescompany@gmail.com and one by jarrodcobb9@gmail.com. My earlier "not found" was wrong.
- I read only its table of contents (the last 4 MB), without downloading it. It holds 2,583 files:
  - 11 conversation files, `conversations-000.json` to `conversations-010.json`, about 89 MB of text in total
  - 2,546 attachment files (images, audio and similar), which make up almost all of the 7 GB
  - `export_manifest.json`, `group_chats.json`, `library_files.json`, `user.json`, `index.html` and a few small others
- The small `conversations.json` (2 bytes) in Drive is an empty stub, not the history.
- The intake code exists and is tested, but nothing runs it: no screen, no caller, and the spine holds one provenance record from 30 August and no chat turn.
- The custody storage key and the receiver's secret are not set in this project, so the existing copy-to-custody step cannot run as written.
- The public Provenance page is fixed text and does not read the spine.

## Goal

The archive's conversations become receipts on the spine, in order, with fingerprints, and the public Provenance page shows that record growing. After that, new material is fed the same way.

## Steps

1. Dry run (no writes). Read the 11 conversation files from Drive one at a time and produce a report: number of conversations, number of turns, date range, a fingerprint per conversation, anything unreadable. You approve this report before anything is saved. This is the dry-run gate.
2. Save receipts to the spine, one conversation file at a time, started by you from a new staff screen. Each conversation gets one receipt: its opaque ID, first and last turn time, turn count, and a fingerprint built from its turns. Re-running a file adds nothing twice.
3. Staff screen "Provenance intake" under More: shows the archive, the dry-run report, progress per file, receipts saved, and failures by name. Staff can open one conversation; the text is read from the Drive archive at that moment and is not copied anywhere.
4. Public Provenance page gets a live section: how many conversations and turns are on record, the date range covered, the archive's fingerprint, and when the record last grew. No words from the conversations.
5. Attachments (the other 7 GB) are listed by name, size and fingerprint only in a later pass. Not part of this build.

## Choices I made, change any of them

- Public shows receipts only. You closed that question without answering, so I took the option that cannot leak anyone's private details. Approved excerpts can be added later as a separate step.
- The Drive archive stays the single stored copy. Atlas keeps fingerprints and pointers, not a second copy of the text. This needs no new storage and no spending.
- One receipt per conversation rather than one per turn, so the spine does not take on a very large number of rows in one go. Turn-level detail stays provable through the fingerprint.
- The hometradescompany@gmail.com copy is the source; the other two are recorded as identical copies if their fingerprints match.

## One thing for you to do

One Drive item in your screenshot is set to "Anyone with the link can comment". If that is the archive, switch it to Restricted. Atlas reads it through your connected account and does not need the link.

## Technical details

- Reads: Google Drive connector gateway, GET only, with `Range` requests against the zip. Parse the zip64 central directory, then fetch each member's compressed bytes and inflate in a stream. Verified this turn that ranged reads return 206 through the gateway.
- Source is code-fixed: the archive's Drive file ID and its expected size, checked before any read; no request chooses a file.
- New lane inside `src/modules/provenance-intake` (archive reader, conversation normaliser, receipt builder), pure parts separate from `*.server.ts`. Reuse `digestBytes` from the Witness hash and `adminEmitEvents` with a unique dedup key per conversation. No new table, no migration.
- New event name alongside `self_provenance.chat_turn_captured`, for example `self_provenance.conversation_archived`, payload: opaque conversation ref, turn count, first/last time, turn-digest root, archive file ID, member name, archive member fingerprint, `interpretation: null`. No titles, no text.
- Server functions: dry run, save one file, list receipts, read one conversation. All require explicit, error-free owner/admin check; the public projection is a separate function returning aggregates only.
- Step 1 also measures whether the largest file (15 MB) fits the server's memory and time limits; if not, each file is processed in smaller slices by byte range.
- Tests: zip directory parsing on a synthetic zip64 fixture, normaliser on synthetic conversations, dedup on re-run, refusal for non-owner, public projection contains no text fields.
- Module inventory regenerated after adding files; holonarchy contradiction `cq.intake-absence-typed` updated to reflect that the archive lane no longer waits on custody credentials.

## Not included

- No copy to cloud storage, no paid services, no publishing without your say-so.
- No interpretation, naming or attribution mining of the conversations yet. That is the next pass, once receipts exist to cite.
