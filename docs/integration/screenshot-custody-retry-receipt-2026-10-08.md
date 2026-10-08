# Screenshot custody retry — receipt (2026-10-08)

Source: Drive folder `1BEbMfqPQcGUWrx7Gb1XjmyWYJ5dNMH_E` (00_RAW_PHONE_DUMP_DO_NOT_EDIT),
recorded as `RAW_PHONE_DUMP_FOLDER_ID` in `src/modules/provenance-intake/types.ts`.
Source untouched (GET only, via linked Drive connector).

## State: BLOCKED at custody (typed absence)
- Existing path: `runCustodyIntake` (custody.server.ts) → `verifyCustodyEntry` → `runHistoricalIngestion`.
- No current caller of `runCustodyIntake` was observed. Prior run history is not established either way.
- Custody storage cannot run: managed project secrets (names checked, values not read) contain neither
  `GCS_BUCKET` nor `GOOGLE_CLOUD_SERVICE_ACCOUNT_JSON`; the Worker runtime is not Cloud Run, so `K_SERVICE`
  workload identity does not apply. `GOOGLE_CLOUD_PROJECT` is present but is not enough on its own.
- Therefore no custody-verified entry exists and historical ingestion correctly refuses (`blocked_by_custody`).
  Zero events emitted. No receipt IDs.

## Read-only observations (not custody, not registry facts)
Developmental selection (first 5 Lovable/GitHub/ChatGPT JPEGs by name). Capture time = filename, no timezone claimed.

| Drive file ID | Filename | Capture (filename) | SHA-256 of fetched bytes |
|---|---|---|---|
| 1Oc9Y4MP2uurHSv9ZYraOfA_t2b55JqEp | Screenshot_20260610_213004_Lovable.jpg | 2026-06-10T21:30:04 | 134f5d2ce459c3ce6ac4e16f87fe12fa7e086aa7c952856ee71a558fa3a31511 |
| 1UTtVQXJyXA3GbVXnVq_FDz0F1y0vaYf3 | Screenshot_20260610_214230_Lovable.jpg | 2026-06-10T21:42:30 | 19995e0c66bad02c1cb1b6fc9bcbbaaa4d0c8112d519909a23c628b43c5ee72d |
| 1NxdqrB1Cn5K0Rj2dpiWMgdb3WpsR8m8s | Screenshot_20260610_214240_Lovable.jpg | 2026-06-10T21:42:40 | afe8ea7cbaddf3334cbfc9b554ca1f0e4298610e4f4dfb4ecedbd1e2e9e0e3ee |
| 1ejwVcs3VjFYxGe-cNqKpKHzRfMaSpjzf | Screenshot_20260610_214247_Lovable.jpg | 2026-06-10T21:42:47 | 558ac40a4e88a32643f046a8d29e47b1aa8933e317a84c5a2776a0d6ddd61e51 |
| 1Osl0sqD9v1KqEpmnYDFMUZVTq6vu7w7T | Screenshot_20260610_214250_Lovable.jpg | 2026-06-10T21:42:50 | e5743bf86ee4f4e0fb48182b4c43c9d8fbf1e0a298c2355a3a0557f434700782 |

Visual reading of `1Osl0sqD…` (agent, 2026-10-08):
- Literal: Lovable editor on Android, project "Home Trades Hub"; chat lists "Wired now" events for
  Customers/Leads/Quotes/Invoices/Jobs/Documents and "Infrastructure added" including
  `src/modules/steward/lib/record.ts` (fire-and-forget `recordEvent` wrapper) and `src/modules/steward/AUDIT.md`;
  right pane shows the record.ts diff. Status bar 9:42.
- Inferred (unverified): around this capture, steward event recording was being wired into HTC flows.
  Not promoted to current state or doctrine.

Cursor: page 1 = first 1000 entries by name; Drive `nextPageToken` present (not stored). Videos excluded.

## To unblock
Set `GCS_BUCKET` and `GOOGLE_CLOUD_SERVICE_ACCOUNT_JSON` in Project Settings → Secrets (storage governance
ceilings still apply), then re-run custody for one image.
