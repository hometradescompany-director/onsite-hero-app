// Client-safe types and projection helpers. No registry declarations or overview builder.
import type { AbsenceKind } from "@/modules/software/types";
import type { AtlasObservation } from "./observation";

/**
 * Self-representation standing. Deliberately expressed in the project's
 * existing epistemic register: a thing is either registered and live, derived
 * from a declaration, known in code but not registered, or unknown.
 */
export type AtlasStanding =
  "live-registered" | "projected-or-derived" | "known-not-registered" | "unknown";

export const STANDING_LABEL: Record<AtlasStanding, string> = {
  "live-registered": "Live · registered",
  "projected-or-derived": "Projected · derived",
  "known-not-registered": "Known · not registered",
  unknown: "Unknown",
};

export type AtlasObjectKind = "atlas" | "hub" | "domain" | "building" | "module";

/** The five permanent pillars, plus a typed absence when none is established. */
export type AtlasPillar =
  "operations" | "intelligence" | "communication" | "strategy" | "steward" | "unresolved";

export const PILLAR_ORDER: readonly AtlasPillar[] = [
  "operations",
  "intelligence",
  "communication",
  "strategy",
  "steward",
  "unresolved",
];

export const PILLAR_LABEL: Record<AtlasPillar, string> = {
  operations: "Operations",
  intelligence: "Intelligence",
  communication: "Communication",
  strategy: "Strategy",
  steward: "Steward",
  unresolved: "Pillar not yet set",
};

export type SignalTone = "attention" | "building" | "steady" | "unresolved";

export interface AtlasSignal {
  id: string;
  objectId: string;
  label: string;
  detail: string;
  tone: SignalTone;
  /** The declared state this signal was read from. Never a fabricated metric. */
  basis: string;
  /**
   * Present only when the signal reports missing evidence rather than a
   * degraded condition. States exactly which declaration is absent.
   */
  evidenceNeeded?: string;
  /** Concrete action label for the triage row, when one can be named. */
  actionLabel?: string;
  /** Existing inspection surface where that evidence is recorded today. */
  actionTo?: string;
}

export interface AtlasHomeObject {
  id: string;
  kind: AtlasObjectKind;
  label: string;
  blurb: string;
  standing: AtlasStanding;
  /** Declared origin of this object's truth. */
  source: string;
  /** Route only when a real surface exists today. */
  to?: string;
  /** Typed absence whenever standing is not live-registered. */
  absence?: AbsenceKind;
  parentId?: string;
  /** Owner pillar, for modules only. Read from the subsystem map, never guessed. */
  pillar?: AtlasPillar;
  /** Relative weight for spatial layout only. Carries no authority. */
  mass: number;
}

export interface AtlasHomeModel {
  root: AtlasHomeObject;
  objects: AtlasHomeObject[];
  signals: AtlasSignal[];
}

/**
 * Overlay runtime observations onto the declared projection.
 *
 * An observation can only speak about an object the manifests already declare,
 * it always carries its own source, and it replaces nothing silently: an
 * observed standing is shown as observed, and an observed signal joins the
 * declared ones rather than hiding them.
 */
export function applyObservations(
  model: AtlasHomeModel,
  live: readonly AtlasObservation[],
): AtlasHomeModel {
  if (live.length === 0) return model;

  const byId = new Map(model.objects.map((o) => [o.id, o]));
  const objects = model.objects.map((o) => ({ ...o }));
  const objectIndex = new Map(objects.map((o) => [o.id, o]));
  const signals = [...model.signals];
  let root = model.root;

  for (const obs of live) {
    if (!byId.has(obs.objectId)) continue; // never invent an object
    const target = objectIndex.get(obs.objectId)!;
    if (obs.standing) {
      target.standing = obs.standing;
      target.absence = obs.standing === "live-registered" ? undefined : target.absence;
      target.source = `${obs.source} · observed ${new Date(obs.at).toISOString()}`;
      if (target.id === model.root.id) root = target;
    }
    if (obs.signal) {
      signals.push({
        id: `obs:${obs.id}`,
        objectId: obs.objectId,
        label: obs.signal.label,
        detail: obs.signal.detail,
        tone: obs.signal.tone,
        basis: obs.signal.basis,
      });
    }
  }

  return { root, objects, signals };
}

/** Objects grouped for the spatial view. Same identities as the flat list. */
export function spatialRings(model: AtlasHomeModel) {
  return {
    hubs: model.objects.filter((o) => o.kind === "hub"),
    domains: model.objects.filter((o) => o.kind === "domain"),
    buildings: model.objects.filter((o) => o.kind === "building"),
    modules: model.objects.filter((o) => o.kind === "module"),
  };
}

/** Signals ordered for the operational view. Same identities as the spatial view. */
export function operationalSignals(model: AtlasHomeModel): AtlasSignal[] {
  const order: Record<SignalTone, number> = { attention: 0, unresolved: 1, building: 2, steady: 3 };
  return [...model.signals].sort(
    (a, b) => order[a.tone] - order[b.tone] || a.label.localeCompare(b.label),
  );
}

// ── Needs attention ──────────────────────────────────────────────────────
//
// A triage view over signals that already exist. It classifies, orders and
// routes them; it never creates a signal, escalates a tone or invents a
// severity that the underlying declaration does not support.

export type AttentionSource = "registry" | "heartbeat" | "provenance" | "declaration";

/**
 * A degraded condition is something that is declared to be going wrong. An
 * evidence gap is something Atlas simply has not been told yet. They are
 * shown apart so an unknown is never presented as an outage.
 */
export type AttentionKind = "degraded" | "evidence-gap";

/** The only surface used when a signal names no object route and no gap route. */
export const ATTENTION_FALLBACK_ROUTE = "/more/software/products";

export interface AttentionItem {
  id: string;
  objectId: string;
  label: string;
  detail: string;
  tone: SignalTone;
  basis: string;
  /** Which declared family the basis came from. Derived from basis text only. */
  source: AttentionSource;
  kind: AttentionKind;
  /** Exact declaration that is missing, for evidence gaps only. */
  evidenceNeeded?: string;
  /** Always present: every row carries one consistent, existing destination. */
  to: string;
  actionLabel: string;
  objectLabel: string;
}

/** Classify a signal basis into its declared family. No inference beyond text. */
export function attentionSource(basis: string): AttentionSource {
  if (/RegistryDefinition|REGISTRY_MANIFEST|IndustryHub/.test(basis)) return "registry";
  if (/health/i.test(basis)) return "heartbeat";
  if (/ALL_NODES|registry\.ts|provenance/i.test(basis)) return "provenance";
  return "declaration";
}

/**
 * Degraded or unresolved areas only. `building` and `steady` signals are
 * progress, not problems, and are deliberately excluded.
 */
export function attentionQueue(model: AtlasHomeModel): AttentionItem[] {
  const byId = new Map(model.objects.map((o) => [o.id, o]));
  const order: Record<SignalTone, number> = { attention: 0, unresolved: 1, building: 2, steady: 3 };

  return model.signals
    .filter((s) => s.tone === "attention" || s.tone === "unresolved")
    .map((s) => {
      const obj = byId.get(s.objectId);
      const objectLabel = obj?.label ?? s.objectId;
      const kind: AttentionKind = s.evidenceNeeded ? "evidence-gap" : "degraded";
      // Routing never invents ownership: the gap route, then the object's own
      // declared surface, then one shared existing inspection surface.
      const to = s.actionTo ?? obj?.to ?? ATTENTION_FALLBACK_ROUTE;
      return {
        id: s.id,
        objectId: s.objectId,
        label: s.label,
        detail: s.detail,
        tone: s.tone,
        basis: s.basis,
        source: attentionSource(s.basis),
        kind,
        ...(s.evidenceNeeded ? { evidenceNeeded: s.evidenceNeeded } : {}),
        to,
        actionLabel: s.actionLabel ?? `Triage ${objectLabel}`,
        objectLabel,
      } satisfies AttentionItem;
    })
    .sort(
      (a, b) =>
        order[a.tone] - order[b.tone] ||
        a.source.localeCompare(b.source) ||
        a.label.localeCompare(b.label),
    );
}

/** Degraded conditions and evidence gaps, counted apart. */
export function attentionSplit(items: AttentionItem[]): {
  degraded: AttentionItem[];
  evidenceGaps: AttentionItem[];
} {
  return {
    degraded: items.filter((i) => i.kind === "degraded"),
    evidenceGaps: items.filter((i) => i.kind === "evidence-gap"),
  };
}

/** Counts per source, for a compact header. */
export function attentionSummary(items: AttentionItem[]): Record<AttentionSource, number> {
  const base: Record<AttentionSource, number> = {
    registry: 0,
    heartbeat: 0,
    provenance: 0,
    declaration: 0,
  };
  for (const i of items) base[i.source] += 1;
  return base;
}
