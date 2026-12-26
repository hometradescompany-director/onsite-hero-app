// Subsystem map — staff-only read.
//
// The map describes how Atlas is put together, so it is served only after the
// server has confirmed the caller is staff. The declarations are loaded inside
// the handler so they are never shipped to a browser that has not passed that
// check; hiding the page in the browser is not access control.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const getSubsystemMap = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: staff, error } = await context.supabase.rpc("is_staff", { _user_id: context.userId });
    // Unknown is a refusal: an error or anything other than an explicit true denies.
    if (error || staff !== true) throw new Error("Forbidden: staff only.");

    const map = await import("./subsystem-map");
    const classification = await import("./subsystems");
    return {
      provenance: {
        generator: map.DERIVATION_PROVENANCE.generator,
        regenerateCommand: map.DERIVATION_PROVENANCE.regenerateCommand,
        driftCheckCommand: map.DERIVATION_PROVENANCE.driftCheckCommand,
        standing: map.DERIVATION_PROVENANCE.standing,
        method: map.DERIVATION_PROVENANCE.method,
        limits: [...map.DERIVATION_PROVENANCE.limits],
      },
      unresolvedMarker: map.UNRESOLVED,
      subsystems: map.SUBSYSTEM_MAP.map((s) => ({
        path: s.path,
        name: s.name,
        klass: s.klass as string,
        spineLayer: s.spineLayer as string,
        truthOwner: s.truthOwner as string,
        interfaceMode: s.interfaceMode as string,
        fileCount: s.fileCount,
        dependsOn: s.dependsOn.map((e) => e.to),
        dependedOnBy: s.dependedOnBy.map((e) => e.from),
        rationale: s.rationale as string,
      })),
      unresolvedClassifications: map.unresolvedClassifications().map((s) => s.path),
      unresolvedSpineLayers: map.unresolvedSpineLayers().map((s) => s.path),
      unresolvedEdges: map.unresolvedEdges().map((e) => `${e.from} to ${e.to}`),
      danglingClassifications: map.danglingClassifications().map((s) => s.path),
      finerGrainedCount: map.finerGrainedDeclarations().length,
      classCrossings: map.classCrossings().map((c) => ({
        from: c.from,
        to: c.to,
        fromClass: c.fromClass as string,
        toClass: c.toClass as string,
        occurrences: c.occurrences,
      })),
      rubric: classification.CLASS_ORDER.map((k) => ({
        klass: k as string,
        label: classification.CLASS_LABEL[k],
        disposition: classification.CLASS_DISPOSITION[k],
      })),
      boundaryEdges: classification.BOUNDARY_EDGES.map((e) => ({
        from: e.from,
        to: e.to,
        carries: e.carries,
        mode: e.mode as string,
        authoritative: String(e.authoritative),
      })),
      mustNeverCross: classification.MUST_NEVER_CROSS.map((m) => ({ subject: m.subject, reason: m.reason })),
      noClaims: [...map.MAP_NO_CLAIMS, ...classification.CLASSIFICATION_NO_CLAIMS],
    };
  });
