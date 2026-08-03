// Atlas — Projection Tree view.
// One Core, recursively generating domains, registries, systems and adjacent
// hubs. Every row states the derivation that produced it.
import { useMemo, useState } from "react";
import {
  ChevronRight, Boxes, Database, CircuitBoard, HelpCircle, Sparkles, Atom, Search, X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { HtcCard } from "@/components/htc";
import { HubIcon } from "@/components/atlas/HubSwitcher";
import { buildProjectionTree, filterProjectionTree, badgesInTree } from "@/atlas/projection-tree";
import { NodeDetailPanel } from "@/components/atlas/NodeDetailPanel";
import type { ProjectionTreeNode, ProjectionNodeKind } from "@/atlas/projection-tree";


const KIND_META: Record<
  ProjectionNodeKind,
  { icon: typeof Boxes; tone: string; label: string }
> = {
  core: { icon: Atom, tone: "text-primary border-primary/40 bg-primary/10", label: "Core" },
  domain: { icon: Boxes, tone: "text-sky-400 border-sky-500/30 bg-sky-500/10", label: "Domain" },
  registry: { icon: Database, tone: "text-emerald-400 border-emerald-500/30 bg-emerald-500/10", label: "Registry" },
  system: { icon: CircuitBoard, tone: "text-indigo-400 border-indigo-500/30 bg-indigo-500/10", label: "System" },
  frontier: { icon: HelpCircle, tone: "text-muted-foreground border-border bg-muted/40", label: "Frontier" },
  "adjacent-hub": { icon: Sparkles, tone: "text-amber-400 border-amber-500/30 bg-amber-500/10", label: "Adjacent hub" },
};

const BADGE_TONE: Record<string, string> = {
  unowned: "text-amber-400 border-amber-500/30 bg-amber-500/10",
  unregistered: "text-amber-400 border-amber-500/30 bg-amber-500/10",
  shared: "text-sky-400 border-sky-500/30 bg-sky-500/10",
  internal: "text-muted-foreground border-border/60 bg-muted/30",
};

function TreeRow({
  node,
  expanded,
  onToggle,
  onSelect,
  selectedId,
  matchedIds,
  last,
}: {
  node: ProjectionTreeNode;
  expanded: Set<string>;
  onToggle: (id: string) => void;
  onSelect: (id: string) => void;
  selectedId: string | null;
  matchedIds: Set<string>;
  last: boolean;
}) {
  const meta = KIND_META[node.kind];
  const Icon = meta.icon;
  const open = expanded.has(node.id);
  const hasKids = node.children.length > 0;
  const selected = selectedId === node.id;
  const matched = matchedIds.has(node.id);


  return (
    <li className="relative pl-5">
      {/* connectors */}
      <span
        aria-hidden
        className={cn(
          "absolute left-0 top-0 w-px bg-border/60",
          last ? "h-[22px]" : "h-full",
        )}
      />
      <span aria-hidden className="absolute left-0 top-[22px] h-px w-4 bg-border/60" />

      <div className="py-1">
        <div
          className={cn(
            "flex items-start rounded-xl border bg-card/40 backdrop-blur-sm transition",
            selected
              ? "border-primary/60 bg-card/70"
              : matched
                ? "border-primary/35 bg-primary/5"
                : "border-border/50",
          )}
        >

          <button
            type="button"
            onClick={() => onSelect(node.id)}
            aria-label={`Open details for ${node.label}`}
            className="min-w-0 flex-1 text-left px-3 py-2.5 rounded-l-xl hover:bg-card/60 transition"
          >
            <div className="flex items-start gap-2">
              <span className={cn("shrink-0 grid place-items-center h-6 w-6 rounded-lg border", meta.tone)}>
                <Icon className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <p className="text-[12.5px] font-semibold leading-tight capitalize">{node.label}</p>
                  {node.badge && (
                    <span
                      className={cn(
                        "text-[8.5px] uppercase tracking-wider px-1.5 py-0.5 rounded border",
                        BADGE_TONE[node.badge] ?? "text-muted-foreground border-border/60 bg-muted/30",
                      )}
                    >
                      {node.badge}
                    </span>
                  )}
                </div>
                {node.owns && (
                  <p className="text-[11px] text-muted-foreground leading-snug mt-0.5">{node.owns}</p>
                )}
                <p className="text-[10.5px] text-muted-foreground/70 leading-snug mt-1 italic">
                  {node.derivation}
                </p>
                {hasKids && !open && (
                  <p className="text-[9.5px] uppercase tracking-wider text-muted-foreground/70 mt-1.5">
                    generates {node.children.length}
                  </p>
                )}
              </div>
            </div>
          </button>
          {hasKids && (
            <button
              type="button"
              onClick={() => onToggle(node.id)}
              aria-label={open ? `Collapse ${node.label}` : `Expand ${node.label}`}
              aria-expanded={open}
              className="shrink-0 self-stretch px-2.5 rounded-r-xl text-muted-foreground hover:text-foreground hover:bg-card/60 transition"
            >
              <ChevronRight className={cn("h-4 w-4 transition-transform", open && "rotate-90")} />
            </button>
          )}
        </div>
      </div>

      {hasKids && open && (
        <ul className="ml-2">
          {node.children.map((c, i) => (
            <TreeRow
              key={c.id}
              node={c}
              expanded={expanded}
              onToggle={onToggle}
              onSelect={onSelect}
              selectedId={selectedId}
              matchedIds={matchedIds}

              last={i === node.children.length - 1}
            />
          ))}
        </ul>
      )}
    </li>
  );
}


export function ProjectionTreeView({ hubId }: { hubId: string }) {
  const tree = useMemo(() => buildProjectionTree(hubId), [hubId]);
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const [selectedId, setSelectedId] = useState<string | null>(null);


  const toggle = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

  if (!tree) return null;

  const expandAll = () => {
    const ids: string[] = [];
    const walk = (n: ProjectionTreeNode) => {
      if (n.children.length) ids.push(n.id);
      n.children.forEach(walk);
    };
    walk(tree.root);
    setExpanded(new Set(ids));
  };

  const meta = KIND_META.core;

  return (
    <div className="space-y-3">
      <HtcCard variant="glass" className="p-4">
        <button
          type="button"
          onClick={() => setSelectedId(tree.root.id)}
          className="w-full text-left flex items-start gap-2.5 rounded-xl hover:opacity-90 transition"
        >
          <span className={cn("shrink-0 grid place-items-center h-8 w-8 rounded-xl border", meta.tone)}>
            <HubIcon hubId={hubId} className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Core</p>
            <p className="text-[13px] font-semibold leading-snug">{tree.root.label}</p>
            {tree.root.owns && (
              <p className="text-[11px] text-muted-foreground leading-snug mt-1">{tree.root.owns}</p>
            )}
          </div>
        </button>

        <div className="grid grid-cols-4 gap-2 mt-3">
          {(["domain", "registry", "system", "adjacent-hub"] as ProjectionNodeKind[]).map((k) => (
            <div key={k} className="rounded-lg border border-border/50 bg-muted/20 px-2 py-1.5">
              <p className="num text-[15px] font-semibold tabular-nums leading-none">{tree.counts[k]}</p>
              <p className="text-[8.5px] uppercase tracking-wider text-muted-foreground mt-1">
                {KIND_META[k].label}
              </p>
            </div>
          ))}
        </div>

        <div className="flex items-center gap-2 mt-3">
          <button
            type="button"
            onClick={expandAll}
            className="text-[10.5px] font-semibold rounded-lg px-2.5 py-1 border border-border/60 text-muted-foreground hover:text-foreground transition"
          >
            Expand all
          </button>
          <button
            type="button"
            onClick={() => setExpanded(new Set())}
            className="text-[10.5px] font-semibold rounded-lg px-2.5 py-1 border border-border/60 text-muted-foreground hover:text-foreground transition"
          >
            Collapse
          </button>
          <span className="text-[10px] text-muted-foreground/70 ml-auto">
            {tree.maxDepth} generations deep
          </span>
        </div>
      </HtcCard>

      <ul className="relative">
        {tree.root.children.map((c, i) => (
          <TreeRow
            key={c.id}
            node={c}
            expanded={expanded}
            onToggle={toggle}
            onSelect={setSelectedId}
            selectedId={selectedId}
            last={i === tree.root.children.length - 1}
          />
        ))}
      </ul>

      <NodeDetailPanel
        tree={tree}
        nodeId={selectedId}
        onSelect={(id) => {
          setSelectedId(id);
          setExpanded((prev) => new Set(prev).add(id));
        }}
        onClose={() => setSelectedId(null)}
      />
    </div>
  );
}
