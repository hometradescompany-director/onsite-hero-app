// Software Hub — topology view.
//
// Deterministic layered layout (no physics, no randomness) so the same
// ecosystem always draws the same map. Edges are only drawn for declared
// relationships; inferred edges are dashed, mocked edges are dotted.
import { useMemo, useState } from "react";
import { cn } from "@/lib/utils";
import { HtcCard } from "@/components/htc";
import { Chip } from "./primitives";
import {
  AGENTS,
  ALL_NODES,
  DEPENDENCIES,
  ENVIRONMENTS,
  RELATIONS,
  nodeLabel,
} from "@/modules/software/registry";
import type { SoftwareRelation } from "@/modules/software/types";

type Point = { id: string; x: number; y: number; layer: string; label: string; tone: string };

const LAYERS: { key: string; label: string; tone: string; ids: () => string[] }[] = [
  { key: "product", label: "Products", tone: "text-primary", ids: () => ALL_NODES.filter((n) => n.kind === "product").map((n) => n.id) },
  { key: "repository", label: "Repositories", tone: "text-sky-400", ids: () => ALL_NODES.filter((n) => n.kind === "repository").map((n) => n.id) },
  { key: "module", label: "Modules", tone: "text-emerald-400", ids: () => ALL_NODES.filter((n) => n.kind === "module").map((n) => n.id) },
  { key: "environment", label: "Environments", tone: "text-amber-400", ids: () => ENVIRONMENTS.map((e) => e.id) },
  { key: "dependency", label: "Dependencies", tone: "text-fuchsia-400", ids: () => DEPENDENCIES.map((d) => d.id) },
  { key: "agent", label: "Agents", tone: "text-rose-400", ids: () => AGENTS.map((a) => a.id) },
];

const W = 720;
const ROW = 96;

export function SoftwareMap() {
  const [hidden, setHidden] = useState<string[]>([]);
  const [selected, setSelected] = useState<string | null>(null);

  const visibleLayers = LAYERS.filter((l) => !hidden.includes(l.key));

  const points = useMemo<Point[]>(() => {
    const out: Point[] = [];
    visibleLayers.forEach((layer, li) => {
      const ids = layer.ids();
      ids.forEach((id, i) => {
        const step = W / (ids.length + 1);
        out.push({
          id,
          x: step * (i + 1),
          y: 56 + li * ROW,
          layer: layer.key,
          label: nodeLabel(id),
          tone: layer.tone,
        });
      });
    });
    return out;
  }, [visibleLayers]);

  const byId = useMemo(() => new Map(points.map((p) => [p.id, p])), [points]);

  const edges = useMemo(
    () => RELATIONS.filter((r) => byId.has(r.from) && byId.has(r.to)),
    [byId],
  );

  const focusEdges = selected
    ? edges.filter((e) => e.from === selected || e.to === selected)
    : [];

  const height = 56 + Math.max(1, visibleLayers.length) * ROW;

  const dash = (r: SoftwareRelation) =>
    r.confidence === "inferred" ? "6 5" : r.confidence === "mocked" ? "2 5" : undefined;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5">
        {LAYERS.map((l) => {
          const on = !hidden.includes(l.key);
          return (
            <button
              key={l.key}
              onClick={() =>
                setHidden((h) => (on ? [...h, l.key] : h.filter((x) => x !== l.key)))
              }
              className={cn(
                "text-[10.5px] font-semibold rounded-lg px-2.5 py-1.5 border transition",
                on
                  ? "border-primary/40 bg-primary/10 text-primary"
                  : "border-border/60 text-muted-foreground hover:text-foreground",
              )}
            >
              {l.label}
            </button>
          );
        })}
      </div>

      <HtcCard variant="glass" className="p-2 overflow-x-auto">
        <svg viewBox={`0 0 ${W} ${height}`} className="w-full min-w-[640px]" role="img" aria-label="Software topology">
          {visibleLayers.map((l, li) => (
            <text
              key={l.key}
              x={8}
              y={56 + li * ROW - 26}
              className="fill-current text-muted-foreground"
              fontSize="9"
              letterSpacing="2"
            >
              {l.label.toUpperCase()}
            </text>
          ))}

          {edges.map((e, i) => {
            const a = byId.get(e.from)!;
            const b = byId.get(e.to)!;
            const dim = selected && e.from !== selected && e.to !== selected;
            return (
              <path
                key={i}
                d={`M ${a.x} ${a.y} C ${a.x} ${(a.y + b.y) / 2}, ${b.x} ${(a.y + b.y) / 2}, ${b.x} ${b.y}`}
                fill="none"
                stroke="currentColor"
                strokeWidth={dim ? 0.6 : 1}
                strokeDasharray={dash(e)}
                className={cn("text-muted-foreground", dim ? "opacity-15" : "opacity-45")}
              />
            );
          })}

          {points.map((p) => {
            const active = selected === p.id;
            return (
              <g
                key={p.id}
                onClick={() => setSelected(active ? null : p.id)}
                className="cursor-pointer"
              >
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={active ? 9 : 6}
                  className={cn(p.tone, "fill-current")}
                  opacity={selected && !active ? 0.35 : 0.9}
                />
                {active && (
                  <circle cx={p.x} cy={p.y} r={15} className={cn(p.tone, "fill-current")} opacity={0.15} />
                )}
                <text
                  x={p.x}
                  y={p.y + 21}
                  textAnchor="middle"
                  fontSize="8.5"
                  className="fill-current text-muted-foreground"
                  opacity={selected && !active ? 0.35 : 1}
                >
                  {p.label.length > 22 ? `${p.label.slice(0, 21)}…` : p.label}
                </text>
              </g>
            );
          })}
        </svg>
      </HtcCard>

      {selected ? (
        <HtcCard variant="quiet" className="p-3.5">
          <p className="text-[13px] font-semibold">{nodeLabel(selected)}</p>
          <p className="text-[10px] font-mono text-muted-foreground">{selected}</p>
          {focusEdges.length ? (
            <ul className="mt-2 space-y-1.5">
              {focusEdges.map((e, i) => (
                <li key={i} className="text-[11.5px] text-muted-foreground flex flex-wrap items-center gap-1.5">
                  <span className="text-foreground/80">{nodeLabel(e.from)}</span>
                  <Chip>{e.kind}</Chip>
                  <span className="text-foreground/80">{nodeLabel(e.to)}</span>
                  <Chip>{e.confidence}</Chip>
                  {e.note && <span className="italic w-full">{e.note}</span>}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-[11.5px] text-amber-400/90">
              No declared relationships. This is unknown, not empty — nothing has been asserted about
              how this object connects.
            </p>
          )}
        </HtcCard>
      ) : (
        <p className="px-1 text-[11px] text-muted-foreground">
          Tap a node to inspect declared relationships. Dashed edges are inferred, dotted edges are
          mocked. Absent edges mean unknown, never "no relationship".
        </p>
      )}
    </div>
  );
}
