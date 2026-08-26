# Witness — Tamper-Evident Field Observation Protocol

Copyright © 2026 Home Trades Company Pty Ltd. Proprietary; all rights reserved.

Witness records what someone actually observed in the field, offline, in a form
that can be shown later to be unaltered — and that says plainly what is missing
when something is missing.

## Three invariants

1. **Originals are immutable.** Captured bytes are hashed once at capture. There
   is no update path for an original, in the protocol, the SDK, or the store.
2. **Derivatives are separately provenanced.** A redaction, crop, thumbnail or
   transcript is its own record naming its parent original. It never overwrites
   the parent, and a derivative of a derivative is refused.
3. **Absence is typed.** No silent nulls. A missing GPS fix, a failed audio
   capture, a deliberately deleted redaction — each carries one of
   `NEVER_EXISTED · NOT_LOCATED · DELIBERATELY_DELETED · SUPERSEDED · CORRUPTED ·
   REJECTED_BY_VALIDATION · PROVENANCE_LOST · STATUS_UNKNOWN`, plus a reason and
   an observed-at time.

## Tamper evidence

Entries form an append-only hash chain: each names the SHA-256 of its
predecessor. Any edit, deletion or reordering changes a hash and breaks a link.
Each entry is additionally signed by a device-held ECDSA P-256 key, so entries
are attributable to a device identity rather than merely internally consistent.
The device id is derived from the public key, so it cannot be claimed by
another device. Verification returns findings (`HASH_MISMATCH`, `LINK_BROKEN`,
`SEQUENCE_BROKEN`, `SIGNATURE_INVALID`, `SIGNATURE_ABSENT`, `UNKNOWN_DEVICE`,
`PARENT_NOT_ORIGINAL`, `ORIGINAL_REWRITTEN`), never a bare boolean.

Not claimed: the chain proves internal consistency and device attribution. It
does not prove *when* something happened to a third party. That needs external
anchoring of the chain head — deliberately out of scope for v0.1.

## Layout

```
protocol/   versioned contract, typed absence, canonical JSON, digests, fail-closed validation
core/       identity, entry sealing, capture/derivation, hash chain, evidence bundles
storage/    persistence contract + in-memory and IndexedDB implementations
sdk.ts      Recorder — the surface integrators use
```

Dependencies point one way only: `storage → core → protocol`.

## Usage

```ts
import { Recorder, IndexedDbStore } from "./witness";

const recorder = await Recorder.open(new IndexedDbStore(), "field-unit-1");

const photo = await recorder.capture({
  kind: "photo",
  mimeType: "image/jpeg",
  bytes: await file.arrayBuffer(),
  capturedAt: new Date().toISOString(),
});

await recorder.recordObservation({ subject: "Roof cavity", artifacts: [photo] });
await recorder.recordDerivative({ parent: photo, transform: "face-blur", mimeType: "image/jpeg", bytes });

const report = await recorder.verify();      // typed findings
const bundle = await recorder.exportBundle(); // log + public keys + digest manifest
```

## Extraction contract

Witness is developed here but must remain independently publishable — as a
standalone offline app, an installable web app, or the JS core inside a native
Android/iOS shell. `__tests__/portability.test.ts` fails the build if any
package file imports a framework, names the host system, or reaches the DOM or
network from `core/` or `protocol/`. Everything host-specific lives in the
consuming route, not here.

Zero runtime dependencies. Web Crypto and (optionally) IndexedDB are the only
platform APIs used.
