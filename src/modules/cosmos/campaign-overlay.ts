// Campaign-identity overlay for the Cosmos map — pure regrouping, no new truth.
//
// The canonical map (`buildCosmos()`) stays exactly as it is. This function
// takes that map and returns a second arrangement of THE SAME body objects,
// grouped under the Endless Technologies campaign identities. No body is
// created, renamed, hidden or given a different id, luminosity or route.
//
// Bodies with no declared campaign identity are not guessed at: they land in
// an explicit "Unassigned" grouping so the honest gap is visible.

import {
  CAMPAIGN_IDENTITIES,
  CAMPAIGN_ROOT,
  type CampaignIdentity,
} from "@/modules/software/campaign-identity";
import type { CosmosMap, CosmosNode } from "./types";

function declaredBodyIds(identity: CampaignIdentity): string[] {
  return identity.members.flatMap((m) => (m.ref.kind === "cosmos" ? [m.ref.bodyId] : []));
}

function absentCount(identity: CampaignIdentity): number {
  return identity.members.filter((m) => m.ref.kind === "absent").length;
}

/**
 * Regroup the canonical map under campaign identities.
 *
 * Invariant: the set of canonical galaxy ids in the result equals the set in
 * the input. Grouping never loses or invents a body.
 */
export function buildCampaignCosmos(map: CosmosMap): CosmosMap {
  const galaxies = map.universe.children;
  const claimed = new Set<string>();

  const campaignNodes: CosmosNode[] = CAMPAIGN_IDENTITIES.map((identity) => {
    const ids = new Set(declaredBodyIds(identity));
    const children = galaxies.filter((g) => {
      if (!ids.has(g.id) || claimed.has(g.id)) return false;
      claimed.add(g.id);
      return true;
    });
    const unbuilt = absentCount(identity);
    return {
      id: `campaign:${identity.id}`,
      kind: "galaxy" as const,
      label: identity.label,
      blurb: `${identity.character} — ${identity.blurb}`,
      source: `Campaign identity · ${identity.id} · lens ${identity.lens}`,
      // A campaign identity is only as observed as the bodies beneath it.
      luminosity: children.length > 0 ? ("bright" as const) : ("dark" as const),
      to: "/more/architecture/campaign-identities",
      mass: 1 + children.length * 0.15 + (unbuilt > 0 ? 0.1 : 0),
      children,
    };
  });

  const unassigned = galaxies.filter((g) => !claimed.has(g.id));
  if (unassigned.length > 0) {
    campaignNodes.push({
      id: "campaign:unassigned",
      kind: "galaxy",
      label: "Unassigned",
      blurb:
        "Canonical Atlas bodies with no declared campaign identity. Shown rather than guessed at.",
      source: "Campaign identity · not-yet-declared",
      luminosity: "dim",
      mass: 1 + unassigned.length * 0.1,
      children: unassigned,
    });
  }

  return {
    universe: {
      ...map.universe,
      id: "universe:endless",
      label: CAMPAIGN_ROOT.label,
      blurb: `${CAMPAIGN_ROOT.ontologyRole} — ${CAMPAIGN_ROOT.note}`,
      source: `Lens · ${CAMPAIGN_ROOT.lens} (declared, non-canonical)`,
      children: campaignNodes,
    },
    constellations: map.constellations,
  };
}

/** Every body id in a map — used to prove the overlay conserves the map. */
export function bodyIds(node: CosmosNode): string[] {
  const out: string[] = [];
  const walk = (n: CosmosNode) => {
    out.push(n.id);
    n.children.forEach(walk);
  };
  node.children.forEach(walk);
  return out;
}
