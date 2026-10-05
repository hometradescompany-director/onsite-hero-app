// Atlas workspace library boundary — declarative, default-deny.
//
// This module owns ONE thing: the classification of what Atlas exposes as a
// workspace-facing contract. It is inspection/policy data. It grants no runtime
// authority, holds no state and performs no I/O.
//
// The curated barrel `src/index.ts` must contain exactly the modules classified
// `public_workspace_contract` here, and nothing that matches an internal path
// pattern. `src/library/__tests__/boundary.test.ts` enforces both directions.
//
// Rule of the boundary: a module is internal unless someone deliberately
// decided it is portable across Atlas-family projects. Being TypeScript-
// exportable is not a decision.

export type ExportClassification =
  | "public_workspace_contract"
  | "internal"
  | "deprecated"
  | "candidate"
  | "unresolved";

export interface BoundaryEntry {
  /** Module path relative to `src/`, as written in the curated barrel. */
  readonly module: string;
  readonly classification: ExportClassification;
  /** Why this classification, in one line. */
  readonly rationale: string;
  /** What kind of portable surface this is, when it is portable at all. */
  readonly kind:
    | "design_system_primitive"
    | "shared_ui"
    | "versioned_contract"
    | "shared_type"
    | "read_only_projection"
    | "portable_sdk"
    | "runtime_internal";
}

/**
 * Path fragments that may NEVER appear in the curated barrel.
 *
 * These are implementation machinery. Exporting any of them turns an Atlas
 * internal into a cross-project API that later cannot be changed without
 * breaking consumers — the exact failure this boundary exists to prevent.
 */
export const INTERNAL_PATH_PATTERNS: readonly RegExp[] = [
  /(^|\/)features\/auth\//, // authentication internals
  /(^|\/)integrations\/supabase\//, // Supabase implementation details
  /(^|\/)modules\/permissions\//, // permission-gating internals
  /(^|\/)modules\/secrets\//, // secrets machinery
  /(^|\/)modules\/security\//, // security runtime
  /(^|\/)modules\/diamond\//, // Diamond runtime + pentest execution
  /(^|\/)modules\/homeflow-sync\//, // HomeFlow sync internals
  /(^|\/)witness\/storage\//, // Witness storage implementations
  /(^|\/)modules\/gateway\//, // Gateway execution internals
  /(^|\/)modules\/holonarchy\/(migration|rehearsal)/, // migration/reconciliation mutation machinery
  /(^|\/)modules\/steward\//, // administrative runtime
  /(^|\/)modules\/cloud\//, // provisioning runtime
  /\.server(\.[a-z]+)?$/, // server-only modules
  /\.functions$/, // server function entry points
  /(^|\/)routes\//, // application routes
];

/** True when a module path is denied entry to the curated barrel. */
export function isInternalPath(module: string): boolean {
  return INTERNAL_PATH_PATTERNS.some((p) => p.test(module));
}

/**
 * The curated boundary. Only `public_workspace_contract` entries may appear in
 * `src/index.ts`; the remaining entries record deliberate exclusions so a future
 * reviewer can see that the decision was made, not merely omitted.
 */
export const LIBRARY_BOUNDARY: readonly BoundaryEntry[] = [
  // --- design-system / shared UI --------------------------------------------
  ...(
    [
      "components/ui/badge",
      "components/ui/button",
      "components/ui/command",
      "components/ui/dialog",
      "components/ui/dropdown-menu",
      "components/ui/input",
      "components/ui/label",
      "components/ui/popover",
      "components/ui/select",
      "components/ui/sheet",
      "components/ui/slider",
      "components/ui/switch",
      "components/ui/textarea",
    ] as const
  ).map(
    (module): BoundaryEntry => ({
      module,
      classification: "public_workspace_contract",
      rationale: "Design-system primitive, intentionally reusable across Atlas-family projects.",
      kind: "design_system_primitive",
    }),
  ),
  {
    module: "lib/utils",
    classification: "public_workspace_contract",
    rationale:
      "Class-merging utility the exported primitives build on; consumers need it to extend variant classes correctly.",
    kind: "design_system_primitive",
  },
  {
    module: "components/PageHeader",
    classification: "public_workspace_contract",
    rationale: "Stable shared layout primitive with no product coupling.",
    kind: "shared_ui",
  },
  {
    module: "components/StatusBadge",
    classification: "public_workspace_contract",
    rationale: "Stable shared status presentation primitive.",
    kind: "shared_ui",
  },
  {
    module: "components/ThemeToggle",
    classification: "public_workspace_contract",
    rationale: "Theme primitive belonging to the design system, not to a product.",
    kind: "shared_ui",
  },
  {
    module: "hooks/use-theme",
    classification: "public_workspace_contract",
    rationale: "Drives ThemeToggle; exporting the toggle without its hook exports a broken control.",
    kind: "design_system_primitive",
  },
  {
    module: "components/atlas/SpiralCore",
    classification: "public_workspace_contract",
    rationale: "Presentation-only Atlas visual primitive; renders geometry it is handed and owns no state.",
    kind: "design_system_primitive",
  },
  {
    module: "components/htc-ui",
    classification: "public_workspace_contract",
    rationale:
      "Presentation-only primitives (cards, pills, empty/loading states, rows). Named for their origin, portable in substance.",
    kind: "design_system_primitive",
  },
  {
    module: "components/software/primitives",
    classification: "public_workspace_contract",
    rationale: "Presentation-only chips/values/grids with no registry coupling.",
    kind: "design_system_primitive",
  },
  {
    module: "components/virtual",
    classification: "public_workspace_contract",
    rationale: "Virtualised list/grid/table primitives; pure presentation.",
    kind: "design_system_primitive",
  },

  // --- versioned contracts ---------------------------------------------------
  {
    module: "contracts/atlas-host-contract.v1",
    classification: "public_workspace_contract",
    rationale: "Guest-facing host capability contract; already versioned and consumed externally.",
    kind: "versioned_contract",
  },
  {
    module: "contracts/atlas-knowledge/v1",
    classification: "public_workspace_contract",
    rationale: "Versioned knowledge request/response envelope served at /api/public/v1/knowledge.",
    kind: "versioned_contract",
  },
  {
    module: "contracts/atlas-snapshot-adapter/v1",
    classification: "public_workspace_contract",
    rationale: "Versioned read-only snapshot envelope for bounded external consumers.",
    kind: "versioned_contract",
  },
  {
    module: "contracts/homeflow-boundary/v1",
    classification: "public_workspace_contract",
    rationale: "The Atlas<->HomeFlow adaptation boundary. Portable by design; owns no product truth.",
    kind: "versioned_contract",
  },
  {
    module: "contracts/product-federation/v0",
    classification: "public_workspace_contract",
    rationale:
      "Federation declaration vocabulary plus the Atlas provider declaration. Grants no authority by being consumed.",
    kind: "versioned_contract",
  },

  // --- deliberate exclusions -------------------------------------------------
  {
    module: "features/auth/AuthProvider",
    classification: "internal",
    rationale: "Authentication internals. A consumer must not inherit Atlas's session machinery.",
    kind: "runtime_internal",
  },
  {
    module: "modules/permissions/components/PermissionGate",
    classification: "internal",
    rationale: "Permission gating is authority machinery; exporting it would export enforcement.",
    kind: "runtime_internal",
  },
  {
    module: "integrations/supabase/types",
    classification: "internal",
    rationale: "Database implementation detail of this project only.",
    kind: "runtime_internal",
  },
  {
    module: "modules/homeflow-sync/runtime",
    classification: "internal",
    rationale: "HomeFlow sync internals. HomeFlow owns its product truth; Atlas must not re-export its runtime.",
    kind: "runtime_internal",
  },
  {
    module: "modules/gateway/lib/pipeline.server",
    classification: "internal",
    rationale: "Gateway execution internals.",
    kind: "runtime_internal",
  },
  {
    module: "modules/diamond",
    classification: "internal",
    rationale: "Diamond runtime and pentest execution. Bounded product; leaves Atlas later with its own surface.",
    kind: "runtime_internal",
  },
  {
    module: "witness/storage",
    classification: "internal",
    rationale: "Witness storage implementations (IndexedDB/memory) are substitutable internals.",
    kind: "runtime_internal",
  },
  {
    module: "witness/protocol",
    classification: "candidate",
    rationale:
      "Witness envelope/protocol types are plausibly portable, but their versioning story is not settled. Not exported yet.",
    kind: "portable_sdk",
  },
  {
    module: "cropzero/sdk",
    classification: "candidate",
    rationale: "CropZero is a bounded portable SDK; export only once its release lifecycle is declared.",
    kind: "portable_sdk",
  },
  {
    module: "modules/holonarchy/types",
    classification: "unresolved",
    rationale:
      "Holonarchy vocabulary may become the shared provenance/capability envelope, but it is still under reconciliation.",
    kind: "shared_type",
  },
  {
    module: "atlas/index",
    classification: "deprecated",
    rationale:
      "Was the .lovable/sources.yaml component source. Superseded by the curated src/index.ts; retained as the internal app barrel.",
    kind: "runtime_internal",
  },
];

/** Modules approved for the curated barrel, in barrel order. */
export const APPROVED_MODULES: readonly string[] = LIBRARY_BOUNDARY.filter(
  (e) => e.classification === "public_workspace_contract",
).map((e) => e.module);

export function classificationOf(module: string): ExportClassification | "unclassified" {
  return LIBRARY_BOUNDARY.find((e) => e.module === module)?.classification ?? "unclassified";
}

/**
 * Compatibility note recorded rather than shimmed.
 *
 * The previous barrel was machine-generated and re-exported ~200 symbols,
 * including auth, permission, Supabase, Gateway, Diamond and HomeFlow-sync
 * internals. Those symbols remain importable from their own module paths inside
 * any project that received a copy of `src/`, so removing them from the barrel
 * narrows the *contract*, not the availability. No shim module is created,
 * because a shim would re-establish the surface this boundary removes.
 */
export const COMPATIBILITY_NOTE =
  "Barrel narrowed from generated-everything to curated contract. Removed symbols remain importable from their source module paths; they are no longer a workspace contract.";
