# Home Trades Co CRM

Mobile-first CRM for residential maintenance and renovation companies — jobs, quotes, invoices, deposit tracking, before/after photos, and a customer portal with job tracking, messaging, documents, history, and inspiration uploads.

Built on **React 19 + TanStack Start + Vite 7 + Tailwind v4 + Supabase** (via Lovable Cloud).

## Stack

- **Frontend**: React 19, TanStack Router (file-based), TanStack Query, Tailwind v4, shadcn/ui, lucide-react
- **Backend**: Supabase (Postgres + Auth + Storage + Realtime) — provisioned via Lovable Cloud
- **Auth**: Email/password with role-based access (`admin`, `tradie`, `customer`)
- **Storage buckets**: `job-photos`, `job-documents`, `inspiration-uploads`, `avatars` (RLS scoped per customer/job)
- **Server**: TanStack Start server functions (`createServerFn`) for typed RPC

## Folder structure

```
src/
  features/                # feature-scoped modules
    auth/                  # AuthProvider, useAuth hook
    integrations/          # stripe, twilio, ai stubs (ready to wire)
  components/              # shared UI (AppShell, PageHeader, StatusBadge, ui/*)
  routes/                  # file-based routes
    __root.tsx             # root: providers, head, error/notFound
    index.tsx              # role-based redirect
    login.tsx, signup.tsx, forgot-password.tsx, reset-password.tsx
    _app.tsx               # staff guard + bottom-nav shell
    _app.dashboard.tsx, _app.jobs.*, _app.customers.*, _app.quotes.*, _app.more.*
    portal.index.tsx       # customer portal redirect (auth -> /portal/:customerId)
    portal.$customerId.*   # customer-facing pages (light theme)
  integrations/supabase/   # generated client + types (do not edit)
  lib/                     # store, templates, utils
supabase/migrations/       # versioned SQL schema (managed by Lovable Cloud)
```

## Roles

| Role     | Access                                                                 |
|----------|------------------------------------------------------------------------|
| admin    | Everything + user role management                                      |
| tradie   | Customers, leads, quotes, invoices, jobs, photos, messages             |
| customer | Their own portal: jobs, quotes (accept), invoices, photos, docs, chat  |

New signups default to `customer`. Promote to `admin` / `tradie` from the backend dashboard or by inserting into `user_roles`.

## Database

Tables (all RLS-protected): `profiles`, `user_roles`, `customers`, `leads`, `pricing_templates`, `quotes`, `quote_line_items`, `invoices`, `jobs`, `job_photos`, `job_documents`, `messages`, `message_templates`, `maintenance_records`, `inspiration_requests`, `recurring_schedules`.

Seed data: 12 pricing templates across all 6 service categories (roofing, guttering, plumbing, feature walls, carpentry, maintenance) and 6 message templates (deposit request, reschedule, supplier delay, quote thanks, weather delay, appointment confirm).

## Local setup

```bash
bun install
cp .env.example .env   # fill from your Supabase project
bun run dev            # http://localhost:5173
```

## Bootstrapping the first admin

After signing up, promote your account to admin:

```sql
insert into public.user_roles (user_id, role)
values ('<your-auth-uid>', 'admin');
```

Find your UID in the backend dashboard under Users.

## Linking customers to portal accounts

When a customer signs up, link their `auth.users.id` to a `customers.user_id`:

```sql
update public.customers set user_id = '<auth-uid>' where id = '<customer-id>';
```

Future enhancement: an "Invite customer" button on the customer detail page that sends a signup link and auto-links on first login.

## Future integrations (stubs in `src/features/integrations/`)

- **Stripe** — `createDepositCheckout(invoiceId)` → enable via Lovable payments, then implement server fn + `/api/public/stripe-webhook`
- **Twilio** — `sendSms(to, body)` → add `TWILIO_*` secrets
- **AI** (Lovable AI Gateway, no key needed when running on Lovable) — `analyzeRoomPhoto`, `draftQuoteFromBrief`
- **Recurring maintenance** — `recurring_schedules` table + cron via `pg_cron` calling `/api/public/cron/maintenance-due`

## Cloud & warehouse safety

Atlas connects to read-only analytics warehouses through a defensive SQL guard.

- **Full guide:** [`src/modules/cloud/providers/READ-ONLY-GUARD.md`](src/modules/cloud/providers/READ-ONLY-GUARD.md)
- **Guard:** `assertReadOnly()` in `src/modules/cloud/providers/google/bigquery.server.ts`

### When to use `assertReadOnly`

Call `assertReadOnly(sql)` as the **first** step in any code path that sends a query to a read-only warehouse adapter, before governance, budget checks, credential resolution, or any network call. It is the lexical gate that guarantees Atlas only reads from BigQuery — writes must go through export jobs or native APIs, never through the warehouse query path.

Use it whenever:

- A server function forwards SQL to BigQuery or any other read-only warehouse.
- The SQL is built from user input, external payloads, AI-generated fragments, or any non-hard-coded source.
- You are adding a new provider that is intended to be read-only.

The guard is intentionally conservative: it refuses statements containing `DROP`, `DELETE`, `TRUNCATE`, `ALTER`, `CREATE`, `INSERT`, `UPDATE`, `MERGE`, `GRANT`, or `REVOKE`, including variants hidden by Unicode, comments, or unusual whitespace. It also audits every refusal with the matched pattern, request id, and actor attribution. See the guide for the canonicalisation rules, examples, test coverage, and the safe procedure for changing the forbidden patterns.

## The System Architect skill

`system-architect` is an active skill that acts as the architecture gatekeeper for the Hub. It enforces the five-pillar spine (Operations, Intelligence, Communication, Strategy, Steward), forbids duplicate storage and parallel systems, and requires four ownership questions to be answered before code is written: what does it **own**, what does it **know**, what **events** does it emit, what **relationships** does it maintain.

### When it applies automatically

Skills are retrieved by relevance, so this one loads on its own when a request touches architecture. Typical triggers:

- Adding or renaming a module, console, registry, or domain.
- Creating, altering, or splitting database tables and relationships.
- Building a new feature, workflow, or integration.
- Redesigning or refactoring how existing modules relate to each other.

It does **not** load for pure UI/styling changes, copy edits, bug fixes, or test-only work — that is intentional, not a failure.

### How to invoke it manually

- Type `/` in the chat composer and pick **system-architect** to attach it to the next message.
- Or say so in plain language: "apply the System Architect skill to this", "run the architecture gate on this change".
- Manage activation under **Settings → Skills**.

### Checking whether it fired

The **Skill Diagnostics** console at `/more/skill-diagnostics` (linked from More → Steward) takes a pasted request and shows which skills fire, the exact trigger phrases and terms that matched, the invariants flagged, and the ownership questions to answer. Use it when a request should have triggered the gate and did not — the matcher lives in `src/modules/skill-diagnostics/`, and the skill body itself is pinned by tests in `src/skills/__tests__/system-architect-skill.test.ts`.

### Worked examples

Paste any of these into the diagnostics console to see the gate behave. "Score" is the matcher's weight — quoted trigger phrases from the skill description count 3, bare trigger terms count 1.

| Request | Fires? | Score | Matched | Reported |
|---|---|---|---|---|
| `Add a module for warranty claims` | yes | 1 | term `module` | Invariants: *normalize relationships before adding a module*, *names are descriptive and consistent across modules*. All 6 ownership questions. |
| `Create a new table for supplier rebates` | yes | 3 | phrase `new table` | Invariants: *NEVER duplicate storage*, *NEVER create a parallel system*. All 6 ownership questions. |
| `Build a scheduling feature that stores the customer address again` | yes | 1 | term `feature` | Invariants: *NEVER duplicate storage*, *Property is a first-class memory object* — the address already lives on the property timeline. |
| `Redesign how the quotes and invoices modules relate` | yes | 1 | term `module` | Four invariants: duplicate storage, relationship normalization, property-as-memory, naming consistency. |
| `Make the invoice list button green` | no | 0 | — | Listed under **Silent** — pure styling, no architecture gate. |
| `Fix the typo on the login page` | no | 0 | — | Listed under **Silent** — copy edit, no architecture gate. |

Rule of thumb: if the request names a module, table, feature, workflow, or architecture change, expect it to fire and expect to answer the ownership questions before code is written. If it only changes pixels or copy, expect silence — that is the gate working, not failing.



## Deployment

- **Lovable hosting** (recommended): click Publish — frontend + backend both live.
- **Vercel** (frontend only): connect the GitHub repo, set the env vars from `.env.example` in Project Settings, framework preset = Vite. Backend stays on Supabase.

## GitHub

In Lovable: top-right `+` → GitHub → Connect → Create repository. Bidirectional sync — push from local or edit in Lovable, both stay in sync.

## Roadmap

- [ ] Migrate staff CRM screens (`src/routes/_app.*`) from in-memory `lib/store.ts` cache to live Supabase reads via `useQuery`. Auth + portal + schema are production-ready; staff screens currently render seeded demo data for instant UI while the migration is staged.
- [ ] Stripe deposit checkout
- [ ] Twilio SMS reminders
- [ ] AI inspiration & quote drafting
- [ ] Recurring maintenance scheduler
- [ ] Native mobile shell (Capacitor)

## License

Proprietary — Home Trades Co.
