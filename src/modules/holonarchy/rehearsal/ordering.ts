// Migration ordering. Topologically sorts only items whose dependencies are
// valid. A cycle is preserved as a contradiction; no ordering is invented.

import type { MigrationItem } from "../types";

import { resolveContext, type RehearsalContext } from "./context";
import type { MigrationOrdering, OrderingEntry } from "./types";

const NO_CHANGE_KINDS = new Set(["KEEP", "DEFER", "DO_NOT_TOUCH"]);

function dependants(items: MigrationItem[], id: string): string[] {
  return items.filter((i) => i.dependencies.includes(id)).map((i) => i.id);
}

/** Depth-first cycle detection. Returns each cycle as the node ids involved. */
function findCycles(items: MigrationItem[]): string[][] {
  const byId = new Map(items.map((i) => [i.id, i]));
  const cycles: string[][] = [];
  const state = new Map<string, "visiting" | "done">();
  const stack: string[] = [];

  const visit = (id: string) => {
    const s = state.get(id);
    if (s === "done") return;
    if (s === "visiting") {
      const start = stack.indexOf(id);
      cycles.push(stack.slice(start >= 0 ? start : 0).concat(id));
      return;
    }
    state.set(id, "visiting");
    stack.push(id);
    for (const dep of byId.get(id)?.dependencies ?? []) {
      if (byId.has(dep)) visit(dep);
    }
    stack.pop();
    state.set(id, "done");
  };

  for (const i of items) visit(i.id);
  return cycles;
}

export function buildOrdering(
  items?: MigrationItem[],
  ctx: RehearsalContext = resolveContext(),
): MigrationOrdering {
  items = items ?? [...ctx.migration];
  const byId = new Map(items.map((i) => [i.id, i]));
  const cycles = findCycles(items);
  const inCycle = new Set(cycles.flat());

  const base = (item: MigrationItem): Omit<OrderingEntry, "position" | "earliestSafeReviewPosition" | "note"> => ({
    migrationItemId: item.id,
    prerequisites: item.dependencies,
    dependants: dependants(items, item.id),
    blockingContradictions: ctx.contradictions.filter((c) =>
      c.subjects.some((s) => item.subjects.includes(s)),
    ).map((c) => c.id),
    blockingTypedAbsences: [
      item.truthOwnerBefore.kind === "unknown" ? `truthOwnerBefore:${item.truthOwnerBefore.absence}` : null,
      item.truthOwnerAfter.kind === "unknown" ? `truthOwnerAfter:${item.truthOwnerAfter.absence}` : null,
    ].filter((x): x is string => x !== null),
    independentlyReversible:
      NO_CHANGE_KINDS.has(item.classification) ||
      (item.rollbackStrategy.trim().length > 0 && !/not applicable/i.test(item.rollbackStrategy)),
  });

  const ordered: OrderingEntry[] = [];
  const unordered: OrderingEntry[] = [];

  // Only items with resolvable, non-cyclic dependencies may be ordered.
  const orderable = items.filter(
    (i) => !inCycle.has(i.id) && i.dependencies.every((d) => byId.has(d) && !inCycle.has(d)),
  );

  const placed = new Set<string>();
  let changed = true;
  while (changed) {
    changed = false;
    for (const item of orderable) {
      if (placed.has(item.id)) continue;
      if (!item.dependencies.every((d) => placed.has(d))) continue;
      placed.add(item.id);
      const b = base(item);
      const position = ordered.length + 1;
      ordered.push({
        ...b,
        position,
        earliestSafeReviewPosition:
          b.blockingContradictions.length === 0 && b.blockingTypedAbsences.length === 0 ? position : null,
        note:
          b.blockingContradictions.length === 0 && b.blockingTypedAbsences.length === 0
            ? "Reviewable in this position. Review is not authorisation."
            : "Ordered, but review is blocked until the listed contradictions and typed absences are resolved.",
      });
      changed = true;
    }
  }

  for (const item of items) {
    if (placed.has(item.id)) continue;
    const b = base(item);
    unordered.push({
      ...b,
      position: null,
      earliestSafeReviewPosition: null,
      note: inCycle.has(item.id)
        ? "Participates in a dependency cycle. The cycle is preserved as a contradiction; no ordering was invented."
        : "A prerequisite is missing or itself unorderable.",
    });
  }

  return { ordered, unordered, cycles, refusedToOrder: cycles.length > 0 };
}
