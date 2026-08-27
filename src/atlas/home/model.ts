// Atlas Home — the domain-neutral middle layer between the public landing
// page and every hub.
//
// This module owns NO data. It is a pure projection over state that already
// exists elsewhere:
//   - INDUSTRY_HUBS      (src/atlas/manifest.ts)      industry projections
//   - CONSOLE_MANIFEST   (src/modules/consoles)       domains + consoles
//   - REGISTRY_MANIFEST  (src/modules/registry)       registries + status
//   - PRODUCTS / MODULES (src/modules/software)       declared buildings
//
// Anything implemented in code but absent from those sources is reported as
// known-but-unregistered using the project's typed-absence vocabulary. It is
// never promoted into live Atlas state, and no metric is invented here.

import { INDUSTRY_HUBS } from "../manifest";
import { CONSOLE_MANIFEST, consolesForDomain } from "@/modules/consoles/manifest";
import { REGISTRY_MANIFEST } from "@/modules/registry";
import { ALL_NODES, MODULES, PRODUCTS } from "@/modules/software/registry";
import type { AbsenceKind } from "@/modules/software/types";
import { listAtlasObservations } from "./observation";


/**
 * Self-representation standing. Deliberately expressed in the project's
 * existing epistemic register: a thing is either registered and live, derived
 * from a declaration, known in code but not registered, or unknown.
 */
export type AtlasStanding =
  | "live-registered"
  | "projected-or-derived"
  | "known-not-registered"
  | "unknown";

export const STANDING_LABEL: Record<AtlasStanding, string> = {
  "live-registered": "Live · registered",
  "projected-or-derived": "Projected · derived",
  "known-not-registered": "Known · not registered",
  unknown: "Unknown",
};

export type AtlasObjectKind = "atlas" | "hub" | "domain" | "building";

export type SignalTone = "attention" | "building" | "steady" | "unresolved";

export interface AtlasSignal {
  id: string;
  objectId: string;
  label: string;
  detail: string;
  tone: SignalTone;
  /** The declared state this signal was read from. Never a fabricated metric. */
  basis: string;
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
  /** Relative weight for spatial layout only. Carries no authority. */
  mass: number;
}

export interface AtlasHomeModel {
  root: AtlasHomeObject;
  objects: AtlasHomeObject[];
  signals: AtlasSignal[];
}

/**
 * Buildings implemented in this repository that Atlas can reach by route.
 * Registration is *checked* against the software registry rather than
 * asserted here, so this table cannot drift into a false claim.
 */
const CODE_BUILDINGS: { id: string; name: string; blurb: string; path: string; to: string }[] = [
  {
    id: "building.software",
    name: "Software Hub",
    blurb: "Software as a living system: products, repositories, causality, stewardship.",
    path: "src/modules/software",
    to: "/more/software",
  },
  {
    id: "building.diamond",
    name: "Diamond",
    blurb: "Governed security validation under mutual constraint.",
    path: "src/modules/diamond",
    to: "/more/diamond",
  },
  {
    id: "building.cosmos",
    name: "Cosmos",
    blurb: "Spatial projection of the substrate.",
    path: "src/modules/cosmos",
    to: "/atlas/map",
  },
  {
    id: "building.registry",
    name: "Registry Framework",
    blurb: "Universal Registry Framework: seven duties per registry.",
    path: "src/modules/registry",
    to: "/more/registry",
  },
  {
    id: "building.gateway",
    name: "Atlas Gateway",
    blurb: "Capability grants, tokens, proposal queue, PII refusal.",
    path: "src/modules/gateway",
    to: "/more/gateway",
  },
  {
    id: "building.cropzero",
    name: "CropZero",
    blurb: "Semantic reframing protocol and reference engine. Platform-neutral by design.",
    path: "src/cropzero",
    to: "/more/cropzero",
  },
  {
    id: "building.witness",
    name: "Witness",
    blurb: "Offline-first tamper-evident field observation protocol.",
    path: "src/witness",
    to: "/more/witness",
  },
];

/** True when the software registry actually declares a node with this name. */
export function isRegisteredInSoftwareRegistry(name: string): boolean {
  const needle = name.trim().toLowerCase();
  return ALL_NODES.some((n) => n.name.trim().toLowerCase() === needle);
}

function hubStanding(status: string): { standing: AtlasStanding; absence?: AbsenceKind } {
  if (status === "live") return { standing: "live-registered" };
  if (status === "incubating") return { standing: "projected-or-derived", absence: "not-yet-declared" };
  return { standing: "projected-or-derived", absence: "not-yet-declared" };
}

export function buildAtlasHome(): AtlasHomeModel {
  const objects: AtlasHomeObject[] = [];
  const signals: AtlasSignal[] = [];

  const root: AtlasHomeObject = {
    id: "atlas",
    kind: "atlas",
    label: "Atlas",
    blurb: "The containing context. Hubs and buildings are entered from here, never instead of here.",
    standing: "live-registered",
    source: "src/routes/atlas.tsx · Atlas shell",
    mass: 1,
  };
  objects.push(root);

  // ── Industry hubs ──────────────────────────────────────────────────────
  for (const hub of INDUSTRY_HUBS) {
    const { standing, absence } = hubStanding(hub.status);
    const live = hub.registries.filter((r) => r.status === "live").length;
    objects.push({
      id: `hub:${hub.id}`,
      kind: "hub",
      label: hub.shortName,
      blurb: hub.tagline,
      standing,
      absence,
      source: `src/atlas/industries · ${hub.id}`,
      to: `/more/hubs/${hub.id}`,
      parentId: "atlas",
      mass: 0.6 + Math.min(live, 6) * 0.05,
    });

    if (hub.status !== "live") {
      signals.push({
        id: `sig:hub:${hub.id}:status`,
        objectId: `hub:${hub.id}`,
        label: `${hub.shortName} is ${hub.status}`,
        detail: `${live} of ${hub.registries.length} declared registries are live.`,
        tone: hub.status === "incubating" ? "building" : "unresolved",
        basis: "IndustryHub.status · src/atlas/manifest.ts",
      });
    }
  }

  // ── Domains (console manifest) ─────────────────────────────────────────
  for (const domain of CONSOLE_MANIFEST.domains) {
    const regs = REGISTRY_MANIFEST.filter((r) => r.pillar === domain.id);
    const liveCount = regs.filter((r) => r.status === "live").length;
    const standing: AtlasStanding = liveCount > 0 ? "live-registered" : "projected-or-derived";
    objects.push({
      id: `domain:${domain.id}`,
      kind: "domain",
      label: domain.name,
      blurb: domain.tagline,
      standing,
      absence: standing === "live-registered" ? undefined : "not-yet-declared",
      source: `CONSOLE_MANIFEST · ${consolesForDomain(domain.id).length} console(s)`,
      to: "/more/consoles",
      parentId: "atlas",
      mass: 0.5 + Math.min(regs.length, 10) * 0.03,
    });

    const unbuilt = regs.filter((r) => r.status === "planned" || r.status === "contract").length;
    if (unbuilt > 0) {
      signals.push({
        id: `sig:domain:${domain.id}:unbuilt`,
        objectId: `domain:${domain.id}`,
        label: `${domain.name}: ${unbuilt} registr${unbuilt === 1 ? "y" : "ies"} declared, not live`,
        detail: regs
          .filter((r) => r.status === "planned" || r.status === "contract")
          .map((r) => `${r.kind} (${r.status})`)
          .join(", "),
        tone: "building",
        basis: "RegistryDefinition.status · REGISTRY_MANIFEST",
      });
    }
  }

  // ── Buildings (products / modules / code-known) ────────────────────────
  for (const b of CODE_BUILDINGS) {
    const registered = isRegisteredInSoftwareRegistry(b.name);
    objects.push({
      id: b.id,
      kind: "building",
      label: b.name,
      blurb: b.blurb,
      standing: registered ? "live-registered" : "known-not-registered",
      absence: registered ? undefined : "not-yet-declared",
      source: registered
        ? `Software registry · ${b.path}`
        : `${b.path} · implemented in code, absent from the software registry`,
      to: b.to,
      parentId: "atlas",
      mass: 0.55,
    });

    if (!registered) {
      signals.push({
        id: `sig:${b.id}:unregistered`,
        objectId: b.id,
        label: `${b.name} is known but not registered`,
        detail:
          `Code exists at ${b.path} and a console is reachable at ${b.to}, but no product or ` +
          `module node declares it. Atlas will not report it as live registry state.`,
        tone: "unresolved",
        basis: "ALL_NODES · src/modules/software/registry.ts (absence: not-yet-declared)",
      });
    }
  }

  // Products declared in the software registry but with no Atlas surface here
  // are reported rather than silently omitted. Products that already appear as
  // a code building above are not duplicated — the building carries them.
  const buildingNames = new Set(CODE_BUILDINGS.map((b) => b.name.trim().toLowerCase()));
  const buildingIdByName = new Map(
    CODE_BUILDINGS.map((b) => [b.name.trim().toLowerCase(), b.id] as const),
  );

  for (const p of PRODUCTS) {
    if (p.id === "product.atlas") continue;
    const surfaced = buildingNames.has(p.name.trim().toLowerCase());
    if (!surfaced) {
      objects.push({
        id: `product:${p.id}`,
        kind: "building",
        label: p.name,
        blurb: p.purpose.kind === "known" ? p.purpose.value : "Purpose not yet declared.",
        standing: "projected-or-derived",
        absence: "cannot-locate",
        source: `Software registry · ${p.id} (${p.lifecycle}); no in-repo surface`,
        parentId: "atlas",
        mass: 0.45,
      });
    }

    const targetId = surfaced
      ? buildingIdByName.get(p.name.trim().toLowerCase())!
      : `product:${p.id}`;

    for (const [dim, level] of Object.entries(p.health)) {
      if (level === "strained" || level === "unknown") {
        signals.push({
          id: `sig:${p.id}:${dim}`,
          objectId: targetId,
          label: `${p.name}: ${dim} is ${level}`,
          detail: `Declared health reading on product node ${p.id}.`,
          tone: level === "strained" ? "attention" : "unresolved",
          basis: "SoftwareNode.health · PRODUCTS",
        });
      }
    }
  }


  // Declared module health that is strained or unknown is an operational fact.
  for (const m of MODULES) {
    for (const [dim, level] of Object.entries(m.health)) {
      if (level === "strained" || level === "unknown") {
        signals.push({
          id: `sig:${m.id}:${dim}`,
          objectId: m.id.replace("module.", "building."),
          label: `${m.name}: ${dim} is ${level}`,
          detail: `Declared health reading on module node ${m.id}.`,
          tone: level === "strained" ? "attention" : "unresolved",
          basis: "SoftwareNode.health · MODULES",
        });
      }
    }
    if (m.lifecycle === "building") {
      signals.push({
        id: `sig:${m.id}:lifecycle`,
        objectId: m.id.replace("module.", "building."),
        label: `${m.name} is building`,
        detail: "Declared lifecycle state on the module node.",
        tone: "building",
        basis: "SoftwareNode.lifecycle · MODULES",
      });
    }
  }

  return applyObservations({ root, objects, signals });
}

/**
 * Overlay runtime observations onto the declared projection.
 *
 * An observation can only speak about an object the manifests already declare,
 * it always carries its own source, and it replaces nothing silently: an
 * observed standing is shown as observed, and an observed signal joins the
 * declared ones rather than hiding them.
 */
function applyObservations(model: AtlasHomeModel): AtlasHomeModel {
  const live = listAtlasObservations();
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
  };
}

/** Signals ordered for the operational view. Same identities as the spatial view. */
export function operationalSignals(model: AtlasHomeModel): AtlasSignal[] {
  const order: Record<SignalTone, number> = { attention: 0, unresolved: 1, building: 2, steady: 3 };
  return [...model.signals].sort((a, b) => order[a.tone] - order[b.tone] || a.label.localeCompare(b.label));
}

// ── Needs attention ──────────────────────────────────────────────────────
//
// A triage view over signals that already exist. It classifies, orders and
// routes them; it never creates a signal, escalates a tone or invents a
// severity that the underlying declaration does not support.

export type AttentionSource = "registry" | "heartbeat" | "provenance" | "declaration";

export interface AttentionItem {
  id: string;
  objectId: string;
  label: string;
  detail: string;
  tone: SignalTone;
  basis: string;
  /** Which declared family the basis came from. Derived from basis text only. */
  source: AttentionSource;
  /** Route to the object, when one exists. */
  to?: string;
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
      return {
        id: s.id,
        objectId: s.objectId,
        label: s.label,
        detail: s.detail,
        tone: s.tone,
        basis: s.basis,
        source: attentionSource(s.basis),
        to: obj?.to,
        objectLabel: obj?.label ?? s.objectId,
      } satisfies AttentionItem;
    })
    .sort(
      (a, b) =>
        order[a.tone] - order[b.tone] ||
        a.source.localeCompare(b.source) ||
        a.label.localeCompare(b.label),
    );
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
