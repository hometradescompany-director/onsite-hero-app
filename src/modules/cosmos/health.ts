// Cosmos health overlays — pure derivation.
//
// Doctrine: Cosmos owns no data. An overlay may only re-colour bodies using
// telemetry captured elsewhere (system_events, devices). If telemetry is
// absent for a body, the overlay says "unknown" — it never guesses.
//
//   decay       how long since the body's registries last emitted
//   liveness    declared status vs observed evidence
//   throughput  event volume in the telemetry window

import { REGISTRY_MANIFEST } from "@/modules/registry";
import type { RegistryDefinition } from "@/modules/registry/types";
import type { CosmosNode } from "./types";

export type CosmosLayer = "none" | "decay" | "liveness" | "throughput";

export type HealthSeverity = "ok" | "watch" | "warn" | "critical" | "unknown";

export interface CosmosTelemetry {
  /** ISO instant the snapshot was taken. */
  capturedAt: string;
  /** Size of the observation window, in hours. */
  windowHours: number;
  /** Events observed in the window, keyed by registry kind. */
  eventCounts: Record<string, number>;
  /** Most recent event instant per registry kind (any age, not just window). */
  lastEventAt: Record<string, string | null>;
  /** Device heartbeat standing, used by the `device` registry. */
  devices: {
    total: number;
    live: number;
    idle: number;
    stale: number;
    silent: number;
    neverSeen: number;
  };
}

export const EMPTY_TELEMETRY: CosmosTelemetry = {
  capturedAt: new Date(0).toISOString(),
  windowHours: 168,
  eventCounts: {},
  lastEventAt: {},
  devices: { total: 0, live: 0, idle: 0, stale: 0, silent: 0, neverSeen: 0 },
};

export interface NodeHealth {
  severity: HealthSeverity;
  /** 0..1 overlay intensity — drives glow/size, never truth. */
  intensity: number;
  /** Short readout, e.g. "18h since last event". */
  label: string;
  /** One sentence of why. */
  detail: string;
  /** Raw measure for sorting attention lists (higher = worse, except throughput). */
  score: number;
}

export const SEVERITY_ORDER: HealthSeverity[] = [
  "unknown",
  "ok",
  "watch",
  "warn",
  "critical",
];

export const SEVERITY_LABEL: Record<HealthSeverity, string> = {
  ok: "Healthy",
  watch: "Watch",
  warn: "Needs attention",
  critical: "Critical",
  unknown: "No telemetry",
};

/** Tailwind token class fragments per severity. */
export const SEVERITY_TOKEN: Record<HealthSeverity, string> = {
  ok: "success",
  watch: "info",
  warn: "warning",
  critical: "destructive",
  unknown: "muted-foreground",
};

const worse = (a: HealthSeverity, b: HealthSeverity) =>
  SEVERITY_ORDER.indexOf(a) >= SEVERITY_ORDER.indexOf(b) ? a : b;

/** Registry kind projected by a moon/belt body, if any. */
export function registryKindFor(node: CosmosNode): string | null {
  const m = /^(?:registry|belt):(.+)$/.exec(node.id);
  return m ? m[1] : null;
}

function registryFor(kind: string): RegistryDefinition | undefined {
  return REGISTRY_MANIFEST.find((r) => r.kind === kind);
}

function hoursSince(iso: string | null | undefined, now: number): number | null {
  if (!iso) return null;
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return null;
  return Math.max(0, (now - t) / 3_600_000);
}

function humanAge(hours: number): string {
  if (hours < 1) return `${Math.round(hours * 60)}m`;
  if (hours < 48) return `${Math.round(hours)}h`;
  return `${Math.round(hours / 24)}d`;
}

/** Decay: silence measured against what the registry claims to be. */
function decayHealth(
  registry: RegistryDefinition,
  telemetry: CosmosTelemetry,
  now: number,
): NodeHealth {
  const age = hoursSince(telemetry.lastEventAt[registry.kind], now);

  if (age === null) {
    if (registry.status === "live" || registry.status === "partial") {
      return {
        severity: "critical",
        intensity: 1,
        label: "never emitted",
        detail: `${registry.name} is declared ${registry.status} but has never written an event.`,
        score: Number.MAX_SAFE_INTEGER,
      };
    }
    return {
      severity: "unknown",
      intensity: 0.15,
      label: "no events yet",
      detail: `${registry.name} is ${registry.status}; silence is expected until it graduates.`,
      score: 0,
    };
  }

  // Expected cadence widens as the contract weakens.
  const budget = registry.status === "live" ? 24 : registry.status === "partial" ? 72 : 336;
  const ratio = age / budget;
  const severity: HealthSeverity =
    ratio < 0.5 ? "ok" : ratio < 1 ? "watch" : ratio < 3 ? "warn" : "critical";

  return {
    severity,
    intensity: Math.min(1, ratio / 3),
    label: `${humanAge(age)} silent`,
    detail: `Last ${registry.name} event ${humanAge(age)} ago against a ${budget}h cadence for ${registry.status} registries.`,
    score: age,
  };
}

/** Liveness: declared status against observed evidence. */
function livenessHealth(
  registry: RegistryDefinition,
  telemetry: CosmosTelemetry,
): NodeHealth {
  if (registry.kind === "device") {
    const d = telemetry.devices;
    if (d.total === 0) {
      return {
        severity: "unknown",
        intensity: 0.15,
        label: "no devices",
        detail: "No devices are registered, so no heartbeat can be observed.",
        score: 0,
      };
    }
    const dark = d.stale + d.silent + d.neverSeen;
    const share = dark / d.total;
    const severity: HealthSeverity =
      share === 0 ? "ok" : share < 0.25 ? "watch" : share < 0.6 ? "warn" : "critical";
    return {
      severity,
      intensity: share,
      label: `${d.live}/${d.total} live`,
      detail: `${dark} of ${d.total} devices are stale, silent or never seen.`,
      score: dark,
    };
  }

  const observed = (telemetry.eventCounts[registry.kind] ?? 0) > 0;

  if (registry.status === "live") {
    return observed
      ? {
          severity: "ok",
          intensity: 0,
          label: "live · observed",
          detail: `${registry.name} is live and emitting.`,
          score: 0,
        }
      : {
          severity: "critical",
          intensity: 1,
          label: "live · unobserved",
          detail: `${registry.name} claims live status but emitted nothing in the last ${telemetry.windowHours}h.`,
          score: 100,
        };
  }
  if (registry.status === "partial") {
    return {
      severity: observed ? "watch" : "warn",
      intensity: observed ? 0.35 : 0.7,
      label: observed ? "partial · emitting" : "partial · quiet",
      detail: `${registry.name} is partially implemented${observed ? " and emitting" : " and silent"}.`,
      score: observed ? 30 : 60,
    };
  }
  if (registry.status === "contract") {
    return {
      severity: "watch",
      intensity: 0.3,
      label: "contract only",
      detail: `${registry.name} has a contract but no implementation.`,
      score: 20,
    };
  }
  return {
    severity: "unknown",
    intensity: 0.1,
    label: "planned",
    detail: `${registry.name} is declared but not yet built.`,
    score: 0,
  };
}

/** Throughput: event volume in the window, normalised across the map. */
function throughputHealth(
  registry: RegistryDefinition,
  telemetry: CosmosTelemetry,
  peak: number,
): NodeHealth {
  const count = telemetry.eventCounts[registry.kind] ?? 0;
  const perDay = count / Math.max(1, telemetry.windowHours / 24);
  const intensity = peak > 0 ? Math.min(1, count / peak) : 0;

  if (count === 0) {
    return {
      severity: registry.status === "live" ? "warn" : "unknown",
      intensity: 0,
      label: "0 events",
      detail: `${registry.name} recorded no events in the last ${telemetry.windowHours}h.`,
      score: 0,
    };
  }
  return {
    severity: "ok",
    intensity,
    label: `${count} · ${perDay.toFixed(1)}/day`,
    detail: `${count} ${registry.name} events in the last ${telemetry.windowHours}h.`,
    score: count,
  };
}

function leafHealth(
  layer: Exclude<CosmosLayer, "none">,
  registry: RegistryDefinition,
  telemetry: CosmosTelemetry,
  now: number,
  peak: number,
): NodeHealth {
  if (layer === "decay") return decayHealth(registry, telemetry, now);
  if (layer === "liveness") return livenessHealth(registry, telemetry);
  return throughputHealth(registry, telemetry, peak);
}

/** Peak event count across the manifest — the normalisation baseline. */
function peakCount(telemetry: CosmosTelemetry): number {
  return REGISTRY_MANIFEST.reduce(
    (max, r) => Math.max(max, telemetry.eventCounts[r.kind] ?? 0),
    0,
  );
}

export interface CosmosHealthMap {
  byNodeId: Map<string, NodeHealth>;
  /** Bodies sorted worst-first, for the attention list. */
  attention: Array<{ node: CosmosNode; health: NodeHealth }>;
  counts: Record<HealthSeverity, number>;
}

/**
 * Walk the projection and attach an overlay reading to every body.
 * Composite bodies (galaxy/system/planet) inherit the worst reading of
 * their descendants and the aggregate of their throughput.
 */
export function computeCosmosHealth(
  root: CosmosNode,
  layer: Exclude<CosmosLayer, "none">,
  telemetry: CosmosTelemetry,
): CosmosHealthMap {
  const now = Date.parse(telemetry.capturedAt) || Date.now();
  const peak = peakCount(telemetry);
  const byNodeId = new Map<string, NodeHealth>();
  const attention: Array<{ node: CosmosNode; health: NodeHealth }> = [];
  const counts: Record<HealthSeverity, number> = {
    ok: 0,
    watch: 0,
    warn: 0,
    critical: 0,
    unknown: 0,
  };

  const walk = (node: CosmosNode): NodeHealth => {
    const kind = registryKindFor(node);
    const registry = kind ? registryFor(kind) : undefined;

    const childReadings = node.children.map(walk);

    let reading: NodeHealth;
    if (registry) {
      reading = leafHealth(layer, registry, telemetry, now, peak);
    } else if (childReadings.length > 0) {
      const severity = childReadings.reduce<HealthSeverity>(
        (acc, c) => worse(acc, c.severity),
        "unknown",
      );
      const worstCount = childReadings.filter((c) => c.severity === severity).length;
      const total =
        layer === "throughput"
          ? childReadings.reduce((sum, c) => sum + c.score, 0)
          : Math.max(...childReadings.map((c) => c.score));
      reading = {
        severity,
        intensity:
          layer === "throughput"
            ? Math.min(1, childReadings.reduce((s, c) => s + c.intensity, 0) / Math.max(1, childReadings.length) * 1.4)
            : Math.max(...childReadings.map((c) => c.intensity), 0),
        label:
          layer === "throughput"
            ? `${total} events`
            : `${worstCount} × ${SEVERITY_LABEL[severity].toLowerCase()}`,
        detail:
          layer === "throughput"
            ? `${total} events across ${childReadings.length} descendant bodies.`
            : `Worst descendant reading: ${SEVERITY_LABEL[severity].toLowerCase()} (${worstCount} of ${childReadings.length}).`,
        score: total,
      };
    } else {
      reading = {
        severity: "unknown",
        intensity: 0,
        label: "no registries",
        detail: "This body owns no registry, so no telemetry attaches to it.",
        score: 0,
      };
    }

    byNodeId.set(node.id, reading);
    if (node.kind !== "universe") {
      counts[reading.severity] += 1;
      if (registry && (reading.severity === "warn" || reading.severity === "critical")) {
        attention.push({ node, health: reading });
      }
    }
    return reading;
  };

  walk(root);

  attention.sort((a, b) => {
    const s =
      SEVERITY_ORDER.indexOf(b.health.severity) - SEVERITY_ORDER.indexOf(a.health.severity);
    return s !== 0 ? s : b.health.score - a.health.score;
  });

  return { byNodeId, attention, counts };
}
