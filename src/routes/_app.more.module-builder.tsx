// Module Builder — live Construction Module configurator.
// Renders the module tree (unlimited nesting) with live pricing panel.
// Phase 1: session-only selections (no persistence). Phase 2 attaches to a Quote.

import { pageHead } from "@/lib/site";
import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/PageHeader";
import { HtcCard, SectionHeader, LivePulse } from "@/components/htc";
import { ChevronRight, Check, Layers, AlertCircle } from "lucide-react";
import { fmtMoney } from "@/lib/quotes-db";
import {
  listConstructionModules,
  getConstructionModuleTree,
  type ModuleSummary,
} from "@/modules/construction-modules/lib/modules.functions";
import {
  defaultSelections,
  resolveModule,
  collectVisibleGroups,
  type OptionGroupNode,
  type OptionNode,
  type SelectionMap,
  type ModuleTree,
} from "@/modules/construction-modules/engine/resolver";

const modulesQO = queryOptions({
  queryKey: ["construction-modules"],
  queryFn: () => listConstructionModules(),
});

export const Route = createFileRoute("/_app/more/module-builder")({
  head: () => pageHead("Module builder", "Define and review bounded modules before they are built."),
  loader: ({ context }) => context.queryClient.ensureQueryData(modulesQO),
  component: ModuleBuilderPage,
  errorComponent: ({ error }) => (
    <div className="p-6">
      <p className="text-sm text-destructive">Failed to load modules: {String(error)}</p>
    </div>
  ),
  notFoundComponent: () => <div className="p-6 text-sm">Not found</div>,
});

function ModuleBuilderPage() {
  const { data } = useSuspenseQuery(modulesQO);
  const [activeId, setActiveId] = useState<string | null>(data.modules[0]?.id ?? null);

  return (
    <div>
      <PageHeader
        title="Module Builder"
        subtitle="Construction configuration · tree · live pricing"
      />
      <div className="px-4 pt-4 grid gap-4 lg:grid-cols-[280px_1fr]">
        <aside className="space-y-2">
          <SectionHeader eyebrow="Modules" title={`${data.modules.length} available`} />
          {data.modules.map((m) => (
            <button
              key={m.id}
              onClick={() => setActiveId(m.id)}
              className={`w-full text-left rounded-xl border p-3 transition ${
                activeId === m.id
                  ? "border-primary bg-primary/10"
                  : "border-border bg-secondary/40 hover:bg-secondary"
              }`}
            >
              <div className="flex items-start gap-2">
                <Layers className="h-4 w-4 mt-0.5 text-primary" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold truncate">{m.name}</p>
                  <p className="text-[11px] text-muted-foreground truncate">
                    {m.category ?? "Uncategorised"}
                  </p>
                </div>
              </div>
            </button>
          ))}
          {data.modules.length === 0 && (
            <p className="text-xs text-muted-foreground p-3">
              No modules yet. Seed one in the database.
            </p>
          )}
        </aside>

        <section>
          {activeId ? (
            <ModuleConfigurator moduleId={activeId} />
          ) : (
            <p className="text-sm text-muted-foreground">Select a module.</p>
          )}
        </section>
      </div>
    </div>
  );
}

function ModuleConfigurator({ moduleId }: { moduleId: string }) {
  const treeQO = useMemo(
    () =>
      queryOptions({
        queryKey: ["construction-module", moduleId],
        queryFn: () => getConstructionModuleTree({ data: { moduleId } }),
      }),
    [moduleId],
  );
  const { data } = useSuspenseQuery(treeQO);
  const tree = data.tree;

  const [selections, setSelections] = useState<SelectionMap>(() => defaultSelections(tree));

  // Reset selections if module changes
  useMemo(() => setSelections(defaultSelections(tree)), [tree.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const resolved = useMemo(() => resolveModule(tree, selections), [tree, selections]);

  const toggle = (group: OptionGroupNode, optionId: string) => {
    setSelections((prev) => {
      const next = new Map(prev);
      const cur = new Set(next.get(group.id) ?? []);
      if (group.kind === "single") {
        cur.clear();
        cur.add(optionId);
      } else {
        if (cur.has(optionId)) cur.delete(optionId);
        else cur.add(optionId);
      }
      next.set(group.id, cur);
      return next;
    });
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
      {/* Tree */}
      <HtcCard variant="glass" className="p-4">
        <div className="flex items-start justify-between mb-3">
          <div>
            <p className="text-xs uppercase tracking-wider text-muted-foreground">
              {tree.category ?? "Module"}
            </p>
            <h2 className="text-xl font-semibold">{tree.name}</h2>
            {tree.summary && (
              <p className="text-sm text-muted-foreground mt-1">{tree.summary}</p>
            )}
          </div>
          <LivePulse label="Live" />
        </div>

        <div className="space-y-3">
          {tree.root_groups.map((g) => (
            <GroupBlock
              key={g.id}
              group={g}
              selections={selections}
              onToggle={toggle}
              depth={0}
            />
          ))}
        </div>
      </HtcCard>

      {/* Live summary */}
      <aside className="space-y-3">
        <HtcCard variant="elevated" className="p-4">
          <p className="text-xs uppercase tracking-wider text-muted-foreground">Live total</p>
          <p className="text-3xl font-semibold num tabular-nums mt-1">
            {fmtMoney(resolved.totalPrice)}
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            {resolved.totalHours.toFixed(1)} labour hours
          </p>
        </HtcCard>

        {resolved.warnings.length > 0 && (
          <HtcCard variant="quiet" className="p-3">
            <div className="flex items-center gap-2 mb-2">
              <AlertCircle className="h-4 w-4 text-amber-500" />
              <p className="text-xs font-semibold">Needs attention</p>
            </div>
            <ul className="text-[11px] text-muted-foreground space-y-1">
              {resolved.warnings.map((w, i) => (
                <li key={i}>• {w}</li>
              ))}
            </ul>
          </HtcCard>
        )}

        <HtcCard variant="quiet" className="p-3">
          <p className="text-[11px] uppercase tracking-wider text-muted-foreground mb-2">
            Selections
          </p>
          <ul className="space-y-1">
            {resolved.selectedOptions.map((s, i) => (
              <li key={i} className="flex items-center justify-between text-xs">
                <span className="truncate">
                  <span className="text-muted-foreground">{s.groupName}:</span>{" "}
                  <span className="font-medium">{s.optionLabel}</span>
                </span>
                <span className="num tabular-nums text-muted-foreground">
                  {s.price > 0 ? `+${fmtMoney(s.price)}` : s.price < 0 ? fmtMoney(s.price) : "—"}
                </span>
              </li>
            ))}
            {resolved.selectedOptions.length === 0 && (
              <li className="text-xs text-muted-foreground">Nothing selected yet.</li>
            )}
          </ul>
        </HtcCard>
      </aside>
    </div>
  );
}

function GroupBlock({
  group,
  selections,
  onToggle,
  depth,
}: {
  group: OptionGroupNode;
  selections: SelectionMap;
  onToggle: (g: OptionGroupNode, optionId: string) => void;
  depth: number;
}) {
  const picked = selections.get(group.id) ?? new Set<string>();
  return (
    <div
      className="rounded-xl border border-border/60 bg-background/40 p-3"
      style={{ marginLeft: depth * 12 }}
    >
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <ChevronRight className="h-3 w-3 text-muted-foreground" />
          <p className="text-sm font-semibold">{group.name}</p>
          {group.required && (
            <span className="text-[10px] uppercase tracking-wider text-amber-600">Required</span>
          )}
          {group.kind === "multi" && (
            <span className="text-[10px] uppercase tracking-wider text-primary">Multi</span>
          )}
        </div>
      </div>
      {group.help_text && (
        <p className="text-[11px] text-muted-foreground mb-2 ml-5">{group.help_text}</p>
      )}
      <div className="grid gap-1.5 sm:grid-cols-2">
        {group.options.map((opt) => (
          <OptionButton
            key={opt.id}
            option={opt}
            selected={picked.has(opt.id)}
            onClick={() => onToggle(group, opt.id)}
          />
        ))}
      </div>
      {/* nested groups under selected options */}
      {group.options.map((opt) =>
        picked.has(opt.id) && opt.child_groups.length ? (
          <div key={`${opt.id}-children`} className="mt-2 space-y-2">
            {opt.child_groups.map((child) => (
              <GroupBlock
                key={child.id}
                group={child}
                selections={selections}
                onToggle={onToggle}
                depth={depth + 1}
              />
            ))}
          </div>
        ) : null,
      )}
    </div>
  );
}

function OptionButton({
  option,
  selected,
  onClick,
}: {
  option: OptionNode;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`text-left rounded-lg border p-2.5 transition ${
        selected
          ? "border-primary bg-primary/10"
          : "border-border/70 bg-secondary/40 hover:bg-secondary"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            {selected && <Check className="h-3.5 w-3.5 text-primary flex-shrink-0" />}
            <p className="text-sm font-medium truncate">{option.label}</p>
          </div>
          {option.description && (
            <p className="text-[11px] text-muted-foreground truncate">{option.description}</p>
          )}
        </div>
        <span className="text-xs num tabular-nums text-muted-foreground flex-shrink-0">
          {option.price_delta > 0
            ? `+${fmtMoney(option.price_delta)}`
            : option.price_delta < 0
              ? fmtMoney(option.price_delta)
              : "—"}
        </span>
      </div>
    </button>
  );
}
