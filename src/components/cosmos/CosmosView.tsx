import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  CosmosLayer,
  CosmosMap,
  CosmosNode,
  HealthSeverity,
  NodeHealth,
  CosmosOrbit,
} from "@/modules/cosmos";

const SEVERITY_FILL: Record<HealthSeverity, string> = {
  ok: "fill-success",
  watch: "fill-info",
  warn: "fill-warning",
  critical: "fill-destructive",
  unknown: "fill-muted-foreground",
};

const SEVERITY_STROKE: Record<HealthSeverity, string> = {
  ok: "stroke-success",
  watch: "stroke-info",
  warn: "stroke-warning",
  critical: "stroke-destructive",
  unknown: "stroke-muted-foreground",
};


const VIEW = 900;
const CENTER = VIEW / 2;
const MIN_ZOOM = 0.4;
const MAX_ZOOM = 6;

const LIGHT_OPACITY: Record<CosmosNode["luminosity"], number> = {
  bright: 1,
  lit: 0.75,
  dim: 0.5,
  dark: 0.28,
};

interface Placed {
  node: CosmosNode;
  x: number;
  y: number;
  r: number;
  ring: number;
}

/** Deterministic orbital layout for the children of the focused body. */
function place(focus: CosmosNode): Placed[] {
  const inner = focus.children.filter((c) => c.kind !== "belt");
  const belt = focus.children.filter((c) => c.kind === "belt");
  const out: Placed[] = [];

  const ringFor = (count: number, base: number) =>
    count <= 6 ? base : base + Math.min(120, (count - 6) * 8);

  const innerRing = ringFor(inner.length, focus.kind === "universe" ? 250 : 200);
  inner.forEach((node, i) => {
    const a = (i / Math.max(1, inner.length)) * Math.PI * 2 - Math.PI / 2;
    out.push({
      node,
      x: CENTER + Math.cos(a) * innerRing,
      y: CENTER + Math.sin(a) * innerRing * 0.72,
      r: 16 + node.mass * 10,
      ring: innerRing,
    });
  });

  const beltRing = innerRing + 130;
  belt.forEach((node, i) => {
    const a = (i / Math.max(1, belt.length)) * Math.PI * 2 - Math.PI / 2 + 0.18;
    out.push({
      node,
      x: CENTER + Math.cos(a) * beltRing,
      y: CENTER + Math.sin(a) * beltRing * 0.72,
      r: 6 + node.mass * 4,
      ring: beltRing,
    });
  });

  return out;
}

export interface CosmosViewProps {
  map: CosmosMap;
  path: CosmosNode[];
  onDescend: (node: CosmosNode) => void;
  onSelect: (node: CosmosNode) => void;
  selectedId?: string;
  /** Active health overlay. "none" keeps the pure luminosity projection. */
  layer?: CosmosLayer;
  /** Overlay readings keyed by body id, from computeCosmosHealth. */
  healthByNodeId?: Map<string, NodeHealth>;
  /** Orbits visible at this scale — ring paths and constellation lines. */
  orbits?: CosmosOrbit[];
  /** Clicking an orbit opens its event timeline. */
  onSelectOrbit?: (orbit: CosmosOrbit) => void;
  selectedOrbitId?: string;
}

export function CosmosView({
  map,
  path,
  onDescend,
  onSelect,
  selectedId,
  layer = "none",
  healthByNodeId,
  orbits = [],
  onSelectOrbit,
  selectedOrbitId,
}: CosmosViewProps) {

  const focus = path[path.length - 1] ?? map.universe;
  const bodies = useMemo(() => place(focus), [focus]);

  const wrapRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);

  // Reset the camera whenever we descend or ascend.
  useEffect(() => {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  }, [focus.id]);

  const zoomRef = useRef(zoom);
  const offsetRef = useRef(offset);
  zoomRef.current = zoom;
  offsetRef.current = offset;

  const applyWheel = useCallback((e: WheelEvent) => {
    const el = wrapRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const scale = rect.width / VIEW;
    const px = (e.clientX - rect.left) / scale;
    const py = (e.clientY - rect.top) / scale;
    const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 100 : 1);
    const z = zoomRef.current;
    const next = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z * Math.exp(-dy * 0.0015)));
    const k = next / z;
    const o = offsetRef.current;
    setOffset({ x: px - (px - o.x) * k, y: py - (py - o.y) * k });
    setZoom(next);
  }, []);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      applyWheel(e);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [applyWheel]);

  const startDrag = (e: React.PointerEvent) => {
    drag.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y };
    (e.target as Element).setPointerCapture?.(e.pointerId);
  };
  const moveDrag = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const el = wrapRef.current;
    if (!el) return;
    const scale = el.getBoundingClientRect().width / VIEW;
    setOffset({ x: d.ox + (e.clientX - d.x) / scale, y: d.oy + (e.clientY - d.y) / scale });
  };
  const endDrag = () => {
    drag.current = null;
  };

  const galaxyPositions = useMemo(() => {
    if (focus.kind !== "universe") return new Map<string, Placed>();
    return new Map(bodies.map((b) => [b.node.id, b]));
  }, [bodies, focus.kind]);

  return (
    <div
      ref={wrapRef}
      className="relative w-full overflow-hidden rounded-3xl border border-border bg-background touch-none select-none"
      style={{ aspectRatio: "1 / 1" }}
      onPointerDown={startDrag}
      onPointerMove={moveDrag}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
    >
      <svg viewBox={`0 0 ${VIEW} ${VIEW}`} className="w-full h-full">
        <defs>
          <radialGradient id="cosmos-core">
            <stop offset="0%" stopColor="currentColor" stopOpacity="0.9" />
            <stop offset="60%" stopColor="currentColor" stopOpacity="0.15" />
            <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
          </radialGradient>
        </defs>

        <g transform={`translate(${offset.x} ${offset.y}) scale(${zoom})`}>
          {/* orbital paths — clickable: each ring is a relationship */}
          {[...new Set(bodies.map((b) => b.ring))].map((ring) => {
            const onRing = bodies.filter((b) => b.ring === ring);
            const isBelt = onRing.every((b) => b.node.kind === "belt");
            const orbit = orbits.find((o) =>
              isBelt ? o.id.endsWith(":belt") : o.id.endsWith(":inner"),
            );
            const active = !!orbit && orbit.id === selectedOrbitId;
            return (
              <g key={ring}>
                <ellipse
                  cx={CENTER}
                  cy={CENTER}
                  rx={ring}
                  ry={ring * 0.72}
                  className={`fill-none ${active ? "stroke-primary" : "stroke-border"}`}
                  strokeWidth={active ? 2 : 0.8}
                  strokeDasharray="3 7"
                />
                {orbit && onSelectOrbit && (
                  <ellipse
                    cx={CENTER}
                    cy={CENTER}
                    rx={ring}
                    ry={ring * 0.72}
                    className="fill-none stroke-transparent cursor-pointer"
                    strokeWidth={16}
                    onPointerUp={(e) => {
                      e.stopPropagation();
                      if (drag.current) return;
                      onSelectOrbit(orbit);
                    }}
                  />
                )}
              </g>
            );
          })}

          {/* constellations — cross-domain subscriptions */}
          {focus.kind === "universe" &&
            map.constellations.map((c, i) => {
              const a = galaxyPositions.get(c.fromGalaxyId);
              const b = galaxyPositions.get(c.toGalaxyId);
              if (!a || !b) return null;
              const orbit = orbits.find(
                (o) =>
                  o.kind === "constellation" &&
                  o.id.includes(`${c.fromGalaxyId}->${c.toGalaxyId}`) &&
                  (!c.registryKind || o.id.endsWith(c.registryKind)),
              );
              const active = !!orbit && orbit.id === selectedOrbitId;
              return (
                <g key={`${c.fromGalaxyId}-${c.toGalaxyId}-${i}`}>
                  <line
                    x1={a.x}
                    y1={a.y}
                    x2={b.x}
                    y2={b.y}
                    className="stroke-primary"
                    strokeOpacity={active ? 0.8 : 0.16}
                    strokeWidth={active ? 2.4 : 0.9}
                  />
                  {orbit && onSelectOrbit && (
                    <line
                      x1={a.x}
                      y1={a.y}
                      x2={b.x}
                      y2={b.y}
                      className="stroke-transparent cursor-pointer"
                      strokeWidth={12}
                      onPointerUp={(e) => {
                        e.stopPropagation();
                        if (drag.current) return;
                        onSelectOrbit(orbit);
                      }}
                    />
                  )}
                </g>
              );
            })}

          {/* the focused body itself */}
          <g className="text-primary">
            <circle cx={CENTER} cy={CENTER} r={150} fill="url(#cosmos-core)" />
          </g>
          <circle cx={CENTER} cy={CENTER} r={26} className="fill-primary" />
          <text
            x={CENTER}
            y={CENTER + 58}
            textAnchor="middle"
            className="fill-foreground text-[15px] font-semibold"
          >
            {focus.label}
          </text>
          <text
            x={CENTER}
            y={CENTER + 78}
            textAnchor="middle"
            className="fill-muted-foreground text-[11px]"
          >
            {focus.blurb}
          </text>

          {/* orbiting bodies */}
          {bodies.map((b) => {
            const selected = b.node.id === selectedId;
            const hasChildren = b.node.children.length > 0;
            const health = layer === "none" ? undefined : healthByNodeId?.get(b.node.id);
            const tone = health ? SEVERITY_FILL[health.severity] : "fill-primary";
            const stroke = health ? SEVERITY_STROKE[health.severity] : "stroke-primary";
            const halo = health ? 6 + health.intensity * 22 : 0;
            return (
              <g
                key={b.node.id}
                opacity={layer === "none" ? LIGHT_OPACITY[b.node.luminosity] : 1}
                className="cursor-pointer"
                onPointerUp={(e) => {
                  e.stopPropagation();
                  if (drag.current) return;
                  onSelect(b.node);
                }}
                onDoubleClick={() => hasChildren && onDescend(b.node)}
              >
                {/* overlay halo — intensity of the active layer */}
                {health && halo > 0 && (
                  <circle
                    cx={b.x}
                    cy={b.y}
                    r={b.r + halo}
                    className={`fill-none ${stroke}`}
                    strokeOpacity={0.18 + health.intensity * 0.35}
                    strokeWidth={halo * 0.55}
                  />
                )}
                {selected && (
                  <circle
                    cx={b.x}
                    cy={b.y}
                    r={b.r + 10}
                    className="fill-none stroke-primary"
                    strokeWidth={1.5}
                  />
                )}
                {b.node.luminosity === "dark" && layer === "none" ? (
                  <circle
                    cx={b.x}
                    cy={b.y}
                    r={b.r}
                    className="fill-none stroke-muted-foreground"
                    strokeDasharray="2 3"
                    strokeWidth={1}
                  />
                ) : (
                  <circle cx={b.x} cy={b.y} r={b.r} className={tone} />
                )}

                {/* moons */}
                {b.node.children
                  .filter((c) => c.kind === "moon")
                  .slice(0, 8)
                  .map((moon, i, arr) => {
                    const a = (i / arr.length) * Math.PI * 2;
                    const mr = b.r + 14;
                    const mh = layer === "none" ? undefined : healthByNodeId?.get(moon.id);
                    return (
                      <circle
                        key={moon.id}
                        cx={b.x + Math.cos(a) * mr}
                        cy={b.y + Math.sin(a) * mr * 0.8}
                        r={mh ? 3.4 : 2.6}
                        className={mh ? SEVERITY_FILL[mh.severity] : "fill-foreground"}
                        opacity={layer === "none" ? LIGHT_OPACITY[moon.luminosity] : 1}
                      />
                    );
                  })}

                {health && (
                  <text
                    x={b.x}
                    y={b.y + b.r + 38}
                    textAnchor="middle"
                    className="fill-muted-foreground text-[9px]"
                  >
                    {health.label}
                  </text>
                )}


                <text
                  x={b.x}
                  y={b.y + b.r + 26}
                  textAnchor="middle"
                  className="fill-foreground text-[11px] font-medium"
                >
                  {b.node.label}
                </text>
              </g>
            );
          })}
        </g>
      </svg>

      <p className="pointer-events-none absolute bottom-3 left-0 right-0 text-center text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
        drag to pan · scroll to zoom · tap a body to inspect · tap an orbit for its timeline · double-tap to descend
      </p>
    </div>
  );
}
