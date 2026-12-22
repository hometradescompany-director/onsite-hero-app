import { CosmicSubstrate } from './CosmicSubstrate';
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CosmosBackdrop } from "@/components/cosmos/CosmosBackdrop";
import {
  layoutSceneBodies,
  projectSceneWindow,
  worldBoundsForCamera,
  type CosmosLayer,
  type CosmosMap,
  type CosmosNode,
  type CosmosOrbit,
  type CosmosPlacedBody,
  type HealthSeverity,
  type NodeHealth,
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

export interface CosmosViewProps {
  map: CosmosMap;
  immersive?: boolean;
  active?: boolean;
  path: CosmosNode[];
  /** Descent is an explicit inspector action, not a hidden gesture. */
  onDescend?: (node: CosmosNode) => void;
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
  immersive = false,
  active = true,
  path,
  onSelect,
  selectedId,
  layer = "none",
  healthByNodeId,
  orbits = [],
  onSelectOrbit,
  selectedOrbitId,
}: CosmosViewProps) {

  const focus = path[path.length - 1] ?? map.universe;
  const candidates = useMemo(() => layoutSceneBodies(focus), [focus]);

  const wrapRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [box, setBox] = useState({ w: 0, h: 0 });

  /** Live pointers on the surface — one pans, two pinch. */
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const pinch = useRef<{ dist: number } | null>(null);
  /** True once the gesture travelled far enough to be a pan, not a tap. */
  const moved = useRef(false);

  // Track the real box so the viewBox can match its aspect ratio: a square
  // viewBox inside a tall phone card leaves the system floating in emptiness.
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const read = () => {
      const r = el.getBoundingClientRect();
      setBox({ w: r.width, h: r.height });
    };
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const view = useMemo(() => {
    const w = box.w || VIEW;
    const h = box.h || VIEW;
    const ratio = w / h;
    const vbW = VIEW * Math.max(1, ratio);
    const vbH = VIEW * Math.max(1, 1 / ratio);
    return { vbW, vbH, minX: CENTER - vbW / 2, minY: CENTER - vbH / 2, pxPerUnit: Math.min(w, h) / VIEW };
  }, [box]);

  /** Base scale that makes the focused scene fill the available box. */
  const fit = useMemo(() => {
    const extent = candidates.reduce((acc, b) => {
      const dx = Math.abs(b.x - CENTER) + b.r + 46;
      const dy = Math.abs(b.y - CENTER) + b.r + 46;
      return Math.max(acc, dx, dy);
    }, 200);
    return Math.max(0.6, Math.min(2.6, Math.min(view.vbW, view.vbH) / 2 / extent));
  }, [candidates, view]);

  // Reset the camera whenever we descend or ascend.
  useEffect(() => {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  }, [focus.id]);

  const zoomRef = useRef(zoom);
  const offsetRef = useRef(offset);
  const fitRef = useRef(fit);
  const viewRef = useRef(view);
  zoomRef.current = zoom;
  offsetRef.current = offset;
  fitRef.current = fit;
  viewRef.current = view;

  /** Client point → view units on the untransformed surface. */
  const toUnits = useCallback((clientX: number, clientY: number) => {
    const el = wrapRef.current;
    const v = viewRef.current;
    if (!el) return { x: CENTER, y: CENTER };
    const rect = el.getBoundingClientRect();
    return {
      x: v.minX + (clientX - rect.left) / v.pxPerUnit,
      y: v.minY + (clientY - rect.top) / v.pxPerUnit,
    };
  }, []);

  /** Zoom by `factor`, keeping the client point under the gesture fixed. */
  const zoomAround = useCallback(
    (factor: number, clientX: number, clientY: number) => {
      const z = zoomRef.current;
      const next = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z * factor));
      if (next === z) return;
      const r = next / z;
      const u = toUnits(clientX, clientY);
      const o = offsetRef.current;
      const ax = u.x - CENTER;
      const ay = u.y - CENTER;
      setOffset({ x: ax - r * (ax - o.x), y: ay - r * (ay - o.y) });
      setZoom(next);
    },
    [toUnits],
  );

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 100 : 1);
      zoomAround(Math.exp(-dy * 0.0015), e.clientX, e.clientY);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoomAround]);

  const centroid = () => {
    const pts = [...pointers.current.values()];
    const x = pts.reduce((s, p) => s + p.x, 0) / pts.length;
    const y = pts.reduce((s, p) => s + p.y, 0) / pts.length;
    const dist =
      pts.length > 1 ? Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) : 0;
    return { x, y, dist };
  };

  const onPointerDown = (e: React.PointerEvent) => {
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 1) {
      moved.current = false;
      drag.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y };
      pinch.current = null;
    } else if (pointers.current.size === 2) {
      drag.current = null;
      pinch.current = { dist: centroid().dist };
      moved.current = true;
    }
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointers.current.size >= 2 && pinch.current) {
      const c = centroid();
      if (c.dist > 0 && pinch.current.dist > 0) {
        zoomAround(c.dist / pinch.current.dist, c.x, c.y);
      }
      pinch.current = { dist: c.dist };
      return;
    }

    const d = drag.current;
    if (!d) return;
    if (e.pointerType === "mouse" && e.buttons === 0) {
      endGesture(e);
      return;
    }
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) moved.current = true;
    const px = viewRef.current.pxPerUnit || 1;
    setOffset({ x: d.ox + dx / px, y: d.oy + dy / px });
  };

  const endGesture = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size === 0) {
      drag.current = null;
      pinch.current = null;
    } else if (pointers.current.size === 1) {
      pinch.current = null;
      const [p] = [...pointers.current.values()];
      drag.current = { x: p.x, y: p.y, ox: offsetRef.current.x, oy: offsetRef.current.y };
    }
  };

  /** A tap only counts when the gesture never became a pan or pinch. */
  const isTap = () => !moved.current;

  const k = zoom * fit;

  const scene = useMemo(() => {
    const bounds = worldBoundsForCamera({
      viewMinX: view.minX,
      viewMinY: view.minY,
      viewWidth: view.vbW,
      viewHeight: view.vbH,
      offsetX: offset.x,
      offsetY: offset.y,
      scale: k,
    });
    return projectSceneWindow(focus, {
      bounds,
      scale: k,
      selectedId,
      overscan: 90 / Math.max(0.4, k),
      maxBodies: box.w > 0 && box.w < 640 ? 72 : 128,
    });
  }, [focus, view, offset.x, offset.y, k, selectedId, box.w]);

  const bodies = scene.bodies;

  const galaxyPositions = useMemo(() => {
    if (focus.kind !== "universe") return new Map<string, CosmosPlacedBody>();
    return new Map(bodies.map((b) => [b.node.id, b]));
  }, [bodies, focus.kind]);

  return (
    <div
      data-cosmos-viewport
      style={immersive ? { height: "100%", minHeight: 0, aspectRatio: "auto" } : undefined}
      ref={wrapRef}
      className="relative w-full overflow-hidden rounded-3xl border border-border/70 bg-black touch-none select-none h-[78dvh] min-h-[380px] shadow-[inset_0_0_90px_rgba(0,0,0,0.9),0_0_40px_rgba(0,0,0,0.35)] md:h-auto md:min-h-0 md:aspect-square"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endGesture}
      onPointerCancel={endGesture}
      onPointerLeave={endGesture}
    >
      <CosmicSubstrate active={active} bodyCount={bodies.length + 1} />
      <svg
        viewBox={`${view.minX} ${view.minY} ${view.vbW} ${view.vbH}`}
        className="relative w-full h-full"
      >
        <CosmosBackdrop />
        <defs>
          <radialGradient id="cosmos-core">
            <stop offset="0%" stopColor="currentColor" stopOpacity="0.9" />
            <stop offset="60%" stopColor="currentColor" stopOpacity="0.15" />
            <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
          </radialGradient>
        </defs>

        <g
          transform={`translate(${offset.x} ${offset.y}) translate(${CENTER} ${CENTER}) scale(${k}) translate(${-CENTER} ${-CENTER})`}
        >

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
                      if (!isTap()) return;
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
                        if (!isTap()) return;
                        onSelectOrbit(orbit);
                      }}
                    />
                  )}
                </g>
              );
            })}

          {/* the focused body itself */}
          <g className="text-primary" filter="url(#cosmos-core-glow)">
            <circle cx={CENTER} cy={CENTER} r={150} fill="url(#cosmos-core)" />
          </g>
          <circle cx={CENTER} cy={CENTER} r={26} className="fill-primary" filter="url(#cosmos-star-glow)" />
          <circle cx={CENTER} cy={CENTER} r={42} className="fill-none stroke-primary" strokeOpacity={0.28} strokeWidth={1} />
          <line x1={CENTER - 68} y1={CENTER} x2={CENTER + 68} y2={CENTER} className="stroke-primary" strokeOpacity={0.20} strokeWidth={0.8} />
          <line x1={CENTER} y1={CENTER - 68} x2={CENTER} y2={CENTER + 68} className="stroke-primary" strokeOpacity={0.20} strokeWidth={0.8} />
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
                  if (!isTap()) return;
                  onSelect(b.node);
                }}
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
                  <>
                    <circle
                      cx={b.x}
                      cy={b.y}
                      r={b.r * 1.8}
                      className={tone}
                      opacity={0.11}
                      filter="url(#cosmos-star-glow)"
                    />
                    <circle
                      cx={b.x}
                      cy={b.y}
                      r={b.r}
                      className={tone}
                      filter="url(#cosmos-star-glow)"
                    />
                  </>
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


                {(scene.lod !== "overview" || selected) && (
                  <text
                    x={b.x}
                    y={b.y + b.r + 26}
                    textAnchor="middle"
                    className="fill-foreground text-[11px] font-medium"
                  >
                    {b.node.label}
                  </text>
                )}
              </g>
            );
          })}
        </g>
      </svg>

      <div className="pointer-events-none absolute bottom-3 left-0 right-0 space-y-1 text-center text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
        <p>{scene.bodies.length}/{scene.candidateCount} bodies · {scene.lod} detail</p>
        <p>
          <span className="md:hidden">drag to pan · pinch to zoom · tap a body to inspect · tap an orbit for its timeline</span>
          <span className="hidden md:inline">drag to pan · scroll to zoom · tap a body to inspect · tap an orbit for its timeline</span>
        </p>
      </div>
    </div>
  );
}


