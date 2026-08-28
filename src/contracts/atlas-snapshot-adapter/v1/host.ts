/**
 * Host side of AtlasSnapshotAdapter/v1.
 *
 * Producer only. There is deliberately no route, no mutation path and no
 * transport here: how a snapshot reaches Founder's Compass is undeclared, and
 * inventing a transport would fabricate an edge that does not exist.
 */
import { FEDERATION_REGISTRY } from "@/modules/software/federation";
import {
  ATLAS_SNAPSHOT_CONTRACT,
  DEFAULT_SNAPSHOT_TTL_SECONDS,
  canonicalize,
  fnv1a,
  isSnapshotScope,
  type AtlasSnapshot,
  type SnapshotEdgeHealthEntry,
  type SnapshotResult,
  type SnapshotScope,
  type SnapshotTopologyEntry,
  type SnapshotUncertaintyEntry,
} from "./index";

export interface SnapshotRequest {
  /** Scopes the caller has been granted. Fail-closed: undeclared scope rejects. */
  readonly scopes: readonly string[];
  readonly now?: Date;
  readonly ttlSeconds?: number;
}

export function generateAtlasSnapshot(request: SnapshotRequest): SnapshotResult {
  const requested = request.scopes ?? [];
  if (requested.length === 0) return { ok: false, error: "no-scopes" };

  for (const scope of requested) {
    if (!isSnapshotScope(scope)) return { ok: false, error: "undeclared-scope", scope };
  }
  const scopes = Array.from(new Set(requested as readonly SnapshotScope[])).sort();

  const now = request.now ?? new Date();
  const ttl = request.ttlSeconds ?? DEFAULT_SNAPSHOT_TTL_SECONDS;

  const sections: AtlasSnapshot["sections"] = {};
  const mutable = sections as {
    topology?: readonly SnapshotTopologyEntry[];
    edgeHealth?: readonly SnapshotEdgeHealthEntry[];
    openUncertainty?: readonly SnapshotUncertaintyEntry[];
  };

  if (scopes.includes("federation.topology")) {
    mutable.topology = FEDERATION_REGISTRY.map((d) => ({
      softwareId: d.softwareId,
      classification: d.classification,
      embodimentState: d.embodimentState,
      canonicalTruthOwner: d.canonicalTruthOwner,
      grantsAuthority: false as const,
    }));
  }

  if (scopes.includes("federation.edge_health")) {
    mutable.edgeHealth = FEDERATION_REGISTRY.map((d) => ({
      softwareId: d.softwareId,
      atlasMountState: d.atlasMount.state,
      standaloneState: d.standaloneEntry.state,
    }));
  }

  if (scopes.includes("federation.open_uncertainty")) {
    mutable.openUncertainty = FEDERATION_REGISTRY.filter((d) => d.uncertainty.length > 0).map((d) => ({
      softwareId: d.softwareId,
      statements: [...d.uncertainty],
    }));
  }

  const contentHash = fnv1a(canonicalize({ contract: ATLAS_SNAPSHOT_CONTRACT, scopes, sections }));

  return {
    ok: true,
    snapshot: {
      contract: ATLAS_SNAPSHOT_CONTRACT,
      generatedAt: now.toISOString(),
      expiresAt: new Date(now.getTime() + ttl * 1000).toISOString(),
      scopes,
      sections,
      provenance: {
        truthOwner: "atlas",
        sourcePath: "src/modules/software/federation.ts",
        derivative: true,
      },
      contentHash,
      grantsAuthority: false,
    },
  };
}
