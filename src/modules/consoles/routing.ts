// Console layer — module bindings and salience ordering.
//
// The manifest declares WHICH modules are mounted into a Console.
// This file declares HOW a mounted module is reached and WHICH events
// make it matter right now. It stays pure data + pure functions: no
// fetching, no React, no side effects.
//
// Doctrine: Consoles are living state. Declared `order` is the resting
// arrangement; observed events reorder the dock so the Console always
// answers "what needs attention?" before "what exists?".

import type { ConsoleModuleMount } from "./types";

export interface ModuleBinding {
  /** Human-facing name for the mounted module. */
  label: string;
  /** One-line purpose shown under the label. */
  blurb: string;
  /** Route this module is reached at, if it has a surface yet. */
  to?: string;
  /** Event name prefixes that indicate this module is active. */
  eventPrefixes: string[];
}

/** moduleId → binding. Modules without a `to` are declared but unmounted. */
export const MODULE_BINDINGS: Record<string, ModuleBinding> = {
  jobs: { label: "Jobs", blurb: "Scheduled work in the field", to: "/jobs", eventPrefixes: ["job."] },
  quotes: { label: "Quotes", blurb: "Priced intent awaiting acceptance", to: "/quotes", eventPrefixes: ["quote."] },
  assemblies: { label: "Assemblies", blurb: "Composable priced build-ups", to: "/more/assemblies", eventPrefixes: ["assembly."] },
  materials: { label: "Materials", blurb: "Supply catalogue and rates", to: "/more/materials", eventPrefixes: ["material."] },
  "quote-modules": { label: "Quote Modules", blurb: "Reusable quote building blocks", to: "/more/quote-modules", eventPrefixes: ["quote_module.", "module."] },
  intelligence: { label: "Intelligence", blurb: "Pillar KPIs and system pulse", to: "/more/intelligence", eventPrefixes: ["metric.", "analytic."] },
  "cost-review": { label: "Cost Review", blurb: "Where the money actually went", to: "/more/cost-review", eventPrefixes: ["cost."] },
  dashboard: { label: "Mission Control", blurb: "Ambient state of the business", to: "/dashboard", eventPrefixes: ["dashboard."] },
  communications: { label: "Communications", blurb: "Every signal in and out", to: "/more/communications", eventPrefixes: ["communication.", "message.", "notification."] },
  relationships: { label: "Relationships", blurb: "Edges between identities", to: "/more/relationships", eventPrefixes: ["relationship."] },
  registry: { label: "Registry Console", blurb: "The OS watching itself", to: "/more/registry", eventPrefixes: ["registry."] },
  permissions: { label: "Permissions", blurb: "Capability, approval, denial", to: "/more/permissions", eventPrefixes: ["permission.", "approval.", "role."] },
  "business-rules": { label: "Business Rules", blurb: "Policy expressed as logic", to: "/more/logic", eventPrefixes: ["rule."] },
  steward: { label: "Steward", blurb: "The append-only event spine", to: "/more/system-events", eventPrefixes: ["system."] },
  "ip-archive": { label: "IP Archive", blurb: "Invention vault and prospects", to: "/more/ip-archive", eventPrefixes: ["ip.", "experiment."] },
};

export function bindingFor(moduleId: string): ModuleBinding {
  return (
    MODULE_BINDINGS[moduleId] ?? {
      label: moduleId,
      blurb: "Declared in the manifest, no surface yet",
      eventPrefixes: [`${moduleId}.`],
    }
  );
}

/** `job.*` / `job.completed` pattern match, per Kernel §1. */
export function matchesPattern(eventName: string, pattern: string): boolean {
  if (pattern.endsWith(".*")) return eventName.startsWith(pattern.slice(0, -1));
  if (pattern === "*") return true;
  return eventName === pattern;
}

export interface SalienceInput {
  name: string;
  occurredAt: number;
}

export interface RankedMount extends ConsoleModuleMount {
  binding: ModuleBinding;
  /** Observed events attributable to this module in the window. */
  activity: number;
  /** Recency-weighted score used for ordering. 0 when nothing observed. */
  salience: number;
}

/**
 * Rank mounts by observed activity, falling back to declared order.
 *
 * Recency weight halves every `halfLifeMs`, so a burst three days ago
 * never outranks a burst this morning. When nothing has been observed the
 * Console returns to its resting arrangement rather than inventing one.
 */
export function rankMounts(
  mounts: ConsoleModuleMount[],
  events: SalienceInput[],
  now: number = Date.now(),
  halfLifeMs: number = 24 * 60 * 60 * 1000,
): RankedMount[] {
  const ranked = mounts.map((m) => {
    const binding = bindingFor(m.moduleId);
    let activity = 0;
    let salience = 0;
    for (const e of events) {
      if (!binding.eventPrefixes.some((p) => e.name.startsWith(p))) continue;
      activity += 1;
      const age = Math.max(0, now - e.occurredAt);
      salience += Math.pow(0.5, age / halfLifeMs);
    }
    return { ...m, binding, activity, salience };
  });

  return ranked.sort((a, b) => {
    if (b.salience !== a.salience) return b.salience - a.salience;
    return (a.order ?? 999) - (b.order ?? 999);
  });
}
