// Eyes HUD frame — a 2D heads-up projection of an existing EyesProjection.
//
// DEFERRED / PROVISIONAL. This is the near-term wearable target only: a flat
// console that reflows between a compact glanceable band and a full panel.
// No spatial rendering, no anchors, no camera, no device SDK, no WebXR.
//
// The HUD owns NO truth. Every field here is derived from a projection that
// itself derives from adapter observations, and every line carries the source
// it came from so the operator can leave Atlas and go read the real record.
// Handoff is a pointer, never an action: Eyes has no write authority.

import type { EyesProjection } from "./engine";
import type { SourceRef } from "./contracts/observation-adapter.v1";

export type HudDensity = "compact" | "full";

export interface HudStatus {
  /** `watching` · `thin` · `blind` — evidence posture, not a health score. */
  state: "watching" | "thin" | "blind";
  headline: string;
  detail: string;
  observationCount: number;
  sourceCount: number;
  syntheticOnly: boolean;
}

export interface HudLine {
  id: string;
  text: string;
  standing: string;
  /** Which lens or adapter produced this line. */
  origin: string;
  /** Where the underlying record actually lives. */
  source: HudSourceRef | null;
  evidenceCount: number;
  synthetic: boolean;
}

export interface HudSourceRef {
  system: string;
  kind: string;
  externalId: string;
  href: string | null;
}

/** The one thing the operator is being asked to consider, plus its gate. */
export interface HudFocus {
  id: string;
  title: string;
  proposal: string;
  gate: "locked" | "eligible";
  gateReason: string;
  standing: string;
  falsifiedBy: string;
  /** Always a human step. Eyes never executes. */
  nextAction: string;
  sources: readonly HudSourceRef[];
}

export interface HudFrame {
  density: HudDensity;
  status: HudStatus;
  /** What Eyes currently believes, strongest evidence first. */
  context: readonly HudLine[];
  /** What Eyes explicitly does not know. Absence is shown, never hidden. */
  blindSpots: readonly HudLine[];
  focus: HudFocus | null;
  /** Systems the HUD is projecting from. Canonical data stays in them. */
  handoffs: readonly HudHandoff[];
  /** What is currently being projected, and how fresh that projection is. */
  projected: HudProjectionState;
  /** Observation history for the selected source. Empty when none selected. */
  timeline: readonly HudTimelineEntry[];
  /** Rendered verbatim so the HUD can never imply it owns the record. */
  ownershipNotice: string;
}

/** The entity the HUD is currently projecting, plus projection freshness. */
export interface HudProjectionState {
  /** Selected source system, or null when projecting across all of them. */
  selectedSystem: string | null;
  /** Human label for what is on screen. */
  entityLabel: string;
  /** Where that entity actually lives. Null when projecting across systems. */
  entityRef: HudSourceRef | null;
  /** ISO timestamp of the most recent observation in scope, or null. */
  lastObservedAt: string | null;
  observationCount: number;
  systemCount: number;
}

/** One observation, rendered as a timeline tick for the selected source. */
export interface HudTimelineEntry {
  id: string;
  observedAt: string;
  subject: string;
  standing: string;
  summary: string;
  synthetic: boolean;
  source: HudSourceRef | null;
}

export interface HudHandoff {
  system: string;
  label: string;
  method: string;
  freshness: string;
  observationCount: number;
  synthetic: boolean;
  /** Non-null only when the source itself supplied a deep link. */
  href: string | null;
}

const COMPACT_LINES = 2;
const FULL_LINES = 6;

const STANDING_ORDER: Record<string, number> = {
  observed: 4, derived: 3, asserted: 2, inferred: 1, unknown: 0,
};

export const HUD_OWNERSHIP_NOTICE =
  "Projection only. Every line above lives in the system named beside it — Atlas holds no second copy and cannot change it.";

function toHudSource(ref: SourceRef | undefined): HudSourceRef | null {
  if (!ref) return null;
  return {
    system: ref.system,
    kind: ref.kind,
    externalId: ref.externalId,
    href: ref.href ?? null,
  };
}

function sourceForLens(projection: EyesProjection, lensId: string): HudSourceRef | null {
  const result = projection.lensResults.find((r) => r.lensId === lensId);
  const evidenceId = result?.evidence[0]?.observationId;
  const observation = projection.observations.find((o) => o.id === evidenceId);
  return toHudSource(observation?.sourceRef);
}

function buildStatus(projection: EyesProjection): HudStatus {
  const observationCount = projection.observations.length;
  const sourceCount = projection.adapters.filter((a) => a.observationCount > 0).length;

  if (observationCount === 0) {
    return {
      state: "blind",
      headline: "Nothing observed",
      detail: projection.sufficiency.reason,
      observationCount,
      sourceCount,
      syntheticOnly: projection.allSynthetic,
    };
  }

  const sufficient = projection.sufficiency.sufficiencyAt !== null;
  return {
    state: sufficient ? "watching" : "thin",
    headline: sufficient ? "Watching" : "Watching · evidence still thin",
    detail: projection.sufficiency.reason,
    observationCount,
    sourceCount,
    syntheticOnly: projection.allSynthetic,
  };
}

function buildFocus(projection: EyesProjection): HudFocus | null {
  const ranked = [...projection.recommendations].sort((a, b) => {
    if (a.gate.state !== b.gate.state) return a.gate.state === "eligible" ? -1 : 1;
    return (STANDING_ORDER[b.standing] ?? 0) - (STANDING_ORDER[a.standing] ?? 0);
  });
  const top = ranked[0];
  if (!top) return null;

  const sources = top.basedOnLensResultIds
    .map((id) => projection.lensResults.find((r) => r.id === id)?.lensId)
    .filter((lensId) => Boolean(lensId))
    .map((lensId) => sourceForLens(projection, String(lensId)))
    .filter((s): s is HudSourceRef => s !== null);

  const nextAction =
    top.gate.state === "eligible"
      ? "Read the source record, then decide. Atlas will not act on this."
      : "Nothing to do yet. Eyes has not watched long enough to advise.";

  return {
    id: top.id,
    title: top.title,
    proposal: top.proposal,
    gate: top.gate.state,
    gateReason: top.gate.reason,
    standing: top.standing,
    falsifiedBy: top.falsifiedBy,
    nextAction,
    sources: dedupeSources(sources),
  };
}

function dedupeSources(sources: readonly HudSourceRef[]): HudSourceRef[] {
  const seen = new Set<string>();
  const out: HudSourceRef[] = [];
  for (const s of sources) {
    const key = `${s.system}:${s.kind}:${s.externalId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(s);
  }
  return out;
}

/**
 * Derive a HUD frame. Pure: same projection and density in, same frame out.
 */
export function buildHudFrame(
  projection: EyesProjection,
  density: HudDensity,
  options: { selectedSystem?: string | null } = {},
): HudFrame {
  const limit = density === "compact" ? COMPACT_LINES : FULL_LINES;
  const selectedSystem = options.selectedSystem ?? null;
  const inScope = (source: HudSourceRef | null) =>
    selectedSystem === null || source?.system === selectedSystem;

  const context: HudLine[] = [...projection.knows]
    .sort((a, b) => {
      const s = (STANDING_ORDER[b.standing] ?? 0) - (STANDING_ORDER[a.standing] ?? 0);
      return s !== 0 ? s : b.evidenceCount - a.evidenceCount;
    })
    .map((k, index) => ({
      id: `${k.lens}-${index}`,
      text: k.statement,
      standing: k.standing,
      origin: k.lens,
      source: sourceForLens(projection, k.lens),
      evidenceCount: k.evidenceCount,
      synthetic: k.synthetic,
    }))
    .filter((line) => inScope(line.source))
    .slice(0, limit);

  const blindSpots: HudLine[] = projection.doesNotKnow
    .slice(0, density === "compact" ? 1 : FULL_LINES)
    .map((u, index) => ({
      id: `${u.raisedBy}-${u.field}-${index}`,
      text: `${u.field} — ${u.absence}${u.note ? ` · ${u.note}` : ""}`,
      standing: "unknown",
      origin: u.raisedBy,
      source: null,
      evidenceCount: 0,
      synthetic: projection.allSynthetic,
    }));

  const handoffs: HudHandoff[] = projection.adapters.map((a) => {
    const observation = projection.observations.find((o) => o.adapterId === a.adapterId);
    return {
      system: observation?.sourceRef.system ?? a.adapterId,
      label: a.name,
      method: a.method,
      freshness: a.freshness.state,
      observationCount: a.observationCount,
      synthetic: a.synthetic,
      href: observation?.sourceRef.href ?? null,
    };
  });

  const scopedObservations = projection.observations
    .filter((o) => selectedSystem === null || o.sourceRef.system === selectedSystem)
    .slice()
    .sort((a, b) => Date.parse(b.observedAt) - Date.parse(a.observedAt));

  const lastObservedAt = scopedObservations[0]?.observedAt ?? null;
  const systems = new Set(projection.observations.map((o) => o.sourceRef.system));

  const projected: HudProjectionState = {
    selectedSystem,
    entityLabel:
      selectedSystem === null
        ? `All sources (${systems.size})`
        : (handoffs.find((h) => h.system === selectedSystem)?.label ?? selectedSystem),
    entityRef: selectedSystem === null ? null : toHudSource(scopedObservations[0]?.sourceRef),
    lastObservedAt,
    observationCount: scopedObservations.length,
    systemCount: systems.size,
  };

  const timeline: HudTimelineEntry[] =
    selectedSystem === null
      ? []
      : scopedObservations.slice(0, density === "compact" ? 3 : 8).map((o) => ({
          id: o.id,
          observedAt: o.observedAt,
          subject: o.subject,
          standing: o.standing,
          summary: Object.entries(o.facts)
            .slice(0, 3)
            .map(([k, v]) => `${k}: ${String(v)}`)
            .join(" · "),
          synthetic: o.synthetic,
          source: toHudSource(o.sourceRef),
        }));

  return {
    density,
    status: buildStatus(projection),
    context,
    blindSpots,
    focus: buildFocus(projection),
    handoffs,
    projected,
    timeline,
    ownershipNotice: HUD_OWNERSHIP_NOTICE,
  };
}
