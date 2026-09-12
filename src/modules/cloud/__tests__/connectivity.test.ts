import { describe, it, expect } from "vitest";
import {
  assessConnectivity, assessIntegrationConnectivity, summariseConnectivity,
} from "../connectivity";
import { CLOUD_INTEGRATIONS, getCloudIntegration } from "../manifest";
import { containsSecret } from "../redaction";

const NOTHING: Record<string, boolean> = {};

function envFor(names: readonly string[]): Record<string, boolean> {
  return Object.fromEntries(names.map((n) => [n, true]));
}

describe("cloud connectivity assessment", () => {
  it("covers every declared integration, including Secret Manager and Drive", () => {
    const keys = CLOUD_INTEGRATIONS.map((d) => d.key);
    expect(keys).toContain("secret_manager");
    expect(keys).toContain("google_drive");
    expect(assessConnectivity(NOTHING)).toHaveLength(CLOUD_INTEGRATIONS.length);
  });

  it("fails closed with named blockers when configuration is absent", () => {
    for (const item of assessConnectivity(NOTHING)) {
      if (item.missingEnv.length === 0) continue;
      expect(item.probe).toBe("blocked_missing_config");
      expect(item.credentialPresence).not.toBe("complete");
      for (const name of item.missingEnv) {
        expect(item.blockers.some((b) => b.includes(name))).toBe(true);
      }
      expect(item.manualConsoleSteps.length).toBeGreaterThan(0);
    }
  });

  it("marks a fully configured callable service as probeable", () => {
    const def = getCloudIntegration("vertex_ai")!;
    const item = assessIntegrationConnectivity(def, envFor(def.requiredEnvVars));
    expect(item.probe).toBe("callable");
    expect(item.missingEnv).toEqual([]);
    expect(item.manualConsoleSteps).toEqual([]);
  });

  it("keeps Cloud Run configuration-only and never claims deployment", () => {
    const def = getCloudIntegration("cloud_run")!;
    const item = assessIntegrationConnectivity(def, envFor(def.requiredEnvVars));
    expect(item.probe).toBe("configuration_only");
    expect(item.blockers.join(" ")).toContain("undeployed");
  });

  it("keeps Maps on the connector gateway rather than a server key probe", () => {
    const def = getCloudIntegration("google_maps")!;
    const item = assessIntegrationConnectivity(def, envFor(def.requiredEnvVars));
    expect(item.probe).toBe("configuration_only");
    expect(item.blockers.join(" ")).toContain("connector gateway");
  });

  it("reports partial presence without promoting it to complete", () => {
    const def = getCloudIntegration("cloud_storage")!;
    const item = assessIntegrationConnectivity(def, envFor([def.requiredEnvVars[0] as string]));
    expect(item.credentialPresence).toBe("partial");
    expect(item.probe).toBe("blocked_missing_config");
  });

  it("declares Drive read-only and grants no write scope", () => {
    const def = getCloudIntegration("google_drive")!;
    expect(def.capability).toBe("provenance_source");
    expect(def.iamRoles).toEqual([]);
    expect(def.notes.toLowerCase()).toContain("readonly");
  });

  it("summarises names only and leaks no secret-shaped material", () => {
    const items = assessConnectivity(NOTHING);
    const summary = summariseConnectivity(items);
    expect(summary.total).toBe(items.length);
    expect(summary.blocked).toBeGreaterThan(0);
    expect(containsSecret(JSON.stringify({ items, summary }))).toBe(false);
  });
});
