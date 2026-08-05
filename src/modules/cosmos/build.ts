// Cosmos projection builder — pure. No fetching, no React, no side effects.
//
// Reads the declarative truth already in the Operating System:
//   - CONSOLE_MANIFEST  (Domains + Consoles + Mounts)
//   - MODULE_BINDINGS   (module label / route / event prefixes)
//   - REGISTRY_MANIFEST (registries, owners, status, event prefixes)
// and returns geometry-free structure. The view decides where bodies sit.

import { CONSOLE_MANIFEST, consolesForDomain } from "@/modules/consoles/manifest";
import { bindingFor, matchesPattern } from "@/modules/consoles/routing";
import { REGISTRY_MANIFEST } from "@/modules/registry";
import type { RegistryStatus } from "@/modules/registry/types";
import type {
  CosmosConstellation,
  CosmosLuminosity,
  CosmosMap,
  CosmosNode,
} from "./types";

const STATUS_LIGHT: Record<RegistryStatus, CosmosLuminosity> = {
  live: "bright",
  partial: "lit",
  contract: "dim",
  planned: "dark",
};

function registriesForDomain(domainId: string) {
  return REGISTRY_MANIFEST.filter((r) => r.pillar === domainId);
}

/** Registries a module is the declared owner of — its moons. */
function moonsFor(moduleId: string, domainId: string): CosmosNode[] {
  return registriesForDomain(domainId)
    .filter((r) => r.ownerModule === moduleId)
    .map((r) => ({
      id: `registry:${r.kind}`,
      kind: "moon" as const,
      label: r.name,
      blurb: r.description,
      source: `Registry · ${r.kind}`,
      luminosity: STATUS_LIGHT[r.status],
      to: "/more/registry",
      mass: r.status === "live" ? 1 : 0.7,
      children: [],
    }));
}

export function buildCosmos(): CosmosMap {
  const galaxies: CosmosNode[] = CONSOLE_MANIFEST.domains.map((domain) => {
    const claimed = new Set<string>();

    const systems: CosmosNode[] = consolesForDomain(domain.id).map((console) => {
      const planets: CosmosNode[] = [...console.mounts]
        .sort((a, b) => (a.order ?? 999) - (b.order ?? 999))
        .map((mount) => {
          const binding = bindingFor(mount.moduleId);
          const moons = moonsFor(mount.moduleId, domain.id);
          moons.forEach((m) => claimed.add(m.id));
          return {
            id: `module:${console.id}:${mount.moduleId}`,
            kind: "planet" as const,
            label: binding.label,
            blurb: binding.blurb,
            source: `Module · ${mount.moduleId} · ${mount.presentation}`,
            luminosity: (binding.to ? "bright" : "dark") as CosmosLuminosity,
            to: binding.to,
            mass: mount.presentation === "fullscreen" ? 1.35 : 1,
            children: moons,
          };
        });

      return {
        id: `console:${console.id}`,
        kind: "system" as const,
        label: console.name,
        blurb: console.purpose,
        source: `Console · ${console.id}`,
        luminosity: "bright" as CosmosLuminosity,
        to: `/more/consoles/${console.id}`,
        mass: 1 + planets.length * 0.08,
        children: planets,
      };
    });

    // Registries owned by the Domain but not yet claimed by a mounted
    // module: the belt. Truthful, unglamorous, and visibly unowned.
    const belt: CosmosNode[] = registriesForDomain(domain.id)
      .filter((r) => !claimed.has(`registry:${r.kind}`))
      .map((r) => ({
        id: `belt:${r.kind}`,
        kind: "belt" as const,
        label: r.name,
        blurb: r.description,
        source: `Registry · ${r.kind} · owner ${r.ownerModule}`,
        luminosity: STATUS_LIGHT[r.status],
        to: "/more/registry",
        mass: 0.6,
        children: [],
      }));

    return {
      id: `domain:${domain.id}`,
      kind: "galaxy" as const,
      label: domain.name,
      blurb: domain.tagline,
      source: `Domain · ${domain.id}`,
      luminosity: "bright" as CosmosLuminosity,
      to: `/more/consoles/${domain.defaultConsoleId}`,
      mass: 1 + systems.length * 0.15,
      children: [...systems, ...belt],
    };
  });

  return {
    universe: {
      id: "universe:atlas",
      kind: "universe",
      label: "Atlas",
      blurb: "A living map of continuity",
      source: "Operating System",
      luminosity: "bright",
      mass: 2,
      children: galaxies,
    },
    constellations: buildConstellations(),
  };
}

/**
 * A constellation exists where one Domain subscribes to an event pattern
 * emitted by a registry another Domain owns. Nothing is invented.
 */
export function buildConstellations(): CosmosConstellation[] {
  const out: CosmosConstellation[] = [];
  const seen = new Set<string>();

  for (const subscriber of CONSOLE_MANIFEST.domains) {
    for (const pattern of subscriber.subscribedEventPatterns) {
      for (const registry of REGISTRY_MANIFEST) {
        if (!registry.eventPrefix) continue;
        const owner = CONSOLE_MANIFEST.domains.find(
          (d) => d.id === registry.pillar,
        );
        if (!owner || owner.id === subscriber.id) continue;
        // `customer.` vs `job.*` — compare the sample event `<prefix>*`.
        if (!matchesPattern(`${registry.eventPrefix}created`, pattern)) continue;

        const key = `${subscriber.id}->${owner.id}:${registry.kind}`;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({
          fromGalaxyId: `domain:${subscriber.id}`,
          toGalaxyId: `domain:${owner.id}`,
          reason: `${subscriber.name} subscribes ${pattern} → ${registry.name}`,
          registryKind: registry.kind,
          pattern,
        });
      }
    }
  }
  return out;
}

/** Count of bodies by luminosity — the civilisation health readout. */
export function surveyCosmos(node: CosmosNode) {
  const tally = { bright: 0, lit: 0, dim: 0, dark: 0, total: 0 };
  const walk = (n: CosmosNode) => {
    if (n.kind !== "universe") {
      tally[n.luminosity] += 1;
      tally.total += 1;
    }
    n.children.forEach(walk);
  };
  walk(node);
  return tally;
}

export function findNode(root: CosmosNode, id: string): CosmosNode | undefined {
  if (root.id === id) return root;
  for (const child of root.children) {
    const hit = findNode(child, id);
    if (hit) return hit;
  }
  return undefined;
}
