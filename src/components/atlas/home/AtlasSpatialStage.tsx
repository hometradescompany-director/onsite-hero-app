// Atlas Home — the spatial stage.
//
// A real map rather than a labelled list: declared objects are placed as
// bodies in depth, containment is drawn, and every body is selectable,
// inspectable and reachable. It renders only what the model declares.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Compass, Crosshair, Maximize2, Minus, Plus } from "lucide-react";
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
import type { AtlasHomeModel, SignalTone } from "@/atlas/home/model";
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

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 5;

const KIND_FILL: Record<string, string> = {
  hub: "fill-primary",
  domain: "fill-info",
  building: "fill-accent",
};

const TONE_STROKE: Record<SignalTone, string> = {
  attention: "stroke-warning",
  unresolved: "stroke-muted-foreground",
  building: "stroke-info",
  steady: "stroke-success",
};

const LIGHT_LABEL: Record<SpatialLuminosity, string> = {
  bright: "bright",
  lit: "lit",
  dim: "dim",
  dark: "dark",
};

export function AtlasSpatialStage({ model }: { model: AtlasHomeModel }) {
  const space = useMemo(() => layoutAtlasSpace(model), [model]);
  const survey = useMemo(() => surveySpace(space), [space]);

  const wrapRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoverId, setHoverId] = useState<string | null>(null);

  const zoomRef = useRef(zoom);
  const offsetRef = useRef(offset);
  zoomRef.current = zoom;
  offsetRef.current = offset;

  const drag = useRef<{ x: number; y: number; ox: number; oy: number; moved: boolean } | null>(null);

  const selected = space.bodies.find((b) => b.object.id === selectedId) ?? null;

  const reset = useCallback(() => {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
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
    const d = drag.current;
    const el = wrapRef.current;
    if (!d || !el) return;
    // Safety: if no button is held, the drag already ended (e.g. a body
    // swallowed the pointerup). Drop the stale drag instead of panning.
    if (e.buttons === 0) {
      drag.current = null;
      return;
    }
    const scale = el.getBoundingClientRect().width / SPACE;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) d.moved = true;
    setOffset({ x: d.ox + dx / scale, y: d.oy + dy / scale });
  };
  const endDrag = () => {
    drag.current = null;
  };

  /** Centre the camera on a body so selection reads as movement, not a list tap. */
  const focusOn = useCallback((body: SpatialBody, z = Math.max(zoomRef.current, 1.6)) => {
    setZoom(z);
    setOffset({ x: SPACE_CENTER - body.x * z, y: SPACE_CENTER - body.y * z });
  }, []);

  const pick = (body: SpatialBody) => {
    if (drag.current?.moved) return;
    setSelectedId(body.object.id);
  };

  const step = (dir: "next" | "prev" | "in" | "out") => {
    const nextId = neighbourOf(space, selectedId ?? "", dir);
    if (!nextId) return;
    setSelectedId(nextId);
    const body = space.bodies.find((b) => b.object.id === nextId);
    if (body) focusOn(body);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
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
    if (e.key === "Escape") {
      setSelectedId(null);
      reset();
    }
  };

  const hovered = space.bodies.find((b) => b.object.id === hoverId) ?? null;
  const spotlight = selected ?? hovered;

  return (
    <div className="space-y-3" data-testid="atlas-spatial-stage">
      <div
        ref={wrapRef}
        tabIndex={0}
        role="application"
        aria-label="Atlas spatial map"
        onKeyDown={onKeyDown}
        onPointerDown={startDrag}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onPointerLeave={endDrag}
        onPointerCancel={endDrag}
        className="relative w-full overflow-hidden rounded-3xl border border-border/60 bg-background touch-none select-none outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
        style={{ aspectRatio: "1 / 1" }}
      >
        <svg viewBox={`0 0 ${SPACE} ${SPACE}`} className="h-full w-full">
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
                transform={`translate(${offset.x * p} ${offset.y * p}) scale(${1 + (zoom - 1) * p})`}
                className="text-foreground"
              >
                {space.stars
                  .filter((s) => s.layer === layer)
                  .map((s, i) => (
                    <circle
                      key={i}
                      cx={s.x}
                      cy={s.y}
                      r={s.r}
                      className="fill-current"
                      opacity={s.o}
                    />
                  ))}
              </g>
            );
          })}

          <g transform={`translate(${offset.x} ${offset.y}) scale(${zoom})`}>
            {/* rings — the scale ladder */}
            {space.rings.map((ring) => (
              <g key={ring.kind}>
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
                  className="fill-muted-foreground text-[10px] uppercase"
                  letterSpacing="2"
                  opacity={0.6}
                >
                  {ring.label}
                </text>
              </g>
            ))}

            {/* containment — every body is held by Atlas */}
            {space.bodies.map((b) => {
              const dim = spotlight ? spotlight.object.id !== b.object.id : false;
              return (
                <line
                  key={`edge-${b.object.id}`}
                  x1={SPACE_CENTER}
                  y1={SPACE_CENTER}
                  x2={b.x}
                  y2={b.y}
                  className={cn(
                    b.tone === "attention" || b.tone === "unresolved"
                      ? "stroke-warning"
                      : "stroke-primary",
                  )}
                  strokeWidth={dim ? 0.5 : 1.2}
                  strokeOpacity={dim ? 0.08 : 0.3}
                  strokeDasharray={b.luminosity === "dim" || b.luminosity === "dark" ? "4 6" : undefined}
                />
              );
            })}

            {/* the containing whole */}
            <g className="text-primary">
              <circle cx={SPACE_CENTER} cy={SPACE_CENTER} r={165} fill="url(#atlas-core-glow)" />
            </g>
            <circle cx={SPACE_CENTER} cy={SPACE_CENTER} r={26} className="fill-primary" />
            <text
              x={SPACE_CENTER}
              y={SPACE_CENTER + 52}
              textAnchor="middle"
              className="fill-foreground text-[15px] font-semibold"
            >
              {space.root.label}
            </text>

            {/* bodies */}
            {space.bodies.map((b) => {
              const isSelected = b.object.id === selectedId;
              const isHover = b.object.id === hoverId;
              const dim = !!spotlight && !isSelected && !isHover;
              const op = LIGHT_OPACITY[b.luminosity] * (dim ? 0.35 : 1);
              return (
                <g
                  key={b.object.id}
                  className="cursor-pointer"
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
                      b.object.kind === "hub"
                        ? "text-primary"
                        : b.object.kind === "domain"
                          ? "text-info"
                          : "text-accent",
                    )}
                    opacity={isSelected ? 0.6 : dim ? 0.05 : 0.22}
                  />
                  {b.tone && (
                    <circle
                      cx={b.x}
                      cy={b.y}
                      r={b.r + 7}
                      className={cn("fill-none", TONE_STROKE[b.tone])}
                      strokeWidth={1.4}
                      strokeDasharray="2 4"
                      opacity={dim ? 0.15 : 0.75}
                    />
                  )}
                  <circle
                    cx={b.x}
                    cy={b.y}
                    r={isSelected ? b.r + 3 : b.r}
                    className={cn(KIND_FILL[b.object.kind] ?? "fill-muted-foreground")}
                    opacity={op}
                    strokeWidth={isSelected ? 2 : 0}
                    stroke={isSelected ? "currentColor" : undefined}
                  />
                  <text
                    x={b.x}
                    y={b.y + b.r + 15}
                    textAnchor="middle"
                    className="fill-foreground text-[11px] font-medium"
                    opacity={dim ? 0.3 : 0.95}
                  >
                    {b.object.label.length > 20
                      ? `${b.object.label.slice(0, 19)}…`
                      : b.object.label}
                  </text>
                </g>
              );
            })}
          </g>
        </svg>

        {/* camera controls */}
        <div className="absolute right-2 top-2 flex flex-col gap-1">
          {[
            { icon: Plus, label: "Zoom in", act: () => zoomAbout(zoomRef.current * 1.3, SPACE_CENTER, SPACE_CENTER) },
            { icon: Minus, label: "Zoom out", act: () => zoomAbout(zoomRef.current / 1.3, SPACE_CENTER, SPACE_CENTER) },
            { icon: Maximize2, label: "Reset view", act: reset },
          ].map(({ icon: Icon, label, act }) => (
            <button
              key={label}
              type="button"
              aria-label={label}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={act}
              className="grid h-8 w-8 place-items-center rounded-lg border border-border/60 glass text-muted-foreground transition hover:text-foreground"
            >
              <Icon className="h-3.5 w-3.5" />
            </button>
          ))}
        </div>

        <p className="pointer-events-none absolute bottom-2 left-3 text-[9.5px] text-muted-foreground/70">
          drag to pan · scroll to zoom · tap a body · arrows traverse · double-tap to close in
        </p>
      </div>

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

      {/* inspector */}
      <section className="rounded-2xl border border-border/60 glass p-3 space-y-2" data-testid="atlas-spatial-inspector">
        {selected ? (
          <>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[9.5px] uppercase tracking-[0.18em] text-muted-foreground">
                  {selected.ring.label.replace(/s$/, "")} · {LIGHT_LABEL[selected.luminosity]}
                </p>
                <h2 className="text-[14px] font-semibold tracking-tight truncate">
                  {selected.object.label}
                </h2>
              </div>
              <Standing standing={selected.object.standing} />
            </div>
            <p className="text-[11.5px] leading-snug text-muted-foreground">{selected.object.blurb}</p>
            <p className="text-[9.5px] text-muted-foreground/70">{selected.object.source}</p>
            {selected.object.absence && (
              <p className="text-[9.5px] text-warning/80">absence: {selected.object.absence}</p>
            )}

            {selected.signals.length > 0 ? (
              <ul className="space-y-1 pt-1">
                {selected.signals.map((s) => (
                  <li
                    key={s.id}
                    className="rounded-lg border border-border/60 bg-background/40 px-2.5 py-1.5"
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
                className="inline-flex items-center gap-1.5 rounded-xl border border-border/60 px-3 py-1.5 text-[11px] font-semibold hover:bg-muted"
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
                  className="inline-flex items-center gap-1.5 rounded-xl gradient-primary px-3 py-1.5 text-[11px] font-semibold text-primary-foreground shadow-glow"
                >
                  <Compass className="h-3.5 w-3.5" />
                  Open {selected.object.label}
                </Link>
              ) : (
                <span className="text-[10px] text-muted-foreground/80 self-center">
                  No reachable surface in this build.
                </span>
              )}
            </div>
          </>
        ) : (
          <p className="text-[11.5px] text-muted-foreground">
            Tap a body to inspect it. Every object here is a declared hub, domain or building —{" "}
            {STANDING_LABEL["live-registered"].toLowerCase()} bodies burn bright, derived and
            unregistered ones are deliberately faint.
          </p>
        )}
      </section>
    </div>
  );
}
