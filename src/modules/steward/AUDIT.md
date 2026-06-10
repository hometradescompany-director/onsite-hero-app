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
| `document-intake/commit.functions.ts`      | Commit reviewed document   | `document.committed`        | operations     |

## Future hooks (intentionally not yet wired)

- Suppliers / Vendor added → `supplier.added` (Supplier Hub still mock-data).
- Employee added → `employee.added` (employees module not built).
- Material ordered → `material.ordered` (procurement flow still mock).
- Property updated → `property.updated` (property module not built).

When those flows graduate from mock data to real writes, add a single
`recordEvent({ name: ..., pillar: ... })` call at the write site and update
the table above.
