// Cosmos — the spatial projection of Atlas.
//
// Doctrine: Cosmos is not decoration. Every visible object MUST correspond
// to a real system object declared elsewhere (Domain, Console, Module,
// Registry, or reconciled Software identity). Cosmos owns no data. It owns
// only geometry and legibility.
//
//   Universe      Atlas, the whole system
//   Galaxy        Domain (Operations, Intelligence, ...)
//   Star system   Console (bounded operational environment)
//   Planet        Module mounted into a Console
//   Moon          Registry owned by that module
//   Belt object   Registry owned by the Domain but not yet by a module
//   Star          Reconciled software/federation identity in the software lens
//   Orbit         Subscription / recurring dependency
//   Constellation Cross-domain relationship (subscriber -> owner)
//   Light         Evidence/observability standing appropriate to the active lens
//   Dark object   Declared but not yet observed (planned / missing embodiment)

export type CosmosKind =
  | "universe"
  | "galaxy"
  | "system"
  | "planet"
  | "moon"
  | "belt"
  | "star";

/** Observability/evidence standing of the underlying system object. */
export type CosmosLuminosity = "bright" | "lit" | "dim" | "dark";

export interface CosmosNode {
  id: string;
  kind: CosmosKind;
  label: string;
  blurb: string;
  /** The real system object this body projects. */
  source: string;
  luminosity: CosmosLuminosity;
  /** Route to descend into the real surface, when one exists. */
  to?: string;
  /** Relative body radius (unitless; the view scales it). */
  mass: number;
  children: CosmosNode[];
}

/** A cross-domain relationship drawn between two galaxies. */
export interface CosmosConstellation {
  fromGalaxyId: string;
  toGalaxyId: string;
  /** Why the line exists — an event pattern and the registry it reaches. */
  reason: string;
  /** The registry whose events travel this line, when known. */
  registryKind?: string;
  /** The subscription pattern that created the line. */
  pattern?: string;
}

export interface CosmosMap {
  universe: CosmosNode;
  constellations: CosmosConstellation[];
}
