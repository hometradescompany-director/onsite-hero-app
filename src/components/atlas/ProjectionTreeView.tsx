// Atlas — Projection Tree view.
// One Core, recursively generating domains, registries, systems and adjacent
// hubs. Every row states the derivation that produced it.
import { useEffect, useMemo, useRef, useState } from "react";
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


// Expand/collapse is navigation memory, not reality: persisted per hub so the
// lens survives refresh and tab switching. Read after hydration only.
const EXPAND_STORAGE_PREFIX = "atlas.projection-tree.expanded.";

function readExpanded(hubId: string): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.localStorage.getItem(EXPAND_STORAGE_PREFIX + hubId);
    const parsed = raw ? JSON.parse(raw) : null;
    return Array.isArray(parsed) ? new Set(parsed.filter((v) => typeof v === "string")) : new Set();
  } catch {
    return new Set();
  }
}

/** Ancestor ids of a node, so a shared link opens with its lineage revealed. */
function lineageOf(root: ProjectionTreeNode, nodeId: string): string[] {
  const path: string[] = [];
  const walk = (n: ProjectionTreeNode, trail: string[]): boolean => {
    if (n.id === nodeId) {
      path.push(...trail);
      return true;
    }
    return n.children.some((c) => walk(c, [...trail, n.id]));
  };
  walk(root, []);
  return path;
}

export function ProjectionTreeView({
  hubId,
  focusNodeId,
}: {
  hubId: string;
  focusNodeId?: string | null;
}) {
  const tree = useMemo(() => buildProjectionTree(hubId), [hubId]);
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [kinds, setKinds] = useState<ProjectionNodeKind[]>([]);
  const [badges, setBadges] = useState<string[]>([]);

  // Hydrate this hub's remembered expansion, then persist every change.
  const hydratedHub = useRef<string | null>(null);
  useEffect(() => {
    hydratedHub.current = null;
    const restored = readExpanded(hubId);
    const focus = focusNodeId ?? null;
    if (focus) (tree ? lineageOf(tree.root, focus) : []).forEach((id) => restored.add(id));
    setExpanded(restored);
    setSelectedId(focus);
    hydratedHub.current = hubId;
  }, [hubId, focusNodeId, tree]);


  useEffect(() => {
    if (hydratedHub.current !== hubId) return;
    try {
      window.localStorage.setItem(
        EXPAND_STORAGE_PREFIX + hubId,
        JSON.stringify([...expanded]),
      );
    } catch {
      /* storage unavailable — expansion stays in-memory */
    }
  }, [hubId, expanded]);


  const badgeOptions = useMemo(() => (tree ? badgesInTree(tree) : []), [tree]);
  const view = useMemo(
    () => (tree ? filterProjectionTree(tree, { query, kinds, badges }) : undefined),
    [tree, query, kinds, badges],
  );

  const toggle = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

  if (!tree || !view) return null;

  const expandAll = () => {
    const ids: string[] = [];
    const walk = (n: ProjectionTreeNode) => {
      if (n.children.length) ids.push(n.id);
      n.children.forEach(walk);
    };
    walk(tree.root);
    setExpanded(new Set(ids));
  };

  const toggleKind = (k: ProjectionNodeKind) =>
    setKinds((prev) => (prev.includes(k) ? prev.filter((x) => x !== k) : [...prev, k]));
  const toggleBadge = (b: string) =>
    setBadges((prev) => (prev.includes(b) ? prev.filter((x) => x !== b) : [...prev, b]));
  const clearFilters = () => {
    setQuery("");
    setKinds([]);
    setBadges([]);
  };

  const filtering = !view.unfiltered;
  // While filtering, lineage is auto-opened so every match stays reachable.
  const effectiveExpanded = filtering
    ? new Set([...expanded, ...view.ancestorIds])
    : expanded;
  const matchCount = view.matchedIds.size;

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
              <p className="num text-[15px] font-semibold tabular-nums leading-none">
                {view.counts[k]}
                {filtering && (
                  <span className="text-[10px] text-muted-foreground/70 font-normal">/{tree.counts[k]}</span>
                )}
              </p>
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

      {/* Search & filters — narrowing attention, never the generation itself. */}
      <HtcCard variant="glass" className="p-3 space-y-2.5">
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search domains, registries, systems, adjacent hubs…"
            aria-label="Search the projection tree"
            className="w-full rounded-xl border border-border/60 bg-muted/20 pl-8 pr-8 py-2 text-[12px] placeholder:text-muted-foreground/60 outline-none focus:border-primary/50 transition"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(KIND_META) as ProjectionNodeKind[])
            .filter((k) => k !== "core")
            .map((k) => {
              const on = kinds.includes(k);
              return (
                <button
                  key={k}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggleKind(k)}
                  className={cn(
                    "text-[10px] font-semibold uppercase tracking-wider rounded-lg px-2 py-1 border transition",
                    on ? KIND_META[k].tone : "text-muted-foreground border-border/60 bg-muted/20 hover:text-foreground",
                  )}
                >
                  {KIND_META[k].label}
                </button>
              );
            })}
        </div>

        {badgeOptions.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {badgeOptions.map((b) => {
              const on = badges.includes(b);
              return (
                <button
                  key={b}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggleBadge(b)}
                  className={cn(
                    "text-[9.5px] uppercase tracking-wider rounded px-1.5 py-0.5 border transition",
                    on
                      ? BADGE_TONE[b] ?? "text-primary border-primary/40 bg-primary/10"
                      : "text-muted-foreground/70 border-border/50 bg-muted/10 hover:text-foreground",
                  )}
                >
                  {b}
                </button>
              );
            })}
          </div>
        )}

        {filtering && (
          <div className="flex items-center gap-2">
            <span className="text-[10.5px] text-muted-foreground">
              {matchCount} match{matchCount === 1 ? "" : "es"} · lineage kept
            </span>
            <button
              type="button"
              onClick={clearFilters}
              className="ml-auto text-[10.5px] font-semibold rounded-lg px-2.5 py-1 border border-border/60 text-muted-foreground hover:text-foreground transition"
            >
              Clear filters
            </button>
          </div>
        )}
      </HtcCard>

      {filtering && view.root.children.length === 0 ? (
        <HtcCard variant="glass" className="p-6 text-center">
          <p className="text-[12px] font-semibold">Nothing generated matches</p>
          <p className="text-[11px] text-muted-foreground mt-1">
            The Core still generated its structure — this filter simply isn't looking at it.
          </p>
        </HtcCard>
      ) : (
        <ul className="relative">
          {view.root.children.map((c, i) => (
            <TreeRow
              key={c.id}
              node={c}
              expanded={effectiveExpanded}
              onToggle={toggle}
              onSelect={setSelectedId}
              selectedId={selectedId}
              matchedIds={view.matchedIds}
              last={i === view.root.children.length - 1}
            />
          ))}
        </ul>
      )}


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
