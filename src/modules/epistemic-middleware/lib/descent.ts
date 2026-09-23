import type {
  MechanismStanding,
  MetaphorDescentAssessment,
  MetaphorDescentInput,
  MetaphorDescentLayer,
} from "../types";

export const DESCENT_LAYERS: MetaphorDescentLayer[] = [
  "surface",
  "geometry",
  "gravity",
  "substrate",
  "root",
];

const hasItems = (items?: string[]) =>
  Array.isArray(items) && items.some((item) => item.trim().length > 0);

const layerSatisfied = (
  layer: MetaphorDescentLayer,
  input: MetaphorDescentInput,
): boolean => {
  switch (layer) {
    case "surface":
      return input.expression.trim().length > 0;
    case "geometry":
      return hasItems(input.geometry);
    case "gravity":
      return hasItems(input.forces);
    case "substrate":
      return hasItems(input.substrates);
    case "root":
      return Boolean(input.rootMechanism?.trim());
  }
};

const standingFor = (
  reachedLayer: MetaphorDescentLayer,
  input: MetaphorDescentInput,
): MechanismStanding => {
  if (reachedLayer === "surface") return "projection";
  if (reachedLayer !== "root") return "interpretation";

  if ((input.observations ?? 0) <= 0) return "mechanism_candidate";
  if ((input.reproductions ?? 0) < 2) return "observed_mechanism";
  return "reproducible_mechanism";
};

/**
 * C18 Descent Protocol.
 *
 * A metaphor is preserved as a projection while its load-bearing structure is
 * decomposed into relationship geometry, forces/constraints, carrying
 * substrate and the smallest adequate candidate mechanism. The function never
 * promotes a symbolic expression into evidence or an external ontological
 * claim. Any root mechanism must re-enter the normal C18 evidence pipeline.
 */
export function assessMetaphorDescent(
  input: MetaphorDescentInput,
): MetaphorDescentAssessment {
  const satisfied = DESCENT_LAYERS.map((layer) => layerSatisfied(layer, input));

  let reachedIndex = -1;
  for (let i = 0; i < satisfied.length; i += 1) {
    if (!satisfied[i]) break;
    reachedIndex = i;
  }

  const safeIndex = Math.max(reachedIndex, 0);
  const reachedLayer = DESCENT_LAYERS[safeIndex];
  const nextLayer =
    reachedIndex < DESCENT_LAYERS.length - 1
      ? DESCENT_LAYERS[Math.max(reachedIndex + 1, 0)]
      : null;

  const unearnedLayers = DESCENT_LAYERS.filter(
    (layer, index) => index > reachedIndex && satisfied[index],
  );

  const standing = standingFor(reachedLayer, input);
  const rootReached = reachedLayer === "root";

  let reason =
    reachedLayer === "surface"
      ? "Symbol preserved as projection. Descend into relationships before inferring mechanism."
      : reachedLayer === "geometry"
        ? "Relationships are described. Identify the forces or constraints that move the structure."
        : reachedLayer === "gravity"
          ? "Forces or constraints are described. Identify the substrate that carries them."
          : reachedLayer === "substrate"
            ? "The carrying medium is identified. State the smallest adequate candidate mechanism."
            : "A candidate mechanism has been reached. Hand it to the normal C18 evidence pipeline.";

  if (unearnedLayers.length > 0) {
    reason += ` Later layers were supplied but do not count until the missing descent layers are satisfied: ${unearnedLayers.join(", ")}.`;
  }

  if (input.claimsExternalOntology) {
    reason +=
      " External ontology is not established by metaphor descent; it requires independent evidence through the normal epistemic pipeline.";
  }

  return {
    expression: input.expression,
    reachedLayer,
    nextLayer,
    unearnedLayers,
    standing,
    rootMechanism: rootReached ? input.rootMechanism?.trim() : undefined,
    complete: rootReached,
    metaphorIsEvidence: false,
    symbolPreserved: true,
    externalOntologyEstablished: false,
    externalOntologyRequiresPipeline: true,
    reason,
  };
}
