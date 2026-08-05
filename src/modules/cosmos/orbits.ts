// Cosmos orbits — pure. An orbit is a *relationship*, not a body:
//   ring orbit          the shared path a set of bodies travel at one scale
//   constellation orbit a cross-domain subscription between two galaxies
//
// Clicking an orbit asks a question of the event spine: "what has actually
// travelled along this path?" So each orbit carries the event prefixes and
// domains that define its traffic. Cosmos invents nothing — the prefixes
// come from MODULE_BINDINGS and REGISTRY_MANIFEST.

import { CONSOLE_MANIFEST, consolesForDomain } from "@/modules/consoles/manifest";
import { bindingFor } from "@/modules/consoles/routing";
import { REGISTRY_MANIFEST } from "@/modules/registry";
import type { CosmosMap, CosmosNode } from "./types";

export interface CosmosOrbit {
  id: string;
  kind: "ring" | "constellation";
  label: string;
  description: string;
  /** Bodies that ride this orbit. */
  nodes: CosmosNode[];
  /** Event name prefixes that constitute this orbit's traffic. */
  eventPrefixes: string[];
  /** Domains (pillars) this orbit touches. */
  domainIds: string[];
}

const consoleDomain = new Map<string, string>();
for (const domain of CONSOLE_MANIFEST.domains) {
  for (const c of consolesForDomain(domain.id)) consoleDomain.set(c.id, domain.id);
}

function registryByKind(kind: string) {
  return REGISTRY_MANIFEST.find((r) => r.kind === kind);
}

/** Event prefixes + domains a single body is responsible for. */
export function traitsOf(node: CosmosNode): {
  prefixes: string[];
  domains: string[];
} {
  const prefixes = new Set<string>();
  const domains = new Set<string>();

  const [head, ...rest] = node.id.split(":");

  if (head === "registry" || head === "belt") {
    const r = registryByKind(rest.join(":"));
    if (r?.eventPrefix) prefixes.add(r.eventPrefix);
    if (r) domains.add(r.pillar);
  } else if (head === "module") {
    const [consoleId, moduleId] = rest;
    bindingFor(moduleId!).eventPrefixes.forEach((p) => prefixes.add(p));
    const d = consoleDomain.get(consoleId!);
    if (d) domains.add(d);
  } else if (head === "console") {
    const consoleId = rest.join(":");
    const d = consoleDomain.get(consoleId);
    if (d) domains.add(d);
  } else if (head === "domain") {
    domains.add(rest.join(":"));
  }

  // Children contribute their own traffic (a planet carries its moons).
  for (const child of node.children) {
    const t = traitsOf(child);
    t.prefixes.forEach((p) => prefixes.add(p));
    t.domains.forEach((d) => domains.add(d));
  }

  return { prefixes: [...prefixes], domains: [...domains] };
}

function orbitFromNodes(
  id: string,
  label: string,
  description: string,
  nodes: CosmosNode[],
): CosmosOrbit {
  const prefixes = new Set<string>();
  const domains = new Set<string>();
  for (const n of nodes) {
    const t = traitsOf(n);
    t.prefixes.forEach((p) => prefixes.add(p));
    t.domains.forEach((d) => domains.add(d));
  }
  return {
    id,
    kind: "ring",
    label,
    description,
    nodes,
    eventPrefixes: [...prefixes],
    domainIds: [...domains],
  };
}

/** The orbits visible at the currently focused scale. */
export function orbitsForFocus(focus: CosmosNode, map: CosmosMap): CosmosOrbit[] {
  const out: CosmosOrbit[] = [];

  const inner = focus.children.filter((c) => c.kind !== "belt");
  const belt = focus.children.filter((c) => c.kind === "belt");

  if (inner.length > 0) {
    out.push(
      orbitFromNodes(
        `orbit:${focus.id}:inner`,
        `${focus.label} · primary orbit`,
        `${inner.length} bodies orbiting ${focus.label}`,
        inner,
      ),
    );
  }
  if (belt.length > 0) {
    out.push(
      orbitFromNodes(
        `orbit:${focus.id}:belt`,
        `${focus.label} · belt`,
        `${belt.length} registries declared but not yet claimed by a module`,
        belt,
      ),
    );
  }

  if (focus.kind === "universe") {
    map.constellations.forEach((c, i) => {
      const from = focus.children.find((n) => n.id === c.fromGalaxyId);
      const to = focus.children.find((n) => n.id === c.toGalaxyId);
      if (!from || !to) return;
      const registry = c.registryKind ? registryByKind(c.registryKind) : undefined;
      out.push({
        id: `orbit:constellation:${c.fromGalaxyId}->${c.toGalaxyId}:${c.registryKind ?? i}`,
        kind: "constellation",
        label: `${from.label} → ${to.label}`,
        description: c.reason,
        nodes: [from, to],
        eventPrefixes: registry?.eventPrefix
          ? [registry.eventPrefix]
          : traitsOf(to).prefixes,
        domainIds: [
          c.fromGalaxyId.replace("domain:", ""),
          c.toGalaxyId.replace("domain:", ""),
        ],
      });
    });
  }

  return out;
}

export function findOrbit(orbits: CosmosOrbit[], id: string) {
  return orbits.find((o) => o.id === id);
}
