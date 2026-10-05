# Atlas workspace library — system guidance for consumer agents

Atlas is the constitutional orchestration layer of the Endless Technologies
workspace. This library is the **curated, portable surface** of Atlas: theme
tokens, design-system primitives and versioned contracts. It is deliberately
narrow — see the boundary invariants in `src/library/boundary.ts`, enforced by
`src/library/__tests__/boundary.test.ts`.

## Entry points

- Import everything portable from the barrel: `import { ... } from "@/design-system/atlas"` (after attach) or `./src/index.ts` locally.
- Import the theme once: `./src/styles.css` (also re-exported via the barrel's side-effect import). It defines the full token set (colours, spacing, typography, radius, shadows, dark-first theme) as CSS variables.
- Package metadata: `exports` maps `.` → `./src/index.ts` and `./styles.css` → `./src/styles.css`; `sideEffects` marks exactly those two files so bundlers never tree-shake the global CSS.

## Fonts (required setup)

Tokens reference the **Inter** typeface for all text. The library does **not**
ship or @import font binaries; the preview app loads Inter via a `<link>` in
`src/routes/__root.tsx`. A consumer must add the equivalent to its root head:

```html
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link
  rel="stylesheet"
  href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap"
/>
```

Without it, text falls back to the system font stack; spacing/colour tokens
are unaffected. Do not `@import` a remote URL inside a stylesheet — keep the
`<link>` in the document head.

## Hard constraints

- **Default-deny barrel.** Never widen `src/index.ts` without a matching
  `public_workspace_contract` entry in `src/library/boundary.ts`; the boundary
  test fails otherwise. Auth, Supabase, permissions, secrets, Gateway, Diamond
  and HomeFlow-sync internals are never exportable.
- **No runtime authority by import.** Contracts declare capabilities;
  consuming one grants nothing.
- **Tokens over literals.** Use the CSS variables from `styles.css`; do not
  hardcode colours, spacing or radii.
- **Dark-first.** Default theme is dark; light is an explicit user choice.
  Honour the `htc-theme` storage key convention only inside Atlas products.
