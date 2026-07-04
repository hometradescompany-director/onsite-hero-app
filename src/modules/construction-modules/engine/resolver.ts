// Construction Configuration — pure resolver.
// Walks a module tree + current selections and returns totals.
// No React, no I/O. Safe to call on every keystroke.

export interface OptionNode {
  id: string;
  label: string;
  description: string | null;
  price_delta: number;
  hours_delta: number;
  is_default: boolean;
  position: number;
  assembly_id: string | null;
  warranty_tier_id: string | null;
  child_groups: OptionGroupNode[];
}

export interface OptionGroupNode {
  id: string;
  name: string;
  help_text: string | null;
  kind: "single" | "multi";
  required: boolean;
  min_selections: number;
  max_selections: number | null;
  position: number;
  options: OptionNode[];
}

export interface ModuleTree {
  id: string;
  name: string;
  category: string | null;
  summary: string | null;
  default_price: number;
  root_groups: OptionGroupNode[];
}

/** selections: groupId -> Set<optionId>. Multi-select groups can hold many ids. */
export type SelectionMap = Map<string, Set<string>>;

export interface ResolvedModule {
  totalPrice: number;
  totalHours: number;
  selectedOptions: { groupName: string; optionLabel: string; price: number }[];
  visibleGroups: OptionGroupNode[];
  warnings: string[];
}

/** Which groups are currently visible given selections (nested groups only show when parent option is picked). */
export function collectVisibleGroups(
  groups: OptionGroupNode[],
  selections: SelectionMap,
  out: OptionGroupNode[] = [],
): OptionGroupNode[] {
  for (const g of groups) {
    out.push(g);
    const picked = selections.get(g.id);
    if (!picked || picked.size === 0) continue;
    for (const opt of g.options) {
      if (picked.has(opt.id) && opt.child_groups.length) {
        collectVisibleGroups(opt.child_groups, selections, out);
      }
    }
  }
  return out;
}

export function resolveModule(module: ModuleTree, selections: SelectionMap): ResolvedModule {
  const visible = collectVisibleGroups(module.root_groups, selections);
  let totalPrice = module.default_price ?? 0;
  let totalHours = 0;
  const selectedOptions: ResolvedModule["selectedOptions"] = [];
  const warnings: string[] = [];

  for (const g of visible) {
    const picked = selections.get(g.id) ?? new Set<string>();
    if (g.required && picked.size < Math.max(1, g.min_selections)) {
      warnings.push(`${g.name} — required`);
    }
    if (g.kind === "single" && picked.size > 1) {
      warnings.push(`${g.name} — only one allowed`);
    }
    for (const opt of g.options) {
      if (!picked.has(opt.id)) continue;
      totalPrice += Number(opt.price_delta ?? 0);
      totalHours += Number(opt.hours_delta ?? 0);
      selectedOptions.push({
        groupName: g.name,
        optionLabel: opt.label,
        price: Number(opt.price_delta ?? 0),
      });
    }
  }

  return { totalPrice, totalHours, selectedOptions, visibleGroups: visible, warnings };
}

/** Seed a fresh selection map from is_default flags on visible groups. */
export function defaultSelections(module: ModuleTree): SelectionMap {
  const map: SelectionMap = new Map();
  const seed = (groups: OptionGroupNode[]) => {
    for (const g of groups) {
      const defaults = g.options.filter((o) => o.is_default).map((o) => o.id);
      if (defaults.length) map.set(g.id, new Set(defaults));
      for (const opt of g.options) {
        if (opt.child_groups.length && defaults.includes(opt.id)) seed(opt.child_groups);
      }
    }
  };
  seed(module.root_groups);
  return map;
}
