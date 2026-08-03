// Relationship graph — identities as nodes, evidenced relationships as edges.
// Layout is deterministic (radial) so the same mission always renders the same
// shape; edge opacity carries relationship strength (uncertainty).
import { useMemo } from "react";
import { BAND_STROKE, bandOf } from "./shared";

export interface GraphIdentity { id: string; label: string; aliases: string[] }
export interface GraphEdge {
  id: string;
  from_id: string;
  to_id: string;
  relation: string;
  strength: number | null;
}

const W = 720;
const H = 460;

export function GraphView({
  identities,
  relationships,
  evidenceCount,
  selectedId,
  onSelect,
}: {
  identities: GraphIdentity[];
  relationships: GraphEdge[];
  evidenceCount: Map<string, number>;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
}) {
  const positions = useMemo(() => {
    const map = new Map<string, { x: number; y: number }>();
    const n = identities.length;
    const cx = W / 2;
    const cy = H / 2;
    const r = Math.min(W, H) / 2 - 70;
    identities.forEach((identity, i) => {
      if (n === 1) { map.set(identity.id, { x: cx, y: cy }); return; }
      const angle = (i / n) * Math.PI * 2 - Math.PI / 2;
      map.set(identity.id, { x: cx + Math.cos(angle) * r, y: cy + Math.sin(angle) * r });
    });
    return map;
  }, [identities]);

  const degree = useMemo(() => {
    const d = new Map<string, number>();
    for (const e of relationships) {
      d.set(e.from_id, (d.get(e.from_id) ?? 0) + 1);
      d.set(e.to_id, (d.get(e.to_id) ?? 0) + 1);
    }
    return d;
  }, [relationships]);

  if (identities.length === 0) {
    return <p className="text-xs text-muted-foreground">No identities reconciled yet — the graph appears once entities exist.</p>;
  }

  const neighbours = selectedId
    ? new Set(
        relationships
          .filter((e) => e.from_id === selectedId || e.to_id === selectedId)
          .flatMap((e) => [e.from_id, e.to_id]),
      )
    : null;

  return (
    <div className="space-y-3">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full rounded-2xl border border-border bg-background/40">
        <defs>
          <marker id="research-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
            <path d="M 0 0 L 10 5 L 0 10 z" fill="currentColor" className="text-muted-foreground" />
          </marker>
        </defs>

        {relationships.map((e) => {
          const a = positions.get(e.from_id);
          const b = positions.get(e.to_id);
          if (!a || !b) return null;
          const strength = Number(e.strength ?? 0.5);
          const dimmed = selectedId ? !(e.from_id === selectedId || e.to_id === selectedId) : false;
          return (
            <g key={e.id} opacity={dimmed ? 0.15 : 1}>
              <line
                x1={a.x} y1={a.y} x2={b.x} y2={b.y}
                stroke={BAND_STROKE[bandOf(strength)]}
                strokeWidth={1 + strength * 2.5}
                strokeOpacity={0.35 + strength * 0.45}
                markerEnd="url(#research-arrow)"
              />
              <text
                x={(a.x + b.x) / 2} y={(a.y + b.y) / 2 - 4}
                textAnchor="middle" className="fill-muted-foreground"
                style={{ fontSize: 9, letterSpacing: "0.08em" }}
              >
                {e.relation}
              </text>
            </g>
          );
        })}

        {identities.map((identity) => {
          const p = positions.get(identity.id);
          if (!p) return null;
          const active = selectedId === identity.id;
          const dimmed = selectedId ? !(active || neighbours?.has(identity.id)) : false;
          const evidence = evidenceCount.get(identity.id) ?? 0;
          const radius = 16 + Math.min(degree.get(identity.id) ?? 0, 6) * 2;
          return (
            <g
              key={identity.id}
              opacity={dimmed ? 0.25 : 1}
              className="cursor-pointer"
              onClick={() => onSelect(active ? null : identity.id)}
            >
              <circle
                cx={p.x} cy={p.y} r={radius}
                className={active ? "fill-primary/25 stroke-primary" : "fill-card stroke-border"}
                strokeWidth={active ? 2 : 1}
              />
              <text x={p.x} y={p.y + 3} textAnchor="middle" className="fill-foreground" style={{ fontSize: 10, fontWeight: 600 }}>
                {evidence || (degree.get(identity.id) ?? 0)}
              </text>
              <text x={p.x} y={p.y + radius + 13} textAnchor="middle" className="fill-muted-foreground" style={{ fontSize: 10 }}>
                {identity.label.length > 22 ? `${identity.label.slice(0, 21)}…` : identity.label}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="flex flex-wrap items-center gap-3 text-[10px] text-muted-foreground">
        <span>Edge weight and colour show relationship strength.</span>
        <span className="inline-flex items-center gap-1"><i className="h-2 w-4 rounded-full" style={{ background: BAND_STROKE.high }} /> strong</span>
        <span className="inline-flex items-center gap-1"><i className="h-2 w-4 rounded-full" style={{ background: BAND_STROKE.moderate }} /> moderate</span>
        <span className="inline-flex items-center gap-1"><i className="h-2 w-4 rounded-full" style={{ background: BAND_STROKE.low }} /> weak</span>
      </div>

      {selectedId && (
        <div className="rounded-xl border border-border bg-background/50 p-3 text-xs">
          <p className="font-semibold">
            {identities.find((i) => i.id === selectedId)?.label ?? "Identity"}
          </p>
          <ul className="mt-1.5 space-y-1 text-muted-foreground">
            {relationships
              .filter((e) => e.from_id === selectedId || e.to_id === selectedId)
              .map((e) => {
                const other = e.from_id === selectedId ? e.to_id : e.from_id;
                const label = identities.find((i) => i.id === other)?.label ?? "unknown";
                return (
                  <li key={e.id}>
                    {e.from_id === selectedId ? "→" : "←"} {e.relation} · {label} · strength {Math.round(Number(e.strength ?? 0.5) * 100)}%
                  </li>
                );
              })}
            {relationships.every((e) => e.from_id !== selectedId && e.to_id !== selectedId) && (
              <li>No evidenced relationships yet.</li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
