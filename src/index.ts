// Atlas workspace library — curated public surface.
//
// DEFAULT DENY. Only modules classified `public_workspace_contract` in
// `src/library/boundary.ts` may appear here. Adding an export without adding a
// matching boundary entry fails `src/library/__tests__/boundary.test.ts`.
//
// This barrel is a contract with other Atlas-family projects. It is not a
// convenience re-export of whatever happens to be importable. Runtime
// internals — auth, permissions, secrets, Supabase, Gateway execution, Diamond
// runtime, HomeFlow sync, Witness storage, migration mutation — stay out.

// Theme tokens and base styles travel with the contract, so a consumer that
// imports this barrel gets a working theme without extra wiring.
import "./styles.css";

// --- design-system primitives -------------------------------------------------
export * from "./components/ui/badge";
export * from "./components/ui/button";
export * from "./components/ui/command";
export * from "./components/ui/dialog";
export * from "./components/ui/dropdown-menu";
export * from "./components/ui/input";
export * from "./components/ui/label";
export * from "./components/ui/popover";
export * from "./components/ui/select";
export * from "./components/ui/sheet";
export * from "./components/ui/slider";
export * from "./components/ui/switch";
export * from "./components/ui/textarea";

// --- shared UI ----------------------------------------------------------------
// cn() is load-bearing for consumers: the exported primitives' variants are
// extended by merging classes, which requires this exact utility.
export { cn } from "./lib/utils";
export { PageHeader, type PageHeaderProps } from "./components/PageHeader";
export { StatusBadge, type StatusBadgeProps } from "./components/StatusBadge";
export { ThemeToggle } from "./components/ThemeToggle";
// ThemeToggle is useless to a consumer without the hook that drives it.
export { useTheme, type Theme } from "./hooks/use-theme";
export { SpiralCore, type SpiralCoreProps } from "./components/atlas/SpiralCore";
export * from "./components/htc-ui";
export * from "./components/software/primitives";
export * from "./components/virtual";

// --- versioned contracts ------------------------------------------------------
export * from "./contracts/atlas-host-contract.v1";
export * from "./contracts/atlas-knowledge/v1";
export {
  ATLAS_SNAPSHOT_CONTRACT,
  SNAPSHOT_SCOPES,
  DEFAULT_SNAPSHOT_TTL_SECONDS,
  isSnapshotScope,
  canonicalize,
  fnv1a,
  snapshotIsExpired,
  verifySnapshotHash,
} from "./contracts/atlas-snapshot-adapter/v1";
export type {
  SnapshotScope,
  SnapshotValue,
  SnapshotTopologyEntry,
  SnapshotEdgeHealthEntry,
  SnapshotUncertaintyEntry,
  AtlasSnapshot,
  SnapshotResult,
  // Disambiguated: product-federation/v0 owns the canonical `AbsenceKind`.
  AbsenceKind as SnapshotAbsenceKind,
} from "./contracts/atlas-snapshot-adapter/v1";
export * from "./contracts/homeflow-boundary/v1";
export * from "./contracts/product-federation/v0";

// --- the boundary itself is inspectable ---------------------------------------
export {
  LIBRARY_BOUNDARY,
  APPROVED_MODULES,
  INTERNAL_PATH_PATTERNS,
  isInternalPath,
  classificationOf,
  COMPATIBILITY_NOTE,
} from "./library/boundary";
export type { BoundaryEntry, ExportClassification } from "./library/boundary";
