// Atlas Home — the spatial stage.
//
// A real map rather than a labelled list: declared objects are placed as
// bodies in depth, containment is drawn, and every body is selectable,
// inspectable, focusable and reachable. It renders only what the model
// declares; layers can hide, never invent.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  Compass,
  Crosshair,
  Eye,
  Keyboard,
  Layers as LayersIcon,
  Maximize2,
  Minus,
  Plus,
  RotateCcw,
  X,
} from "lucide-react";
import {
  LIGHT_OPACITY,
  SPACE,
  SPACE_CENTER,
  layoutAtlasSpace,
  neighbourOf,
  surveySpace,
  type SpatialBody,
  type SpatialLuminosity,
} from "@/atlas/home/spatial";
import {
  ATTENTION_SOURCES,
  SIGNAL_TONES,
  applyLayers,
  bodySources,
  effectiveLuminosity,
  layersActive,
  type SpatialLayers,
} from "@/atlas/home/layers";
import {
  MAX_ZOOM,
  MIN_ZOOM,
  defaultCamera,
  readCamera,
  reconcileCamera,
  writeCamera,
} from "@/atlas/home/camera";
import { completeOverlayRepaint } from "@/atlas/home/telemetry";
import { reducePan, type DragState } from "@/atlas/home/pan";
import { AtlasMotionField } from "./AtlasMotionField";

import type { AtlasHomeModel, AtlasPillar, AttentionSource, SignalTone } from "@/atlas/home/model";
import type { AbsenceKind } from "@/modules/software/types";

import { STANDING_LABEL } from "@/atlas/home/model";
import type { AtlasStanding } from "@/atlas/home/model";
import { rememberAtlasReturnPath } from "@/atlas/shell/return-path";
import { cn } from "@/lib/utils";

const STANDING_CLASS: Record<AtlasStanding, string> = {
  "live-registered": "text-success border-success/30 bg-success/10",
  "projected-or-derived": "text-info border-info/30 bg-info/10",
  "known-not-registered": "text-warning border-warning/30 bg-warning/10",
  unknown: "text-muted-foreground border-border/60 bg-muted/40",
};

function Standing({ standing }: { standing: AtlasStanding }) {
  return (
    <span
      className={cn(
        "shrink-0 rounded border px-1.5 py-0.5 text-[8.5px] font-semibold uppercase tracking-[0.14em]",
        STANDING_CLASS[standing],
      )}
    >
      {STANDING_LABEL[standing]}
    </span>
  );
}

const KIND_FILL: Record<string, string> = {
  hub: "fill-primary",
  domain: "fill-info",
  building: "fill-accent",
  module: "fill-muted-foreground",
};

/** Module colour follows its pillar; a pillar that is not set stays neutral. */
const PILLAR_FILL: Record<AtlasPillar, string> = {
  operations: "fill-primary",
  intelligence: "fill-info",
  communication: "fill-accent",
  strategy: "fill-warning",
  steward: "fill-success",
  unresolved: "fill-muted-foreground",
};
const PILLAR_TEXT: Record<AtlasPillar, string> = {
  operations: "text-primary",
  intelligence: "text-info",
  communication: "text-accent",
  strategy: "text-warning",
  steward: "text-success",
  unresolved: "text-muted-foreground",
};

/** Module names appear once the map is close enough to read them. */
const MODULE_LABEL_ZOOM = 1.7;

const TONE_STROKE: Record<SignalTone, string> = {
  attention: "stroke-warning",
  unresolved: "stroke-muted-foreground",
  building: "stroke-info",
  steady: "stroke-success",
};

const TONE_TEXT: Record<SignalTone, string> = {
  attention: "text-warning",
  unresolved: "text-muted-foreground",
  building: "text-info",
  steady: "text-success",
};

/**
 * Why a body offers no navigation. Phrased for a person, keyed to the typed
 * absence already recorded on the object — never invented here.
 */
const NO_SURFACE_REASON: Record<AbsenceKind, string> = {
  "never-existed": "This body is a declared idea, not a built surface. There is nothing to open.",
  "cannot-locate": "A surface is believed to exist, but Atlas cannot locate a route to it.",
  "not-yet-declared": "No route has been declared for this body yet, so Atlas will not guess one.",
  superseded: "The surface this body pointed at was superseded and its replacement is not declared.",
  "provenance-lost": "The route to this body was lost, and Atlas will not reconstruct it from memory.",
  "status-unknown": "Atlas does not know whether a surface exists for this body.",
};


const SOURCE_LABEL: Record<AttentionSource, string> = {
  registry: "registry",
  heartbeat: "heartbeat",
  provenance: "provenance",
  declaration: "declaration",
};

const LIGHT_LABEL: Record<SpatialLuminosity, string> = {
  bright: "bright",
  lit: "lit",
  dim: "dim",
  dark: "dark",
};

/** One-line status a screen reader can read without seeing the map. */
function bodyAria(b: SpatialBody, lum: SpatialLuminosity): string {
  const sources = bodySources(b);
  return [
    `${b.object.label}, ${b.ring.label.replace(/s$/, "")}`,
    STANDING_LABEL[b.object.standing].toLowerCase(),
    `${LIGHT_LABEL[lum]} on the map`,
    b.tone ? `status ${b.tone}` : "no declared signal",
    sources.length ? `sources ${sources.join(", ")}` : null,
    b.object.to ? "has a reachable surface" : "no reachable surface",
  ]
    .filter(Boolean)
    .join(", ");
}

function Toggle({
  on,
  onClick,
  children,
  tone,
}: {
  on: boolean;
  onClick: () => void;
  children: React.ReactNode;
  tone?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={onClick}
      className={cn(
        "rounded-lg border px-2 py-1 text-[9.5px] font-semibold uppercase tracking-[0.12em] transition",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60",
        on
          ? cn("border-primary/40 bg-primary/10 text-primary", tone)
          : "border-border/60 text-muted-foreground/60 line-through",
      )}
    >
      {children}
    </button>
  );
}

/** Honour prefers-reduced-motion. Read after mount so SSR stays stable. */
function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setReduced(mq.matches);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);
  return reduced;
}

export function AtlasSpatialStage({ model }: { model: AtlasHomeModel }) {
  const space = useMemo(() => layoutAtlasSpace(model), [model]);
  // Close any open repaint span on the frame after this projection is painted.
  // This is the only place that can honestly say "the overlays are on screen".
  useEffect(() => {
    if (typeof window === "undefined") return;
    const id = window.requestAnimationFrame(() => completeOverlayRepaint());
    return () => window.cancelAnimationFrame(id);
  }, [space]);
  const survey = useMemo(() => surveySpace(space), [space]);
  const reducedMotion = useReducedMotion();

  const wrapRef = useRef<HTMLDivElement>(null);
  // Always render the default camera on the server and on first paint; the
  // stored camera is applied after mount so hydration cannot mismatch.
  const [zoom, setZoom] = useState(() => defaultCamera().zoom);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [layers, setLayers] = useState<SpatialLayers>(() => defaultCamera().layers);
  const [panelOpen, setPanelOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [hintsOpen, setHintsOpen] = useState(false);
  const [restored, setRestored] = useState(false);

  const zoomRef = useRef(zoom);
  const offsetRef = useRef(offset);
  zoomRef.current = zoom;
  offsetRef.current = offset;

  const knownIds = useMemo(() => space.bodies.map((b) => b.object.id), [space]);
  const knownIdsRef = useRef(knownIds);
  knownIdsRef.current = knownIds;

  // Restore the camera this session left behind, discarding a stale selection
  // while keeping the geometry it was viewed at.
  //
  // This runs exactly once per mount. A live observation that changes standing
  // or signals re-projects the model — it must never re-run the restore, or an
  // in-flight pan/zoom would be snapped back to the last persisted geometry.
  const didRestore = useRef(false);
  useEffect(() => {
    if (didRestore.current) return;
    didRestore.current = true;
    const cam = reconcileCamera(readCamera(), knownIdsRef.current);
    setZoom(cam.zoom);
    setOffset({ x: cam.x, y: cam.y });
    setLayers(cam.layers);
    setSelectedId(cam.selectedId);
    setFocusId(cam.selectedId);
    setDrawerOpen(cam.selectedId !== null);
    setRestored(true);
  }, []);


  // Camera continuity — pan, zoom, selection and layers all persist together.
  // Never write before the restore has run, or it would erase the stored view.
  useEffect(() => {
    if (!restored) return;
    writeCamera({ zoom, x: offset.x, y: offset.y, selectedId, layers });
  }, [restored, zoom, offset, selectedId, layers]);

  const drag = useRef<DragState | null>(null);

  const layered = useMemo(() => applyLayers(space, layers), [space, layers]);
  const visibleIds = useMemo(
    () => new Set(layered.bodies.map((b) => b.object.id)),
    [layered],
  );

  const selected =
    space.bodies.find((b) => b.object.id === selectedId && visibleIds.has(b.object.id)) ?? null;

  // A body hidden by a filter must not stay selected behind the scenes: drop
  // the selection, close the inspector, and let the live region say so.
  const [withdrawn, setWithdrawn] = useState<string | null>(null);
  useEffect(() => {
    if (selectedId && !visibleIds.has(selectedId)) {
      const label = space.bodies.find((b) => b.object.id === selectedId)?.object.label ?? selectedId;
      setWithdrawn(label);
      setSelectedId(null);
      setFocusId(null);
      setDrawerOpen(false);
    }
  }, [selectedId, visibleIds, space]);

  const reset = useCallback(() => {
    const d = defaultCamera();
    setZoom(d.zoom);
    setOffset({ x: d.x, y: d.y });
  }, []);

  /** Zoom about a point in space coordinates, keeping it stationary. */
  const zoomAbout = useCallback((next: number, px: number, py: number) => {
    const z = zoomRef.current;
    const clamped = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, next));
    const k = clamped / z;
    const o = offsetRef.current;
    setOffset({ x: px - (px - o.x) * k, y: py - (py - o.y) * k });
    setZoom(clamped);
  }, []);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const scale = rect.width / SPACE;
      const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 100 : 1);
      zoomAbout(
        zoomRef.current * Math.exp(-dy * 0.0015),
        (e.clientX - rect.left) / scale,
        (e.clientY - rect.top) / scale,
      );
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoomAbout]);

  const startDrag = (e: React.PointerEvent) => {
    drag.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y, moved: false };
  };
  const moveDrag = (e: React.PointerEvent) => {
    const el = wrapRef.current;
    if (!el) return;
    const scale = el.getBoundingClientRect().width / SPACE;
    const out = reducePan(
      drag.current,
      { clientX: e.clientX, clientY: e.clientY, buttons: e.buttons },
      scale,
    );
    drag.current = out.drag;
    if (out.offset) setOffset(out.offset);
  };
  const endDrag = () => {
    drag.current = null;
  };

  /** Centre the camera on a body so selection reads as movement, not a list tap. */
  const focusOn = useCallback((body: SpatialBody, z = Math.max(zoomRef.current, 1.6)) => {
    setZoom(z);
    setOffset({ x: SPACE_CENTER - body.x * z, y: SPACE_CENTER - body.y * z });
  }, []);

  const open = useCallback((body: SpatialBody) => {
    setWithdrawn(null);
    setSelectedId(body.object.id);
    setFocusId(body.object.id);
    setDrawerOpen(true);
    // Keyboard users stay on the map: the drawer is inspected, not entered.
    wrapRef.current?.focus();
  }, []);

  const pick = (body: SpatialBody) => {
    if (drag.current?.moved) return;
    open(body);
  };

  const step = (dir: "next" | "prev" | "in" | "out") => {
    const from = selectedId ?? focusId ?? "";
    let nextId = neighbourOf(space, from, dir);
    // Skip bodies the current layers withhold, without ever leaving the map.
    for (let i = 0; i < space.bodies.length && nextId && !visibleIds.has(nextId); i += 1) {
      nextId = neighbourOf(space, nextId, dir === "in" || dir === "out" ? "next" : dir);
    }
    if (!nextId || !visibleIds.has(nextId)) return;
    setSelectedId(nextId);
    setFocusId(nextId);
    const body = space.bodies.find((b) => b.object.id === nextId);
    if (body) focusOn(body);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    // Map shortcuts belong to the map itself. Keys typed on a nested control
    // (a camera button, a layer switch, the inspector) stay with that control.
    if (e.target !== e.currentTarget) return;
    const keys: Record<string, "next" | "prev" | "in" | "out"> = {

      ArrowRight: "next",
      ArrowLeft: "prev",
      ArrowUp: "in",
      ArrowDown: "out",
    };
    const dir = keys[e.key];
    if (dir) {
      e.preventDefault();
      step(dir);
      return;
    }
    if (e.key === "Enter" || e.key === " ") {
      const body =
        layered.bodies.find((b) => b.object.id === (focusId ?? selectedId)) ?? layered.bodies[0];
      if (body) {
        e.preventDefault();
        open(body);
      }
      return;
    }
    if (e.key.toLowerCase() === "l") {
      e.preventDefault();
      setPanelOpen((v) => !v);
      return;
    }
    if (e.key === "?") {
      e.preventDefault();
      setHintsOpen((v) => !v);
      return;
    }
    if (e.key === "Escape") {
      if (drawerOpen) {
        setDrawerOpen(false);
        return;
      }
      setSelectedId(null);
      reset();
    }
  };

  const hovered = layered.bodies.find((b) => b.object.id === hoverId) ?? null;
  const spotlight = selected ?? hovered;
  const selectedSources = selected ? bodySources(selected) : [];

  const toggleSource = (s: AttentionSource) =>
    setLayers((l) => ({ ...l, sources: { ...l.sources, [s]: !l.sources[s] } }));
  const toggleTone = (t: SignalTone) =>
    setLayers((l) => ({ ...l, tones: { ...l.tones, [t]: !l.tones[t] } }));

  return (
    <div className="space-y-3" data-testid="atlas-spatial-stage">
      {/*
        One coherent model: the stage is a single-select listbox of bodies. It
        owns keyboard focus and points at the current body through
        aria-activedescendant; only decorative layers are hidden.
      */}
      <div
        ref={wrapRef}
        tabIndex={0}
        role="listbox"
        aria-roledescription="spatial map"
        aria-label="Atlas spatial map. Arrow keys traverse bodies, Enter inspects, L toggles layers, question mark lists shortcuts, Escape closes the inspector then resets the view."
        aria-describedby="atlas-map-status"
        aria-activedescendant={focusId ? `atlas-body-${focusId.replace(/[^\w-]/g, "-")}` : undefined}
        onKeyDown={onKeyDown}
        onPointerDown={startDrag}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onPointerLeave={endDrag}
        onPointerCancel={endDrag}
        className="relative w-full overflow-hidden rounded-3xl border border-border/60 bg-background touch-none select-none outline-none focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        style={{ aspectRatio: "1 / 1" }}
      >
        <AtlasMotionField reducedMotion={reducedMotion} />
        <svg
          viewBox={`0 0 ${SPACE} ${SPACE}`}
          className="relative h-full w-full"
          role="presentation"
        >
          <defs>
            <radialGradient id="atlas-core-glow">
              <stop offset="0%" stopColor="currentColor" stopOpacity="0.85" />
              <stop offset="55%" stopColor="currentColor" stopOpacity="0.14" />
              <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="atlas-body-glow">
              <stop offset="0%" stopColor="currentColor" stopOpacity="0.5" />
              <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* depth: three parallax starfield layers behind everything */}
          {[0, 1, 2].map((layer) => {
            const p = 0.35 + layer * 0.25;
            return (
              <g
                key={layer}
                aria-hidden="true"
                transform={`translate(${offset.x * p} ${offset.y * p}) scale(${1 + (zoom - 1) * p})`}
                className="text-foreground"
              >
                {space.stars
                  .filter((s) => s.layer === layer)
                  .map((s, i) => (
                    <circle key={i} cx={s.x} cy={s.y} r={s.r} className="fill-current" opacity={s.o} />
                  ))}
              </g>
            );
          })}

          <g
            data-testid="atlas-camera"
            data-camera={`${offset.x}|${offset.y}|${zoom}`}
            transform={`translate(${offset.x} ${offset.y}) scale(${zoom})`}
          >
            {/* rings — the scale ladder */}
            {space.rings.map((ring) => (
              <g key={ring.kind} aria-hidden="true">
                <ellipse
                  cx={SPACE_CENTER}
                  cy={SPACE_CENTER}
                  rx={ring.radius}
                  ry={ring.radius * 0.74}
                  className="fill-none stroke-border"
                  strokeWidth={0.8}
                  strokeDasharray="3 8"
                />
                <text
                  x={SPACE_CENTER - ring.radius + 6}
                  y={SPACE_CENTER - 8}
                  textAnchor="start"
                  className="fill-muted-foreground text-[8px] uppercase"
                  letterSpacing="1"
                  opacity={0.6}
                >
                  {ring.label}
                </text>
              </g>
            ))}

            {/* pillars — the arcs of the module band */}
            {space.sectors.map((s) => (
              <text
                key={s.pillar}
                aria-hidden="true"
                data-atlas-sector={s.pillar}
                x={s.x}
                y={s.y}
                textAnchor="middle"
                dominantBaseline="middle"
                className={cn("fill-current text-[9.5px] font-semibold uppercase", PILLAR_TEXT[s.pillar])}
                letterSpacing="1.5"
                opacity={0.85}
              >
                {s.label} · {s.count}
              </text>
            ))}

            {/* containment — status is carried on the edge, not only the node */}
            {layered.edges.map((e) => {
              const b = space.bodies.find((x) => x.object.id === e.toId);
              if (!b) return null;
              const dim = spotlight ? spotlight.object.id !== b.object.id : false;
              const lum = effectiveLuminosity(b, layers);
              const faint = b.object.kind === "module" && !e.strained;
              return (
                <line
                  key={e.id}
                  aria-hidden="true"
                  data-atlas-edge={e.id}
                  data-strained={e.strained ? "true" : "false"}
                  x1={SPACE_CENTER}
                  y1={SPACE_CENTER}
                  x2={b.x}
                  y2={b.y}
                  className={cn(e.strained ? "stroke-warning" : "stroke-primary")}
                  strokeWidth={dim || faint ? 0.5 : e.strained ? 1.8 : 1.2}
                  strokeOpacity={dim ? 0.08 : faint ? 0.12 : e.strained ? 0.5 : 0.3}
                  strokeDasharray={lum === "dim" || lum === "dark" ? "4 6" : undefined}
                >
                  {e.strained && !dim && !reducedMotion && (
                    <animate
                      attributeName="stroke-opacity"
                      values="0.25;0.65;0.25"
                      dur="2.6s"
                      repeatCount="indefinite"
                    />
                  )}
                </line>
              );
            })}

            {/* the containing whole */}
            <g className="text-primary" aria-hidden="true">
              <circle cx={SPACE_CENTER} cy={SPACE_CENTER} r={165} fill="url(#atlas-core-glow)" />
              <circle cx={SPACE_CENTER} cy={SPACE_CENTER} r={26} className="fill-primary" />
            </g>
            <text
              x={SPACE_CENTER}
              y={SPACE_CENTER + 52}
              textAnchor="middle"
              className="fill-foreground text-[15px] font-semibold"
            >
              {space.root.label}
            </text>

            {/* bodies */}
            {layered.bodies.map((b) => {
              const isSelected = b.object.id === selectedId;
              const isHover = b.object.id === hoverId;
              const isFocus = b.object.id === focusId;
              const dim = !!spotlight && !isSelected && !isHover;
              const lum = effectiveLuminosity(b, layers);
              const op = LIGHT_OPACITY[lum] * (dim ? 0.35 : 1);
              const sources = bodySources(b);
              const isModule = b.object.kind === "module";
              const pillar = b.object.pillar ?? "unresolved";
              const showLabel =
                !isModule || zoom >= MODULE_LABEL_ZOOM || isSelected || isHover || isFocus;
              return (
                <g
                  key={b.object.id}
                  data-pillar={isModule ? pillar : undefined}
                  id={`atlas-body-${b.object.id.replace(/[^\w-]/g, "-")}`}
                  className="cursor-pointer outline-none"
                  data-atlas-body={b.object.id}
                  data-tone={b.tone ?? "none"}
                  data-luminosity={lum}
                  data-sources={sources.length > 0 ? sources.join(",") : "none"}

                  role="option"
                  aria-selected={isSelected}
                  aria-label={bodyAria(b, lum)}
                  onPointerEnter={() => setHoverId(b.object.id)}
                  onPointerLeave={() => setHoverId((h) => (h === b.object.id ? null : h))}
                  onPointerUp={(e) => {
                    e.stopPropagation();
                    pick(b);
                    // The wrapper never sees this event, so end the drag here.
                    endDrag();
                  }}
                  onDoubleClick={() => focusOn(b, 2.4)}
                >
                  <circle
                    cx={b.x}
                    cy={b.y}
                    r={b.r * 2.6}
                    fill="url(#atlas-body-glow)"
                    className={cn(
                      isModule
                        ? PILLAR_TEXT[pillar]
                        : b.object.kind === "hub"
                        ? "text-primary"
                        : b.object.kind === "domain"
                          ? "text-info"
                          : "text-accent",
                    )}
                    opacity={isSelected ? 0.6 : dim ? 0.05 : isModule ? 0.14 : 0.22}
                  />

                  {/* status overlay — declared tone, drawn on the node itself */}
                  {b.tone && (
                    <circle
                      cx={b.x}
                      cy={b.y}
                      r={b.r + 7}
                      className={cn("fill-none", TONE_STROKE[b.tone])}
                      strokeWidth={1.4}
                      strokeDasharray="2 4"
                      opacity={dim ? 0.15 : 0.75}
                    >
                      {(b.tone === "attention" || b.tone === "unresolved") &&
                        !dim &&
                        !reducedMotion && (
                        <animate
                          attributeName="r"
                          values={`${b.r + 6};${b.r + 12};${b.r + 6}`}
                          dur="2.6s"
                          repeatCount="indefinite"
                        />
                      )}
                    </circle>
                  )}

                  {/* provenance overlay — one tick per declared source family */}
                  {!dim &&
                    sources.map((s, i) => (
                      <circle
                        key={s}
                        cx={b.x + b.r + 6 + i * 5}
                        cy={b.y - b.r - 6}
                        r={1.9}
                        className={cn(
                          s === "registry"
                            ? "fill-primary"
                            : s === "heartbeat"
                              ? "fill-warning"
                              : s === "provenance"
                                ? "fill-info"
                                : "fill-muted-foreground",
                        )}
                        opacity={0.9}
                      />
                    ))}

                  <circle
                    cx={b.x}
                    cy={b.y}
                    r={isSelected ? b.r + 3 : b.r}
                    className={cn(
                      isModule ? PILLAR_FILL[pillar] : (KIND_FILL[b.object.kind] ?? "fill-muted-foreground"),
                    )}
                    opacity={op}
                    strokeWidth={isSelected ? 2 : 0}
                    stroke={isSelected ? "currentColor" : undefined}
                  />

                  {/* visible focus ring — keyboard traversal must be seen */}
                  {isFocus && (
                    <circle
                      cx={b.x}
                      cy={b.y}
                      r={b.r + 11}
                      className="fill-none stroke-primary"
                      strokeWidth={2}
                      strokeDasharray="5 4"
                      opacity={0.95}
                    />
                  )}

                  {showLabel && (
                    <text
                      x={b.x}
                      y={b.y + b.r + (isModule ? 11 : 15)}
                      textAnchor="middle"
                      className={cn(
                        "fill-foreground font-medium",
                        isModule ? "text-[8px]" : "text-[11px]",
                      )}
                      opacity={dim ? 0.3 : 0.95}
                    >
                      {b.object.label.length > 20 ? `${b.object.label.slice(0, 19)}…` : b.object.label}
                    </text>
                  )}
                </g>
              );
            })}
          </g>
        </svg>

        {/* camera controls */}
        <div
          className="absolute top-2 z-20 flex flex-col gap-1"
          // The inspector occupies the right edge; the camera controls step
          // aside so they stay visible and clickable while it is open.
          style={{ right: drawerOpen && selected ? "calc(min(300px, 82%) + 0.5rem)" : "0.5rem" }}
        >
          {[
            {
              icon: Plus,
              label: "Zoom in",
              act: () => zoomAbout(zoomRef.current * 1.3, SPACE_CENTER, SPACE_CENTER),
            },
            {
              icon: Minus,
              label: "Zoom out",
              act: () => zoomAbout(zoomRef.current / 1.3, SPACE_CENTER, SPACE_CENTER),
            },
            { icon: Maximize2, label: "Reset view", act: reset },
            {
              icon: LayersIcon,
              label: "Layers and filters",
              act: () => setPanelOpen((v) => !v),
            },
            { icon: Keyboard, label: "Keyboard shortcuts", act: () => setHintsOpen((v) => !v) },
          ].map(({ icon: Icon, label, act }) => (
            <button
              key={label}
              type="button"
              aria-label={label}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={act}
              className="grid h-8 w-8 place-items-center rounded-lg border border-border/60 glass text-muted-foreground transition hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
            >
              <Icon className="h-3.5 w-3.5" />
            </button>
          ))}
        </div>

        {/* layers and filters */}
        {panelOpen && (
          <div
            role="group"
            aria-label="Map layers and filters"
            data-testid="atlas-map-layers"
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute left-2 top-2 w-[220px] space-y-2 rounded-2xl border border-border/60 glass p-2.5"
          >
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                Layers
              </p>
              <button
                type="button"
                aria-label="Close layers panel"
                onClick={() => setPanelOpen(false)}
                className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="flex flex-wrap gap-1">
              <Toggle
                on={layers.declaredEdgesOnly}
                onClick={() => setLayers((l) => ({ ...l, declaredEdgesOnly: !l.declaredEdgesOnly }))}
              >
                declared edges only
              </Toggle>
              <Toggle
                on={layers.standingLuminosity}
                onClick={() =>
                  setLayers((l) => ({ ...l, standingLuminosity: !l.standingLuminosity }))
                }
              >
                standing luminosity
              </Toggle>
              <Toggle
                on={layers.showQuiet}
                onClick={() => setLayers((l) => ({ ...l, showQuiet: !l.showQuiet }))}
              >
                quiet bodies
              </Toggle>
            </div>

            <p className="text-[9px] uppercase tracking-[0.16em] text-muted-foreground/70">
              Provenance
            </p>
            <div className="flex flex-wrap gap-1">
              {ATTENTION_SOURCES.map((s) => (
                <Toggle key={s} on={layers.sources[s]} onClick={() => toggleSource(s)}>
                  {SOURCE_LABEL[s]}
                </Toggle>
              ))}
            </div>

            <p className="text-[9px] uppercase tracking-[0.16em] text-muted-foreground/70">Status</p>
            <div className="flex flex-wrap gap-1">
              {SIGNAL_TONES.map((t) => (
                <Toggle key={t} on={layers.tones[t]} onClick={() => toggleTone(t)} tone={TONE_TEXT[t]}>
                  {t}
                </Toggle>
              ))}
            </div>

            <div className="flex items-start justify-between gap-2 pt-0.5">
              <p className="text-[9.5px] leading-tight text-muted-foreground">
                {layered.hiddenBodies} of {space.bodies.length} bodies hidden ·{" "}
                {layered.hiddenEdges} of {space.edges.length} edges withheld
                {layered.hiddenEdgesFollowingBody > 0 &&
                  ` (${layered.hiddenEdgesFollowingBody} following a hidden body)`}
                <br />
                {layered.inferredEdges === 0
                  ? "every declared object declares its parent, so the edge filter changes nothing here"
                  : `${layered.inferredEdges} edge(s) are inferred, not declared`}
              </p>
              {layersActive(layers) && (
                <button
                  type="button"
                  onClick={() => setLayers(defaultCamera().layers)}
                  className="inline-flex items-center gap-1 text-[9.5px] font-semibold text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
                >
                  <RotateCcw className="h-3 w-3" /> show all
                </button>
              )}
            </div>
          </div>
        )}

        {/* right-side inspector drawer */}
        {drawerOpen && selected && (
          <aside
            role="dialog"
            aria-label={`Inspector: ${selected.object.label}`}
            data-testid="atlas-spatial-drawer"
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute inset-y-0 right-0 z-10 w-[min(300px,82%)] overflow-y-auto border-l border-border/60 glass p-3 space-y-2"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[9.5px] uppercase tracking-[0.18em] text-muted-foreground">
                  {selected.ring.label.replace(/s$/, "")} ·{" "}
                  {LIGHT_LABEL[effectiveLuminosity(selected, layers)]}
                </p>
                <h2 className="truncate text-[14px] font-semibold tracking-tight">
                  {selected.object.label}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close inspector"
                onClick={() => setDrawerOpen(false)}
                className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-border/60 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1">
              <Standing standing={selected.object.standing} />
              {selected.tone && (
                <span
                  className={cn(
                    "rounded border border-border/60 px-1.5 py-0.5 text-[8.5px] font-semibold uppercase tracking-[0.14em]",
                    TONE_TEXT[selected.tone],
                  )}
                >
                  {selected.tone}
                </span>
              )}
              {selectedSources.map((s) => (
                <span
                  key={s}
                  className="rounded border border-border/60 px-1.5 py-0.5 text-[8.5px] uppercase tracking-[0.14em] text-muted-foreground"
                >
                  {SOURCE_LABEL[s]}
                </span>
              ))}
            </div>

            <p className="text-[11.5px] leading-snug text-muted-foreground">{selected.object.blurb}</p>

            {/* location context — where this body sits in Atlas */}
            <dl className="grid grid-cols-[auto_1fr] gap-x-2 gap-y-0.5 text-[9.5px] text-muted-foreground/80">
              <dt className="uppercase tracking-[0.14em]">held by</dt>
              <dd className="truncate">{selected.object.parentId ?? space.root.label}</dd>
              <dt className="uppercase tracking-[0.14em]">ring</dt>
              <dd>{selected.ring.label}</dd>
              <dt className="uppercase tracking-[0.14em]">identity</dt>
              <dd className="truncate font-mono">{selected.object.id}</dd>
              <dt className="uppercase tracking-[0.14em]">source</dt>
              <dd className="break-words">{selected.object.source}</dd>
            </dl>

            {selected.object.absence && (
              <p className="text-[9.5px] text-warning/80">absence: {selected.object.absence}</p>
            )}

            {selected.signals.length > 0 ? (
              <ul className="space-y-1 pt-1">
                {selected.signals.map((s) => (
                  <li
                    key={s.id}
                    className="rounded-lg border border-border/60 bg-background/40 px-2.5 py-1.5"
                    data-tone={s.tone}
                  >
                    <p className="text-[11.5px] font-semibold">{s.label}</p>
                    <p className="text-[10.5px] leading-snug text-muted-foreground">{s.detail}</p>
                    <p className="text-[9px] text-muted-foreground/70">basis: {s.basis}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[10.5px] text-muted-foreground/80">
                Nothing is declared against this object. That is silence, not health.
              </p>
            )}

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => focusOn(selected, 2.4)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-border/60 px-3 py-1.5 text-[11px] font-semibold hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
              >
                <Crosshair className="h-3.5 w-3.5" />
                Centre
              </button>
              {selected.object.to ? (
                <Link
                  to={selected.object.to}
                  onClick={() =>
                    rememberAtlasReturnPath({
                      objectId: selected.object.id,
                      label: selected.object.label,
                      to: selected.object.to!,
                      view: "spatial",
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl gradient-primary px-3 py-1.5 text-[11px] font-semibold text-primary-foreground shadow-glow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
                >
                  <Compass className="h-3.5 w-3.5" />
                  Open {selected.object.label}
                </Link>
              ) : (
                <div
                  data-testid="atlas-no-surface"
                  className="w-full rounded-xl border border-dashed border-border/70 bg-muted/20 px-2.5 py-2 text-[10px] leading-snug text-muted-foreground"
                >
                  <p className="font-semibold text-foreground/80">No navigable surface declared</p>
                  <p className="pt-0.5">
                    The current Atlas registry declares no destination for this feature. You can
                    inspect its identity and provenance here; Atlas will not invent a route to it.
                  </p>
                  <p className="pt-0.5">
                    {NO_SURFACE_REASON[selected.object.absence ?? "status-unknown"]}
                  </p>
                  <p className="pt-0.5 text-muted-foreground/70">
                    Standing: {STANDING_LABEL[selected.object.standing].toLowerCase()} · declared by{" "}
                    <span className="break-words">{selected.object.source}</span>
                    {selected.object.absence ? ` · absence: ${selected.object.absence}` : ""}.
                  </p>
                </div>
              )}


            </div>
          </aside>
        )}

        {/* shortcut hints */}
        {hintsOpen && (
          <div
            role="group"
            aria-label="Keyboard shortcuts"
            data-testid="atlas-map-hints"
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute bottom-8 left-2 rounded-2xl border border-border/60 glass p-2.5 text-[10px] text-muted-foreground"
          >
            <ul className="space-y-0.5">
              <li>← → traverse the ring</li>
              <li>↑ ↓ move between rings</li>
              <li>Enter / Space open the inspector</li>
              <li>L toggle layers · ? toggle this list</li>
              <li>Esc close inspector, then reset the view</li>
            </ul>
          </div>
        )}

        <p className="pointer-events-none absolute bottom-2 left-3 text-[9.5px] text-muted-foreground/70">
          drag to pan · scroll to zoom · tap a body · arrows traverse · L layers · ? shortcuts
        </p>
      </div>

      {/* live status readout — the map's own state, for screen readers too */}
      <p id="atlas-map-status" aria-live="polite" className="sr-only">
        {selected
          ? `${bodyAria(selected, effectiveLuminosity(selected, layers))}. Inspector ${
              drawerOpen ? "open" : "closed"
            }.`
          : withdrawn
            ? `${withdrawn} is now hidden by a filter, so the selection was released. ${layered.bodies.length} of ${space.bodies.length} bodies shown.`
            : `${layered.bodies.length} of ${space.bodies.length} bodies shown. No body selected.`}
      </p>

      {/* luminosity readout — how much of the map is actually observed */}
      <div className="grid grid-cols-4 gap-2">
        {(Object.keys(survey) as SpatialLuminosity[]).map((k) => (
          <div key={k} className="rounded-xl border border-border/60 glass px-2 py-1.5 text-center">
            <p className="text-[15px] font-semibold">{survey[k]}</p>
            <p className="text-[9px] uppercase tracking-[0.16em] text-muted-foreground">
              {LIGHT_LABEL[k]}
            </p>
          </div>
        ))}
      </div>

      {!selected && (
        <section
          className="rounded-2xl border border-border/60 glass p-3"
          data-testid="atlas-spatial-inspector"
        >
          <p className="flex items-center gap-1.5 text-[11.5px] text-muted-foreground">
            <Eye className="h-3.5 w-3.5 shrink-0" />
            Tap a body — or traverse with the arrow keys and press Enter — to open the inspector.
            Live-registered bodies burn bright; derived and unregistered ones are deliberately faint.
          </p>
        </section>
      )}
    </div>
  );
}
