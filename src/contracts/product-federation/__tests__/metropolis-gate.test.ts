import { describe, expect, it } from "vitest";

import {
  ATLAS_AUTHORITY_CONTRACT,
  SWARM_RESIDENCE_ENTER_ACTION,
  parseAtlasAuthorityRequest,
} from "@/contracts/atlas-authority/v1";
import {
  ATLAS_PROVIDER_DECLARATION,
  ATLAS_PROVIDED_ENDPOINTS,
} from "@/contracts/product-federation/v0";
import { parseEntityRegistration } from "@/modules/entity-core/lib/external-map";
import { parseEventIngest } from "@/modules/gateway/lib/event-ingest";
import {
  METROPOLIS_ORGANS,
  metropolisViolations,
} from "@/modules/council/metropolis";
import { getFederationDeclaration } from "@/modules/software/federation";

const EVENT_ID = "5b0ba2f8-3194-4bb8-a3cb-e61b9d92350e";

describe("Metropolis Gate", () => {
  it("compresses the cross-organ constitutional theorem without replacing organ suites", () => {
    expect(metropolisViolations()).toEqual([]);
    expect(METROPOLIS_ORGANS.map((organ) => organ.id)).toEqual([
      "atlas",
      "swarm-home-hub",
      "diamond-security-suite",
      "council-v0",
    ]);

    const swarm = getFederationDeclaration("swarm-home-hub")!;
    const diamond = getFederationDeclaration("diamond-security-suite")!;

    expect(swarm.canonicalTruthOwner).toBe("product");
    expect(diamond.canonicalTruthOwner).toBe("product");
    expect(swarm.authority.grantsAuthority).toBe(false);
    expect(diamond.authority.grantsAuthority).toBe(false);
    expect(swarm.eventHandoff.direction).toBe("outbound");
    expect(swarm.eventHandoff.contracts).toContain("atlas-event/v1");
    expect(swarm.eventHandoff.idempotency.kind).toBe("known");
    expect(diamond.eventHandoff.direction).toBe("none");
  });

  it("proves the wired Atlas provider recognises Swarm without manufacturing authority", () => {
    expect(ATLAS_PROVIDER_DECLARATION.consumerSoftwareIds).toContain("swarm-home-hub");
    expect(
      ATLAS_PROVIDED_ENDPOINTS.some(
        (endpoint) => endpoint.contract === ATLAS_AUTHORITY_CONTRACT,
      ),
    ).toBe(true);

    const identity = parseEntityRegistration({
      contract: "atlas-entity/v1",
      external_type: "agent_identity",
      external_id: "agent:swarm_01",
      atlas_entity_kind: "agent",
    });
    expect(identity.atlas_entity_kind).toBe("agent");

    const authority = parseAtlasAuthorityRequest({
      contract: ATLAS_AUTHORITY_CONTRACT,
      action: SWARM_RESIDENCE_ENTER_ACTION,
      subject_ref: identity.external_id,
    });
    expect(authority.subject_ref).toBe(identity.external_id);
  });

  it("accepts a product-owned Swarm event envelope while keeping event identity attributable", () => {
    const event = parseEventIngest({
      contract: "atlas-event/v1",
      event_id: EVENT_ID,
      name: "swarm.residence.ready",
      occurred_at: "2026-09-20T04:45:00.000Z",
      subject_ref: "agent:swarm_01",
      payload: {
        residence_ref: "residence:0001",
        habitat_ref: "habitat:commons",
        evidence_ref: "receipt:swarm_ready_01",
      },
    });
    expect(event.event_id).toBe(EVENT_ID);
    expect(event.name).toBe("swarm.residence.ready");
    expect(event.subject_ref).toBe("agent:swarm_01");
  });

  it("keeps the Council advisory and Diamond runtime expansion withheld", () => {
    const council = METROPOLIS_ORGANS.find((organ) => organ.id === "council-v0")!;
    const diamond = getFederationDeclaration("diamond-security-suite")!;

    expect(council.authority).toBe("advisory_only");
    expect(diamond.uncertainty.join(" ")).toContain("runtime-expansion");
    expect(diamond.capabilitiesConsumed).toEqual([]);
    expect(diamond.capabilitiesOffered).toEqual([]);
  });
});
