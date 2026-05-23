# App architecture

The app is organised into **modules** (vertical slices per business area)
and **shared** code (cross-module primitives + config). Route files stay in
`src/routes/` because TanStack Router uses file-based routing; each route
file is a thin page that imports its logic from the matching module.

```
src/
  app/                  – app-level wiring (shell + router re-exports)
  routes/               – TanStack file-based route files (URLs)
  modules/
    dashboard/          – today view
    jobs/               – jobs list + detail
    customers/          – staff customer pages + customer portal
    quotes/             – quote DB access, types, helpers
    business-rules/     – operating rules + status lifecycles
    pricing/            – formula calculator + pricing config re-exports
    services/           – pricebook / library / templates
    settings/           – "more" hub + sub-pages
  shared/
    components/         – app-wide components (PageHeader, AppShell, …)
    ui/                 – shadcn primitives (import from @/components/ui/*)
    lib/                – cross-cutting helpers
    utils/              – pure utilities
    types/              – shared TypeScript types
    config/             – business constants (pricing, GST, margins, …)
```

## Rules

- **Pricing is the single source of truth.** All labour rates, margins, GST,
  minimum charges, quoting allowances, and pay bands live in
  `src/shared/config/pricing.ts`. The reusable calculator is
  `src/modules/pricing/formula.ts` (`calculatePricing`). Never duplicate
  these numbers inside a page.
- **Modules own their domain logic.** A page in `src/routes/` should import
  its constants, types, and helpers from `@/modules/<area>` or
  `@/shared/*`, not redefine them.
- **Shared components stay shared.** UI used by 2+ modules belongs in
  `src/shared/components/` (or `@/components/ui/*` for shadcn primitives).
- **Routing is unchanged.** Files in `src/routes/` continue to drive URLs;
  do not move them into modules.

## Adding a new feature

1. Decide which module it belongs to (or create a new one under
   `src/modules/`).
2. Put types, constants, and pure logic inside the module.
3. Add the route file in `src/routes/` and import from the module.
4. If a constant is reused across modules, move it to
   `src/shared/config/`.
