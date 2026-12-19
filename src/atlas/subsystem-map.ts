// Repository-derived subsystem map.
//
// Correction 1 of the 2026-09-12 truthfulness pass. `subsystems.ts` holds the
// governed A/B/C/D/E classification; this module joins that classification to
// the DERIVED repository inventory in `generated/module-inventory.ts`, so a
// module that exists on disk can never be silently omitted from the map and a
// dependency edge can never point at something that is not there.
//
// This is an inspection projection. It owns no canonical architectural truth,
// promotes nothing, executes nothing and grants no authority. A module whose
// classification or spine layer has not been established stays typed
// `unresolved`; it never falls back to A, B, C, D or E.

import { INVENTORY_EDGES, INVENTORY_NODES, GENERATOR } from "./generated/module-inventory";
import type { InventoryEdge } from "./inventory-types";
import {
  BOUNDARY_EDGES,
  MUST_NEVER_CROSS,
  SUBSYSTEMS,
  type InterfaceMode,
  type Subsystem,
  type SubsystemClass,
  type TruthOwner,
} from "./subsystems";

/** A classification that has not been established. Never a silent default. */
export const UNRESOLVED = "unresolved" as const;
export type Unresolved = typeof UNRESOLVED;

/** Owner spine layer, per the five permanent pillars. */
export type SpineLayer = "operations" | "intelligence" | "communication" | "strategy" | "steward";

/**
 * Established owner spine layer per module. Absence here is a typed absence:
 * the mapped module resolves to `unresolved`, not to a guessed pillar.
 */
export const SPINE_LAYER: Readonly<Record<string, SpineLayer>> = {
  // Operations — write-side work
  "src/modules/jobs": "operations",
  "src/modules/quotes": "operations",
  "src/modules/quote-modules": "operations",
  "src/modules/assemblies": "operations",
  "src/modules/materials": "operations",
  "src/modules/pricing": "operations",
  "src/modules/supplier-hub": "operations",
  "src/modules/customers": "operations",
  "src/modules/customer-portal": "operations",
  "src/modules/finance": "operations",
  "src/modules/properties": "operations",
  "src/modules/services": "operations",
  "src/modules/construction-modules": "operations",
  "src/modules/document-intake": "operations",
  "src/modules/devices": "operations",
  "src/modules/entity-core": "operations",
  "src/modules/registry": "operations",
  "src/modules/relationships": "operations",
  // Intelligence — read-side projection
  "src/modules/dashboard": "intelligence",
  "src/modules/intelligence": "intelligence",
  "src/modules/cosmos": "intelligence",
  "src/modules/eyes": "intelligence",
  "src/modules/holons": "intelligence",
  "src/modules/cohesion": "intelligence",
  "src/modules/auditability": "intelligence",
  "src/modules/knowledge": "intelligence",
  "src/modules/skill-diagnostics": "intelligence",
  "src/modules/cost-review": "intelligence",
  "src/modules/council": "intelligence",
  "src/modules/tenancy": "operations",
  // Communication
  "src/modules/native-crud": "communication",
  "src/modules/communications": "communication",
  "src/modules/trade-assistant": "communication",
  "src/modules/saint-nick": "communication",
  "src/modules/integration": "communication",
  "src/modules/homeflow-sync": "communication",
  "src/modules/gateway": "communication",
  // Strategy
  "src/modules/consoles": "strategy",
  "src/modules/software": "strategy",
  "src/modules/holonarchy": "strategy",
  "src/modules/incubation": "strategy",
  "src/modules/business-rules": "strategy",
  "src/modules/ip-archive": "strategy",
  // Steward
  "src/modules/steward": "steward",
  "src/modules/steward-induction": "steward",
  "src/modules/steward-research": "steward",
  "src/modules/research-access": "steward",
  "src/modules/permissions": "steward",
  "src/modules/secrets": "steward",
  "src/modules/security": "steward",
  "src/modules/secure-display": "steward",
  "src/modules/diamond": "steward",
  "src/modules/self-provenance": "steward",
  "src/modules/provenance-intake": "steward",
  "src/modules/provenance-docs": "steward",
  "src/modules/epistemic-middleware": "steward",
  "src/modules/constitution": "steward",
  "src/modules/identity-coherence": "steward",
  "src/modules/settings": "steward",
  "src/modules/cloud": "steward",
};

export interface MappedSubsystem {
  /** Repository path, directly observed on disk. */
  path: string;
  fileCount: number;
  name: string | Unresolved;
  klass: SubsystemClass | Unresolved;
  spineLayer: SpineLayer | Unresolved;
  truthOwner: TruthOwner | Unresolved;
  interfaceMode: InterfaceMode | Unresolved;
  product?: Subsystem["product"];
  rationale: string | Unresolved;
  /** Edges out of this module, all of which resolve to a real inventory node. */
  dependsOn: readonly InventoryEdge[];
  dependedOnBy: readonly InventoryEdge[];
}

const declared = new Map(SUBSYSTEMS.map((s) => [s.path, s]));
const nodePaths = new Set(INVENTORY_NODES.map((n) => n.path));

/** The joined, repository-derived map. One entry per observed node, in path order. */
export const SUBSYSTEM_MAP: readonly MappedSubsystem[] = INVENTORY_NODES.map((node) => {
  const d = declared.get(node.path);
  return {
    path: node.path,
    fileCount: node.fileCount,
    name: d?.name ?? UNRESOLVED,
    klass: d?.klass ?? UNRESOLVED,
    spineLayer: SPINE_LAYER[node.path] ?? UNRESOLVED,
    truthOwner: d?.truthOwner ?? UNRESOLVED,
    interfaceMode: d?.interfaceMode ?? UNRESOLVED,
    ...(d?.product ? { product: d.product } : {}),
    rationale: d?.rationale ?? UNRESOLVED,
    dependsOn: INVENTORY_EDGES.filter((e) => e.from === node.path),
    dependedOnBy: INVENTORY_EDGES.filter((e) => e.to === node.path),
  };
});

/** Nodes observed on disk with no established A–E classification. */
export function unresolvedClassifications(): MappedSubsystem[] {
  return SUBSYSTEM_MAP.filter((s) => s.klass === UNRESOLVED);
}

/** Nodes observed on disk with no established owner spine layer. */
export function unresolvedSpineLayers(): MappedSubsystem[] {
  return SUBSYSTEM_MAP.filter((s) => s.spineLayer === UNRESOLVED);
}

/**
 * Declarations finer-grained than a node (a file or sub-directory inside one).
 * Legitimate: they refine a node rather than contradicting it.
 */
export function finerGrainedDeclarations(): Subsystem[] {
  return SUBSYSTEMS.filter(
    (s) => !nodePaths.has(s.path) && [...nodePaths].some((n) => s.path.startsWith(`${n}/`)),
  );
}

/**
 * Declarations at the source root, outside any inventoried node. Only the
 * curated workspace barrel qualifies; anything else is a dangling declaration.
 */
export const ROOT_DECLARATIONS = ["src/index.ts"] as const;

/** Declared classifications that point at no observed path at all. Must be empty. */
export function danglingClassifications(): Subsystem[] {
  return SUBSYSTEMS.filter(
    (s) =>
      !nodePaths.has(s.path) &&
      !(ROOT_DECLARATIONS as readonly string[]).includes(s.path) &&
      ![...nodePaths].some((n) => s.path.startsWith(`${n}/`)),
  );
}

/** Derived edges that fail to resolve to a real inventory node. Must be empty. */
export function unresolvedEdges(): InventoryEdge[] {
  return INVENTORY_EDGES.filter((e) => !nodePaths.has(e.from) || !nodePaths.has(e.to));
}

/** Derived edges that cross an A/B/C/D/E class boundary, with what crosses. */
export interface CrossingEdge {
  from: string;
  to: string;
  fromClass: SubsystemClass | Unresolved;
  toClass: SubsystemClass | Unresolved;
  occurrences: number;
}

export function classCrossings(): CrossingEdge[] {
  const klass = new Map(SUBSYSTEM_MAP.map((s) => [s.path, s.klass]));
  return INVENTORY_EDGES.filter((e) => klass.get(e.from) !== klass.get(e.to)).map((e) => ({
    from: e.from,
    to: e.to,
    fromClass: klass.get(e.from) ?? UNRESOLVED,
    toClass: klass.get(e.to) ?? UNRESOLVED,
    occurrences: e.occurrences,
  }));
}

/** Provenance of the derivation itself. */
export const DERIVATION_PROVENANCE = {
  generator: GENERATOR,
  regenerateCommand: "bun scripts/architecture/generate-module-inventory.mts",
  driftCheckCommand: "bun scripts/architecture/generate-module-inventory.mts --check",
  method:
    "Nodes are every first-level directory under src/modules plus the declared top-level architectural roots, observed directly on disk. Edges are @/-aliased import statements read from the source files under each node, deduplicated per file.",
  standing: "directly observed from the repository working tree",
  limits: [
    "Dynamic imports and relative imports that leave a node are not counted.",
    "An edge records that source references source, not that authority flows.",
    "Classification, spine layer and truth owner are governed declarations joined onto the derived inventory; the inventory itself asserts none of them.",
  ],
} as const;

export const MAP_NO_CLAIMS = [
  "This map is derived; it is not a truth store and nothing reads it for authority.",
  "An unresolved classification is a finding, not a default.",
  "A dependency edge is a source-import fact, not a permission or a contract.",
] as const;

export { BOUNDARY_EDGES, MUST_NEVER_CROSS };
