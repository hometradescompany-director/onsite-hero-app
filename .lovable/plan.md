# Interactive Client Portal & Quote System

This is a very large body of work — far more than one build pass. I've grouped it into shippable phases so each one is usable on its own and you can steer priorities between phases. Nothing here is built yet; this is the proposed sequence.

## Guiding principles

- Customer-facing experience must feel premium, visual, transparent.
- All quote/SOP data lives in the database (not the in-memory `store.ts`) so it survives refresh, supports multi-user collaboration, and can be acted on by both staff and customers under RLS.
- Reuse existing tables where possible (`quotes`, `quote_line_items`, `jobs`, `job_photos`, `messages`, `inspiration_requests`) and extend with new tables only where needed.
- AI features go through Lovable AI Gateway (Gemini image models for "after" concepts, text models for SOP drafting / upsell suggestions). No third-party keys required.

---

## Phase 1 — Interactive quote foundation (highest ROI)

Goal: turn the current static quote into an expandable, interactive dashboard with SOP-driven line items, customer actions beyond Accept/Reject, and per-line-item conversations.

Scope:
1. **Schema additions**
   - `quote_line_items`: add `sop_included` (text[]), `workmanship_standards` (text), `why_it_matters` (text), `materials` (jsonb), `optional_upgrades` (jsonb), `warranty_note` (text), `media` (jsonb of image/video URLs).
   - New `quote_versions` table: snapshot of a quote + line items per version, with `version_number`, `created_by`, `change_summary`, `status`.
   - New `quote_actions` table: log of `accept | reject | renegotiate | request_changes | ask_question` events with optional payload (reason, requested changes).
   - New `line_item_comments` table: customer/staff comments scoped to a line item, with `author_role`, `body`, `created_at`.
   - RLS: customers can read their own quote's data + insert comments/actions on their own quotes; staff full access.

2. **Customer portal quote view (`/portal/$customerId/quotes/$quoteId`)**
   - Expandable accordion per line item: SOP "What's included", "Workmanship standards", "Why this matters", "Materials", "Optional upgrades", "Warranty".
   - Per-line comment thread + "Add note/question" composer.
   - Optional-upgrade toggles that update a running total preview (not committed until submitted).
   - Action bar: Accept · Renegotiate · Request changes · Ask a question · Reject (with optional feedback).
   - Trust strip: warranty badge, licensed/insured, estimated timeline, "why we recommend this".

3. **Staff quote builder updates (`/_app/quotes/new` + `/_app/quotes/$id`)**
   - Line-item editor with SOP fields + media uploads.
   - Renegotiation inbox: see customer-requested changes, draft a new version (auto-bumps `version_number`), preserve history.
   - Version timeline (V1 → V2 → V3) with diff summary.

4. **Auto-actions on Accept**
   - Create invoice with deposit amount (already partially modelled), mark quote `accepted`, advance linked job's `portal_stage`.

---

## Phase 2 — Visual before/after & AI concepts

Goal: photo-driven trust + AI "after" previews.

Scope:
- Reuse `job-photos` bucket; add `kind` values `before | after_concept | progress | completion` (extend enum).
- Customer & staff drag-and-drop / mobile-camera upload on the portal quote view and job view.
- New `ai_concepts` table: `quote_id`, `line_item_id?`, `source_photo_path`, `generated_path`, `prompt`, `direction_label`, `saved` (bool).
- Server function calls Lovable AI Gateway (`google/gemini-3.1-flash-image-preview`) to edit a before photo into an after concept based on the line item / customer prompt. Multiple "directions" supported.
- Before/after slider component (drag handle) on the portal.
- Simple annotation layer (canvas overlay, save as image + JSON markup) — basic in this phase.

Out of scope this phase (kept on roadmap): material/colour swap UI, lighting simulation, roof colour picker. Captured in Phase 5 backlog.

---

## Phase 3 — SOP library + smart upsells

Scope:
- New `sop_templates` table (admin-managed): reusable SOPs by category/trade with the same field shape as line items. Staff can apply a template to a line item with one click.
- New `upsell_rules` table OR a server function that uses the AI gateway to suggest related upsells from the quote's categories ("gutter replacement → gutter guard"). Suggestions appear inline on the customer portal in an educational tone.
- Staff-only SOP admin pages under `/_app/more/sops` (list, create, edit, categorize).

---

## Phase 4 — Project lifecycle & completion

Scope:
- **Variations**: new `variations` table linked to a job (description, cost delta, status, signed_at, signed_by). Customer signs digitally in the portal.
- **Progress photos**: already supported via `job_photos`; add a curated "Project timeline" view in the portal grouping by date/stage.
- **Interactive scheduling**: customer picks preferred windows from staff-offered slots (new `schedule_offers` + `schedule_selections` tables).
- **Deposit automation**: scheduled reminders (cron-style server route under `/api/public/cron/deposit-reminders` triggered by an external scheduler) + booking confirmation email/SMS hook (no Twilio — uses existing email path).
- **Completion pack**: server function generates a summary page (warranty, maintenance recs, product care, completion photos, invoice history) and stores its URL on the job.

---

## Phase 5 — Property health timeline (roadmap, low priority)

- New `properties` table (per customer address) and `property_events` (works completed, inspections, warranties, recurring issues).
- Portal page per property showing a long-term timeline.
- Will be scoped properly when prioritised; only schema sketch in this phase.

---

## Suggested first build (this turn)

If you approve, I'll start with **Phase 1** end-to-end — it unblocks every other phase because they all hang off the new quote/line-item/SOP/comment/version schema. Concretely:

1. Migration: extend `quote_line_items`, add `quote_versions`, `quote_actions`, `line_item_comments` with RLS.
2. Staff quote builder: SOP fields per line item.
3. Customer portal: expandable line items, per-item comments, Accept / Renegotiate / Request changes / Ask question / Reject actions, version history.
4. Trust strip + warranty/licensed badges.

After that ships and you've used it, we pick the next phase.

## Open questions before I start Phase 1

1. Do you want **renegotiation** to immediately produce a draft V2 (staff edits then publishes), or to stay as a request thread until staff explicitly clicks "Create new version"? (I'd recommend the latter.)
2. For **optional upgrades** on the customer side: should accepting upgrades create the new version automatically, or just send the selections to staff for review?
3. For **AI after-concepts** (Phase 2), is it OK that early versions will be stylised renders rather than photo-perfect? Image models are great but not magic — we set expectations on the UI ("AI concept — for inspiration").
