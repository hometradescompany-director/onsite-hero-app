// Atlas — trace graph view.
// Renders a node's derivation spine and its relationships as one clickable
// graph. Every traceable point jumps the panel to that source node, so a
// relationship can be followed to its origin without leaving the sheet.
import { useMemo, useState } from "react";
import { Boxes, Database, CircuitBoard, HelpCircle, Sparkles, Atom } from "lucide-react";

import { cn } from "@/lib/utils";
import { buildTraceGraph } from "@/atlas/trace-graph";
import type { TraceGraphNode } from "@/atlas/trace-graph";
import type { ProjectionTree, ProjectionNodeKind } from "@/atlas/projection-tree";

const ICONS: Record<ProjectionNodeKind, typeof Boxes> = {
  core: Atom,
  domain: Boxes,
  registry: Database,
  system: CircuitBoard,
  frontier: HelpCircle,
  "adjacent-hub": Sparkles,
};

const STROKE: Record<ProjectionNodeKind, string> = {
  core: "hsl(var(--primary))",
  domain: "rgb(56 189 248)",
  registry: "rgb(52 211 153)",
  system: "rgb(129 140 248)",
  frontier: "hsl(var(--muted-foreground))",
  "adjacent-hub": "rgb(251 191 36)",
};

export function TraceGraphView({
  tree,
  nodeId,
  onSelect,
}: {
  tree: ProjectionTree;
  nodeId: string;
  onSelect: (id: string) => void;
}) {
  const graph = useMemo(() => buildTraceGraph(tree, nodeId), [tree, nodeId]);
  const [hovered, setHovered] = useState<TraceGraphNode | null>(null);

  if (!graph) return null;

  const byKey = new Map(graph.nodes.map((n) => [n.key, n]));
  const active = hovered ?? byKey.get(graph.focusKey) ?? null;

  return (
    <div className="rounded-xl border border-border/50 bg-muted/20 px-3 py-2.5">
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <p className="text-[9.5px] uppercase tracking-[0.18em] text-muted-foreground">Trace graph</p>
        <p className="text-[9.5px] text-muted-foreground/80">
          {graph.ancestorCount} ancestors · {graph.relationCount} relationships
        </p>
      </div>

      <div className="relative rounded-lg border border-border/40 bg-background/40 overflow-hidden">
        <svg
          viewBox={`0 0 ${graph.width} ${graph.height}`}
          className="w-full h-auto"
          role="img"
          aria-label="Trace graph of this node's derivation and relationships"
        >
          {graph.edges.map((e, i) => {
            const from = byKey.get(e.from);
            const to = byKey.get(e.to);
            if (!from || !to) return null;
            const mid = (from.x + to.x) / 2;
            const highlighted =
              active && (active.key === e.from || active.key === e.to);
            return (
              <path
                key={`${e.from}-${e.to}-${i}`}
                d={`M ${from.x} ${from.y} C ${mid} ${from.y}, ${mid} ${to.y}, ${to.x} ${to.y}`}
                fill="none"
                stroke={highlighted ? "hsl(var(--primary))" : "hsl(var(--border))"}
                strokeWidth={highlighted ? 1.4 : 0.9}
                strokeOpacity={highlighted ? 0.9 : 0.55}
                strokeDasharray={e.role === "relation" ? "3 3" : undefined}
              />
            );
          })}

          {graph.nodes.map((n) => {
            const Icon = ICONS[n.kind];
            const clickable = Boolean(n.nodeId) && n.role !== "focus";
            const r = n.role === "focus" ? 15 : 10;
            const stroke = STROKE[n.kind];
            const dim = active && active.key !== n.key && n.role === "relation";
            return (
              <g
                key={n.key}
                transform={`translate(${n.x} ${n.y})`}
                onMouseEnter={() => setHovered(n)}
                onMouseLeave={() => setHovered(null)}
                onClick={() => clickable && n.nodeId && onSelect(n.nodeId)}
                onKeyDown={(ev) => {
                  if (clickable && n.nodeId && (ev.key === "Enter" || ev.key === " ")) {
                    ev.preventDefault();
                    onSelect(n.nodeId);
                  }
                }}
                tabIndex={clickable ? 0 : -1}
                role={clickable ? "button" : undefined}
                aria-label={clickable ? `Open ${n.label}` : n.label}
                className={cn(
                  "outline-none",
                  clickable ? "cursor-pointer" : "cursor-default",
                  dim && "opacity-55",
                )}
              >
                <circle
                  r={r}
                  fill="hsl(var(--card))"
                  fillOpacity={0.9}
                  stroke={stroke}
                  strokeWidth={n.role === "focus" ? 2 : 1.2}
                  strokeOpacity={0.85}
                />
                {n.role === "focus" && (
                  <circle r={r + 5} fill="none" stroke={stroke} strokeOpacity={0.25} strokeWidth={1} />
                )}
                <Icon x={-6} y={-6} width={12} height={12} color={stroke} />
                <text
                  x={0}
                  y={r + 10}
                  textAnchor="middle"
                  className="fill-muted-foreground"
                  style={{ fontSize: 7.5, textTransform: "capitalize" }}
                >
                  {n.label.length > 16 ? `${n.label.slice(0, 15)}…` : n.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {active && (
        <div className="mt-2 rounded-lg border border-border/50 bg-card/40 px-2.5 py-1.5">
          <p className="text-[10px] font-semibold capitalize leading-tight">
            {active.label}
            {active.group ? (
              <span className="ml-1.5 text-[9px] uppercase tracking-[0.14em] text-muted-foreground">
                {active.group}
              </span>
            ) : null}
          </p>
          <p className="text-[10.5px] text-muted-foreground leading-snug mt-0.5">{active.detail}</p>
        </div>
      )}
      <p className="mt-1.5 text-[9.5px] text-muted-foreground/70">
        Tap any node to open its detail panel. Dashed edges are relationships; solid edges are the derivation spine.
      </p>
    </div>
  );
}
