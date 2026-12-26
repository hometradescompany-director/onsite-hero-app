# PAN — Personal Area Network

Private Palace source-custody reference runtime, Node 24, zero dependencies. Canonical game genome and consent-bound inheritance live in [Media Forge](https://github.com/hometradescompany-director/media-forge/tree/77d1f71ec7e8cbe66b4bd567092f354b3fb87d50), PRs #260 and #261. This project does not score people or create a parallel game-state model.

## Run

```sh
node --test pan.test.mjs
node pan.mjs health
node pan.mjs serve
```

Open http://127.0.0.1:47321 **on the device running Node**. The HTTP interface binds only to loopback, requires a same-origin private session, serves no raw source assets and exposes no email or files to the Internet. It is not production-hosted or multi-user. The owner's ordinary operating-system account and private user data directory provide the local custody boundary. Do not expose the listener through a tunnel or reverse proxy.

The vault writes assets by SHA-256 and append-only reference receipts under the owner's local data directory, outside this checkout. The UI registers source receipts and on-demand operational health. No camera, microphone, keyboard, screen, location, process enumeration, background collection or automatic crawling. There is no autostart. Stop the foreground process to stop the interface.

## Source intake

- **Personal Gmail:** import a connector-exported label-count JSON, `node pan.mjs inventory <selected-metadata.json>`. This is an inventory observation, not mail import. To ingest full history, choose a local export (e.g. Gmail Takeout .mbox) and import the selected file. The current ChatGPT connector authorization is not a transferable OAuth credential for a hosted app.
- **Archives and conversations:** `node pan.mjs import <selected-file>`. A single explicitly selected nonempty file, at most 10 GiB, is copied into private custody with a streaming SHA-256. No automatic scanning or publication.
- **Solitaire:** `node pan.mjs import <selected-witness-file> solitaire-witness`. The actual Witness export must be selected; this is not a live Solitaire subscription.
- **Device:** click Capture health sample or run `node pan.mjs health`. Only platform, architecture, node version, coarse CPU/memory and uptime are recorded.

Retain assets locally; receipt hashes alone are not a replacement for them. Never put private vault contents or credentials in Git.

## Remote federation

`PanGenomeFederationOffer/v1` is a narrow, owner-reviewed proposal, not an authoritative grant or a game assessment: opaque transfer and destination references, bounded expiry, independently selected axis coordinates. Existing canonical `GameGenomeInheritance/v1` receiver rules still require authenticated custodian, current owner-approved source grant and receiving resolver. Nothing is sent automatically. The optional transport requires an explicitly configured HTTPS recipient implementing `/api/pan/genome-offers/v1` and a scoped credential in the local environment, and rejects redirects, private payload fields and mismatched acknowledgements. Use `node pan.mjs offer <reviewed-offer.json> --confirm-send` only after the receiver is deployed and the owner has explicitly reviewed the specific offer. A staged acknowledgement is not a canon write. A compatible remote receiver is **not** deployed or verified by this repository.

The hosted Atlas integration remains behind existing app authentication and owner-only access verification; Lovable build availability, runtime OAuth setup and actual federation receiver configuration are separate gates. No claimed cloud deployment.
