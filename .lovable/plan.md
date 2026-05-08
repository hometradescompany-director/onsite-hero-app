# Home Trades Co CRM — Production Rebuild Plan

Convert the current localStorage prototype into a production-grade app backed by Lovable Cloud (Supabase) with real authentication, role-based access control, RLS-secured tables, storage buckets, and a clean modular architecture ready for GitHub-based team development.

## 1. Backend (Lovable Cloud / Supabase)

Enable Lovable Cloud, then apply one consolidated migration.

**Roles & profiles**
- `app_role` enum: `admin`, `tradie`, `customer`
- `profiles` (id → auth.users, full_name, phone, avatar_url, created_at)
- `user_roles` (user_id, role) — separate table per security best practice
- `has_role(uuid, app_role)` SECURITY DEFINER function (avoids recursive RLS)
- Trigger `handle_new_user()` auto-creates profile + default `customer` role on signup

**Core domain tables** (all with RLS)
- `customers` (linked optionally to a portal `auth.users` via `user_id`)
- `leads` (stage enum, source, value_estimate, customer_id)
- `service_categories` seeded: roofing, guttering, plumbing, feature_walls, carpentry, maintenance
- `quotes` + `quote_line_items` (status, totals, included/conditions/warranty JSON)
- `pricing_templates` (category, flat_rate, included, conditions, warranty)
- `invoices` (deposit_amount, deposit_paid_at, balance_due, status)
- `jobs` (customer_id, quote_id, scheduled_at, portal_stage enum, internal_status)
- `job_photos` (job_id, kind: before/after/progress, storage_path)
- `job_documents` (warranty/manual/invoice PDFs)
- `messages` (thread between staff and customer, template_key nullable)
- `message_templates` (deposit_request, reschedule, supplier_delay, quote_thanks, weather_delay, appointment_confirm)
- `maintenance_records` (paint colours, tapware, gutter profile, roof type, warranty period — service history)
- `inspiration_requests` (customer-uploaded photo + AI suggestions placeholder)
- `recurring_schedules` (cadence, next_due_at) — for future scheduled maintenance

**RLS policy summary**
- Admins: full access via `has_role(auth.uid(),'admin')`
- Tradies: read/write on jobs/quotes/customers/messages
- Customers: read only their own customer row + linked jobs/quotes/invoices/photos/messages; insert messages on their threads

**Storage buckets**
- `job-photos` (public read, authenticated write)
- `job-documents` (private, signed URLs)
- `inspiration-uploads` (private)
- `avatars` (public)
RLS policies on `storage.objects` scoped by folder = `customer_id` or `job_id`.

**Seed data**
Pricing templates for all 6 categories, message templates, demo admin/tradie/customer accounts (instructions in README; passwords created by user post-deploy), 3 sample customers + jobs.

## 2. Frontend Architecture

```
src/
  routes/                        # TanStack file-based routing
    __root.tsx
    index.tsx                    # marketing/landing (redirect by role)
    login.tsx, signup.tsx, reset-password.tsx
    _authenticated.tsx           # auth guard layout
    _authenticated/
      _staff.tsx                 # admin+tradie guard
      _staff/
        index.tsx                # staff dashboard
        customers.{index,$id}.tsx
        leads.tsx
        quotes.{index,new,$id}.tsx
        invoices.tsx
        jobs.{index,$id}.tsx
        templates.tsx
        messages.tsx
      _admin.tsx                 # admin-only guard
      _admin/
        users.tsx, settings.tsx
      portal/                    # customer portal (light theme)
        index.tsx
        jobs.tsx, quotes.tsx, invoices.tsx
        photos.tsx, documents.tsx
        messages.tsx, history.tsx, inspiration.tsx
  components/
    ui/                          # shadcn primitives (existing)
    shell/AppShell.tsx, PortalShell.tsx
    domain/                      # JobCard, QuoteBuilder, PhotoUploader, etc.
  features/                      # feature-scoped modules (modular services)
    auth/         hooks, components, types
    customers/    api.ts (server fns), hooks, schemas
    jobs/         api.ts, hooks, schemas, status-machine.ts
    quotes/       api.ts, builder, templates
    invoices/     api.ts, deposit-logic.ts
    messaging/    api.ts, templates
    portal/       api.ts, hooks
    integrations/ stripe.ts, twilio.ts, ai.ts (stubs with TODO)
  lib/
    supabase/     client.ts (existing), server.ts, middleware
    utils.ts, formatters.ts, constants.ts
  hooks/          useAuth, useRole, useRealtimeJobs, etc.
  styles.css
```

**Server functions** (`*.functions.ts`) wrap all DB access via `createServerFn` + `requireSupabaseAuth`. Components call them via `useServerFn` + react-query.

**Auth flow**
- `/login`, `/signup`, `/reset-password` (public)
- `_authenticated` redirects to `/login` if no session
- `_staff` redirects customers to `/portal`
- `_admin` redirects non-admins to staff dashboard
- After login, role-based redirect: admin/tradie → `/dashboard`, customer → `/portal`

**Theming**
Keep existing dark graphite+amber tokens for staff, light `.portal-theme` for customer portal — both already in `styles.css`.

## 3. Integration stubs (ready to wire)

Each lives in `src/features/integrations/` with a typed interface and TODO comments:
- **Stripe** — `createDepositCheckout(invoiceId)`, webhook route at `/api/public/stripe-webhook`
- **Twilio** — `sendSms(to, body)` server fn, used by message templates
- **AI image analysis** — `analyzeRoomPhoto(url)` calling Lovable AI Gateway (Gemini vision)
- **AI quote generation** — `draftQuoteFromBrief(text)` via Lovable AI Gateway
- **Job scheduling** — `recurring_schedules` table + cron route `/api/public/cron/maintenance-due`

No external API keys are stored in code; secrets requested via `add_secret` only when a user actually wires an integration.

## 4. GitHub & deployment readiness

- `README.md` — features, stack, local setup (`bun install`, env vars), Supabase project setup, migration apply instructions, deployment to Vercel + Lovable Cloud, role bootstrapping
- `.env.example` — `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, optional `STRIPE_*`, `TWILIO_*`, `LOVABLE_API_KEY`
- `supabase/migrations/` already managed by Lovable Cloud — documented in README
- `CONTRIBUTING.md` short — branch naming, feature folder convention
- `.gitignore` already correct for Vite

## 5. Migration of existing prototype

- Delete `src/lib/store.ts` (localStorage) and seeded mock data
- Replace all reads in existing routes with server-fn / react-query calls
- Existing route shells (`_app.*`, `portal.$customerId.*`) move into the new `_staff` / `portal` structure; URL `/portal/:customerId` becomes `/portal` (customer's own data via auth)
- Tradie "copy portal link" becomes "invite customer" → sends signup magic link

## Technical notes

- React 19 + TanStack Start + Vite 7 + Tailwind v4 (already in template)
- Auth: Supabase email/password; password reset page at `/reset-password` required
- All DB writes via server functions (RLS still enforced as backup)
- React Query for caching/invalidation; realtime channels for `messages` and `jobs.portal_stage`
- Mobile-first responsive (existing); dark mode default for staff, light for portal
- TypeScript strict; Zod schemas in each feature module shared between client & server fns

## Out of scope for this turn

- Native mobile shell (architecture is mobile-app friendly via server-fn API surface)
- Actual Stripe/Twilio/AI calls (stubs only — wired when secrets are added)
- Multi-tenant / multi-company support (single-org for now; trivially extensible)

## Deliverable

After approval I will: enable Lovable Cloud → apply the migration → scaffold storage buckets → rewrite the routing tree → port every existing screen onto server functions → seed templates → write README + .env.example. Expect ~40-50 file changes in one go.