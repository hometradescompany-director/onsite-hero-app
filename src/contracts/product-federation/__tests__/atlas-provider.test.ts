// The provider-side declaration must agree with the federation registry and
// with the public contract constants and routed endpoints.
import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";

import {
  ATLAS_PROVIDER_DECLARATION,
  ATLAS_PROVIDED_ENDPOINTS,
  RELATED_CONTRACTS,
} from "@/contracts/product-federation/v0";
import { getFederationDeclaration } from "@/modules/software/federation";

describe("Atlas provider declaration", () => {
  it("declares the bounded federation contracts Atlas exposes", () => {
    expect(ATLAS_PROVIDED_ENDPOINTS.map((e) => e.contract)).toEqual([
      RELATED_CONTRACTS.atlasEntity,
      RELATED_CONTRACTS.atlasEvent,
      RELATED_CONTRACTS.atlasKnowledge,
      RELATED_CONTRACTS.atlasAuthority,
    ]);
  });

  it("names paths that exist as public routes in this repository", () => {
    const routes: Record<string, string> = {
      "/api/public/v1/entities": "src/routes/api/public/v1/entities.ts",
      "/api/public/v1/events": "src/routes/api/public/v1/events.ts",
      "/api/public/v1/knowledge": "src/routes/api/public/v1/knowledge.ts",
      "/api/public/v1/authority": "src/routes/api/public/v1/authority.ts",
    };
    for (const endpoint of ATLAS_PROVIDED_ENDPOINTS) {
      expect(routes[endpoint.path], endpoint.path).toBeDefined();
      expect(existsSync(routes[endpoint.path]!), endpoint.path).toBe(true);
      expect(endpoint.evidence).toBe(routes[endpoint.path]);
      expect(endpoint.pseudonymousOnly).toBe(true);
      expect(endpoint.refuses.length).toBeGreaterThan(0);
    }
  });

  it("agrees with the federation registry about provider and consumer", () => {
    expect(getFederationDeclaration(ATLAS_PROVIDER_DECLARATION.providerSoftwareId)).toBeDefined();
    for (const consumer of ATLAS_PROVIDER_DECLARATION.consumerSoftwareIds) {
      const d = getFederationDeclaration(consumer)!;
      expect(d).toBeDefined();
      expect(d.canonicalTruthOwner).toBe("product");
      expect(d.authority.grantsAuthority).toBe(false);
    }
  });

  it("grants no authority and stays conformance gated", () => {
    expect(ATLAS_PROVIDER_DECLARATION.grantsAuthority).toBe(false);
    expect(ATLAS_PROVIDER_DECLARATION.conformanceGated).toBe(true);
  });

  it("names HomeFlow's real standalone repository in the federation registry", () => {
    const homeflow = getFederationDeclaration("homeflow")!;
    expect(homeflow.standalone.entry).toEqual(
      expect.objectContaining({ kind: "known" }),
    );
    const entry = homeflow.standalone.entry as { kind: "known"; value: string };
    expect(entry.value).toContain("hometradescompany-director/homeflow");
    expect(homeflow.uncertainty.join(" ")).not.toContain("repository URL is undeclared");
  });
});
