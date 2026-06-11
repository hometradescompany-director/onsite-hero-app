# Module Audit — Central Event Architecture

This document tracks where each module emits to `system_events` via Steward's
`recordEvent` (client) or `emitSystemEvent` (server). It is the source of
truth for "what fires when" and the contract future automations subscribe to.

The infrastructure deliberately adds NO new functionality. Every callsite
wraps an existing user action; the emit is fire-and-forget so a logging
failure never breaks the UX.

## Conventions

- **Name**: `<entity>.<verb>` (past tense). Stable — downstream automations
  match on these strings. Extend the `SystemEventName` union when adding new
  ones.
- **Pillar**: which of the five pillars owns the action.
- **cellKind / cellId**: optional pointer to the affected row.
- **payload**: free-form JSON snapshot — keep small, no PII beyond what
  already lives on the row.
- **occurred_at**: when the underlying fact happened. For historical imports
  this is the original document date, NOT the time of import.

## Wired callsites (existing → emits)

| Module / Route                              | User action                | Event name                  | Pillar         |
| ------------------------------------------- | -------------------------- | --------------------------- | -------------- |
| `_app.customers.index.tsx`                  | Save new customer          | `customer.created`          | communications |
| `_app.customers.$id.tsx`                    | Delete customer            | `customer.deleted`          | communications |
| `_app.more.leads.tsx`                       | Save new lead              | `lead.created`              | strategy       |
| `_app.more.leads.tsx`                       | Move lead between stages   | `lead.stage_changed`        | strategy       |
| `_app.more.leads.tsx`                       | Delete lead                | `lead.deleted`              | strategy       |
| `_app.quotes.new.tsx`                       | Save new quote             | `quote.created`             | operations     |
| `_app.quotes.$id.tsx`                       | Mark Sent                  | `quote.sent`                | operations     |
| `_app.quotes.$id.tsx`                       | Mark Accepted              | `quote.accepted`            | operations     |
| `_app.quotes.$id.tsx`                       | Mark Declined              | `quote.declined`            | operations     |
| `_app.quotes.$id.tsx`                       | Convert to invoice         | `invoice.issued`            | operations     |
| `_app.quotes.$id.tsx`                       | Delete quote               | `quote.deleted`             | operations     |
| `_app.more.invoices.tsx`                    | Create invoice             | `invoice.issued`            | operations     |
| `_app.more.invoices.tsx`                    | Record payment (partial)   | `invoice.payment_received`  | operations     |
| `_app.more.invoices.tsx`                    | Record payment (full)      | `invoice.paid`              | operations     |
| `_app.jobs.$id.tsx`                         | Change status → Scheduled  | `job.scheduled`             | operations     |
| `_app.jobs.$id.tsx`                         | Change status → In Progress| `job.started`               | operations     |
| `_app.jobs.$id.tsx`                         | Change status → Complete   | `job.completed`             | operations     |
| `_app.jobs.$id.tsx`                         | Record deposit             | `deposit.received`          | operations     |
| `_app.jobs.$id.tsx`                         | Delete job                 | `job.deleted`               | operations     |

## Document Intake — commit-time event fan-out

A single `commitDocument` call emits every business fact the document
established, each stamped with the original document date (`occurred_at`)
so historical imports rebuild a faithful timeline. Per commit, any subset of:

| Event                  | When                                                              | Pillar         |
| ---------------------- | ----------------------------------------------------------------- | -------------- |
| `customer.created`     | New customer row created from extracted name/email/address        | communications |
| `property.updated`     | Existing customer's address patched from a richer extracted value | communications |
| `supplier.added`       | New supplier upserted from a receipt's vendor name                | operations     |
| `job.created`          | New job row created during commit                                 | operations     |
| `quote.created`        | `accepted_quote` doc creates a quote row                          | operations     |
| `quote.accepted`       | Same row — always paired with `quote.created` from this path      | operations     |
| `invoice.issued`       | `paid_invoice` doc creates an invoice row                         | operations     |
| `invoice.paid`         | Invoice committed with `payment_status === "paid"`                | operations     |
| `document.committed`   | Always — terminal event linking the upload to its resolved rows   | operations     |

The commit also writes:
- `document_uploads.supplier_id` (links the upload to a supplier row).
- `receipt_items.supplier_id` and `material_catalog.last_supplier_id`.

## Matching engine

`src/modules/document-intake/lib/match.functions.ts` (`findMatches`) is the
read-only scoring layer used by the review panel. Signals:

- Customer: name token jaccard (0.45), exact email (0.45), phone last-7
  match (0.35), address token jaccard (0.25).
- Job: title/description token jaccard, address token jaccard (within the
  top customer's jobs).
- Supplier: exact `normalized_name` lookup.
- Duplicate warnings: matching `(customer, number)` against `quotes` /
  `invoices`, matching `(vendor, doc_number)` against prior uploads,
  matching invoice totals within the customer.

The review panel renders suggestions inline, blocks commit when duplicate
warnings exist unless the user ticks "Import anyway", and passes the chosen
ids straight to `commitDocument`. No new module — `findMatches` is the only
new export added under the existing `document-intake/lib/` directory.

## Future hooks (intentionally not yet wired)

- Employee added → `employee.added` (employees module not built).
- Material ordered → `material.ordered` (procurement flow still mock).
- Dedicated `properties` table → would let `property.created` /
  `property.updated` reference a property cell instead of a customer cell.

When those flows graduate from mock data to real writes, add a single
`recordEvent({ name: ..., pillar: ... })` call at the write site and update
the table above.
