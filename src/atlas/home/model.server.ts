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
import { ALL_NODES, MODULES, PRODUCTS, REPOSITORIES } from "@/modules/software/registry";
import { homeflowEvidence } from "@/modules/software/homeflow-evidence";
import { gapById } from "@/modules/software/evidence-intake";
import type { AbsenceKind } from "@/modules/software/types";
import { SUBSYSTEM_MAP, UNRESOLVED } from "../subsystem-map";
import { INVENTORY_SURFACES } from "../generated/module-inventory";
import type { AtlasHomeModel, AtlasHomeObject, AtlasSignal, AtlasStanding } from "./model";
export * from "./model";

/**
 * Buildings implemented in this repository that Atlas can reach by route.
 * Registration is *checked* against the software registry rather than
 * asserted here, so this table cannot drift into a false claim.
 */
const CODE_BUILDINGS: {
  id: string;
  name: string;
  blurb: string;
  path: string;
  to: string;
  registryId?: string;
}[] = [
  {
    id: "building.software",
    name: "Software Constellation",
    // Keep the existing registry identity and historical evidence intact across the display rename.
    registryId: "module.software",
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

/** "holon-genome" → "Holon genome". Used only when no name is declared. */
function nameFromPath(path: string): string {
  const leaf = (path.split("/").pop() ?? path).replace(/-/g, " ");
  return leaf.charAt(0).toUpperCase() + leaf.slice(1);
}

/**
 * Every module observed on disk, as a body on the map.
 *
 * Nothing is declared here: identity and file counts come from the generated
 * inventory, class and pillar from the subsystem map, and the destination from
 * the page routes observed importing the module. A mounted screen means the
 * screen exists — it is never a reading of health.
 */
export function moduleObjects(): AtlasHomeObject[] {
  const carried = new Set(CODE_BUILDINGS.map((b) => b.path));
  const surfaces = new Map(INVENTORY_SURFACES.map((s) => [s.path, s]));
  const out: AtlasHomeObject[] = [];

  for (const m of SUBSYSTEM_MAP) {
    // The host itself is the root; code buildings already carry their module.
    if (m.path === "src/atlas" || carried.has(m.path)) continue;
    const seen = surfaces.get(m.path);
    const to = seen?.surface ?? undefined;
    const screens = seen?.screens ?? 0;
    const classified = m.klass !== UNRESOLVED;
    const incubating = m.klass === "D";
    const historical = m.klass === "E";

    let standing: AtlasStanding;
    let absence: AbsenceKind | undefined;
    if (!classified) {
      standing = "known-not-registered";
      absence = "not-yet-declared";
    } else if (historical) {
      standing = "projected-or-derived";
      absence = "superseded";
    } else if (incubating || !to) {
      standing = "projected-or-derived";
      absence = "not-yet-declared";
    } else {
      standing = "live-registered";
    }

    const facts = [
      classified ? `class ${m.klass}` : "unclassified",
      `${m.fileCount} file${m.fileCount === 1 ? "" : "s"}`,
      screens > 0
        ? `reached by ${screens} screen${screens === 1 ? "" : "s"}`
        : "no screen observed importing it",
      incubating ? "incubating" : null,
    ].filter(Boolean);

    out.push({
      id: `module:${m.path}`,
      kind: "module",
      label: m.name === UNRESOLVED ? nameFromPath(m.path) : m.name,
      blurb: m.rationale === UNRESOLVED ? "Purpose not yet declared." : m.rationale,
      standing,
      ...(absence ? { absence } : {}),
      source: `${m.path} · ${facts.join(" · ")}`,
      ...(to ? { to } : {}),
      parentId: "atlas",
      pillar: m.spineLayer,
      mass: 0.08 + (Math.min(m.fileCount, 50) / 50) * 0.3,
    });
  }
  return out;
}

/** True when the software registry actually declares a node with this name. */
export function isRegisteredInSoftwareRegistry(name: string): boolean {
  const needle = name.trim().toLowerCase();
  return ALL_NODES.some((n) => n.name.trim().toLowerCase() === needle);
}

function hubStanding(status: string): { standing: AtlasStanding; absence?: AbsenceKind } {
  if (status === "live") return { standing: "live-registered" };
  if (status === "incubating")
    return { standing: "projected-or-derived", absence: "not-yet-declared" };
  return { standing: "projected-or-derived", absence: "not-yet-declared" };
}

/**
 * Reconcile a declared `deployment: "unknown"` reading against the other
 * declarations the same product node already carries.
 *
 * This is a derivation, never an upgrade: it only applies when the node
 * declares an environment, declares containment in this repository, and Atlas
 * can actually reach an in-product surface for it. The result is the weakest
 * truthful positive level, and its wording states plainly that this means
 * available inside Atlas preview — not independently production-deployed.
 */
export function derivePreviewDeployment(
  node: { id: string; name: string; environments?: string[]; repositoryIds?: string[] },
  buildingId?: string,
): { level: "fair"; basis: string; detail: string } | null {
  const previewDeclared = (node.environments ?? []).includes("env.preview");
  const containedInAtlas = (node.repositoryIds ?? []).includes("repo.atlas");
  const surface = CODE_BUILDINGS.find((b) => b.id === buildingId)?.to;
  if (!previewDeclared || !containedInAtlas || !surface) return null;
  return {
    level: "fair",
    detail:
      `Declared environments include env.preview, the node declares containment in repo.atlas, ` +
      `and a surface is reachable at ${surface}. This means available within Atlas preview — ` +
      `it is not a claim of independent production deployment.`,
    basis:
      `SoftwareNode.environments + repositoryIds + reachable surface · ${node.id} ` +
      `(derived; the declared deployment reading is "unknown")`,
  };
}

/**
 * Health dimensions whose absence is a missing declaration rather than a
 * degraded condition. Each names the exact evidence required and the existing
 * inspection surface where that evidence already lives. No new registry, no
 * external lookup, no invented ownership.
 */
function evidenceGapFor(
  productId: string,
  dim: string,
): { subject: string; evidenceNeeded: string; detail: string; to: string } | null {
  if (dim === "provenance-confidence") {
    return {
      subject: "repository",
      evidenceNeeded: "Repository provider and repository URL for the declared repository node.",
      detail:
        "The repository provider and URL cannot currently be located, so provenance cannot be confirmed.",
      to: "/more/software/evidence",
    };
  }
  if (dim === "deployment" && productId === "product.homeflow") {
    const evidence = homeflowEvidence();
    const gap = gapById("homeflow.deployment")!;
    return {
      subject: "production release version",
      evidenceNeeded: gap.missing,
      detail:
        `${evidence.productionDeployment.value} (${evidence.productionDeployment.witness}). ` +
        `Workspace/editor head: ${evidence.workspaceHead.value}. ${evidence.workspaceHead.note} ${evidence.productionVersion.note} ${evidence.runtimeHealth.note}`,
      to: "/more/software/evidence",
    };
  }
  if (dim === "deployment") {
    return {
      subject: "deployment",
      evidenceNeeded: "Deployment environment, version and status for the declared product.",
      detail:
        "No deployment environment, version or status is declared, so deployment cannot be confirmed.",
      to: "/more/software/evidence",
    };
  }
  void productId;
  return null;
}

export function buildAtlasHome(): AtlasHomeModel {
  const objects: AtlasHomeObject[] = [];
  const signals: AtlasSignal[] = [];

  const root: AtlasHomeObject = {
    id: "atlas",
    kind: "atlas",
    label: "Atlas",
    blurb:
      "The containing context. Hubs and buildings are entered from here, never instead of here.",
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
        // `incubating` and `declared` are both declared progress toward a hub,
        // not a degraded or unresolved condition. They remain fully visible in
        // the operational projection; they do not enter the attention queue.
        tone: "building",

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
    const registered = b.registryId
      ? ALL_NODES.some((node) => node.id === b.registryId)
      : isRegisteredInSoftwareRegistry(b.name);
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
      if (level !== "strained" && level !== "unknown") continue;

      // Resolve only the stale repository-evidence reading, not general health.
      const repositories = REPOSITORIES.filter((r) => p.repositoryIds.includes(r.id));
      if (
        p.id === "product.homeflow" &&
        dim === "provenance-confidence" &&
        repositories.length === p.repositoryIds.length &&
        repositories.length > 0 &&
        repositories.every((r) => r.provider.kind === "known" && r.url.kind === "known")
      ) {
        signals.push({
          id: `sig:${p.id}:${dim}`,
          objectId: targetId,
          label: `${p.name}: repository evidence observed`,
          detail:
            "Provider and repository URL are witnessed on the existing repo.homeflow declaration. No deployment or runtime health is inferred.",
          tone: "steady",
          basis: `Repository.provider + url · repo.homeflow · ${homeflowEvidence().gitRemote.at} (observed; historical health retained)`,
        });
        continue;
      }

      // A dated production release witness resolves evidence, never runtime health.
      if (p.id === "product.homeflow" && dim === "deployment" && level === "unknown") {
        const release = homeflowEvidence().productionVersion;
        if (release.standing === "observed" && release.value && release.witness && release.at) {
          signals.push({
            id: `sig:${p.id}:${dim}`,
            objectId: targetId,
            label: `${p.name}: production release evidence observed`,
            detail: `Production source version: ${release.value}. ${release.note} Runtime health remains unknown; historical product health is retained.`,
            tone: "steady",
            basis: `${release.id} · ${release.at} · ${release.witness}`,
          });
          continue;
        }
      }

      // Deployment may be reconciled from other declarations the same node
      // already carries. Nothing else is ever upgraded here.
      const derived =
        dim === "deployment" && level === "unknown"
          ? derivePreviewDeployment(
              p,
              surfaced ? buildingIdByName.get(p.name.trim().toLowerCase()) : undefined,
            )
          : null;
      if (derived) {
        signals.push({
          id: `sig:${p.id}:${dim}`,
          objectId: targetId,
          label: `${p.name}: deployment is ${derived.level} (Atlas preview)`,
          detail: derived.detail,
          tone: "steady",
          basis: derived.basis,
        });
        continue;
      }

      const gap = evidenceGapFor(p.id, dim);
      signals.push({
        id: `sig:${p.id}:${dim}`,
        objectId: targetId,
        label: gap
          ? `${p.name}: ${gap.subject} evidence is missing`
          : `${p.name}: ${dim} is ${level}`,
        detail: gap
          ? `${gap.detail} Declared health reading on product node ${p.id} is "${level}".`
          : `Declared health reading on product node ${p.id}.`,
        tone: level === "strained" ? "attention" : "unresolved",
        basis: "SoftwareNode.health · PRODUCTS",
        ...(gap
          ? {
              evidenceNeeded: gap.evidenceNeeded,
              actionLabel: `Provide ${p.name} ${gap.subject} evidence`,
              actionTo: gap.to,
            }
          : {}),
      });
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

  // ── Modules (generated inventory × subsystem map) ──────────────────────
  objects.push(...moduleObjects());

  return { root, objects, signals };
}
