import { useMemo } from "react";
import {
  auditCompleteness,
  emphasisFor,
  scaleOf,
} from "@/modules/auditability/contract";
import {
  OBSERVABILITY_LABEL,
  type AuditableBody,
  type ObservabilityState,
  type SpiralDirection,
} from "@/modules/auditability/types";
import { buildSpiral } from "./spiral-geometry";
import type { Liveness } from "@/modules/auditability/lib/heartbeat";

/** Core brightness per liveness rung — the same ladder Cosmos glow uses. */
const LIVENESS_LUMINOSITY: Record<Liveness, number> = {
  live: 1,
  idle: 0.85,
  stale: 0.6,
  silent: 0.4,
  never_seen: 0.28,
};

/**
 * Each epistemic state gets its own stroke signature. Observed is solid,
 * inferred is long-dashed, expected is finely dotted, unobserved is a ghost
 * trace. The four are never collapsed into one another (C16).
 */
const STATE_DASH: Record<ObservabilityState, string | undefined> = {
  observed: undefined,
  inferred: "7 4",
  expected: "1.5 5",
  unobserved: "0.5 6",
};

const STATE_OPACITY: Record<ObservabilityState, number> = {
  observed: 1,
  inferred: 0.78,
  expected: 0.55,
  unobserved: 0.3,
};

export interface SpiralCoreProps {
  body: AuditableBody;
  /** Rendered size in px. */
  size?: number;
  /** Override the level's natural emphasis. */
  direction?: SpiralDirection;
  /** Ambient rotation. Disabled automatically for reduced motion. */
  animate?: boolean;
  className?: string;
  /** Opens the independent audit of this body. */
  onAudit?: () => void;
}

const VIEW = 200;
const C = VIEW / 2;

/**
 * The glowing core with spiral arms — the same body shape at every level of
 * Atlas. Arms are real: inward arms are declared origins, outward arms are
 * declared consequences, ring dots are relationships, core brightness is
 * observed audit completeness. Nothing here is decoration.
 */
export function SpiralCore({
  body,
  size = 220,
  direction,
  animate = true,
  className,
  onAudit,
}: SpiralCoreProps) {
  const level = body.identity.level;
  const emphasis = direction ?? emphasisFor(level);
  const scale = scaleOf(level);
  const { ratio, missing, states } = auditCompleteness(body);
  const stateOf = (field: string): ObservabilityState =>
    states[field] ?? "unobserved";

  // Observed liveness dims the core. An unobserved heartbeat neither brightens
  // nor darkens it — silence is never rendered as health.
  const pulse = body.heartbeat.observed
    ? LIVENESS_LUMINOSITY[body.heartbeat.value.liveness]
    : 0.7;
  const heartbeatState: ObservabilityState = body.heartbeat.state;

  const origins = body.origin.observed ? body.origin.value : [];
  const consequences = body.consequence.observed ? body.consequence.value : [];
  const events = body.eventTimeline.observed ? body.eventTimeline.value : [];
  const edges = body.edgeTimeline.observed ? body.edgeTimeline.value : [];

  const inwardCount = Math.min(5, Math.max(emphasis === "outward" ? 1 : 2, origins.length));
  const outwardCount = Math.min(
    5,
    Math.max(emphasis === "inward" ? 1 : 2, consequences.length),
  );

  const coreRadius = 14 + scale * 12;
  const arms = useMemo(
    () =>
      buildSpiral({
        cx: C,
        cy: C,
        coreRadius,
        reach: 82,
        inwardCount,
        outwardCount,
      }),
    [coreRadius, inwardCount, outwardCount],
  );

  // Relationship ring: one dot per binding, capped so the glyph stays legible.
  const ringDots = useMemo(() => {
    const n = Math.min(18, edges.length);
    return Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2;
      return {
        x: C + Math.cos(a) * 64,
        y: C + Math.sin(a) * 64 * 0.72,
        inbound: edges[i]?.direction === "inbound",
      };
    });
  }, [edges]);

  const gid = `spiral-core-${body.identity.kind}-${body.identity.id}`.replace(
    /[^a-zA-Z0-9-]/g,
    "-",
  );

  const label =
    `${body.identity.label} — ${level} level. ` +
    `${events.length} events, ${edges.length} relationships, ` +
    `${origins.length} declared origins, ${consequences.length} declared consequences.` +
    ` Origin ${OBSERVABILITY_LABEL[stateOf("origin")].toLowerCase()}, ` +
    `consequence ${OBSERVABILITY_LABEL[stateOf("consequence")].toLowerCase()}, ` +
    `pulse ${OBSERVABILITY_LABEL[heartbeatState].toLowerCase()}.` +
    (missing.length ? ` Unobserved: ${missing.join(", ")}.` : "");

  const Wrapper = onAudit ? "button" : "div";

  return (
    <Wrapper
      {...(onAudit ? { type: "button" as const, onClick: onAudit } : {})}
      aria-label={onAudit ? `Audit ${body.identity.label}` : label}
      className={`relative inline-flex items-center justify-center ${onAudit ? "cursor-pointer transition hover:opacity-90" : ""} ${className ?? ""}`}
      style={{ width: size, height: size }}
    >
      <svg
        viewBox={`0 0 ${VIEW} ${VIEW}`}
        className="h-full w-full overflow-visible text-primary"
        role="img"
        aria-label={label}
      >
        <defs>
          <radialGradient id={`${gid}-core`}>
            <stop offset="0%" stopColor="currentColor" stopOpacity={0.55 + ratio * 0.45} />
            <stop offset="45%" stopColor="currentColor" stopOpacity={0.18 * ratio + 0.04} />
            <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
          </radialGradient>
        </defs>

        <g
          className={animate ? "spiral-core-rotate motion-reduce:animate-none" : undefined}
          style={{ transformOrigin: `${C}px ${C}px` }}
        >
          {/* relationship ring — one dot per binding */}
          <ellipse
            cx={C}
            cy={C}
            rx={64}
            ry={64 * 0.72}
            className="fill-none stroke-border"
            strokeWidth={0.7}
            strokeDasharray="3 7"
          />
          {ringDots.map((d, i) => (
            <circle
              key={i}
              cx={d.x}
              cy={d.y}
              r={d.inbound ? 1.8 : 2.4}
              className={d.inbound ? "fill-accent" : "fill-primary"}
              opacity={0.85 * STATE_OPACITY[stateOf("relationships")]}
            />
          ))}

          {/* spiral arms — inward reads to origin, outward reads to consequence */}
          {arms.map((arm, i) => {
            const emphasised =
              emphasis === "both" || emphasis === arm.direction;
            const armState = stateOf(
              arm.direction === "inward" ? "origin" : "consequence",
            );
            const base = emphasised ? 0.55 + ratio * 0.35 : 0.22;
            return (
              <path
                key={i}
                d={arm.path}
                fill="none"
                className={
                  arm.direction === "inward" ? "stroke-primary" : "stroke-accent"
                }
                strokeWidth={emphasised ? 1.6 : 0.8}
                strokeOpacity={base * STATE_OPACITY[armState]}
                strokeDasharray={STATE_DASH[armState]}
                strokeLinecap="round"
              />
            );
          })}
        </g>

        {/* the core itself — brightness is observed audit completeness,
            dimmed by observed liveness (one measured meaning everywhere). */}
        <circle cx={C} cy={C} r={78} fill={`url(#${gid}-core)`} />
        <circle
          cx={C}
          cy={C}
          r={coreRadius}
          className="fill-primary"
          opacity={(0.35 + ratio * 0.65) * pulse}
        />
        {ratio < 1 && (
          <circle
            cx={C}
            cy={C}
            r={coreRadius + 5}
            className="fill-none stroke-muted-foreground"
            strokeWidth={0.9}
            strokeDasharray={STATE_DASH[heartbeatState] ?? "2 4"}
          />
        )}
      </svg>
    </Wrapper>
  );
}
