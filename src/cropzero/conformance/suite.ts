/**
 * CropZero Conformance — protocol invariants any implementation must satisfy.
 *
 * Runnable against ANY engine that satisfies the ConformanceTarget interface, so
 * a third party can prove its own implementation conforms.
 */

import { assessmentContradictsProtectedLoss } from "../core/integrity";
import { manifestHasReconstructionData } from "../core/manifest";
import { compileRenderOps } from "../render/ops";
import { canonicalJson } from "../protocol/hash";
import { isCropZeroError } from "../protocol/errors";
import { PROTOCOL_VERSION } from "../protocol/version";
import type {
  DerivativeManifest,
  PreservationMap,
  SourceDescriptor,
  TargetFrame,
  TransformConstraint,
  TransformPlan,
} from "../protocol/types";

export interface ConformanceTarget {
  readonly name: string;
  plan(input: {
    source: SourceDescriptor;
    preservationMap: PreservationMap;
    target: TargetFrame;
    policy?: TransformConstraint;
  }): TransformPlan;
  manifest?(input: {
    source: SourceDescriptor;
    preservationMap: PreservationMap;
    target: TargetFrame;
    plan: TransformPlan;
  }): DerivativeManifest;
}

export interface ConformanceCheck {
  readonly id: string;
  readonly title: string;
  readonly passed: boolean;
  readonly detail: string;
}

export interface ConformanceReport {
  readonly protocolVersion: typeof PROTOCOL_VERSION;
  readonly target: string;
  readonly checks: readonly ConformanceCheck[];
  readonly passed: boolean;
  readonly passedCount: number;
  readonly failedCount: number;
}

export interface ConformanceFixture {
  readonly source: SourceDescriptor;
  readonly preservationMap: PreservationMap;
  readonly targets: readonly TargetFrame[];
}

function check(id: string, title: string, run: () => string | true): ConformanceCheck {
  try {
    const outcome = run();
    return outcome === true
      ? { id, title, passed: true, detail: "ok" }
      : { id, title, passed: false, detail: outcome };
  } catch (error) {
    return { id, title, passed: false, detail: `threw: ${(error as Error).message}` };
  }
}

export function runConformanceSuite(target: ConformanceTarget, fixture: ConformanceFixture): ConformanceReport {
  const frame = fixture.targets[0]!;
  const checks: ConformanceCheck[] = [];

  checks.push(
    check("source-immutability", "original source descriptor is never mutated by planning", () => {
      const before = canonicalJson(fixture.source);
      target.plan({ source: fixture.source, preservationMap: fixture.preservationMap, target: frame });
      return canonicalJson(fixture.source) === before ? true : "source descriptor mutated during planning";
    }),
  );

  checks.push(
    check("preservation-map-immutability", "preservation map is never mutated by planning", () => {
      const before = canonicalJson(fixture.preservationMap);
      target.plan({ source: fixture.source, preservationMap: fixture.preservationMap, target: frame });
      return canonicalJson(fixture.preservationMap) === before ? true : "preservation map mutated";
    }),
  );

  checks.push(
    check("explicit-protocol-version", "plans declare an explicit supported protocol version", () => {
      const plan = target.plan({ source: fixture.source, preservationMap: fixture.preservationMap, target: frame });
      return plan.protocolVersion === PROTOCOL_VERSION ? true : `got ${String(plan.protocolVersion)}`;
    }),
  );

  checks.push(
    check("unknown-version-fails-safely", "unknown protocol versions fail closed", () => {
      try {
        target.plan({
          source: { ...fixture.source, protocolVersion: "cropzero/99.0" as never },
          preservationMap: fixture.preservationMap,
          target: frame,
        });
        return "accepted an unknown protocol version";
      } catch (error) {
        return isCropZeroError(error) && error.code === "UNSUPPORTED_PROTOCOL_VERSION"
          ? true
          : `wrong failure mode: ${(error as Error).message}`;
      }
    }),
  );

  checks.push(
    check("invalid-input-fails-closed", "invalid protocol input is refused, never approximated", () => {
      try {
        target.plan({
          source: fixture.source,
          preservationMap: { ...fixture.preservationMap, regions: [{ id: "", kind: "face", rect: { x: 2, y: 2, w: 5, h: 5 }, preservation: "MUST_PRESERVE", origin: "detector" }] as never },
          target: frame,
        });
        return "accepted an invalid preservation map";
      } catch (error) {
        return isCropZeroError(error) ? true : `non-protocol error: ${(error as Error).message}`;
      }
    }),
  );

  checks.push(
    check("plan-reproducibility", "identical inputs and configuration yield an equivalent plan", () => {
      const a = target.plan({ source: fixture.source, preservationMap: fixture.preservationMap, target: frame });
      const b = target.plan({ source: fixture.source, preservationMap: fixture.preservationMap, target: frame });
      return canonicalJson(a) === canonicalJson(b) ? true : "plans differed across identical invocations";
    }),
  );

  checks.push(
    check("protected-regions-not-silently-discarded", "SAFE-family status is impossible under MUST_PRESERVE loss", () => {
      for (const t of fixture.targets) {
        const plan = target.plan({ source: fixture.source, preservationMap: fixture.preservationMap, target: t });
        if (assessmentContradictsProtectedLoss(plan.integrity, fixture.preservationMap, plan.sourceRect)) {
          return `target ${t.targetId} reported ${plan.integrity.status} while losing protected content`;
        }
      }
      return true;
    }),
  );

  checks.push(
    check("machine-readable-reasons", "non-SAFE outcomes carry machine-readable reasons", () => {
      for (const t of fixture.targets) {
        const plan = target.plan({ source: fixture.source, preservationMap: fixture.preservationMap, target: t });
        if (plan.integrity.status !== "SAFE" && plan.integrity.reasons.length === 0) {
          return `target ${t.targetId} status ${plan.integrity.status} with no reasons`;
        }
      }
      return true;
    }),
  );

  checks.push(
    check("derivatives-render-from-source", "every plan reads the original source, never a derivative", () => {
      for (const t of fixture.targets) {
        const plan = target.plan({ source: fixture.source, preservationMap: fixture.preservationMap, target: t });
        if (plan.sourceId !== fixture.source.sourceId) return `plan for ${t.targetId} references ${plan.sourceId}`;
      }
      return true;
    }),
  );

  checks.push(
    check("renderer-cannot-mutate-plan", "a plan bound to another source is refused at render compile", () => {
      const plan = target.plan({ source: fixture.source, preservationMap: fixture.preservationMap, target: frame });
      try {
        compileRenderOps({ ...fixture.source, sourceId: "czs_other" }, plan);
        return "render compiled a plan belonging to a different source";
      } catch (error) {
        return isCropZeroError(error) && error.code === "PLAN_TAMPERED" ? true : `wrong failure: ${(error as Error).message}`;
      }
    }),
  );

  checks.push(
    check("broken-plan-rejected", "a deliberately broken plan fails validation", () => {
      const plan = target.plan({ source: fixture.source, preservationMap: fixture.preservationMap, target: frame });
      const broken = { ...plan, sourceRect: { x: 0.9, y: 0.9, w: 0.5, h: 0.5 } };
      try {
        compileRenderOps(fixture.source, broken as TransformPlan);
        return "accepted an out-of-bounds source rect";
      } catch (error) {
        return isCropZeroError(error) ? true : `non-protocol error: ${(error as Error).message}`;
      }
    }),
  );

  if (target.manifest) {
    checks.push(
      check("manifest-reconstruction-data", "manifests carry enough data to reconstruct the derivative", () => {
        const plan = target.plan({ source: fixture.source, preservationMap: fixture.preservationMap, target: frame });
        const manifest = target.manifest!({ source: fixture.source, preservationMap: fixture.preservationMap, target: frame, plan });
        if (!manifestHasReconstructionData(manifest)) return "manifest incomplete";
        if (manifest.parent.relation !== "DERIVED_FROM_SOURCE") return "manifest parent is not the source";
        if (canonicalJson(manifest).includes("data:image")) return "manifest embeds image data";
        return true;
      }),
    );
  }

  const passedCount = checks.filter((c) => c.passed).length;
  return {
    protocolVersion: PROTOCOL_VERSION,
    target: target.name,
    checks,
    passed: passedCount === checks.length,
    passedCount,
    failedCount: checks.length - passedCount,
  };
}
