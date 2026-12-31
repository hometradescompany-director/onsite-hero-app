// Shape of the generated repository inventory.
//
// Kept separate from the generated file so the generator emits data only.

export interface InventoryNode {
  /** Repository-relative path of a first-level architectural unit. */
  path: string;
  /** Source files observed under the node at generation time. */
  fileCount: number;
}

export interface InventoryEdge {
  from: string;
  to: string;
  /** Distinct source files in `from` that import from `to`. */
  occurrences: number;
}

/** Which page routes reach a node through imports. Observed, never a health claim. */
export interface InventorySurface {
  path: string;
  /** Param-free page address chosen for descent, or null when none was observed. */
  surface: string | null;
  /** How many page route files reach this node through imports. */
  screens: number;
}
